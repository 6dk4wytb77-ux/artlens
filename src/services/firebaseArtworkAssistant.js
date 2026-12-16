import { connectFirebase } from "../firebase/firebaseClient.js";
import { FIREBASE_APPCHECK_SITE_KEY } from "../firebase/firebaseConfig.js";

const FIREBASE_SDK_VERSION = "13.5.0";
const MODEL_NAME = "gemini-4-hydrogen";
const FALLBACK_MODEL_NAME = "gemini-3.8-flash";
const REQUEST_TIMEOUT_MS = 60_000;
export const AI_ASSISTANT_GENERATION_CONFIG = Object.freeze({
  maxOutputTokens: 2048,
  temperature: 0.55,
  thinkingConfig: Object.freeze({ thinkingLevel: "MINIMAL" })
});
let assistantPromise;

function moduleUrl(moduleName) {
  return `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/${moduleName}.js`;
}

export function buildAssistantPrompt({ artwork, mode, question }) {
  const modes = {
    question: "回答使用者對作品內容提出的問題",
    artworkBackground: "介紹作品的創作背景、時代脈絡與主題",
    artistBackground: "介紹創作者的生平、創作特色與藝術史位置"
  };
  const context = [
    ["作品名稱", artwork.titleZh],
    ["原文名稱", artwork.titleOriginal],
    ["畫家", artwork.artistZh || artwork.artistOriginal],
    ["創作年代／時期", artwork.creationPeriod],
    ["媒材", artwork.medium],
    ["風格", (artwork.styles || []).join("、")],
    ["使用者填寫的摘要", String(artwork.summaryZh || "").slice(0, 800)],
    ["使用者填寫的詳細介紹", String(artwork.detailsZh || "").slice(0, 1600)]
  ].filter(([, value]) => value).map(([label, value]) => `${label}：${value}`).join("\n");

  return [
    "你是 ArtLens AI 的藝術導覽助理。請用繁體中文，語氣清楚、親切，避免過度艱深。",
    "根據可確定的藝術史知識回答；使用者提供的作品資料只作上下文，不保證正確。若作品或畫家無法確定，先說明不確定之處，不要捏造年份、事件或來源。",
    "若能提供可靠的作品或畫家背景，請區分已知事實與合理解讀；回答控制在約 2 至 4 個短段落。",
    `任務：${modes[mode] || modes.question}`,
    `作品資料：\n${context || "使用者尚未填寫作品細節。"}`,
    `使用者問題：${question || "請依所選主題作一段簡明介紹。"}`
  ].join("\n\n");
}

async function createAssistant() {
  const appCheckSiteKey = String(FIREBASE_APPCHECK_SITE_KEY || "").trim();
  if (!appCheckSiteKey) {
    throw new Error("Firebase App Check 尚未設定 reCAPTCHA Enterprise site key，AI 問答尚未啟用。請先完成 Firebase App Check 設定。 ");
  }

  const app = await connectFirebase();
  const [appCheckSdk, aiSdk] = await Promise.all([
    import(moduleUrl("firebase-app-check")),
    import(moduleUrl("firebase-ai"))
  ]);

  if (["localhost", "127.0.0.1"].includes(globalThis.location?.hostname)) {
    try {
      const localConfig = await import("../firebase/firebaseConfig.local.js");
      if (localConfig.FIREBASE_APPCHECK_DEBUG_TOKEN) {
        globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = localConfig.FIREBASE_APPCHECK_DEBUG_TOKEN;
      }
    } catch {
      // Local debug configuration is intentionally gitignored and is not needed on GitHub Pages.
    }
  }

  let appCheck;
  try {
    appCheck = appCheckSdk.getAppCheck(app);
  } catch {
    appCheck = appCheckSdk.initializeAppCheck(app, {
      provider: new appCheckSdk.ReCaptchaEnterpriseProvider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true
    });
  }

  const ai = aiSdk.getAI(app, {
    backend: new aiSdk.GoogleAIBackend(),
    useLimitedUseAppCheckTokens: true
  });
  const generationConfig = AI_ASSISTANT_GENERATION_CONFIG;
  const requestOptions = { timeout: REQUEST_TIMEOUT_MS };
  const model = aiSdk.getGenerativeModel(ai, { model: MODEL_NAME, generationConfig }, requestOptions);
  const fallbackModel = aiSdk.getGenerativeModel(ai, { model: FALLBACK_MODEL_NAME, generationConfig }, requestOptions);
  return { model, fallbackModel, appCheck };
}

export function isGeminiOverloadedError(error) {
  const details = [error?.message, error?.code, error?.status, error?.cause?.message]
    .filter(Boolean)
    .join(" ");
  return /\b429\b|GEMINI_DEVELOPER_OVERLOADED|(?:Gemini|model|service).{0,40}overloaded/i.test(details);
}

export function isAssistantTimeoutError(error) {
  const details = [error?.message, error?.code, error?.status, error?.cause?.message, error?.cause?.code]
    .filter(Boolean)
    .join(" ");
  return /\btimeout\b|timed?\s*out|deadline exceeded|aborterror/i.test(details);
}

async function sendChatMessage(model, history, prompt) {
  const result = await model.startChat({ history }).sendMessage(prompt);
  return result.response;
}

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export async function generateWithOverloadFallback({ model, fallbackModel, history, prompt, pause = wait }) {
  let primaryError;
  try {
    return await sendChatMessage(model, history, prompt);
  } catch (error) {
    if (!isGeminiOverloadedError(error) && !isAssistantTimeoutError(error)) throw error;
    primaryError = error;
  }

  if (isGeminiOverloadedError(primaryError)) {
    await pause(800);
    try {
      return await sendChatMessage(model, history, prompt);
    } catch (error) {
      if (!isGeminiOverloadedError(error) && !isAssistantTimeoutError(error)) throw error;
      primaryError = error;
    }
  }

  if (fallbackModel) {
    try {
      return await sendChatMessage(fallbackModel, history, prompt);
    } catch (error) {
      if (!isGeminiOverloadedError(error) && !isAssistantTimeoutError(error)) throw error;
      if (isAssistantTimeoutError(error)) {
        throw new Error("AI 回應逾時，請稍後再試。你的作品資料沒有變更。", { cause: error });
      }
    }

    await pause(800);
    try {
      return await sendChatMessage(fallbackModel, history, prompt);
    } catch (error) {
      if (isAssistantTimeoutError(error)) {
        throw new Error("AI 回應逾時，請稍後再試。你的作品資料沒有變更。", { cause: error });
      }
      if (!isGeminiOverloadedError(error)) throw error;
    }
  }

  if (isAssistantTimeoutError(primaryError)) {
    throw new Error("AI 回應逾時，請稍後再試。你的作品資料沒有變更。", { cause: primaryError });
  }
  throw new Error("Gemini 目前服務繁忙，請稍後再試；不需要修改你的問題。");
}

export function extractAssistantResponseText(response) {
  let answer = "";
  try {
    answer = response?.text?.() || "";
  } catch {
    // Fall back to candidate parts so an empty text helper does not hide usable text.
  }
  if (!answer.trim()) {
    answer = (response?.candidates || [])
      .flatMap((candidate) => candidate.content?.parts || [])
      .filter((part) => !part.thought)
      .map((part) => typeof part.text === "string" ? part.text : "")
      .join("");
  }
  return answer.trim();
}

export async function askArtworkAssistant({ artwork, mode, question, history = [] }) {
  if (!assistantPromise) {
    assistantPromise = createAssistant().catch((error) => {
      assistantPromise = null;
      throw error;
    });
  }
  const { model, fallbackModel } = await assistantPromise;
  const completedTurns = [];
  let pendingQuestion = null;
  for (const message of history) {
    if (message.role === "user") pendingQuestion = String(message.text || "");
    else if (message.role === "assistant" && pendingQuestion) {
      completedTurns.push(
        { role: "user", parts: [{ text: pendingQuestion }] },
        { role: "model", parts: [{ text: String(message.text || "") }] }
      );
      pendingQuestion = null;
    }
  }
  const prompt = buildAssistantPrompt({ artwork, mode, question });
  let response = await generateWithOverloadFallback({
    model,
    fallbackModel,
    history: completedTurns.slice(-4),
    prompt
  });
  let answer = extractAssistantResponseText(response);
  if (!answer && response?.candidates?.[0]?.finishReason === "MAX_TOKENS" && fallbackModel) {
    response = await generateWithOverloadFallback({
      model: fallbackModel,
      fallbackModel: null,
      history: completedTurns.slice(-4),
      prompt: `${prompt}\n\n請用繁體中文直接回答，控制在 2 個短段落，不延伸內部推理。`
    });
    answer = extractAssistantResponseText(response);
  }
  if (!answer) {
    const blockReason = response.promptFeedback?.blockReason;
    if (blockReason) throw new Error(`Gemini 因安全政策未產生文字（${blockReason}），請修改問題後重試。`);
    const finishReason = response.candidates?.[0]?.finishReason;
    if (finishReason === "MAX_TOKENS") {
      throw new Error("Gemini 的思考用完輸出額度，沒有留下可顯示的回答；請縮短內容後重試。");
    }
    throw new Error(finishReason
      ? `Gemini 沒有產生可顯示文字（${finishReason}），請修改問題後重試。`
      : "Gemini 未提供文字內容，請稍後重試。");
  }
  return answer;
}

export const AI_ASSISTANT_MODEL = MODEL_NAME;
export const AI_ASSISTANT_FALLBACK_MODEL = FALLBACK_MODEL_NAME;
export function isArtworkAssistantConfigured() {
  return Boolean(String(FIREBASE_APPCHECK_SITE_KEY || "").trim());
}

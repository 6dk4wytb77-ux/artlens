import test from "node:test";
import assert from "node:assert/strict";
import { filterArtworks, normalizeArtworkInput, validateArtwork, validateImageFile } from "../src/domain/artwork.js";
import { artworkVisitDetailsFromExhibition, belongsToExhibition, getArtworkExhibitionId, normalizeExhibitionInput, validateExhibition } from "../src/domain/exhibition.js";
import { DEMO_ARTWORKS } from "../src/data/demoArtworks.js";
import { createArtworkRepository } from "../src/services/localArtworkRepository.js";
import { createExhibitionRepository } from "../src/services/localExhibitionRepository.js";
import { createMockAuthService } from "../src/services/mockAuthService.js";
import { getGoogleAuthErrorMessage } from "../src/services/firebaseAuthService.js";
import { createApp } from "../src/app.js";
import { AI_ASSISTANT_FALLBACK_MODEL, AI_ASSISTANT_GENERATION_CONFIG, AI_ASSISTANT_MODEL, askArtworkAssistant, buildAssistantPrompt, extractAssistantResponseText, generateWithOverloadFallback, isArtworkAssistantConfigured, isGeminiOverloadedError } from "../src/services/firebaseArtworkAssistant.js";
import { renderApp } from "../src/ui/templates.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function makeImageStore() {
  const images = new Map();
  return {
    images,
    async save(key, blob) { images.set(key, blob); },
    async get(key) { return images.get(key) || null; },
    async remove(key) { images.delete(key); }
  };
}

test("圖片驗證接受 JPG、PNG、WebP，並拒絕空檔、錯誤格式與超過 10 MB", () => {
  assert.equal(validateImageFile({ type: "image/jpeg", size: 20 }).valid, true);
  assert.equal(validateImageFile({ type: "image/png", size: 20 }).valid, true);
  assert.equal(validateImageFile({ type: "image/webp", size: 20 }).valid, true);
  assert.match(validateImageFile(null).error, /選擇/);
  assert.match(validateImageFile({ type: "image/gif", size: 10 }).error, /只接受/);
  assert.match(validateImageFile({ type: "image/jpeg", size: 0 }).error, /空的/);
  assert.match(validateImageFile({ type: "image/jpeg", size: 10 * 1024 * 1024 + 1 }).error, /10 MB/);
});

test("作品可手動輸入並驗證名稱；搜尋與多條件篩選依 AND 組合", () => {
  const form = { get(name) { return ({ titleZh: "  新作品  ", styles: "後印象派, 風景畫，夜景" })[name] || ""; } };
  const artwork = normalizeArtworkInput(form);
  assert.equal(artwork.titleZh, "新作品");
  assert.deepEqual(artwork.styles, ["後印象派", "風景畫", "夜景"]);
  assert.equal(validateArtwork(artwork).valid, true);
  assert.match(validateArtwork({ titleZh: " " }).error, /作品名稱/);

  const results = filterArtworks(DEMO_ARTWORKS, { query: "臺北", visitMonth: "2026-11", period: "1889", style: "後印象派" });
  assert.deepEqual(results.map((item) => item.id), ["demo-starry-night"]);
  assert.equal(filterArtworks(DEMO_ARTWORKS, { query: "沒有這件作品" }).length, 0);
});

test("本機作品庫支援新增、讀取、修改、刪除及使用者隔離，圖片為選填", async () => {
  const storage = new MemoryStorage();
  const imageStore = makeImageStore();
  const repository = createArtworkRepository({ storage, imageStore });
  assert.equal((await repository.list("test-user")).length, 0);

  const saved = await repository.save("test-user", { titleZh: "無圖片作品", styles: [], sources: [] });
  assert.equal(saved.imageKey, "");
  assert.equal((await repository.list("test-user")).length, 1);
  assert.equal((await repository.list("another-user")).length, 0);

  const image = new Blob(["mock-image"], { type: "image/jpeg" });
  const withImage = await repository.save("test-user", { ...saved }, image);
  assert.equal(withImage.imagePath, `users/test-user/artworks/${saved.id}/original`);
  assert.equal(await repository.getImage(withImage.imageKey), image);
  const updated = await repository.save("test-user", { ...withImage, titleZh: "修改後作品" });
  assert.equal(updated.titleZh, "修改後作品");
  assert.equal(await repository.remove("test-user", saved.id), true);
  assert.equal(await repository.get("test-user", saved.id), null);
  assert.equal(await repository.getImage(withImage.imageKey), null);
});

test("展覽心得支援欄位正規化、1 至 5 星驗證及本機 CRUD 隔離", async () => {
  const form = { get(name) { return ({ title: "  光影展  ", rating: "5", review: "很喜歡" })[name] || ""; } };
  const normalized = normalizeExhibitionInput(form);
  assert.equal(normalized.title, "光影展");
  assert.equal(normalized.rating, 5);
  assert.equal(validateExhibition(normalized).valid, true);
  assert.match(validateExhibition({ title: "展覽", rating: 6 }).error, /1 至 5/);
  assert.match(validateExhibition({ title: "展覽", rating: null, review: "a".repeat(5001) }).error, /5,000/);
  assert.match(validateExhibition({ title: " " }).error, /展覽名稱/);

  const repository = createExhibitionRepository({ storage: new MemoryStorage() });
  const saved = await repository.save("owner-a", normalized);
  assert.equal((await repository.list("owner-a")).length, 1);
  assert.equal((await repository.list("owner-b")).length, 0);
  assert.equal((await repository.get("owner-a", saved.id)).review, "很喜歡");
  await repository.save("owner-a", { ...saved, review: "修改後心得", rating: 4 });
  assert.equal((await repository.get("owner-a", saved.id)).rating, 4);
  assert.equal(await repository.remove("owner-b", saved.id), false);
  assert.equal(await repository.remove("owner-a", saved.id), true);
});

test("作品可連結已建立展覽，舊的展覽名稱也能映射並集中分組", () => {
  const exhibition = { id: "exh-1", title: "光影展" };
  const linked = { id: "art-1", exhibitionId: "exh-1", exhibition: "光影展" };
  const legacy = { id: "art-2", exhibition: "光影展" };
  const unrelated = { id: "art-3", exhibition: "另一個展覽" };
  assert.equal(getArtworkExhibitionId(linked, [exhibition]), "exh-1");
  assert.equal(getArtworkExhibitionId(legacy, [exhibition]), "exh-1");
  assert.equal(belongsToExhibition(linked, exhibition), true);
  assert.equal(belongsToExhibition(legacy, exhibition), true);
  assert.equal(belongsToExhibition(unrelated, exhibition), false);
  assert.equal(belongsToExhibition({ ...linked, exhibitionId: "other-id" }, exhibition), false);
  assert.deepEqual(artworkVisitDetailsFromExhibition({ visitDate: "2026-12-11", venue: "市立美術館", location: "臺北" }), {
    visitDate: "2026-12-11", venue: "市立美術館", location: "臺北"
  });
  assert.deepEqual(artworkVisitDetailsFromExhibition({ startDate: "2026-12-01" }), {
    visitDate: "2026-12-01", venue: "", location: ""
  });
});

test("模擬登入支援登入與登出，且登入與資料服務仍為本機展示模式", async () => {
  const auth = createMockAuthService(new MemoryStorage());
  assert.equal(auth.getCurrentUser(), null);
  const user = await auth.signInWithGoogle();
  assert.equal(user.uid, "demo-user");
  assert.equal(auth.getCurrentUser().email, "artlover@example.test");
  await auth.signOut();
  assert.equal(auth.getCurrentUser(), null);
});

test("Google 登入取消及 Firebase 設定錯誤會顯示清楚提示", async (t) => {
  assert.match(getGoogleAuthErrorMessage({ code: "auth/unauthorized-domain" }), /授權網域/);
  assert.match(getGoogleAuthErrorMessage({ code: "auth/operation-not-allowed" }), /尚未啟用 Google 登入/);

  const auth = createMockAuthService(new MemoryStorage());
  auth.signInWithGoogle = async () => { throw { code: "auth/popup-closed-by-user" }; };
  const root = { innerHTML: "", addEventListener() {} };
  const app = createApp(root, { authService: auth });
  await app.start();
  await app.handleClick({ target: { closest: () => ({ dataset: { action: "login" } }) } });
  assert.equal(app.state.user, null);
  assert.match(app.state.loginError, /關閉 Google 登入視窗/);
  assert.match(root.innerHTML, /關閉 Google 登入視窗/);
  t.after(() => clearTimeout(app.toastTimer));
});

test("前端操作流程可登入、手動保存作品、顯示問答服務回覆並建立／刪除展覽紀錄", async (t) => {
  const originalFormData = globalThis.FormData;
  globalThis.FormData = class FormDataStub { constructor(form) { return form.data; } };
  t.after(() => { globalThis.FormData = originalFormData; });

  let artworkForm = null;
  const root = { innerHTML: "", addEventListener() {}, querySelector(selector) { return selector === "#artwork-form" ? artworkForm : null; } };
  const app = createApp(root, {
    authService: createMockAuthService(new MemoryStorage()),
    artworkRepository: createArtworkRepository({ storage: new MemoryStorage(), imageStore: makeImageStore() }),
    exhibitionRepository: createExhibitionRepository({ storage: new MemoryStorage() }),
    assistant: async ({ artwork, question }) => `${artwork.titleZh}：${question}的示範回答`
  });
  t.after(() => clearTimeout(app.toastTimer));

  await app.start();
  await app.handleClick({ target: { closest: () => ({ dataset: { action: "login" } }) } });
  assert.equal(app.state.view, "home");
  app.beginArtworkEdit();
  artworkForm = { data: new MemoryStorageForm({ titleZh: "手動作品", artistZh: "測試畫家", visitDate: "2026-11-01", venue: "原場館", location: "原城市" }), elements: { namedItem: () => null } };
  app.beginExhibitionEdit();
  await app.saveExhibition({ data: new MemoryStorageForm({ title: "測試展覽", rating: "5", review: "很精彩", visitDate: "2026-12-11", venue: "市立美術館", location: "臺北" }) });
  const exhibition = app.state.exhibitions[0];
  assert.equal(app.state.view, "edit");
  assert.equal(app.state.draft.exhibitionId, exhibition.id);
  assert.equal(app.state.draft.visitDate, "2026-12-11");
  assert.equal(app.state.draft.venue, "市立美術館");
  assert.equal(app.state.draft.location, "臺北");
  assert.equal(app.state.draft.titleZh, "手動作品");
  assert.equal(app.state.draft.artistZh, "測試畫家");

  const controls = { visitDate: { value: "" }, venue: { value: "" }, location: { value: "" } };
  artworkForm = { elements: { namedItem: (name) => controls[name] } };
  await app.handleChange({ target: { id: "field-exhibitionId", value: exhibition.id } });
  assert.deepEqual(Object.fromEntries(Object.entries(controls).map(([name, control]) => [name, control.value])), {
    visitDate: "2026-12-11", venue: "市立美術館", location: "臺北"
  });

  await app.saveArtwork({ data: new MemoryStorageForm({ titleZh: "手動作品", artistZh: "測試畫家", exhibitionId: exhibition.id }) });
  const artwork = app.state.currentArtwork;
  assert.equal(app.state.view, "detail");
  assert.equal(artwork.titleZh, "手動作品");
  assert.equal(artwork.exhibitionId, exhibition.id);
  assert.equal(artwork.exhibition, exhibition.title);

  await app.openExhibition(exhibition.id);
  app.beginArtworkEdit(exhibition.id);
  await app.saveArtwork({ data: new MemoryStorageForm({ titleZh: "第二幅作品", exhibitionId: exhibition.id }) });
  assert.equal(app.state.view, "exhibition-detail");
  assert.equal(app.state.allArtworks.filter((item) => belongsToExhibition(item, exhibition)).length, 2);
  assert.match(root.innerHTML, /手動作品/);
  assert.match(root.innerHTML, /第二幅作品/);

  await app.openArtwork(artwork.id);

  app.state.assistantQuestion = "這件作品有哪些特色？";
  await app.sendAssistantMessage();
  assert.equal(app.state.assistantMessages.at(-1).role, "assistant");
  assert.match(app.state.assistantMessages.at(-1).text, /示範回答/);

  await app.openExhibition(exhibition.id);
  assert.equal(app.state.view, "exhibition-detail");
  assert.equal(app.state.allArtworks.filter((item) => belongsToExhibition(item, exhibition)).length, 2);

  await app.deleteCurrentExhibition();
  assert.equal((await app.exhibitionRepository.list(app.state.user.uid)).length, 0);
  assert.equal((await app.artworkRepository.get(app.state.user.uid, artwork.id)).exhibitionId, "");
  assert.equal((await app.artworkRepository.list(app.state.user.uid)).some((item) => item.titleZh === "第二幅作品" && !item.exhibitionId), true);
  await app.openArtwork(artwork.id);
  await app.deleteCurrentArtwork();
  assert.equal(await app.artworkRepository.get(app.state.user.uid, artwork.id), null);
});

test("點選作品背景或畫家背景會直接以目前作品資料呼叫 AI", async () => {
  const root = { innerHTML: "" };
  const requests = [];
  const app = createApp(root, {
    assistant: async (request) => {
      requests.push(request);
      return `${request.mode}：${request.artwork.titleZh} 的介紹`;
    }
  });
  app.state.user = { uid: "test-user" };
  app.state.view = "detail";
  app.state.currentArtwork = {
    id: "artwork-1",
    titleZh: "星夜",
    artistZh: "梵谷",
    creationPeriod: "1889",
    detailsZh: "夜空有旋轉的筆觸。",
    styles: ["後印象派"]
  };
  app.render();
  const clickMode = (mode) => app.handleClick({
    target: { closest: () => ({ dataset: { action: "assistant-mode", mode } }) }
  });

  await clickMode("question");
  assert.equal(requests.length, 0);
  await clickMode("artworkBackground");
  assert.equal(requests[0].mode, "artworkBackground");
  assert.equal(requests[0].artwork, app.state.currentArtwork);
  assert.match(requests[0].question, /創作背景/);
  assert.match(app.state.assistantMessages.at(-1).text, /星夜 的介紹/);

  await clickMode("artistBackground");
  assert.equal(requests[1].mode, "artistBackground");
  assert.equal(requests[1].artwork.artistZh, "梵谷");
  assert.match(requests[1].question, /畫家的生平/);
  assert.match(app.state.assistantMessages.at(-1).text, /星夜 的介紹/);
});

test("新增作品時可依表單內容查詢 AI，並由使用者決定是否附加回答", async (t) => {
  const originalFormData = globalThis.FormData;
  globalThis.FormData = class FormDataStub { constructor(form) { return form.data; } };
  t.after(() => { globalThis.FormData = originalFormData; });

  const form = { data: new MemoryStorageForm({
    titleZh: "星夜",
    artistZh: "梵谷",
    detailsZh: "我注意到天空有旋轉的筆觸。"
  }) };
  const details = { value: "我注意到天空有旋轉的筆觸。" };
  const root = {
    innerHTML: "",
    addEventListener() {},
    querySelector(selector) {
      if (selector === "#artwork-form") return form;
      if (selector === "#field-detailsZh") return details;
      return null;
    }
  };
  let assistantRequest;
  const artworkRepository = createArtworkRepository({ storage: new MemoryStorage(), imageStore: makeImageStore() });
  const app = createApp(root, {
    authService: createMockAuthService(new MemoryStorage()),
    artworkRepository,
    assistant: async (request) => {
      assistantRequest = request;
      return "《星夜》創作於 1889 年，呈現梵谷對夜空的主觀感受。";
    }
  });
  await app.start();
  app.beginArtworkEdit();
  app.handleInput({ target: { id: "artwork-lookup-question", value: "星夜的創作背景？" } });

  await app.lookupArtworkInfo();

  assert.equal(assistantRequest.artwork.titleZh, "星夜");
  assert.equal(assistantRequest.artwork.artistZh, "梵谷");
  assert.equal(assistantRequest.artwork.detailsZh, "我注意到天空有旋轉的筆觸。");
  assert.equal(assistantRequest.question, "星夜的創作背景？");
  assert.match(root.innerHTML, /AI 查詢結果/);
  assert.match(root.innerHTML, /附加至作品詳細介紹/);
  assert.equal(details.value, "我注意到天空有旋轉的筆觸。");

  app.applyArtworkLookup();

  assert.match(details.value, /我注意到天空有旋轉的筆觸/);
  assert.match(details.value, /《星夜》創作於 1889 年/);
  assert.equal(app.state.draft.detailsZh, details.value);
  assert.match(root.innerHTML, /AI 回答已附加至詳細介紹/);

  app.state.user = { uid: "lookup-test" };
  const existing = await artworkRepository.save("lookup-test", { titleZh: "另一件作品" });
  await app.handleClick({ target: { closest: () => ({ dataset: { action: "edit-artwork", id: existing.id } }) } });
  assert.equal(app.state.artworkLookupAnswer, "");
  assert.equal(app.state.artworkLookupNotice, "");
  clearTimeout(app.toastTimer);
});

class MemoryStorageForm {
  constructor(values) {
    this.values = values;
  }
  get(name) { return this.values[name] || ""; }
}

test("Gemini prompt 依作品資料與問答模式產生繁體中文指令，不再要求辨識圖片", () => {
  const prompt = buildAssistantPrompt({
    artwork: { titleZh: "星夜", artistOriginal: "Vincent van Gogh", creationPeriod: "1889", styles: ["後印象派"] },
    mode: "artistBackground",
    question: "畫家有哪些創作特色？"
  });
  assert.match(prompt, /繁體中文/);
  assert.match(prompt, /介紹創作者的生平/);
  assert.match(prompt, /作品名稱：星夜/);
  assert.match(prompt, /使用者問題：畫家有哪些創作特色/);
  assert.doesNotMatch(prompt, /辨識候選|上傳圖片辨識/);
});

test("Firebase AI Logic 使用低思考等級及足夠輸出額度，並可從 response parts 取得文字", () => {
  assert.equal(isArtworkAssistantConfigured(), true);
  assert.equal(AI_ASSISTANT_MODEL, "gemini-4-hydrogen");
  assert.equal(AI_ASSISTANT_FALLBACK_MODEL, "gemini-3.8-flash");
  assert.deepEqual(AI_ASSISTANT_GENERATION_CONFIG, {
    maxOutputTokens: 2048,
    temperature: 0.55,
    thinkingConfig: { thinkingLevel: "LOW" }
  });
  assert.equal(extractAssistantResponseText({
    text: () => "",
    candidates: [{ content: { parts: [{ text: "內部思考", thought: true }, { text: "作品背景介紹。" }] } }]
  }), "作品背景介紹。");
  assert.equal(extractAssistantResponseText({ text: () => "", candidates: [] }), "");
});

test("Gemini 過載時會短暫重試並切換備援模型", async () => {
  const overload = new Error("Gemini Developer API is overloaded [429] GEMINI_DEVELOPER_OVERLOADED");
  assert.equal(isGeminiOverloadedError(overload), true);
  assert.equal(isGeminiOverloadedError(new Error("Firebase App Check token is invalid [403]")), false);

  const makeModel = (respond) => ({
    startChat: ({ history }) => ({ sendMessage: (prompt) => respond({ history, prompt }) })
  });
  let primaryCalls = 0;
  let fallbackCalls = 0;
  const pauses = [];
  const response = await generateWithOverloadFallback({
    model: makeModel(async () => {
      primaryCalls += 1;
      throw overload;
    }),
    fallbackModel: makeModel(async ({ prompt }) => {
      fallbackCalls += 1;
      assert.match(prompt, /繁體中文/);
      return { response: { text: () => "備援模型回答" } };
    }),
    history: [],
    prompt: "請用繁體中文回答。",
    pause: async (milliseconds) => pauses.push(milliseconds)
  });

  assert.equal(response.text(), "備援模型回答");
  assert.equal(primaryCalls, 2);
  assert.equal(fallbackCalls, 1);
  assert.deepEqual(pauses, [800]);
});

test("介面提供手動建檔、展覽評分心得與三種 AI 問答入口，不顯示辨識流程", () => {
  const login = renderApp({ view: "login" });
  assert.match(login, /使用 Google 帳戶登入/);

  const home = renderApp({ view: "home", user: { displayName: "測試" }, recentArtworks: [], exhibitions: [] });
  assert.match(home, /手動新增作品/);
  assert.match(home, /新增展覽紀錄/);
  assert.doesNotMatch(home, /開始辨識|AI 圖片辨識/);

  const exhibitionEdit = renderApp({ view: "exhibition-edit", user: {}, draft: { title: "光影展", rating: 4 }, formError: "" });
  assert.match(exhibitionEdit, /參觀心得/);
  assert.match(exhibitionEdit, /value="4" checked/);
  assert.match(exhibitionEdit, /name="review"/);
  const renderedRatingStars = [...exhibitionEdit.matchAll(/<label class="(filled)?"><input type="radio" name="rating"/g)].map((match) => match[1] || "");
  assert.deepEqual(renderedRatingStars, ["filled", "filled", "filled", "filled", ""]);

  const artworkEdit = renderApp({ view: "edit", user: {}, draft: { exhibitionId: "exh-1" }, exhibitions: [{ id: "exh-1", title: "光影展" }], formError: "" });
  assert.match(artworkEdit, /name="exhibitionId"/);
  assert.match(artworkEdit, /value="exh-1"\s+selected>光影展/);
  assert.match(artworkEdit, /自動帶入參觀日期、場館與城市/);
  assert.ok(artworkEdit.indexOf('aria-label="選擇已建立的展覽"') < artworkEdit.indexOf('for="field-visitDate"'));

  const exhibitionDetail = renderApp({ view: "exhibition-detail", user: {}, currentExhibition: { id: "exh-1", title: "光影展" }, allArtworks: [{ id: "art-1", titleZh: "星夜", exhibitionId: "exh-1" }] });
  assert.match(exhibitionDetail, /展覽中的作品/);
  assert.match(exhibitionDetail, /星夜/);
  assert.match(exhibitionDetail, /1 幅作品|>1</);

  const detail = renderApp({ view: "detail", user: {}, currentArtwork: { id: "x", titleZh: "星夜", artistOriginal: "Vincent van Gogh", styles: [] }, assistantMode: "question", assistantMessages: [], assistantQuestion: "", assistantBusy: false, assistantConfigured: false });
  assert.match(detail, /詢問作品/);
  assert.match(detail, /作品背景/);
  assert.match(detail, /畫家背景/);
  assert.match(detail, /assistant-form/);
  assert.match(detail, /尚未啟用.*reCAPTCHA Enterprise/s);
});

test("頁面文字安全跳脫使用者輸入", () => {
  const unsafe = '<script>alert("x")</script>';
  const detail = renderApp({ view: "detail", user: {}, currentArtwork: { id: "x", titleZh: unsafe, styles: [], detailsZh: unsafe }, assistantMode: "question", assistantMessages: [], assistantBusy: false });
  assert.doesNotMatch(detail, /<script>alert/);
  assert.match(detail, /&lt;script&gt;/);
});

test("選取展覽評分時會累積點亮前 N 顆星", async () => {
  const labels = Array.from({ length: 5 }, () => ({
    filled: false,
    classList: { toggle(name, force) { if (name === "filled") this.label.filled = force; } }
  }));
  labels.forEach((label) => { label.classList.label = label; });
  const app = createApp({ querySelectorAll: () => labels });
  await app.handleChange({ target: { value: "4", matches: (selector) => selector === 'input[name="rating"]' } });
  assert.deepEqual(labels.map((label) => label.filled), [true, true, true, true, false]);
  await app.handleChange({ target: { value: "", matches: (selector) => selector === 'input[name="rating"]' } });
  assert.deepEqual(labels.map((label) => label.filled), [false, false, false, false, false]);
});

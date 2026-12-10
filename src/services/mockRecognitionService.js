import { MOCK_CANDIDATES } from "../data/demoArtworks.js";

const wait = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

export async function recognizeArtwork(file, { delay = 950 } = {}) {
  await wait(delay);
  const name = String(file?.name || "").toLocaleLowerCase();
  const match = MOCK_CANDIDATES.find((candidate) => candidate.keywords.some((word) => name.includes(word)));

  if (match) {
    return {
      status: "identified",
      candidates: [match, ...MOCK_CANDIDATES.filter((item) => item.id !== match.id)].slice(0, 3),
      message: "模擬服務依檔名提供候選，請核對作品與來源。"
    };
  }

  return {
    status: "uncertain",
    candidates: MOCK_CANDIDATES.slice(0, 3),
    message: "這是模擬候選，無法由目前檔名判斷作品。請自行選擇或手動輸入。"
  };
}

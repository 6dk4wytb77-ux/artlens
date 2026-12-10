import test from "node:test";
import assert from "node:assert/strict";
import { filterArtworks, normalizeArtworkInput, validateArtwork, validateImageFile } from "../src/domain/artwork.js";
import { DEMO_ARTWORKS } from "../src/data/demoArtworks.js";
import { createArtworkRepository } from "../src/services/localArtworkRepository.js";
import { createMockAuthService } from "../src/services/mockAuthService.js";
import { recognizeArtwork } from "../src/services/mockRecognitionService.js";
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

test("搜尋支援跨作品及參觀欄位部分比對，篩選條件以 AND 組合", () => {
  const results = filterArtworks(DEMO_ARTWORKS, {
    query: "臺北",
    visitMonth: "2026-11",
    period: "1889",
    style: "後印象派"
  });
  assert.deepEqual(results.map((item) => item.id), ["demo-starry-night"]);
  assert.equal(filterArtworks(DEMO_ARTWORKS, { query: "沒有這件作品" }).length, 0);
});

test("表單資料正規化風格欄位並要求作品名稱", () => {
  const form = { get(name) { return ({ titleZh: "  星夜  ", styles: "後印象派, 風景畫，夜景" })[name] || ""; } };
  const artwork = normalizeArtworkInput(form, { recognitionStatus: "manual", sourceStatus: "none" });
  assert.equal(artwork.titleZh, "星夜");
  assert.deepEqual(artwork.styles, ["後印象派", "風景畫", "夜景"]);
  assert.equal(validateArtwork(artwork).valid, true);
  assert.match(validateArtwork({ titleZh: " " }).error, /作品名稱/);
});

test("模擬辨識依檔名回傳候選，未知檔名保持不確定狀態", async () => {
  const known = await recognizeArtwork({ name: "starry-night.jpg" }, { delay: 0 });
  assert.equal(known.status, "identified");
  assert.equal(known.candidates[0].id, "starry-night");
  assert.equal(known.candidates.length, 3);
  const unknown = await recognizeArtwork({ name: "gallery-photo.jpg" }, { delay: 0 });
  assert.equal(unknown.status, "uncertain");
  assert.match(unknown.message, /手動輸入/);
});

test("模擬登入可登入及登出，且不連接 Google", async () => {
  const storage = new MemoryStorage();
  const auth = createMockAuthService(storage);
  assert.equal(auth.getCurrentUser(), null);
  const user = await auth.signInWithGoogle();
  assert.equal(user.uid, "demo-user");
  assert.equal(auth.getCurrentUser().email, "artlover@example.test");
  await auth.signOut();
  assert.equal(auth.getCurrentUser(), null);
});

test("模擬收藏資料只屬於擁有者，支援新增、取得、修改及刪除圖片", async () => {
  const storage = new MemoryStorage();
  const imageStore = makeImageStore();
  const repository = createArtworkRepository({ storage, imageStore });
  const before = await repository.list("test-user");
  assert.equal(before.length, 0);

  const image = new Blob(["mock-image"], { type: "image/jpeg" });
  const saved = await repository.save("test-user", {
    titleZh: "測試作品", titleOriginal: "Test artwork", styles: ["測試"], sources: [],
    recognitionStatus: "manual", sourceStatus: "none"
  }, image);
  assert.equal(saved.ownerUid, "test-user");
  assert.equal(saved.imagePath, `users/test-user/artworks/${saved.id}/original`);
  assert.equal((await repository.list("test-user")).length, 1);
  assert.equal((await repository.list("another-user")).length, 0);
  assert.equal(await repository.getImage(saved.imageKey), image);

  const updated = await repository.save("test-user", { ...saved, titleZh: "修改後作品" });
  assert.equal((await repository.get("test-user", saved.id)).titleZh, "修改後作品");
  assert.equal(updated.id, saved.id);
  assert.equal(await repository.remove("test-user", saved.id), true);
  assert.equal(await repository.get("test-user", saved.id), null);
  assert.equal(await repository.getImage(saved.imageKey), null);
});

test("刪除其他使用者的收藏不會移除該筆資料", async () => {
  const repository = createArtworkRepository({ storage: new MemoryStorage(), imageStore: makeImageStore() });
  const item = await repository.save("owner-a", { titleZh: "私人作品", styles: [], sources: [] });
  assert.equal(await repository.remove("owner-b", item.id), false);
  assert.equal((await repository.get("owner-a", item.id)).titleZh, "私人作品");
});

test("頁面模板包含必要導覽與收藏控制，並安全轉義作品文字", () => {
  const login = renderApp({ view: "login" });
  assert.match(login, /使用 Google 帳戶登入/);
  assert.doesNotMatch(login, /Firebase Web SDK/);

  const unsafeArtwork = { ...DEMO_ARTWORKS[0], id: "unsafe", titleZh: '<script>alert("x")</script>' };
  const collection = renderApp({
    view: "collection", user: { displayName: "測試" }, allArtworks: [unsafeArtwork],
    filteredArtworks: [unsafeArtwork], filters: { query: "", visitMonth: "", period: "", style: "" }, toast: null
  });
  assert.match(collection, /搜尋作品名稱、藝術家或地點/);
  assert.match(collection, /<script&gt;|&lt;script&gt;/);
  assert.doesNotMatch(collection, /<script>alert/);
  assert.match(collection, /參觀月份/);
  assert.match(collection, /依風格篩選/);
});

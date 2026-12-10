import { DEMO_ARTWORKS } from "../data/demoArtworks.js";
import { createIndexedDbImageStore } from "./indexedDbImageStore.js";

const RECORDS_KEY = "artlens.mock.artworks.v1";
const clone = (value) => JSON.parse(JSON.stringify(value));

export function createArtworkRepository({ storage = globalThis.localStorage, imageStore = createIndexedDbImageStore() } = {}) {
  function readRecords() {
    const raw = storage?.getItem(RECORDS_KEY);
    if (raw) {
      try { return JSON.parse(raw); } catch { storage?.removeItem(RECORDS_KEY); }
    }
    const seed = clone(DEMO_ARTWORKS);
    storage?.setItem(RECORDS_KEY, JSON.stringify(seed));
    return seed;
  }

  function writeRecords(records) {
    if (!storage) throw new Error("瀏覽器儲存功能目前無法使用。");
    storage.setItem(RECORDS_KEY, JSON.stringify(records));
  }

  return {
    async list(ownerUid) {
      return clone(readRecords().filter((item) => item.ownerUid === ownerUid));
    },
    async get(ownerUid, id) {
      const item = readRecords().find((record) => record.ownerUid === ownerUid && record.id === id);
      return item ? clone(item) : null;
    },
    async save(ownerUid, artwork, imageBlob = null) {
      const records = readRecords();
      const id = artwork.id || `art-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;
      let imageKey = artwork.imageKey || "";
      if (imageBlob) {
        imageKey = id;
        await imageStore.save(imageKey, imageBlob);
      }
      const timestamp = new Date().toISOString();
      const next = {
        ...artwork,
        id,
        ownerUid,
        imageKey,
        imagePath: artwork.imagePath || (imageKey ? `users/${ownerUid}/artworks/${id}/original` : ""),
        createdAt: artwork.createdAt || timestamp,
        updatedAt: timestamp,
        isDemo: false
      };
      const index = records.findIndex((record) => record.id === id && record.ownerUid === ownerUid);
      if (index >= 0) records[index] = next;
      else records.unshift(next);
      try {
        writeRecords(records);
      } catch (error) {
        if (imageBlob && imageKey) await imageStore.remove(imageKey).catch(() => {});
        throw error;
      }
      return clone(next);
    },
    async remove(ownerUid, id) {
      const records = readRecords();
      const item = records.find((record) => record.id === id && record.ownerUid === ownerUid);
      if (!item) return false;
      if (item.imageKey) await imageStore.remove(item.imageKey);
      writeRecords(records.filter((record) => !(record.id === id && record.ownerUid === ownerUid)));
      return true;
    },
    async getImage(key) { return key ? imageStore.get(key) : null; }
  };
}

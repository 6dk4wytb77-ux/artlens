import { createIndexedDbImageStore } from "./indexedDbImageStore.js";

const RECORDS_KEY = "artlens.mock.exhibitions.v1";
const clone = (value) => JSON.parse(JSON.stringify(value));

export function createExhibitionRepository({ storage = globalThis.localStorage, imageStore = createIndexedDbImageStore() } = {}) {
  function readRecords() {
    try {
      const records = storage?.getItem(RECORDS_KEY);
      return records ? JSON.parse(records) : [];
    } catch {
      return [];
    }
  }

  function writeRecords(records) {
    if (!storage) throw new Error("瀏覽器儲存功能目前無法使用。");
    storage.setItem(RECORDS_KEY, JSON.stringify(records));
  }

  return {
    async list(ownerUid) {
      return clone(readRecords().filter((item) => item.ownerUid === ownerUid)
        .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))));
    },
    async get(ownerUid, id) {
      const item = readRecords().find((record) => record.ownerUid === ownerUid && record.id === id);
      return item ? clone(item) : null;
    },
    async save(ownerUid, exhibition, photoBlobs = []) {
      const records = readRecords();
      const id = exhibition.id || `exh-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;
      const previous = records.find((record) => record.id === id && record.ownerUid === ownerUid);
      const photos = (exhibition.photos || [])
        .filter((photo) => photo?.id && photo?.imageKey)
        .map(({ id: photoId, imageKey }) => ({ id: photoId, imageKey }));
      const addedPhotos = [];
      try {
        for (const blob of photoBlobs) {
          const photoId = `photo-${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${addedPhotos.length}`}`;
          const imageKey = `${ownerUid}-${id}-${photoId}`;
          await imageStore.save(imageKey, blob);
          addedPhotos.push({ id: photoId, imageKey });
        }
      } catch (error) {
        await Promise.all(addedPhotos.map((photo) => imageStore.remove(photo.imageKey).catch(() => {})));
        throw error;
      }
      const timestamp = new Date().toISOString();
      const next = {
        ...exhibition,
        id,
        ownerUid,
        photos: [...photos, ...addedPhotos],
        createdAt: exhibition.createdAt || timestamp,
        updatedAt: timestamp
      };
      const index = records.findIndex((record) => record.id === id && record.ownerUid === ownerUid);
      if (index >= 0) records[index] = next;
      else records.unshift(next);
      try {
        writeRecords(records);
      } catch (error) {
        await Promise.all(addedPhotos.map((photo) => imageStore.remove(photo.imageKey).catch(() => {})));
        throw error;
      }
      const retainedKeys = new Set(next.photos.map((photo) => photo.imageKey));
      await Promise.all((previous?.photos || [])
        .filter((photo) => photo.imageKey && !retainedKeys.has(photo.imageKey))
        .map((photo) => imageStore.remove(photo.imageKey).catch(() => {})));
      return clone(next);
    },
    async remove(ownerUid, id) {
      const records = readRecords();
      const item = records.find((record) => record.ownerUid === ownerUid && record.id === id);
      if (!item) return false;
      writeRecords(records.filter((record) => !(record.ownerUid === ownerUid && record.id === id)));
      await Promise.all((item.photos || []).filter((photo) => photo.imageKey)
        .map((photo) => imageStore.remove(photo.imageKey).catch(() => {})));
      return true;
    },
    async getImage(key) { return key ? imageStore.get(key) : null; }
  };
}

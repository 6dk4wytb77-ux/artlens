const RECORDS_KEY = "artlens.mock.planned-exhibitions.v1";
const clone = (value) => JSON.parse(JSON.stringify(value));

export function createPlannedExhibitionRepository({ storage = globalThis.localStorage } = {}) {
  function readRecords() {
    try { return JSON.parse(storage?.getItem(RECORDS_KEY) || "[]"); } catch { return []; }
  }

  function writeRecords(records) {
    if (!storage) throw new Error("瀏覽器儲存功能目前無法使用。");
    storage.setItem(RECORDS_KEY, JSON.stringify(records));
  }

  return {
    async list(ownerUid) {
      return clone(readRecords().filter((item) => item.ownerUid === ownerUid)
        .sort((a, b) => String(a.targetDate || "9999-99-99").localeCompare(String(b.targetDate || "9999-99-99"))));
    },
    async get(ownerUid, id) {
      const item = readRecords().find((record) => record.ownerUid === ownerUid && record.id === id);
      return item ? clone(item) : null;
    },
    async save(ownerUid, plan) {
      const records = readRecords();
      const id = plan.id || `plan-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;
      const timestamp = new Date().toISOString();
      const next = { ...plan, id, ownerUid, createdAt: plan.createdAt || timestamp, updatedAt: timestamp };
      const index = records.findIndex((record) => record.ownerUid === ownerUid && record.id === id);
      if (index >= 0) records[index] = next;
      else records.unshift(next);
      writeRecords(records);
      return clone(next);
    },
    async remove(ownerUid, id) {
      const records = readRecords();
      const exists = records.some((record) => record.ownerUid === ownerUid && record.id === id);
      if (!exists) return false;
      writeRecords(records.filter((record) => !(record.ownerUid === ownerUid && record.id === id)));
      return true;
    }
  };
}

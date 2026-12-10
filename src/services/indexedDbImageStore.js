const DB_NAME = "artlens-mock-data";
const STORE_NAME = "images";
const DB_VERSION = 1;

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("此瀏覽器不支援本機圖片儲存。"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("無法開啟本機圖片儲存。"));
  });
}

export function createIndexedDbImageStore() {
  async function transact(mode, operation) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const store = transaction.objectStore(STORE_NAME);
      const request = operation(store);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("本機圖片操作失敗。"));
      transaction.oncomplete = () => database.close();
      transaction.onerror = () => reject(transaction.error || new Error("本機圖片操作失敗。"));
    });
  }
  return {
    save(key, blob) { return transact("readwrite", (store) => store.put(blob, key)); },
    get(key) { return transact("readonly", (store) => store.get(key)); },
    remove(key) { return transact("readwrite", (store) => store.delete(key)); }
  };
}

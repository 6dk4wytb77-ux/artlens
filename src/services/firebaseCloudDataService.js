import { connectFirebase } from "../firebase/firebaseClient.js";
import { FIRESTORE_DATABASE_ID } from "../firebase/firebaseConfig.js";

const FIREBASE_SDK_VERSION = "13.5.0";
const MIGRATION_KEY_PREFIX = "artlens.firestore-migration.v1.";
const ARTWORK_FIELDS = [
  "titleZh", "titleOriginal", "artistZh", "artistOriginal", "creationPeriod", "medium",
  "styles", "customTags", "collectionIds", "summaryZh", "detailsZh", "visitDate", "venue",
  "location", "exhibitionId", "exhibition", "notes"
];
const EXHIBITION_FIELDS = ["title", "venue", "location", "visitDate", "description", "rating", "review"];
const PLAN_FIELDS = ["title", "venue", "location", "targetDate", "url", "notes", "completed"];
const safeString = (value, max = 5000) => String(value ?? "").slice(0, max);
const stringList = (value, maxItems = 20, maxLength = 100) => Array.isArray(value)
  ? value.slice(0, maxItems).map((item) => safeString(item, maxLength)).filter(Boolean)
  : [];
const makeId = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;
const isSafeId = (id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id);

function timestampDate(value) {
  if (value && typeof value.toDate === "function") return value.toDate();
  const date = value instanceof Date ? value : new Date(value || Date.now());
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function toIso(value) {
  return timestampDate(value).toISOString();
}

function cleanArtwork(uid, artwork) {
  const item = {};
  for (const field of ARTWORK_FIELDS) {
    if (["styles", "customTags", "collectionIds"].includes(field)) {
      item[field] = stringList(artwork[field], 20, 100);
    } else {
      item[field] = safeString(artwork[field], field === "detailsZh" ? 20000 : 1000);
    }
  }
  return {
    ...item,
    id: artwork.id,
    ownerUid: uid,
    // Photos remain in the browser's IndexedDB; Firestore only stores their text records.
    imageKey: "",
    imagePath: "",
    createdAt: timestampDate(artwork.createdAt)
  };
}

function cleanExhibition(uid, exhibition) {
  const item = {};
  for (const field of EXHIBITION_FIELDS) {
    if (field === "rating") item.rating = exhibition.rating == null ? null : Number(exhibition.rating);
    else item[field] = safeString(exhibition[field], field === "review" || field === "description" ? 5000 : 1000);
  }
  return {
    ...item,
    id: exhibition.id,
    ownerUid: uid,
    // Exhibition photos remain in the browser's IndexedDB.
    photos: [],
    createdAt: timestampDate(exhibition.createdAt)
  };
}

function cleanCollection(uid, collection) {
  return {
    id: collection.id,
    ownerUid: uid,
    title: safeString(collection.title, 120),
    description: safeString(collection.description, 1000),
    color: safeString(collection.color || "#8b9e8e", 20),
    createdAt: timestampDate(collection.createdAt)
  };
}

function cleanPlan(uid, plan) {
  const item = {};
  for (const field of PLAN_FIELDS) {
    if (field === "completed") item.completed = Boolean(plan.completed);
    else item[field] = safeString(plan[field], field === "notes" ? 5000 : field === "url" ? 2000 : field === "targetDate" ? 10 : 1000);
  }
  return { ...item, id: plan.id, ownerUid: uid, createdAt: timestampDate(plan.createdAt) };
}

function asRecord(snapshot) {
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  return { ...data, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) };
}

export function createFirebaseCloudDataService() {
  let bundlePromise;

  async function getBundle() {
    if (!bundlePromise) {
      bundlePromise = Promise.all([
        connectFirebase(),
        import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`),
        import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore-pipelines.js`).catch(() => null)
      ]).then(([app, firestore, pipelines]) => ({
        db: firestore.getFirestore(app, FIRESTORE_DATABASE_ID),
        firestore,
        pipelines
      })).catch((error) => {
        bundlePromise = null;
        throw error;
      });
    }
    return bundlePromise;
  }

  function createRepositories(bundle, localRepositories) {
    const { db, firestore, pipelines } = bundle;
    const { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp } = firestore;
    const collectionPath = (uid, name) => collection(db, `users/${uid}/${name}`);
    const documentRef = (uid, name, id) => doc(db, `users/${uid}/${name}/${id}`);

    function normalizeListRecord(data, id) {
      return { ...data, id: data.id || id, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) };
    }

    async function listCloud(uid, name, orderField, descending = false) {
      try {
        const order = descending
          ? pipelines.field(orderField).descending()
          : pipelines.field(orderField).ascending();
        const snapshot = await pipelines.execute(db.pipeline().collection(`users/${uid}/${name}`).sort(order));
        const results = Array.isArray(snapshot) ? snapshot : snapshot.results;
        return results.map((item) => normalizeListRecord(item.data(), item.id));
      } catch (pipelineError) {
        // Keep data access working in browsers/projects where Enterprise pipelines are unavailable.
        try {
          const snapshot = await getDocs(collectionPath(uid, name));
          const records = snapshot.docs.map((item) => normalizeListRecord(item.data(), item.id));
          records.sort((left, right) => {
            let a = String(left[orderField] || "");
            let b = String(right[orderField] || "");
            if (orderField === "targetDate") {
              a ||= "9999-99-99";
              b ||= "9999-99-99";
            }
            const compared = a.localeCompare(b, orderField === "title" ? "zh-Hant" : "en");
            return (descending ? -compared : compared) || String(left.id).localeCompare(String(right.id));
          });
          return records;
        } catch (fallbackError) {
          throw fallbackError || pipelineError;
        }
      }
    }

    async function getCloud(uid, name, id) {
      if (!isSafeId(id)) return null;
      return asRecord(await getDoc(documentRef(uid, name, id)));
    }

    async function writeCloud(uid, name, id, data, previous) {
      if (!isSafeId(id)) throw new Error("資料識別碼格式錯誤，請重新整理後再試。");
      const record = {
        ...data,
        id,
        ownerUid: uid,
        createdAt: previous?.createdAt || Timestamp.fromDate(timestampDate(data.createdAt)),
        updatedAt: serverTimestamp()
      };
      await setDoc(documentRef(uid, name, id), record);
      return { ...record, createdAt: toIso(record.createdAt), updatedAt: new Date().toISOString() };
    }

    async function localArtworkFor(uid, id) {
      return localRepositories.artworkRepository.get(uid, id);
    }

    async function mergeArtwork(uid, record) {
      if (!record) return null;
      const local = await localArtworkFor(uid, record.id);
      return { ...record, imageKey: local?.imageKey || "", imagePath: "", imageUrl: local?.imageUrl || "" };
    }

    async function mergeExhibition(uid, record) {
      if (!record) return null;
      const local = await localRepositories.exhibitionRepository.get(uid, record.id);
      return { ...record, photos: local?.photos || [] };
    }

    const artworks = {
      async list(uid) {
        const records = await listCloud(uid, "artworks", "createdAt", true);
        const merged = await Promise.all(records.map((item) => mergeArtwork(uid, item)));
        return merged;
      },
      async get(uid, id) { return mergeArtwork(uid, await getCloud(uid, "artworks", id)); },
      async save(uid, artwork, imageBlob = null) {
        const id = artwork.id || makeId("art");
        if (!isSafeId(id)) throw new Error("作品識別碼格式錯誤。");
        const local = await localRepositories.artworkRepository.save(uid, { ...artwork, id }, imageBlob);
        const reference = documentRef(uid, "artworks", id);
        const oldSnapshot = await getDoc(reference);
        const previous = oldSnapshot.exists() ? oldSnapshot.data() : null;
        const saved = await writeCloud(uid, "artworks", id, cleanArtwork(uid, local), previous);
        return { ...saved, imageKey: local.imageKey || "", imagePath: "", imageUrl: local.imageUrl || "" };
      },
      async remove(uid, id) {
        const reference = documentRef(uid, "artworks", id);
        const snapshot = await getDoc(reference);
        if (!snapshot.exists()) return false;
        await deleteDoc(reference);
        await localRepositories.artworkRepository.remove(uid, id);
        return true;
      },
      getImage(key) { return localRepositories.artworkRepository.getImage(key); }
    };

    const exhibitions = {
      async list(uid) {
        const records = await listCloud(uid, "exhibitions", "updatedAt", true);
        const merged = await Promise.all(records.map((item) => mergeExhibition(uid, item)));
        return merged;
      },
      async get(uid, id) { return mergeExhibition(uid, await getCloud(uid, "exhibitions", id)); },
      async save(uid, exhibition, photoBlobs = []) {
        const id = exhibition.id || makeId("exh");
        if (!isSafeId(id)) throw new Error("展覽識別碼格式錯誤。");
        const local = await localRepositories.exhibitionRepository.save(uid, { ...exhibition, id }, photoBlobs);
        const reference = documentRef(uid, "exhibitions", id);
        const oldSnapshot = await getDoc(reference);
        const previous = oldSnapshot.exists() ? oldSnapshot.data() : null;
        const saved = await writeCloud(uid, "exhibitions", id, cleanExhibition(uid, local), previous);
        return { ...saved, photos: local.photos || [] };
      },
      async remove(uid, id) {
        const reference = documentRef(uid, "exhibitions", id);
        const snapshot = await getDoc(reference);
        if (!snapshot.exists()) return false;
        await deleteDoc(reference);
        await localRepositories.exhibitionRepository.remove(uid, id);
        return true;
      },
      getImage(key) { return localRepositories.exhibitionRepository.getImage(key); }
    };

    const collections = {
      list(uid) { return listCloud(uid, "collections", "title"); },
      get(uid, id) { return getCloud(uid, "collections", id); },
      async save(uid, item) {
        const id = item.id || makeId("theme");
        const reference = documentRef(uid, "collections", id);
        const snapshot = await getDoc(reference);
        const previous = snapshot.exists() ? snapshot.data() : null;
        return writeCloud(uid, "collections", id, cleanCollection(uid, { ...item, id }), previous);
      },
      async remove(uid, id) {
        const reference = documentRef(uid, "collections", id);
        const snapshot = await getDoc(reference);
        if (!snapshot.exists()) return false;
        await deleteDoc(reference);
        return true;
      }
    };

    const plannedExhibitions = {
      list(uid) {
        return listCloud(uid, "plannedExhibitions", "targetDate");
      },
      get(uid, id) { return getCloud(uid, "plannedExhibitions", id); },
      async save(uid, item) {
        const id = item.id || makeId("plan");
        const reference = documentRef(uid, "plannedExhibitions", id);
        const snapshot = await getDoc(reference);
        const previous = snapshot.exists() ? snapshot.data() : null;
        return writeCloud(uid, "plannedExhibitions", id, cleanPlan(uid, { ...item, id }), previous);
      },
      async remove(uid, id) {
        const reference = documentRef(uid, "plannedExhibitions", id);
        const snapshot = await getDoc(reference);
        if (!snapshot.exists()) return false;
        await deleteDoc(reference);
        return true;
      }
    };

    return { artworks, exhibitions, collections, plannedExhibitions };
  }

  return {
    async connect(localRepositories) {
      return createRepositories(await getBundle(), localRepositories);
    },

    async migrate(uid, localRepositories, cloudRepositories) {
      const marker = `${MIGRATION_KEY_PREFIX}${uid}`;
      try {
        if (globalThis.localStorage?.getItem(marker) === "done") return { imported: 0 };
      } catch { /* Migration remains idempotent if browser storage is unavailable. */ }

      let imported = 0;
      const remote = {
        artworks: new Set((await cloudRepositories.artworks.list(uid)).map((item) => item.id)),
        exhibitions: new Set((await cloudRepositories.exhibitions.list(uid)).map((item) => item.id)),
        collections: new Set((await cloudRepositories.collections.list(uid)).map((item) => item.id)),
        plannedExhibitions: new Set((await cloudRepositories.plannedExhibitions.list(uid)).map((item) => item.id))
      };

      for (const item of await localRepositories.artworkRepository.list(uid)) {
        if (item.isDemo || remote.artworks.has(item.id)) continue;
        await cloudRepositories.artworks.save(uid, item);
        imported += 1;
      }
      for (const item of await localRepositories.exhibitionRepository.list(uid)) {
        if (remote.exhibitions.has(item.id)) continue;
        await cloudRepositories.exhibitions.save(uid, item);
        imported += 1;
      }
      for (const item of await localRepositories.collectionRepository.list(uid)) {
        if (remote.collections.has(item.id)) continue;
        await cloudRepositories.collections.save(uid, item);
        imported += 1;
      }
      for (const item of await localRepositories.plannedExhibitionRepository.list(uid)) {
        if (remote.plannedExhibitions.has(item.id)) continue;
        await cloudRepositories.plannedExhibitions.save(uid, item);
        imported += 1;
      }

      try { globalThis.localStorage?.setItem(marker, "done"); }
      catch { /* Remote ID checks still prevent duplicate imports. */ }
      return { imported };
    }
  };
}

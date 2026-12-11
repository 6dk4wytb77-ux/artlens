export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateImageFile(file, maxBytes = MAX_IMAGE_BYTES) {
  if (!file) return { valid: false, error: "請先選擇一張作品圖片。" };
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    return { valid: false, error: "目前只接受 JPG、PNG 或 WebP 圖片。" };
  }
  if (file.size > maxBytes) {
    return { valid: false, error: "圖片大小不可超過 10 MB，請選擇較小的圖片。" };
  }
  if (file.size === 0) return { valid: false, error: "這個圖片檔案是空的，請重新選擇。" };
  return { valid: true, error: "" };
}

const SEARCH_FIELDS = [
  "titleZh", "titleOriginal", "artistZh", "artistOriginal", "creationPeriod",
  "medium", "summaryZh", "detailsZh", "venue", "location", "exhibition", "notes"
];

export function filterArtworks(artworks, filters = {}) {
  const query = (filters.query || "").trim().toLocaleLowerCase();
  const visitMonth = filters.visitMonth || "";
  const period = (filters.period || "").trim().toLocaleLowerCase();
  const style = (filters.style || "").trim().toLocaleLowerCase();

  return artworks.filter((artwork) => {
    const queryMatch = !query || SEARCH_FIELDS.some((field) =>
      String(artwork[field] || "").toLocaleLowerCase().includes(query)
    ) || (artwork.styles || []).some((item) => item.toLocaleLowerCase().includes(query)) ||
      (artwork.customTags || []).some((item) => item.toLocaleLowerCase().includes(query));
    const monthMatch = !visitMonth || String(artwork.visitDate || "").startsWith(visitMonth);
    const periodMatch = !period || String(artwork.creationPeriod || "").toLocaleLowerCase().includes(period);
    const styleMatch = !style || (artwork.styles || []).some((item) => item.toLocaleLowerCase() === style);
    return queryMatch && monthMatch && periodMatch && styleMatch;
  }).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export function normalizeArtworkInput(formData, existing = {}) {
  const get = (name) => String(formData.get(name) || "").trim();
  return {
    ...existing,
    titleZh: get("titleZh"),
    titleOriginal: get("titleOriginal"),
    artistZh: get("artistZh"),
    artistOriginal: get("artistOriginal"),
    creationPeriod: get("creationPeriod"),
    medium: get("medium"),
    styles: get("styles").split(/[，,]/).map((item) => item.trim()).filter(Boolean),
    customTags: get("customTags").split(/[，,]/).map((item) => item.trim()).filter(Boolean),
    collectionIds: typeof formData.getAll === "function"
      ? formData.getAll("collectionIds").map((item) => String(item).trim()).filter(Boolean)
      : (existing.collectionIds || []),
    summaryZh: get("summaryZh"),
    detailsZh: get("detailsZh"),
    visitDate: get("visitDate"),
    venue: get("venue"),
    location: get("location"),
    exhibitionId: get("exhibitionId"),
    exhibition: "",
    notes: get("notes")
  };
}

export function validateArtwork(artwork) {
  if (!artwork.titleZh?.trim()) return { valid: false, error: "請填寫作品名稱。" };
  return { valid: true, error: "" };
}

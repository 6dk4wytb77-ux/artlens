export function normalizeExhibitionInput(formData, existing = {}) {
  const get = (name) => String(formData.get(name) || "").trim();
  const ratingValue = get("rating");
  const current = { ...existing };
  delete current.startDate;
  delete current.endDate;
  return {
    ...current,
    title: get("title"),
    venue: get("venue"),
    location: get("location"),
    visitDate: get("visitDate"),
    description: get("description"),
    rating: ratingValue ? Number(ratingValue) : null,
    review: get("review")
  };
}

export function validateExhibition(exhibition) {
  if (!exhibition.title?.trim()) return { valid: false, error: "請填寫展覽名稱。" };
  if (exhibition.rating !== null && exhibition.rating !== undefined &&
      (!Number.isInteger(Number(exhibition.rating)) || Number(exhibition.rating) < 1 || Number(exhibition.rating) > 5)) {
    return { valid: false, error: "評分請選擇 1 至 5 顆星。" };
  }
  if (String(exhibition.review || "").length > 5000) {
    return { valid: false, error: "心得不可超過 5,000 個字元。" };
  }
  return { valid: true, error: "" };
}

export function getArtworkExhibitionId(artwork, exhibitions = []) {
  if (artwork?.exhibitionId) {
    return exhibitions.some((item) => item.id === artwork.exhibitionId) ? artwork.exhibitionId : "";
  }
  const legacyName = String(artwork?.exhibition || "").trim().toLocaleLowerCase();
  if (!legacyName) return "";
  return exhibitions.find((item) => String(item.title || "").trim().toLocaleLowerCase() === legacyName)?.id || "";
}

export function belongsToExhibition(artwork, exhibition) {
  if (!artwork || !exhibition) return false;
  if (artwork.exhibitionId) return artwork.exhibitionId === exhibition.id;
  return String(artwork.exhibition || "").trim().toLocaleLowerCase() === String(exhibition.title || "").trim().toLocaleLowerCase();
}

export function artworkVisitDetailsFromExhibition(exhibition = {}) {
  return {
    visitDate: exhibition.visitDate || "",
    venue: exhibition.venue || "",
    location: exhibition.location || ""
  };
}

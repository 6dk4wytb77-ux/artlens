import { filterArtworks, normalizeArtworkInput, validateArtwork, validateImageFile } from "./domain/artwork.js";
import { artworkVisitDetailsFromExhibition, belongsToExhibition, normalizeExhibitionInput, validateExhibition } from "./domain/exhibition.js";
import { createArtworkRepository } from "./services/localArtworkRepository.js";
import { createExhibitionRepository } from "./services/localExhibitionRepository.js";
import { createCollectionRepository } from "./services/localCollectionRepository.js";
import { createPlannedExhibitionRepository } from "./services/localPlannedExhibitionRepository.js";
import { createFirebaseCloudDataService } from "./services/firebaseCloudDataService.js";
import { createFirebaseAuthService, getGoogleAuthErrorMessage } from "./services/firebaseAuthService.js";
import { askArtworkAssistant, isArtworkAssistantConfigured } from "./services/firebaseArtworkAssistant.js";
import { renderApp, renderCollectionResults } from "./ui/templates.js";

const emptyFilters = () => ({ query: "", visitMonth: "", period: "", style: "" });
const MAX_EXHIBITION_PHOTOS = 20;
const assistantDefaultPrompt = (mode) => ({
  artworkBackground: "請介紹這件作品的創作背景、時代脈絡與主題。",
  artistBackground: "請介紹這位畫家的生平、創作特色與藝術史位置。"
}[mode] || "");

export class ArtLensApp {
  constructor(root, {
    authService = createFirebaseAuthService(),
    artworkRepository = createArtworkRepository(),
    exhibitionRepository = createExhibitionRepository(),
    collectionRepository = createCollectionRepository(),
    plannedExhibitionRepository = createPlannedExhibitionRepository(),
    cloudDataService = createFirebaseCloudDataService(),
    assistant = askArtworkAssistant
  } = {}) {
    this.root = root;
    this.authService = authService;
    this.artworkRepository = artworkRepository;
    this.exhibitionRepository = exhibitionRepository;
    this.collectionRepository = collectionRepository;
    this.plannedExhibitionRepository = plannedExhibitionRepository;
    this.localRepositories = { artworkRepository, exhibitionRepository, collectionRepository, plannedExhibitionRepository };
    this.cloudDataService = cloudDataService;
    this.assistant = assistant;
    this.state = {
      user: null,
      view: "login",
      loginBusy: false,
      loginError: "",
      firebaseStatus: null,
      cloudSyncError: "",
      cloudSyncState: "local",
      allArtworks: [],
      recentArtworks: [],
      filteredArtworks: [],
      exhibitions: [],
      collections: [],
      plannedExhibitions: [],
      currentCollection: null,
      themeDraft: null,
      themeReturnView: "themes",
      resumeArtworkForTheme: null,
      planDraft: null,
      mapExhibitionId: "",
      recapYear: "all",
      filters: emptyFilters(),
      selectedFile: null,
      selectedPreviewUrl: "",
      selectedExhibitionFiles: [],
      exhibitionPhotoUrls: [],
      draft: null,
      currentArtwork: null,
      currentExhibition: null,
      returnView: "home",
      exhibitionReturnView: "exhibitions",
      resumeArtworkDraft: null,
      detailImageUrl: "",
      detailImageObjectUrl: "",
      artworkImageUrls: [],
      assistantMode: "question",
      assistantConfigured: isArtworkAssistantConfigured(),
      assistantQuestion: "",
      assistantMessages: [],
      assistantBusy: false,
      artworkLookupQuestion: "",
      artworkLookupAnswer: "",
      artworkLookupError: "",
      artworkLookupNotice: "",
      artworkLookupBusy: false,
      formError: "",
      saving: false,
      confirmDeleteArtwork: false,
      confirmDeleteExhibition: false,
      toast: null
    };
    this.toastTimer = null;
  }

  async start() {
    try {
      this.state.user = await this.authService.getCurrentUser();
    } catch {
      this.state.loginError = "無法初始化 Firebase Authentication。請確認網路連線後重新載入。";
    }
    if (this.state.user) {
      this.state.view = "home";
      await this.activateCloudSync(this.state.user);
    }
    this.root.addEventListener("click", (event) => this.handleClick(event));
    this.root.addEventListener("change", (event) => this.handleChange(event));
    this.root.addEventListener("input", (event) => this.handleInput(event));
    this.root.addEventListener("compositionend", (event) => this.handleCompositionEnd(event));
    this.root.addEventListener("submit", (event) => this.handleSubmit(event));
    if (typeof this.authService.onAuthStateChanged === "function") {
      try {
        this.authUnsubscribe = await this.authService.onAuthStateChanged(
          (user) => { void this.syncAuthUser(user); },
          () => {
            this.state.loginError = "登入狀態同步失敗，請重新載入頁面。";
            this.render();
          }
        );
      } catch {
        if (!this.state.loginError) this.state.loginError = "無法連線至 Firebase Authentication。請確認網路連線後重新載入。";
      }
    }
    this.render();
  }

  async syncAuthUser(user) {
    if ((user?.uid || null) === (this.state.user?.uid || null)) return;
    this.clearPendingExhibitionFiles();
    this.revokeExhibitionPhotoUrls();
    this.state.user = user || null;
    this.state.loginError = "";
    if (user) {
      this.state.view = "home";
      await this.activateCloudSync(user);
    } else {
      this.clearPendingImage();
      this.clearPendingExhibitionFiles();
      this.revokeExhibitionPhotoUrls();
      this.revokeDetailImage();
      this.state.view = "login";
      this.state.allArtworks = [];
      this.state.recentArtworks = [];
      this.state.filteredArtworks = [];
      this.state.exhibitions = [];
      this.state.collections = [];
      this.state.plannedExhibitions = [];
      this.state.assistantMessages = [];
      this.state.cloudSyncState = "local";
      this.state.cloudSyncError = "";
    }
    this.render();
  }

  async activateCloudSync(user) {
    if (this.cloudActivationPromise && this.cloudActivationUid === user.uid) return this.cloudActivationPromise;
    this.cloudActivationUid = user.uid;
    this.cloudActivationPromise = this.performCloudSync(user).finally(() => {
      if (this.cloudActivationUid === user.uid) {
        this.cloudActivationPromise = null;
        this.cloudActivationUid = "";
      }
    });
    return this.cloudActivationPromise;
  }

  async performCloudSync(user) {
    this.state.cloudSyncState = "syncing";
    this.state.cloudSyncError = "";
    let importedCount = 0;
    this.render();
    try {
      const cloudRepositories = await this.cloudDataService.connect(this.localRepositories);
      this.artworkRepository = cloudRepositories.artworks;
      this.exhibitionRepository = cloudRepositories.exhibitions;
      this.collectionRepository = cloudRepositories.collections;
      this.plannedExhibitionRepository = cloudRepositories.plannedExhibitions;
      const migration = await this.cloudDataService.migrate(user.uid, this.localRepositories, cloudRepositories);
      importedCount = migration.imported;
      this.state.cloudSyncState = "synced";
      this.state.cloudSyncError = "";
      await this.refreshWorkspace();
    } catch (error) {
      this.state.cloudSyncState = "error";
      this.state.cloudSyncError = error?.message || "無法連線 Firestore。請確認網路與 Firebase 設定後重試。";
    }
    this.render();
    if (importedCount) this.flash(`已將 ${importedCount} 筆本機紀錄同步至雲端。`, "success");
  }

  render() {
    this.root.innerHTML = renderApp(this.state);
  }

  setFirebaseStatus(status) {
    this.state.firebaseStatus = status;
    if (this.state.view !== "login") this.render();
  }

  async refreshWorkspace() {
    await Promise.all([this.refreshArtworks(), this.refreshExhibitions(), this.refreshCollections(), this.refreshPlannedExhibitions()]);
  }

  async refreshArtworks() {
    if (!this.state.user) return;
    for (const url of this.state.artworkImageUrls) URL.revokeObjectURL(url);
    this.state.artworkImageUrls = [];
    this.state.allArtworks = await this.artworkRepository.list(this.state.user.uid);
    await Promise.all(this.state.allArtworks.map(async (item) => {
      if (!item.imageKey) return;
      try {
        const blob = await this.artworkRepository.getImage(item.imageKey);
        if (blob) {
          item.displayImageUrl = URL.createObjectURL(blob);
          this.state.artworkImageUrls.push(item.displayImageUrl);
        }
      } catch {
        item.displayImageUrl = "";
      }
    }));
    this.state.recentArtworks = [...this.state.allArtworks]
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
      .slice(0, 3);
    this.applyFilters();
  }

  async refreshExhibitions() {
    if (!this.state.user) return;
    this.state.exhibitions = await this.exhibitionRepository.list(this.state.user.uid);
  }

  async refreshCollections() {
    if (!this.state.user) return;
    this.state.collections = await this.collectionRepository.list(this.state.user.uid);
  }

  async refreshPlannedExhibitions() {
    if (!this.state.user) return;
    this.state.plannedExhibitions = await this.plannedExhibitionRepository.list(this.state.user.uid);
  }

  applyFilters() {
    this.state.filteredArtworks = filterArtworks(this.state.allArtworks, this.state.filters);
  }

  flash(message, type = "") {
    clearTimeout(this.toastTimer);
    this.state.toast = { message, type };
    this.render();
    this.toastTimer = setTimeout(() => {
      this.state.toast = null;
      this.render();
    }, 3400);
  }

  revokeDetailImage() {
    if (this.state.detailImageObjectUrl) URL.revokeObjectURL(this.state.detailImageObjectUrl);
    this.state.detailImageObjectUrl = "";
    this.state.detailImageUrl = "";
  }

  clearPendingImage() {
    if (this.state.selectedPreviewUrl) URL.revokeObjectURL(this.state.selectedPreviewUrl);
    this.state.selectedPreviewUrl = "";
    this.state.selectedFile = null;
  }

  clearPendingExhibitionFiles() {
    for (const photo of this.state.selectedExhibitionFiles) URL.revokeObjectURL(photo.previewUrl);
    this.state.selectedExhibitionFiles = [];
  }

  revokeExhibitionPhotoUrls() {
    for (const url of this.state.exhibitionPhotoUrls) URL.revokeObjectURL(url);
    this.state.exhibitionPhotoUrls = [];
  }

  async resolveExhibitionPhotos(exhibition) {
    this.revokeExhibitionPhotoUrls();
    const photos = await Promise.all((exhibition?.photos || []).map(async (photo) => {
      try {
        const blob = await this.exhibitionRepository.getImage(photo.imageKey);
        if (!blob) return { ...photo, displayUrl: "" };
        const displayUrl = URL.createObjectURL(blob);
        this.state.exhibitionPhotoUrls.push(displayUrl);
        return { ...photo, displayUrl };
      } catch {
        return { ...photo, displayUrl: "" };
      }
    }));
    return { ...exhibition, photos };
  }

  captureExhibitionDraft() {
    const form = this.root.querySelector("#exhibition-form");
    if (form) this.state.draft = normalizeExhibitionInput(new FormData(form), this.state.draft || {});
  }

  async navigate(view) {
    if (!this.state.user) return;
    if (this.state.selectedFile && ["edit", "exhibition-edit"].includes(this.state.view)) this.clearPendingImage();
    if (["exhibition-edit", "exhibition-detail"].includes(this.state.view)) {
      this.clearPendingExhibitionFiles();
      this.revokeExhibitionPhotoUrls();
    }
    if (["home", "collection", "exhibitions", "exhibition-detail", "account", "recap", "map", "themes", "theme-detail", "plans"].includes(view)) {
      this.state.currentArtwork = null;
      this.state.currentExhibition = null;
      this.state.currentCollection = null;
      this.state.draft = null;
      this.state.assistantMessages = [];
      this.state.resumeArtworkDraft = null;
      this.state.exhibitionReturnView = "exhibitions";
    }
    this.state.formError = "";
    this.state.confirmDeleteArtwork = false;
    this.state.confirmDeleteExhibition = false;
    this.revokeDetailImage();
    if (["home", "collection", "exhibitions", "exhibition-detail", "account", "recap", "map", "themes", "theme-detail", "plans"].includes(view)) await this.refreshWorkspace();
    if (view === "collection") this.state.filters = emptyFilters();
    if (view === "map") this.state.mapExhibitionId = "";
    if (view === "recap") this.state.recapYear = "all";
    this.state.view = view;
    this.render();
  }

  beginArtworkEdit(exhibitionId = "") {
    this.clearPendingImage();
    this.state.returnView = this.state.view === "collection" ? "collection" : this.state.view === "exhibition-detail" ? "exhibition-detail" : "home";
    const exhibition = this.state.exhibitions.find((item) => item.id === exhibitionId);
    this.state.draft = {
      styles: [],
      exhibitionId: exhibition?.id || "",
      exhibition: exhibition?.title || "",
      ...(exhibition ? artworkVisitDetailsFromExhibition(exhibition) : {})
    };
    this.state.currentArtwork = null;
    this.state.formError = "";
    this.state.artworkLookupQuestion = "";
    this.state.artworkLookupAnswer = "";
    this.state.artworkLookupError = "";
    this.state.artworkLookupNotice = "";
    this.state.view = "edit";
    this.render();
  }

  async beginExhibitionEdit(exhibition = null) {
    this.clearPendingExhibitionFiles();
    this.revokeExhibitionPhotoUrls();
    this.state.exhibitionReturnView = this.state.view === "edit" ? "edit" : this.state.view === "exhibition-detail" ? "exhibition-detail" : "exhibitions";
    if (this.state.exhibitionReturnView === "edit") {
      const form = this.root.querySelector("#artwork-form");
      if (form) this.state.draft = normalizeArtworkInput(new FormData(form), this.state.draft || {});
    }
    this.state.resumeArtworkDraft = this.state.exhibitionReturnView === "edit" ? this.state.draft : null;
    const resolvedExhibition = exhibition ? await this.resolveExhibitionPhotos(exhibition) : null;
    this.state.currentExhibition = this.state.exhibitionReturnView === "exhibition-detail" ? resolvedExhibition : exhibition;
    this.state.draft = resolvedExhibition || {};
    this.state.formError = "";
    this.state.confirmDeleteExhibition = false;
    this.state.view = "exhibition-edit";
    this.render();
  }

  async handleClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const { action, view, id, mode } = target.dataset;

    if (action === "login") {
      if (this.state.loginBusy) return;
      this.state.loginBusy = true;
      this.state.loginError = "";
      this.render();
      try {
        this.state.user = await this.authService.signInWithGoogle();
        this.state.view = "home";
        await this.activateCloudSync(this.state.user);
      } catch (error) {
        this.state.loginError = getGoogleAuthErrorMessage(error);
      } finally {
        this.state.loginBusy = false;
      }
      this.render();
      return;
    }
    if (action === "retry-cloud-sync") {
      if (this.state.user) await this.activateCloudSync(this.state.user);
      return;
    }
    if (!this.state.user && action !== "navigate") return;

    if (action === "navigate") return this.navigate(view);
    if (action === "new-theme") {
      this.state.themeReturnView = "themes";
      this.state.resumeArtworkForTheme = null;
      this.state.themeDraft = {};
      this.state.formError = "";
      this.state.view = "theme-edit";
      this.render();
      return;
    }
    if (action === "new-theme-from-artwork") {
      const form = this.root.querySelector("#artwork-form");
      if (form) this.state.resumeArtworkForTheme = normalizeArtworkInput(new FormData(form), this.state.draft || {});
      this.state.themeReturnView = "edit";
      this.state.themeDraft = {};
      this.state.formError = "";
      this.state.view = "theme-edit";
      this.render();
      return;
    }
    if (action === "edit-theme") {
      const item = await this.collectionRepository.get(this.state.user.uid, id);
      if (!item) return this.flash("找不到這個主題收藏。", "error");
      this.state.themeReturnView = "themes";
      this.state.resumeArtworkForTheme = null;
      this.state.themeDraft = item;
      this.state.formError = "";
      this.state.view = "theme-edit";
      this.render();
      return;
    }
    if (action === "open-theme") {
      const item = await this.collectionRepository.get(this.state.user.uid, id);
      if (!item) return this.flash("找不到這個主題收藏。", "error");
      this.state.currentCollection = item;
      this.state.view = "theme-detail";
      this.render();
      return;
    }
    if (action === "cancel-theme-edit") {
      this.state.formError = "";
      this.state.themeDraft = null;
      this.state.view = this.state.themeReturnView || "themes";
      this.state.draft = this.state.view === "edit" ? this.state.resumeArtworkForTheme : this.state.draft;
      this.state.resumeArtworkForTheme = null;
      this.state.themeReturnView = "themes";
      await this.refreshCollections();
      this.render();
      return;
    }
    if (action === "delete-theme") return this.deleteTheme(id);
    if (action === "new-plan") {
      this.state.planDraft = {};
      this.state.formError = "";
      this.state.view = "plan-edit";
      this.render();
      return;
    }
    if (action === "edit-plan") {
      const item = await this.plannedExhibitionRepository.get(this.state.user.uid, id);
      if (!item) return this.flash("找不到這筆待看展覽。", "error");
      this.state.planDraft = item;
      this.state.formError = "";
      this.state.view = "plan-edit";
      this.render();
      return;
    }
    if (action === "cancel-plan-edit") {
      this.state.formError = "";
      this.state.planDraft = null;
      this.state.view = "plans";
      await this.refreshPlannedExhibitions();
      this.render();
      return;
    }
    if (action === "delete-plan") return this.deletePlan(id);
    if (action === "toggle-plan-completed") return this.togglePlanCompleted(id);
    if (action === "add-calendar") return this.downloadPlanCalendarEvent(id);
    if (action === "select-map-place") {
      this.state.mapExhibitionId = id;
      this.render();
      return;
    }
    if (action === "filter-tag") {
      const tag = target.dataset.tag || "";
      await this.navigate("collection");
      this.state.filters = { ...emptyFilters(), query: tag };
      this.applyFilters();
      this.render();
      return;
    }
    if (action === "logout") {
      this.clearPendingImage();
      this.clearPendingExhibitionFiles();
      this.revokeExhibitionPhotoUrls();
      this.revokeDetailImage();
      try {
        await this.authService.signOut();
        this.state.user = null;
        this.state.view = "login";
        this.state.allArtworks = [];
        this.state.recentArtworks = [];
        this.state.filteredArtworks = [];
        this.state.exhibitions = [];
        this.state.collections = [];
        this.state.plannedExhibitions = [];
        this.state.assistantMessages = [];
        this.state.cloudSyncState = "local";
        this.state.cloudSyncError = "";
        this.render();
      } catch {
        this.flash("登出失敗，請稍後再試。", "error");
      }
      return;
    }
    if (action === "new-artwork") return this.beginArtworkEdit(this.state.view === "exhibition-detail" ? this.state.currentExhibition?.id || "" : "");
    if (action === "lookup-artwork-info") return this.lookupArtworkInfo();
    if (action === "apply-artwork-lookup") return this.applyArtworkLookup();
    if (action === "pick-artwork-image") {
      this.root.querySelector("#artwork-image-input")?.click();
      return;
    }
    if (action === "pick-exhibition-photos") {
      this.root.querySelector("#exhibition-image-input")?.click();
      return;
    }
    if (action === "remove-exhibition-photo") {
      this.captureExhibitionDraft();
      this.state.draft.photos = (this.state.draft.photos || []).filter((photo) => photo.id !== id);
      this.render();
      return;
    }
    if (action === "remove-pending-exhibition-photo") {
      this.captureExhibitionDraft();
      const photo = this.state.selectedExhibitionFiles.find((item) => item.id === id);
      if (photo) URL.revokeObjectURL(photo.previewUrl);
      this.state.selectedExhibitionFiles = this.state.selectedExhibitionFiles.filter((item) => item.id !== id);
      this.render();
      return;
    }
    if (action === "clear-image") {
      this.clearPendingImage();
      this.render();
      return;
    }
    if (action === "cancel-edit") {
      this.state.formError = "";
      if (this.state.view === "exhibition-edit") {
        this.clearPendingExhibitionFiles();
        this.revokeExhibitionPhotoUrls();
        const returnTo = this.state.exhibitionReturnView || "exhibitions";
        this.state.view = returnTo;
        this.state.draft = returnTo === "edit" ? this.state.resumeArtworkDraft : null;
        if (returnTo === "exhibition-detail" && this.state.currentExhibition) {
          this.state.currentExhibition = await this.resolveExhibitionPhotos(this.state.currentExhibition);
        }
        this.state.resumeArtworkDraft = null;
        this.state.exhibitionReturnView = "exhibitions";
        this.render();
        return;
      }
      this.clearPendingImage();
      this.state.draft = null;
      if (this.state.currentArtwork?.id) this.state.view = "detail";
      else this.state.view = this.state.returnView || "home";
      this.render();
      return;
    }
    if (action === "open-artwork") return this.openArtwork(id);
    if (action === "edit-artwork") {
      const item = await this.artworkRepository.get(this.state.user.uid, id);
      if (!item) return this.flash("找不到這筆作品。", "error");
      this.state.currentArtwork = item;
      this.state.draft = { ...item, styles: [...(item.styles || [])] };
      this.state.returnView = "detail";
      this.state.formError = "";
      this.state.artworkLookupQuestion = "";
      this.state.artworkLookupAnswer = "";
      this.state.artworkLookupError = "";
      this.state.artworkLookupNotice = "";
      this.state.view = "edit";
      this.render();
      return;
    }
    if (action === "confirm-delete-artwork") {
      this.state.confirmDeleteArtwork = true;
      this.render();
      return;
    }
    if (action === "cancel-delete-artwork") {
      this.state.confirmDeleteArtwork = false;
      this.render();
      return;
    }
    if (action === "delete-artwork") return this.deleteCurrentArtwork();
    if (action === "clear-filters") {
      this.state.filters = emptyFilters();
      this.applyFilters();
      this.render();
      return;
    }
    if (action === "new-exhibition") return this.beginExhibitionEdit();
    if (action === "edit-exhibition") {
      const item = await this.exhibitionRepository.get(this.state.user.uid, id);
      if (!item) return this.flash("找不到這筆展覽紀錄。", "error");
      return this.beginExhibitionEdit(item);
    }
    if (action === "open-exhibition") return this.openExhibition(id);
    if (action === "confirm-delete-exhibition") {
      this.state.confirmDeleteExhibition = true;
      this.render();
      return;
    }
    if (action === "cancel-delete-exhibition") {
      this.state.confirmDeleteExhibition = false;
      this.render();
      return;
    }
    if (action === "delete-exhibition") return this.deleteCurrentExhibition();
    if (action === "assistant-mode") {
      if (this.state.assistantBusy) return;
      this.state.assistantMode = mode;
      this.state.assistantQuestion = "";
      this.state.formError = "";
      if (["artworkBackground", "artistBackground"].includes(mode)) return this.sendAssistantMessage();
      this.render();
      return;
    }
    if (action === "clear-assistant") {
      this.state.assistantMessages = [];
      this.state.assistantQuestion = "";
      this.render();
    }
  }

  async handleChange(event) {
    const target = event.target;
    if (target.matches?.('input[name="rating"]')) {
      const rating = Number(target.value) || 0;
      this.root.querySelectorAll?.(".rating-options > label:not(.rating-clear)").forEach((label, index) => {
        label.classList.toggle("filled", index < rating);
      });
      return;
    }
    if (target.id === "recap-year") {
      this.state.recapYear = target.value || "all";
      this.render();
      return;
    }
    if (target.id === "field-exhibitionId") {
      const exhibition = this.state.exhibitions.find((item) => item.id === target.value);
      if (exhibition) {
        const values = artworkVisitDetailsFromExhibition(exhibition);
        const form = this.root.querySelector("#artwork-form");
        for (const [name, value] of Object.entries(values)) {
          const control = form?.elements?.namedItem(name) || this.root.querySelector(`[name="${name}"]`);
          if (control) control.value = value;
        }
        this.state.draft = { ...(this.state.draft || {}), exhibitionId: exhibition.id, exhibition: exhibition.title, ...values };
      }
      return;
    }
    if (target.matches("#artwork-image-input")) {
      const file = target.files?.[0];
      target.value = "";
      if (!file) return;
      const validation = validateImageFile(file);
      if (!validation.valid) {
        this.state.formError = validation.error;
        this.render();
        return;
      }
      this.clearPendingImage();
      this.state.selectedFile = file;
      this.state.selectedPreviewUrl = URL.createObjectURL(file);
      this.state.formError = "";
      this.render();
      return;
    }
    if (target.matches("#exhibition-image-input")) {
      this.captureExhibitionDraft();
      const files = Array.from(target.files || []);
      target.value = "";
      if (!files.length) return;
      const validation = files.map((file) => validateImageFile(file)).find((result) => !result.valid);
      if (validation) {
        this.state.formError = validation.error;
        this.render();
        return;
      }
      const currentCount = (this.state.draft?.photos || []).length + this.state.selectedExhibitionFiles.length;
      if (currentCount + files.length > MAX_EXHIBITION_PHOTOS) {
        this.state.formError = `每筆展覽最多可保存 ${MAX_EXHIBITION_PHOTOS} 張照片。`;
        this.render();
        return;
      }
      this.state.selectedExhibitionFiles.push(...files.map((file) => ({
        id: `pending-${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`,
        file,
        previewUrl: URL.createObjectURL(file)
      })));
      this.state.formError = "";
      this.render();
      return;
    }
    if (target.id?.startsWith("collection-")) {
      this.readFiltersFromControls();
      this.applyFilters();
      this.render();
    }
  }

  handleInput(event) {
    if (event.target.id === "collection-query") {
      this.state.filters.query = event.target.value;
      if (event.isComposing) return;
      this.applyFilters();
      this.renderCollectionResults();
    } else if (event.target.id === "assistant-question") {
      this.state.assistantQuestion = event.target.value;
    } else if (event.target.id === "artwork-lookup-question") {
      this.state.artworkLookupQuestion = event.target.value;
    }
  }

  handleCompositionEnd(event) {
    if (event.target.id !== "collection-query") return;
    this.state.filters.query = event.target.value;
    this.applyFilters();
    this.renderCollectionResults();
  }

  renderCollectionResults() {
    const count = this.root.querySelector("#collection-count");
    const results = this.root.querySelector("#collection-results");
    if (count) count.textContent = `共 ${this.state.filteredArtworks.length} 件作品`;
    if (results) results.innerHTML = renderCollectionResults(this.state);
  }

  readFiltersFromControls() {
    this.state.filters = {
      query: this.root.querySelector("#collection-query")?.value || "",
      visitMonth: this.root.querySelector("#collection-month")?.value || "",
      period: this.root.querySelector("#collection-period")?.value || "",
      style: this.root.querySelector("#collection-style")?.value || ""
    };
  }

  async handleSubmit(event) {
    const formId = event.target.id;
    if (!["artwork-form", "exhibition-form", "assistant-form", "theme-form", "plan-form"].includes(formId)) return;
    event.preventDefault();
    if (formId === "artwork-form") return this.saveArtwork(event.target);
    if (formId === "exhibition-form") return this.saveExhibition(event.target);
    if (formId === "theme-form") return this.saveTheme(event.target);
    if (formId === "plan-form") return this.savePlan(event.target);
    return this.sendAssistantMessage();
  }

  async saveArtwork(form) {
    if (this.state.saving) return;
    const artwork = normalizeArtworkInput(new FormData(form), this.state.draft || {});
    const selectedExhibitionId = artwork.exhibitionId;
    const selectedExhibition = selectedExhibitionId
      ? this.state.exhibitions.find((item) => item.id === selectedExhibitionId)
      : null;
    if (selectedExhibitionId && !selectedExhibition) {
      this.state.formError = "選擇的展覽已不存在，請重新選擇。";
      this.render();
      return;
    }
    artwork.exhibitionId = selectedExhibition?.id || "";
    artwork.exhibition = selectedExhibition?.title || "";
    artwork.collectionIds = (artwork.collectionIds || []).filter((collectionId) => this.state.collections.some((item) => item.id === collectionId));
    const validation = validateArtwork(artwork);
    if (!validation.valid) {
      this.state.formError = validation.error;
      this.render();
      return;
    }
    this.state.saving = true;
    this.state.formError = "";
    this.render();
    try {
      const returnView = this.state.returnView;
      const saved = await this.artworkRepository.save(this.state.user.uid, artwork, this.state.selectedFile);
      this.state.currentArtwork = saved;
      this.state.draft = null;
      this.state.saving = false;
      this.clearPendingImage();
      await this.refreshArtworks();
      this.state.assistantMode = "question";
      this.state.assistantQuestion = "";
      this.state.assistantMessages = [];
      this.state.artworkLookupQuestion = "";
      this.state.artworkLookupAnswer = "";
      this.state.artworkLookupError = "";
      this.state.artworkLookupNotice = "";
      if (returnView === "exhibition-detail" && saved.exhibitionId === this.state.currentExhibition?.id) {
        this.state.currentArtwork = null;
        this.state.view = "exhibition-detail";
      } else {
        this.state.view = "detail";
        await this.resolveDetailImage(saved);
      }
      this.render();
      this.flash("作品資料已保存。", "success");
    } catch (error) {
      this.state.saving = false;
      this.state.formError = error?.message || "保存失敗，請確認瀏覽器儲存空間後重試。";
      this.render();
    }
  }

  async saveExhibition(form) {
    if (this.state.saving) return;
    const exhibition = normalizeExhibitionInput(new FormData(form), this.state.draft || {});
    this.state.draft = exhibition;
    const validation = validateExhibition(exhibition);
    if (!validation.valid) {
      this.state.formError = validation.error;
      this.render();
      return;
    }
    this.state.saving = true;
    this.state.formError = "";
    this.render();
    try {
      const returnTo = this.state.exhibitionReturnView || "exhibitions";
      const savedExhibition = await this.exhibitionRepository.save(
        this.state.user.uid,
        exhibition,
        this.state.selectedExhibitionFiles.map((photo) => photo.file)
      );
      this.state.saving = false;
      this.clearPendingExhibitionFiles();
      await this.refreshExhibitions();
      if (returnTo === "edit") {
        this.revokeExhibitionPhotoUrls();
        this.state.draft = {
          ...this.state.resumeArtworkDraft,
          exhibitionId: savedExhibition.id,
          exhibition: savedExhibition.title,
          ...artworkVisitDetailsFromExhibition(savedExhibition)
        };
        this.state.resumeArtworkDraft = null;
        this.state.currentExhibition = null;
        this.state.view = "edit";
      } else if (returnTo === "exhibition-detail") {
        const latest = await this.exhibitionRepository.get(this.state.user.uid, savedExhibition.id);
        this.state.currentExhibition = await this.resolveExhibitionPhotos(latest);
        this.state.draft = null;
        this.state.view = "exhibition-detail";
      } else {
        this.revokeExhibitionPhotoUrls();
        this.state.currentExhibition = null;
        this.state.draft = null;
        this.state.view = "exhibitions";
      }
      this.state.exhibitionReturnView = "exhibitions";
      this.render();
      this.flash("展覽與心得已保存。", "success");
    } catch (error) {
      this.state.saving = false;
      this.state.formError = error?.message || "展覽紀錄保存失敗，請稍後重試。";
      this.render();
    }
  }

  async saveTheme(form) {
    if (this.state.saving) return;
    const data = new FormData(form);
    const theme = { ...(this.state.themeDraft || {}), title: String(data.get("title") || "").trim(), description: String(data.get("description") || "").trim(), color: String(data.get("color") || "#8b9e8e") };
    if (!theme.title) {
      this.state.formError = "請填寫主題名稱。";
      this.render();
      return;
    }
    this.state.saving = true;
    this.state.formError = "";
    this.render();
    try {
      await this.collectionRepository.save(this.state.user.uid, theme);
      this.state.saving = false;
      this.state.themeDraft = null;
      this.state.view = this.state.themeReturnView || "themes";
      if (this.state.view === "edit") this.state.draft = this.state.resumeArtworkForTheme;
      this.state.resumeArtworkForTheme = null;
      this.state.themeReturnView = "themes";
      await this.refreshCollections();
      this.render();
      this.flash("主題收藏已保存。", "success");
    } catch (error) {
      this.state.saving = false;
      this.state.formError = error?.message || "保存主題失敗，請稍後重試。";
      this.render();
    }
  }

  async savePlan(form) {
    if (this.state.saving) return;
    const data = new FormData(form);
    const plan = { ...(this.state.planDraft || {}), title: String(data.get("title") || "").trim(), venue: String(data.get("venue") || "").trim(), location: String(data.get("location") || "").trim(), targetDate: String(data.get("targetDate") || "").trim(), url: String(data.get("url") || "").trim(), notes: String(data.get("notes") || "").trim() };
    if (!plan.title) {
      this.state.formError = "請填寫展覽名稱。";
      this.render();
      return;
    }
    if (plan.url && !/^https?:\/\//i.test(plan.url)) {
      this.state.formError = "展覽資訊網址請使用 http:// 或 https:// 開頭。";
      this.render();
      return;
    }
    this.state.saving = true;
    this.state.formError = "";
    this.render();
    try {
      await this.plannedExhibitionRepository.save(this.state.user.uid, plan);
      this.state.saving = false;
      this.state.planDraft = null;
      this.state.view = "plans";
      await this.refreshPlannedExhibitions();
      this.render();
      this.flash("待看展覽已保存。", "success");
    } catch (error) {
      this.state.saving = false;
      this.state.formError = error?.message || "保存待看展覽失敗，請稍後重試。";
      this.render();
    }
  }

  async deleteTheme(id) {
    const theme = await this.collectionRepository.get(this.state.user.uid, id);
    if (!theme || !globalThis.confirm?.(`刪除「${theme.title}」主題？作品本身不會刪除。`)) return;
    try {
      await this.collectionRepository.remove(this.state.user.uid, id);
      const linked = this.state.allArtworks.filter((item) => (item.collectionIds || []).includes(id));
      for (const artwork of linked) {
        await this.artworkRepository.save(this.state.user.uid, { ...artwork, collectionIds: artwork.collectionIds.filter((collectionId) => collectionId !== id) });
      }
      this.state.themeDraft = null;
      this.state.currentCollection = null;
      this.state.view = "themes";
      await Promise.all([this.refreshCollections(), this.refreshArtworks()]);
      this.render();
      this.flash("主題已刪除，作品仍保留。", "success");
    } catch (error) {
      this.flash(error?.message || "刪除主題失敗，請稍後重試。", "error");
    }
  }

  async deletePlan(id) {
    const plan = await this.plannedExhibitionRepository.get(this.state.user.uid, id);
    if (!plan || !globalThis.confirm?.(`從待看清單移除「${plan.title}」？`)) return;
    try {
      await this.plannedExhibitionRepository.remove(this.state.user.uid, id);
      await this.refreshPlannedExhibitions();
      this.render();
      this.flash("待看展覽已移除。", "success");
    } catch (error) {
      this.flash(error?.message || "移除待看展覽失敗，請稍後重試。", "error");
    }
  }

  async togglePlanCompleted(id) {
    const plan = await this.plannedExhibitionRepository.get(this.state.user.uid, id);
    if (!plan) return this.flash("找不到這筆待看展覽。", "error");
    try {
      await this.plannedExhibitionRepository.save(this.state.user.uid, { ...plan, completed: !plan.completed });
      await this.refreshPlannedExhibitions();
      this.render();
      this.flash(plan.completed ? "展覽已移回待看清單。" : "已標記為參觀完成。", "success");
    } catch (error) {
      this.flash(error?.message || "更新參觀狀態失敗，請稍後重試。", "error");
    }
  }

  async downloadPlanCalendarEvent(id) {
    const plan = await this.plannedExhibitionRepository.get(this.state.user.uid, id);
    if (!plan) return this.flash("找不到這筆待看展覽。", "error");
    if (!plan.targetDate) return this.flash("請先設定預計參觀日期，再加入行事曆。", "error");
    const date = plan.targetDate.replaceAll("-", "");
    const nextDay = new Date(`${plan.targetDate}T12:00:00`);
    nextDay.setDate(nextDay.getDate() + 1);
    const endDate = `${nextDay.getFullYear()}${String(nextDay.getMonth() + 1).padStart(2, "0")}${String(nextDay.getDate()).padStart(2, "0")}`;
    const escapeIcs = (value) => String(value || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ArtLens AI//Exhibition Planner//ZH", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${id}@artlens-ai`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`, `DTSTART;VALUE=DATE:${date}`, `DTEND;VALUE=DATE:${endDate}`, `SUMMARY:${escapeIcs(plan.title)}`, `LOCATION:${escapeIcs([plan.venue, plan.location].filter(Boolean).join(" "))}`, `DESCRIPTION:${escapeIcs([plan.notes, plan.url].filter(Boolean).join("\n"))}`, "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${escapeIcs(`明天要去看展：${plan.title}`)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${plan.title.replace(/[\\/:*?"<>|]/g, "_")}.ics`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async lookupArtworkInfo() {
    if (this.state.artworkLookupBusy) return;
    const form = this.root.querySelector("#artwork-form");
    if (!form) return;
    const artwork = normalizeArtworkInput(new FormData(form), this.state.draft || {});
    const exhibition = this.state.exhibitions.find((item) => item.id === artwork.exhibitionId);
    artwork.exhibitionId = exhibition?.id || "";
    artwork.exhibition = exhibition?.title || "";
    this.state.draft = artwork;

    const question = this.state.artworkLookupQuestion.trim() ||
      "請查詢並整理這件作品的基本資料、創作背景與時代脈絡。請明確標示不確定的資訊，不要猜測。";
    if (!artwork.titleZh && !artwork.titleOriginal && !artwork.artistZh && !artwork.artistOriginal && !this.state.artworkLookupQuestion.trim()) {
      this.state.artworkLookupError = "請先填入作品名稱或藝術家，或輸入想查詢的問題。";
      this.render();
      return;
    }

    this.state.artworkLookupBusy = true;
    this.state.artworkLookupError = "";
    this.state.artworkLookupNotice = "";
    this.state.artworkLookupAnswer = "";
    this.render();
    try {
      this.state.artworkLookupAnswer = await this.assistant({ artwork, mode: "question", question, history: [] });
    } catch (error) {
      this.state.artworkLookupError = error?.message || "AI 查詢失敗，請稍後重試。";
    } finally {
      this.state.artworkLookupBusy = false;
      this.render();
    }
  }

  applyArtworkLookup() {
    const answer = this.state.artworkLookupAnswer.trim();
    if (!answer) return;
    const details = this.root.querySelector("#field-detailsZh");
    if (!details) return;
    const current = String(details.value || "").trim();
    details.value = current ? `${current}\n\n${answer}` : answer;
    this.state.draft = { ...(this.state.draft || {}), detailsZh: details.value };
    this.state.artworkLookupAnswer = "";
    this.state.artworkLookupNotice = "AI 回答已附加至詳細介紹；儲存前仍可編輯。";
    this.render();
  }

  async sendAssistantMessage() {
    if (this.state.assistantBusy || !this.state.currentArtwork) return;
    const mode = this.state.assistantMode;
    const question = this.state.assistantQuestion.trim() || assistantDefaultPrompt(mode);
    if (!question) {
      this.state.formError = "請先輸入想詢問作品的內容。";
      this.render();
      return;
    }
    this.state.assistantMessages.push({ role: "user", text: question });
    this.state.assistantQuestion = "";
    this.state.assistantBusy = true;
    this.render();
    try {
      const history = this.state.assistantMessages.slice(0, -1);
      const answer = await this.assistant({ artwork: this.state.currentArtwork, mode, question, history });
      this.state.assistantMessages.push({ role: "assistant", text: answer });
    } catch (error) {
      this.state.assistantMessages.push({
        role: "error",
        text: error?.message || "AI 暫時無法回覆，請檢查 Firebase AI Logic 與 App Check 設定後重試。"
      });
    } finally {
      this.state.assistantBusy = false;
      this.render();
    }
  }

  async openArtwork(id) {
    this.revokeExhibitionPhotoUrls();
    this.revokeDetailImage();
    const item = await this.artworkRepository.get(this.state.user.uid, id);
    if (!item) return this.flash("找不到這筆作品。", "error");
    this.state.currentArtwork = item;
    this.state.confirmDeleteArtwork = false;
    this.state.assistantMode = "question";
    this.state.assistantQuestion = "";
    this.state.assistantMessages = [];
    this.state.view = "detail";
    this.render();
    await this.resolveDetailImage(item);
    this.render();
  }

  async openExhibition(id) {
    this.clearPendingExhibitionFiles();
    this.revokeExhibitionPhotoUrls();
    const item = await this.exhibitionRepository.get(this.state.user.uid, id);
    if (!item) return this.flash("找不到這筆展覽紀錄。", "error");
    this.state.currentExhibition = await this.resolveExhibitionPhotos(item);
    this.state.currentArtwork = null;
    this.state.confirmDeleteExhibition = false;
    this.state.assistantMessages = [];
    this.state.view = "exhibition-detail";
    this.render();
  }

  async resolveDetailImage(item) {
    this.revokeDetailImage();
    if (!item?.imageKey) {
      this.state.detailImageUrl = item?.imageUrl || "";
      return;
    }
    try {
      const blob = await this.artworkRepository.getImage(item.imageKey);
      if (blob) {
        this.state.detailImageObjectUrl = URL.createObjectURL(blob);
        this.state.detailImageUrl = this.state.detailImageObjectUrl;
      }
    } catch {
      this.state.detailImageUrl = "";
    }
  }

  async deleteCurrentArtwork() {
    const item = this.state.currentArtwork;
    if (!item) return;
    try {
      await this.artworkRepository.remove(this.state.user.uid, item.id);
      this.state.confirmDeleteArtwork = false;
      this.revokeDetailImage();
      this.state.currentArtwork = null;
      await this.refreshArtworks();
      this.state.view = "collection";
      this.render();
      this.flash("作品資料已從本機展示資料移除。", "success");
    } catch (error) {
      this.flash(error?.message || "刪除未完成，請稍後重試。", "error");
    }
  }

  async deleteCurrentExhibition() {
    const exhibition = this.state.currentExhibition;
    if (!exhibition) return;
    try {
      const artworks = await this.artworkRepository.list(this.state.user.uid);
      const linkedArtworks = artworks.filter((artwork) => belongsToExhibition(artwork, exhibition));
      for (const artwork of linkedArtworks) {
        await this.artworkRepository.save(this.state.user.uid, { ...artwork, exhibitionId: "", exhibition: "" });
      }
      await this.exhibitionRepository.remove(this.state.user.uid, exhibition.id);
      this.clearPendingExhibitionFiles();
      this.revokeExhibitionPhotoUrls();
      this.state.confirmDeleteExhibition = false;
      this.state.currentExhibition = null;
      this.state.draft = null;
      await this.refreshWorkspace();
      this.state.view = "exhibitions";
      this.render();
      this.flash("展覽紀錄已刪除。", "success");
    } catch (error) {
      this.flash(error?.message || "刪除未完成，請稍後重試。", "error");
    }
  }
}

export function createApp(root, dependencies) {
  return new ArtLensApp(root, dependencies);
}

import { DEMO_USER } from "./data/demoArtworks.js";
import { filterArtworks, normalizeArtworkInput, validateArtwork, validateImageFile } from "./domain/artwork.js";
import { createArtworkRepository } from "./services/localArtworkRepository.js";
import { createMockAuthService } from "./services/mockAuthService.js";
import { recognizeArtwork } from "./services/mockRecognitionService.js";
import { renderApp } from "./ui/templates.js";

const emptyFilters = () => ({ query: "", visitMonth: "", period: "", style: "" });

export class ArtLensApp {
  constructor(root, { authService = createMockAuthService(), artworkRepository = createArtworkRepository(), recognitionService = recognizeArtwork } = {}) {
    this.root = root;
    this.authService = authService;
    this.artworkRepository = artworkRepository;
    this.recognitionService = recognitionService;
    this.state = {
      user: null,
      view: "login",
      firebaseStatus: null,
      allArtworks: [],
      recentArtworks: [],
      filteredArtworks: [],
      filters: emptyFilters(),
      selectedFile: null,
      selectedPreviewUrl: "",
      recognition: null,
      recognitionError: "",
      recognizing: false,
      selectedCandidateIndex: 0,
      draft: null,
      currentArtwork: null,
      detailImageUrl: "",
      detailImageObjectUrl: "",
      artworkImageUrls: [],
      formError: "",
      homeError: "",
      saving: false,
      confirmDelete: false,
      toast: null
    };
    this.toastTimer = null;
  }

  async start() {
    this.state.user = this.authService.getCurrentUser();
    if (this.state.user) {
      await this.refreshArtworks();
      this.state.view = "home";
    }
    this.root.addEventListener("click", (event) => this.handleClick(event));
    this.root.addEventListener("change", (event) => this.handleChange(event));
    this.root.addEventListener("input", (event) => this.handleInput(event));
    this.root.addEventListener("submit", (event) => this.handleSubmit(event));
    this.render();
  }

  render() {
    this.root.innerHTML = renderApp(this.state);
  }

  setFirebaseStatus(status) {
    this.state.firebaseStatus = status;
    if (this.state.view !== "login") this.render();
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
    this.state.recognition = null;
    this.state.recognitionError = "";
    this.state.selectedCandidateIndex = 0;
    this.state.draft = null;
  }

  async navigate(view) {
    if (!this.state.user) return;
    const leavesRecognition = ["home", "collection", "account"].includes(view) && ["recognition", "edit"].includes(this.state.view) && this.state.selectedFile;
    if (leavesRecognition) this.clearPendingImage();
    this.state.homeError = "";
    this.state.formError = "";
    this.state.confirmDelete = false;
    if (["home", "collection", "account"].includes(view)) this.state.currentArtwork = null;
    this.revokeDetailImage();
    if (view === "collection" || view === "home" || view === "account") await this.refreshArtworks();
    if (view === "collection") this.state.filters = emptyFilters();
    this.state.view = view;
    this.render();
  }

  async handleClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const { action, view, id } = target.dataset;

    if (action === "login") {
      this.state.user = await this.authService.signInWithGoogle();
      await this.refreshArtworks();
      this.state.view = "home";
      this.render();
      return;
    }
    if (!this.state.user && action !== "navigate") return;

    if (action === "navigate") return this.navigate(view);
    if (action === "logout") {
      this.clearPendingImage();
      this.revokeDetailImage();
      await this.authService.signOut();
      this.state.user = null;
      this.state.view = "login";
      this.state.allArtworks = [];
      this.render();
      return;
    }
    if (action === "pick-camera" || action === "pick-file") {
      this.root.querySelector(action === "pick-camera" ? "#camera-input" : "#file-input")?.click();
      return;
    }
    if (action === "clear-image") {
      this.clearPendingImage();
      this.state.homeError = "";
      this.render();
      return;
    }
    if (action === "recognize") return this.startRecognition();
    if (action === "cancel-recognition") {
      this.clearPendingImage();
      this.state.view = "home";
      this.render();
      return;
    }
    if (action === "select-candidate") {
      this.state.selectedCandidateIndex = Number(target.dataset.index) || 0;
      this.render();
      return;
    }
    if (action === "choose-candidate") {
      const candidate = this.state.recognition?.candidates?.[this.state.selectedCandidateIndex];
      if (!candidate) return;
      const candidateDraft = { ...candidate };
      delete candidateDraft.id;
      delete candidateDraft.keywords;
      this.state.draft = {
        ...candidateDraft,
        visitDate: "",
        venue: "",
        location: "",
        exhibition: "",
        notes: "",
        recognitionStatus: this.state.recognition.status,
        sourceStatus: candidate.sourceStatus || "none"
      };
      this.state.currentArtwork = null;
      this.state.formError = "";
      this.state.view = "edit";
      this.render();
      return;
    }
    if (action === "manual-entry" || action === "new-artwork") {
      if (action === "new-artwork" && !this.state.selectedFile) {
        await this.navigate("home");
        this.flash("請先選擇作品照片，再進行辨識或手動輸入。", "notice");
        return;
      }
      this.state.draft = { recognitionStatus: "manual", sourceStatus: "none", sources: [], styles: [] };
      this.state.currentArtwork = null;
      this.state.formError = "";
      this.state.view = "edit";
      this.render();
      return;
    }
    if (action === "cancel-edit") {
      this.state.formError = "";
      if (this.state.currentArtwork?.id && !this.state.selectedFile) {
        this.state.view = "detail";
      } else if (this.state.recognition) {
        this.state.view = "recognition";
      } else {
        this.clearPendingImage();
        this.state.view = "home";
      }
      this.render();
      return;
    }
    if (action === "open-artwork") return this.openArtwork(id);
    if (action === "edit-artwork") {
      const item = await this.artworkRepository.get(this.state.user.uid, id);
      if (!item) return this.flash("找不到這筆收藏。", "error");
      this.state.currentArtwork = item;
      this.state.draft = { ...item, styles: [...(item.styles || [])], sources: [...(item.sources || [])] };
      this.state.formError = "";
      this.state.view = "edit";
      this.render();
      return;
    }
    if (action === "confirm-delete") {
      this.state.confirmDelete = true;
      this.render();
      return;
    }
    if (action === "cancel-delete") {
      this.state.confirmDelete = false;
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
  }

  async handleChange(event) {
    const target = event.target;
    if (target.matches("#camera-input, #file-input")) {
      const file = target.files?.[0];
      target.value = "";
      if (!file) return;
      const validation = validateImageFile(file);
      if (!validation.valid) {
        this.state.homeError = validation.error;
        this.render();
        return;
      }
      this.clearPendingImage();
      this.state.selectedFile = file;
      this.state.selectedPreviewUrl = URL.createObjectURL(file);
      this.state.homeError = "";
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
    if (event.target.id !== "collection-query") return;
    const inputId = event.target.id;
    const position = event.target.selectionStart;
    this.state.filters.query = event.target.value;
    this.applyFilters();
    this.render();
    const next = this.root.querySelector(`#${inputId}`);
    next?.focus();
    if (typeof position === "number") next?.setSelectionRange(position, position);
  }

  readFiltersFromControls() {
    const query = this.root.querySelector("#collection-query")?.value || "";
    const visitMonth = this.root.querySelector("#collection-month")?.value || "";
    const period = this.root.querySelector("#collection-period")?.value || "";
    const style = this.root.querySelector("#collection-style")?.value || "";
    this.state.filters = { query, visitMonth, period, style };
  }

  async handleSubmit(event) {
    if (event.target.id !== "artwork-form") return;
    event.preventDefault();
    if (this.state.saving) return;
    const formData = new FormData(event.target);
    const artwork = normalizeArtworkInput(formData, this.state.draft || {});
    const validation = validateArtwork(artwork);
    if (!validation.valid) {
      this.state.formError = validation.error;
      this.render();
      return;
    }
    if (!this.state.selectedFile && !artwork.imageKey && !artwork.imageUrl) {
      this.state.formError = "請先選擇作品照片，再保存至圖鑑。";
      this.render();
      return;
    }
    this.state.saving = true;
    this.state.formError = "";
    this.render();
    try {
      const saved = await this.artworkRepository.save(this.state.user.uid, artwork, this.state.selectedFile);
      this.state.currentArtwork = saved;
      this.state.draft = null;
      this.state.recognition = null;
      this.state.saving = false;
      this.clearPendingImage();
      await this.refreshArtworks();
      this.state.view = "detail";
      await this.resolveDetailImage(saved);
      this.render();
      this.flash("作品已保存至你的圖鑑。", "success");
    } catch (error) {
      this.state.saving = false;
      this.state.formError = error?.message || "保存失敗，請確認瀏覽器儲存空間後重試。";
      this.render();
    }
  }

  async startRecognition() {
    const validation = validateImageFile(this.state.selectedFile);
    if (!validation.valid) {
      this.state.homeError = validation.error;
      this.render();
      return;
    }
    this.state.recognizing = true;
    this.state.currentArtwork = null;
    this.state.recognition = null;
    this.state.recognitionError = "";
    this.state.selectedCandidateIndex = 0;
    this.state.view = "recognition";
    this.render();
    try {
      this.state.recognition = await this.recognitionService(this.state.selectedFile);
    } catch {
      this.state.recognitionError = "模擬辨識服務暫時無法回應，請重試或手動輸入作品資料。";
    } finally {
      this.state.recognizing = false;
      this.render();
    }
  }

  async openArtwork(id) {
    this.revokeDetailImage();
    const item = await this.artworkRepository.get(this.state.user.uid, id);
    if (!item) return this.flash("找不到這筆收藏。", "error");
    this.state.currentArtwork = item;
    this.state.confirmDelete = false;
    this.state.view = "detail";
    this.render();
    await this.resolveDetailImage(item);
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
      this.state.confirmDelete = false;
      this.revokeDetailImage();
      this.state.currentArtwork = null;
      await this.refreshArtworks();
      this.state.view = "collection";
      this.render();
      this.flash("作品與圖片已從本機展示資料移除。", "success");
    } catch (error) {
      this.flash(error?.message || "刪除未完成，請稍後重試。", "error");
    }
  }
}

export function createApp(root, dependencies) {
  return new ArtLensApp(root, dependencies);
}

export function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

const icons = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/></svg>',
  collection: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L7 9m5-5 5 5M4 15v5h16v-5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4zM14.5 6l3.5 3.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5"/></svg>',
  external: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6m0-6-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.6 6.4L20 11l-6.4 1.6L12 19l-1.6-6.4L4 11l6.4-1.6zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>'
};

function icon(name, extra = "") {
  return `<span class="icon ${extra}">${icons[name] || ""}</span>`;
}

function avatar(user) {
  const initial = (user?.displayName || "A").trim().slice(0, 1);
  return `<span class="avatar" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

function sidebarLink(view, current, label, symbol) {
  return `<button class="nav-link ${current === view ? "active" : ""}" type="button" data-action="navigate" data-view="${view}" aria-label="${label}" title="${label}" ${current === view ? 'aria-current="page"' : ""}>${icon(symbol)}<span>${label}</span></button>`;
}

function renderLogin() {
  return `
    <main class="login-page">
      <section class="login-story">
        <div class="wordmark wordmark-light"><span class="brand-mark">A</span><span>ArtLens <b>AI</b></span></div>
        <div class="story-copy">
          <p class="eyebrow light-eyebrow">藝術，近一點</p>
          <h1>讓作品的故事<br />被你看見。</h1>
          <p class="story-description">從現場辨識，到私人典藏。把每一次相遇，變成日後找得回來的藝術記錄。</p>
          <div class="story-art" role="img" aria-label="日光下的風景作品示意圖">
            <span class="story-sun"></span><span class="story-hill hill-back"></span><span class="story-hill hill-front"></span><span class="story-person"></span>
          </div>
          <div class="story-caption"><span>01 / 03</span><span>拍攝、核對、收藏</span></div>
        </div>
        <p class="login-footer">ARTLENS AI <span>藝術探索與私人圖鑑</span></p>
      </section>
      <section class="login-panel">
        <div class="login-panel-inner">
          <p class="eyebrow">你的藝術圖鑑，從這裡開始</p>
          <h2>歡迎回來</h2>
          <p class="muted">登入後即可辨識作品，並將喜愛的作品收藏在自己的圖鑑裡。</p>
          <button class="button button-google" type="button" data-action="login">
            <span class="google-g" aria-hidden="true">G</span><span>使用 Google 帳戶登入</span>${icon("arrow", "button-end-icon")}
          </button>
          <div class="demo-note">${icon("lock")}<span><strong>前端展示模式</strong><br />登入流程由本機模擬服務提供，不會連接 Google 或 Firebase。</span></div>
          <div class="login-benefits">
            <div><span class="benefit-number">01</span><span>拍攝或上傳作品</span></div>
            <div><span class="benefit-number">02</span><span>核對辨識與參考來源</span></div>
            <div><span class="benefit-number">03</span><span>收藏至私人圖鑑</span></div>
          </div>
          <p class="privacy-line">${icon("lock")} 作品照片只在確認收藏後保存</p>
        </div>
      </section>
    </main>`;
}

function renderShell(state, content) {
  const user = state.user;
  return `
    <div class="app-shell">
      <aside class="sidebar" aria-label="主要導覽">
        <button class="wordmark" type="button" data-action="navigate" data-view="home"><span class="brand-mark">A</span><span>ArtLens <b>AI</b></span></button>
        <div class="sidebar-label">工作區</div>
        <nav class="side-nav">
          ${sidebarLink("home", state.view, "首頁", "home")}
          ${sidebarLink("collection", state.view, "我的收藏", "collection")}
          ${sidebarLink("account", state.view, "帳戶設定", "user")}
        </nav>
        <div class="sidebar-bottom">
          <div class="privacy-card">${icon("lock")}<span><strong>私人圖鑑</strong><small>只有你能查看收藏</small></span></div>
          <button class="user-button" type="button" data-action="navigate" data-view="account">${avatar(user)}<span><strong>${escapeHtml(user.displayName)}</strong><small>展示帳戶</small></span><span class="user-chevron">⌄</span></button>
        </div>
      </aside>
      <div class="main-column">
        <header class="topbar">
          <div class="topbar-brand">${icon("home")}<span>ArtLens AI</span></div>
          <div class="mock-status" aria-live="polite"><span class="status-dot ${state.firebaseStatus?.state === "ready" ? "connected" : state.firebaseStatus?.state === "error" ? "connection-error" : ""}"></span>${state.firebaseStatus?.state === "ready" ? `Firebase ${escapeHtml(state.firebaseStatus.projectId)} 已初始化 · 模擬資料` : state.firebaseStatus?.state === "error" ? "Firebase 尚未連線 · 模擬資料" : "Firebase 連線中 · 模擬資料"}</div>
          <button class="topbar-user" type="button" data-action="navigate" data-view="account" aria-label="帳戶設定">${avatar(user)}<span>${escapeHtml(user.displayName)}</span></button>
        </header>
        <main class="main-content" id="main-content">${content}</main>
        <nav class="mobile-nav" aria-label="手機導覽">
          <button class="${state.view === "home" ? "active" : ""}" data-action="navigate" data-view="home" type="button">${icon("home")}<span>首頁</span></button>
          <button class="${state.view === "collection" || state.view === "detail" || state.view === "edit" ? "active" : ""}" data-action="navigate" data-view="collection" type="button">${icon("collection")}<span>我的收藏</span></button>
          <button class="${state.view === "account" ? "active" : ""}" data-action="navigate" data-view="account" type="button">${icon("user")}<span>帳戶</span></button>
        </nav>
        ${state.toast ? `<div class="toast ${state.toast.type || ""}" role="status">${escapeHtml(state.toast.message)}</div>` : ""}
      </div>
    </div>`;
}

function artworkImage(artwork, className = "") {
  const src = artwork.displayImageUrl || artwork.imageUrl || "";
  const title = artwork.titleZh || "目前選擇的作品";
  const alt = artwork.imageKey ? `使用者收藏的${title}圖片` : `${title}作品示意圖`;
  return `<img class="${className}" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />`;
}

function renderArtworkCard(artwork) {
  return `
    <button class="artwork-card" type="button" data-action="open-artwork" data-id="${escapeHtml(artwork.id)}">
      <span class="card-image-wrap">${artworkImage(artwork, "card-image")}${artwork.isDemo ? '<span class="demo-tag">展示資料</span>' : ""}</span>
      <span class="card-info"><span class="card-title">${escapeHtml(artwork.titleZh || "未命名作品")}</span><span class="card-artist">${escapeHtml(artwork.artistOriginal || artwork.artistZh || "藝術家未填")}${artwork.creationPeriod ? ` · ${escapeHtml(artwork.creationPeriod)}` : ""}</span><span class="card-meta"><span>參觀紀錄 · ${escapeHtml((artwork.visitDate || "尚未記錄").slice(0, 7).replace("-", "."))}</span><span class="card-style">${escapeHtml(artwork.styles?.[0] || "未分類")}</span></span></span>
    </button>`;
}

function renderHome(state) {
  const recent = state.recentArtworks.slice(0, 3);
  const selected = state.selectedFile;
  return `
    <section class="page-heading home-heading">
      <div><p class="eyebrow">ART EXPLORATION · 01</p><h1>讓作品的故事，<br class="mobile-break" />被你看見。</h1><p class="page-lead">拍下作品，探索藝術家的世界。</p></div>
      <span class="heading-stamp">${icon("sparkle")}私人藝術圖鑑</span>
    </section>
    <section class="home-grid">
      <div class="upload-panel panel">
        <div class="panel-topline"><span class="section-kicker">開始探索</span><span class="step-mark">01 <i>/ 03</i></span></div>
        <div class="upload-art ${selected ? "has-photo" : ""}">
          ${selected ? `<img src="${escapeHtml(state.selectedPreviewUrl)}" alt="${escapeHtml(selected.name)} 預覽" />` : '<div class="art-placeholder"><span class="placeholder-sun"></span><span class="placeholder-hill one"></span><span class="placeholder-hill two"></span><span class="placeholder-person"></span></div>'}
          <div class="upload-overlay"><span>${selected ? "已選擇圖片" : "單張作品 · 最多 10 MB"}</span><strong>${selected ? escapeHtml(selected.name) : "每一次遇見，留下記錄。"}</strong></div>
          ${selected ? `<button class="remove-photo" type="button" data-action="clear-image" aria-label="移除圖片">${icon("close")}</button>` : ""}
        </div>
        <div class="upload-actions">
          <button class="button button-primary" type="button" data-action="pick-camera">${icon("camera")}拍攝作品</button>
          <button class="button button-secondary" type="button" data-action="pick-file">${icon("upload")}從相簿選擇</button>
        </div>
        <input class="visually-hidden" id="camera-input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label="使用相機拍攝作品" />
        <input class="visually-hidden" id="file-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="選擇作品圖片" />
        ${state.homeError ? `<p class="form-error" role="alert">${escapeHtml(state.homeError)}</p>` : ""}
        ${selected ? `<button class="button button-primary button-wide recognize-button" type="button" data-action="recognize">開始辨識 ${icon("arrow")}</button>` : ""}
        <p class="upload-footnote">${icon("lock")}照片只在確認收藏後保存</p>
      </div>
      <aside class="home-side">
        <div class="side-note panel">
          <span class="round-icon">${icon("sparkle")}</span><p class="eyebrow">從一張照片開始</p><h2>看見作品之外，<br />也看見它的故事。</h2><p class="muted">核對作品候選與參考來源，補上自己的參觀紀錄，再收藏至私人圖鑑。</p>
          <div class="mini-steps"><span><b>1</b>拍攝或上傳</span><span><b>2</b>核對作品資訊</span><span><b>3</b>收藏與整理</span></div>
        </div>
        <div class="privacy-note">${icon("lock")}<span><strong>你的收藏，只屬於你</strong><small>目前使用本機模擬資料進行操作。</small></span></div>
      </aside>
    </section>
    <section class="recent-section">
      <div class="section-heading"><div><p class="eyebrow">YOUR COLLECTION</p><h2>最近收藏</h2></div><button class="text-button" type="button" data-action="navigate" data-view="collection">查看全部 ${icon("arrow")}</button></div>
      <div class="artwork-grid recent-grid">${recent.length ? recent.map(renderArtworkCard).join("") : '<div class="empty-inline">收藏作品後，最近的記錄會顯示在這裡。</div>'}</div>
    </section>`;
}

function renderCollection(state) {
  const filters = state.filters;
  const styles = [...new Set(state.allArtworks.flatMap((item) => item.styles || []))].sort();
  const periods = [...new Set(state.allArtworks.map((item) => item.creationPeriod).filter(Boolean))].sort();
  return `
    <section class="page-heading collection-heading"><div><p class="eyebrow">YOUR ART JOURNAL</p><h1>我的藝術圖鑑</h1><p class="page-lead">每一次遇見作品，都成為日後可尋回的記錄。</p></div><button class="button button-primary add-button" type="button" data-action="new-artwork">${icon("plus")}新增作品</button></section>
    <section class="collection-tools panel" aria-label="搜尋及篩選作品">
      <label class="search-field">${icon("search")}<input id="collection-query" type="search" placeholder="搜尋作品名稱、藝術家或地點" value="${escapeHtml(filters.query)}" aria-label="搜尋作品名稱、藝術家或地點" /></label>
      <label class="filter-field"><span>參觀月份</span><input id="collection-month" type="month" value="${escapeHtml(filters.visitMonth)}" aria-label="依參觀月份篩選" /></label>
      <label class="filter-field"><span>創作時期</span><select id="collection-period" aria-label="依創作時期篩選"><option value="">全部時期</option>${periods.map((period) => `<option value="${escapeHtml(period)}" ${filters.period === period ? "selected" : ""}>${escapeHtml(period)}</option>`).join("")}</select></label>
      <label class="filter-field"><span>風格</span><select id="collection-style" aria-label="依風格篩選"><option value="">全部風格</option>${styles.map((style) => `<option value="${escapeHtml(style)}" ${filters.style === style ? "selected" : ""}>${escapeHtml(style)}</option>`).join("")}</select></label>
      <button class="clear-filters" type="button" data-action="clear-filters">清除</button>
    </section>
    <div class="collection-summary"><span>共 ${state.filteredArtworks.length} 件作品</span><span>依收藏時間排序</span></div>
    <section class="artwork-grid collection-grid" id="collection-results" aria-live="polite">${state.filteredArtworks.length ? state.filteredArtworks.map(renderArtworkCard).join("") : `<div class="empty-state">${icon("collection")}<h2>${state.allArtworks.length ? "找不到符合的作品" : "圖鑑還是空的"}</h2><p>${state.allArtworks.length ? "試試清除部分條件，或換個關鍵字搜尋。" : "從拍攝或上傳一張作品開始，建立你的第一筆收藏。"}</p>${state.allArtworks.length ? '<button class="button button-secondary" data-action="clear-filters" type="button">清除篩選</button>' : '<button class="button button-primary" data-action="new-artwork" type="button">新增作品</button>'}</div>`}</section>`;
}

function candidateCard(candidate, index, selected) {
  return `<button type="button" class="candidate-option ${selected ? "selected" : ""}" data-action="select-candidate" data-index="${index}" aria-pressed="${selected}"><span class="candidate-index">0${index + 1}</span><span class="candidate-copy"><strong>${escapeHtml(candidate.titleZh)}</strong><small>${escapeHtml(candidate.artistOriginal)} · ${escapeHtml(candidate.creationPeriod)}</small></span><span class="radio-mark">${selected ? "✓" : ""}</span></button>`;
}

function renderSourceLinks(sources = []) {
  if (!sources.length) return '<p class="no-sources">目前沒有可用的外部來源，作品資料標示為未核實。</p>';
  return `<ul class="source-list">${sources.map((source) => {
    let href = "";
    try {
      const parsed = new URL(source.url);
      if (["https:", "http:"].includes(parsed.protocol)) href = parsed.href;
    } catch { /* Ignore malformed mock or model URLs. */ }
    const title = escapeHtml(source.title || source.publisher || "參考來源");
    const label = href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${title} ${icons.external}</a>` : `<span class="source-unavailable">${title} · 連結無效</span>`;
    return `<li>${label}<span>${escapeHtml(source.publisher || "外部來源")}${source.retrievedAt ? ` · 查詢 ${escapeHtml(source.retrievedAt)}` : ""}</span></li>`;
  }).join("")}</ul>`;
}

function renderRecognition(state) {
  const result = state.recognition;
  if (!state.recognizing && state.recognitionError) {
    return `<section class="loading-screen panel"><button class="back-button" type="button" data-action="navigate" data-view="home">${icon("back")}返回首頁</button><div class="error-symbol">!</div><p class="eyebrow">RECOGNITION PAUSED</p><h1>暫時無法完成辨識</h1><p class="muted">${escapeHtml(state.recognitionError)}</p><div class="error-actions"><button class="button button-secondary" type="button" data-action="manual-entry">手動輸入作品資料</button><button class="button button-primary" type="button" data-action="recognize">重新辨識</button></div></section>`;
  }
  if (state.recognizing || !result) {
    return `<section class="loading-screen panel"><button class="back-button" type="button" data-action="navigate" data-view="home">${icon("back")}返回首頁</button><div class="loading-art">${state.selectedPreviewUrl ? `<img src="${escapeHtml(state.selectedPreviewUrl)}" alt="選擇的作品" />` : ""}<span class="scan-line"></span><span class="loading-sparkle">${icon("sparkle")}</span></div><span class="loading-orb"><i></i><i></i><i></i></span><p class="eyebrow">ARTWORK RECOGNITION</p><h1>正在閱讀這件作品…</h1><p class="muted">模擬服務正在整理候選與參考資料。</p><button class="text-button" type="button" data-action="cancel-recognition">取消辨識</button></section>`;
  }
  const candidate = result.candidates[state.selectedCandidateIndex] || result.candidates[0];
  return `
    <section class="result-page">
      <div class="result-topline"><button class="back-button" type="button" data-action="navigate" data-view="home">${icon("back")}返回</button><span class="mock-result-label">模擬辨識結果</span></div>
      <div class="result-layout">
        <div class="result-main">
          <div class="result-image-wrap">${state.selectedPreviewUrl ? `<img src="${escapeHtml(state.selectedPreviewUrl)}" alt="待辨識作品照片" />` : `<img src="${escapeHtml(candidate.imageUrl)}" alt="${escapeHtml(candidate.titleZh)} 示意圖" />`}<span class="image-caption">${escapeHtml(state.selectedFile?.name || "作品照片")}</span></div>
          <div class="candidate-list"><div class="candidate-heading"><div><p class="eyebrow">POSSIBLE MATCHES</p><h2>可能的作品</h2></div><span class="uncertain-pill">${result.status === "identified" ? "請核對候選" : "尚未確認"}</span></div>${result.candidates.map((item, index) => candidateCard(item, index, item.id === candidate.id)).join("")}</div>
          <button class="manual-entry-link" type="button" data-action="manual-entry">不是這幅？手動輸入作品資料 ${icon("arrow")}</button>
        </div>
        <aside class="result-detail panel">
          <div class="detail-eyebrow-row"><span class="eyebrow">作品資訊</span><span class="mock-badge">模擬資料</span></div>
          <h1>${escapeHtml(candidate.titleZh)}</h1><p class="original-title">${escapeHtml(candidate.titleOriginal)}</p>
          <p class="artist-line">${escapeHtml(candidate.artistOriginal)} <span>·</span> ${escapeHtml(candidate.creationPeriod)}</p>
          <p class="result-summary">${escapeHtml(candidate.summaryZh)}</p>
          <div class="detail-divider"></div>
          <div class="source-heading"><span>參考來源</span><span>${candidate.sourceStatus === "sourced" ? "已附連結" : "尚無來源"}</span></div>
          ${renderSourceLinks(candidate.sources)}
          <div class="ai-note">${icon("sparkle")}<span><strong>AI 視覺觀察</strong><br />${escapeHtml(candidate.visualAnalysisZh)}</span></div>
          <button class="button button-primary button-wide" type="button" data-action="choose-candidate">選擇此作品 ${icon("arrow")}</button>
          <p class="privacy-line compact">${icon("lock")}照片只在確認收藏後保存</p>
        </aside>
      </div>
    </section>`;
}

function field(label, name, value, options = {}) {
  const { required = false, type = "text", placeholder = "", wide = false, rows = 0 } = options;
  const cls = wide ? "form-field form-field-wide" : "form-field";
  const requiredMark = required ? '<span class="required-mark">*</span>' : "";
  const control = rows
    ? `<textarea id="field-${name}" name="${name}" rows="${rows}" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value || "")}</textarea>`
    : `<input id="field-${name}" name="${name}" type="${type}" value="${escapeHtml(value || "")}" placeholder="${escapeHtml(placeholder)}" ${required ? "required" : ""} />`;
  return `<label class="${cls}" for="field-${name}"><span>${label}${requiredMark}</span>${control}</label>`;
}

function renderEdit(state) {
  const draft = state.draft || {};
  const editing = Boolean(draft.id);
  const image = state.selectedPreviewUrl || state.detailImageUrl || draft.imageUrl || "";
  const sources = draft.sources || [];
  return `
    <section class="form-page">
      <div class="form-page-heading"><button class="back-button" type="button" data-action="cancel-edit">${icon("back")}返回</button><p class="eyebrow">COLLECTION DETAILS</p><h1>${editing ? "編輯收藏" : "收藏至圖鑑"}</h1><p class="muted">確認作品資訊，之後仍可修改。</p></div>
      <form id="artwork-form" class="edit-layout">
        <div class="edit-main panel">
          <div class="form-section-heading"><span class="section-number">01</span><div><h2>作品資料</h2><p>以你確認的內容為準，未知欄位可以留白。</p></div></div>
          ${state.formError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.formError)}</p>` : ""}
          ${image ? `<div class="edit-image-preview">${artworkImage({ ...draft, displayImageUrl: image }, "edit-preview-image")}<span>作品圖片${editing ? " · 保留原始圖片" : " · 確認收藏後保存"}</span></div>` : ""}
          <div class="form-grid">
            ${field("作品名稱", "titleZh", draft.titleZh, { required: true, placeholder: "例如：撐陽傘的女人" })}
            ${field("原文名稱", "titleOriginal", draft.titleOriginal, { placeholder: "Artwork title" })}
            ${field("藝術家", "artistZh", draft.artistZh, { placeholder: "中文姓名" })}
            ${field("藝術家原文", "artistOriginal", draft.artistOriginal, { placeholder: "Artist name" })}
            ${field("創作年代／時期", "creationPeriod", draft.creationPeriod, { placeholder: "例如：1875" })}
            ${field("媒材", "medium", draft.medium, { placeholder: "例如：油彩、畫布" })}
            ${field("風格標籤", "styles", (draft.styles || []).join("，"), { placeholder: "以逗號分隔，例如：印象派、風景畫", wide: true })}
            ${field("作品摘要", "summaryZh", draft.summaryZh, { placeholder: "簡短介紹作品", rows: 3, wide: true })}
            ${field("詳細介紹", "detailsZh", draft.detailsZh, { placeholder: "補充作品背景或故事", rows: 4, wide: true })}
            ${field("AI 視覺觀察", "visualAnalysisZh", draft.visualAnalysisZh, { placeholder: "標示為 AI 觀察的畫面描述", rows: 3, wide: true })}
          </div>
          <div class="form-section-heading visit-heading"><span class="section-number">02</span><div><h2>參觀紀錄</h2><p>選填，協助日後依參觀脈絡找回作品。</p></div></div>
          <div class="form-grid">
            ${field("參觀日期", "visitDate", draft.visitDate, { type: "date" })}
            ${field("地點／場館", "venue", draft.venue, { placeholder: "例如：美術館名稱" })}
            ${field("城市或地點", "location", draft.location, { placeholder: "例如：臺北" })}
            ${field("展覽名稱", "exhibition", draft.exhibition, { placeholder: "可稍後補充" })}
            ${field("個人備註", "notes", draft.notes, { placeholder: "記下當時的感受", rows: 3, wide: true })}
          </div>
        </div>
        <aside class="edit-aside">
          <div class="source-panel panel"><p class="eyebrow">REFERENCE</p><h2>資料來源</h2><p class="muted small-copy">來源只作參考，請核對作品資訊。AI 觀察內容與來源事實分開呈現。</p>${renderSourceLinks(sources)}<span class="verification-label">${draft.sourceStatus === "sourced" ? "已附參考連結" : draft.sourceStatus === "partial" ? "部分欄位有來源" : "來源尚未核實"}</span></div>
          <div class="save-panel panel">${icon("lock")}<strong>私人收藏</strong><p>作品只會儲存在你的展示帳戶圖鑑中。</p><button class="button button-primary button-wide" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "正在保存…" : editing ? "儲存修改" : "保存至我的收藏"}</button><button class="button button-quiet button-wide" type="button" data-action="cancel-edit">取消</button></div>
        </aside>
      </form>
    </section>`;
}

function renderDetail(state) {
  const item = state.currentArtwork;
  if (!item) return `<section class="empty-state panel"><h1>找不到這筆收藏</h1><button class="button button-primary" data-action="navigate" data-view="collection" type="button">返回我的收藏</button></section>`;
  return `
    <section class="detail-page">
      <div class="result-topline"><button class="back-button" type="button" data-action="navigate" data-view="collection">${icon("back")}返回我的收藏</button><div class="detail-actions"><button class="button button-secondary" type="button" data-action="edit-artwork" data-id="${escapeHtml(item.id)}">${icon("edit")}編輯</button><button class="button button-danger-quiet" type="button" data-action="confirm-delete">${icon("trash")}刪除</button></div></div>
      ${state.confirmDelete ? `<div class="confirm-banner" role="alert"><div><strong>確定刪除這筆收藏？</strong><span>作品資料與對應圖片會一併移除。</span></div><button class="button button-quiet" type="button" data-action="cancel-delete">取消</button><button class="button button-danger" type="button" data-action="delete-artwork">確認刪除</button></div>` : ""}
      <div class="detail-layout">
        <div class="detail-visual">${artworkImage({ ...item, displayImageUrl: state.detailImageUrl || item.imageUrl }, "detail-image")}<span>${item.isDemo ? "展示資料 · 示意圖" : "私人收藏"}</span></div>
        <article class="detail-content">
          <p class="eyebrow">ARTWORK RECORD</p><h1>${escapeHtml(item.titleZh)}</h1><p class="detail-original">${escapeHtml(item.titleOriginal || "原文名稱未填")}</p><p class="detail-artist">${escapeHtml(item.artistOriginal || item.artistZh || "藝術家未填")} ${item.creationPeriod ? `· ${escapeHtml(item.creationPeriod)}` : ""}</p>
          <div class="tag-list">${(item.styles || []).map((style) => `<span>${escapeHtml(style)}</span>`).join("")}${item.medium ? `<span>${escapeHtml(item.medium)}</span>` : ""}</div>
          ${item.summaryZh ? `<section class="prose-block"><h2>作品摘要</h2><p>${escapeHtml(item.summaryZh)}</p></section>` : ""}
          ${item.detailsZh ? `<section class="prose-block"><h2>作品介紹</h2><p>${escapeHtml(item.detailsZh)}</p></section>` : ""}
          ${item.visualAnalysisZh ? `<section class="prose-block ai-prose">${icon("sparkle")}<div><h2>AI 視覺觀察</h2><p>${escapeHtml(item.visualAnalysisZh)}</p></div></section>` : ""}
          <section class="prose-block source-block"><h2>參考來源 <span class="verification-label inline">${item.sourceStatus === "sourced" ? "已附來源" : item.sourceStatus === "partial" ? "部分附來源" : "未核實"}</span></h2>${renderSourceLinks(item.sources)}</section>
          <section class="visit-record"><p class="eyebrow">VISIT RECORD</p><h2>參觀紀錄</h2><dl><div><dt>參觀日期</dt><dd>${escapeHtml(item.visitDate || "尚未記錄")}</dd></div><div><dt>地點</dt><dd>${escapeHtml([item.venue, item.location].filter(Boolean).join(" · ") || "尚未記錄")}</dd></div><div><dt>展覽</dt><dd>${escapeHtml(item.exhibition || "尚未記錄")}</dd></div></dl>${item.notes ? `<p class="personal-note">${escapeHtml(item.notes)}</p>` : ""}</section>
        </article>
      </div>
    </section>`;
}

function renderAccount(state) {
  const user = state.user;
  return `
    <section class="page-heading"><div><p class="eyebrow">ACCOUNT</p><h1>帳戶設定</h1><p class="page-lead">查看目前登入狀態與資料保存方式。</p></div></section>
    <section class="account-layout">
      <div class="account-card panel"><div class="account-profile">${avatar(user)}<div><span class="eyebrow">展示帳戶</span><h2>${escapeHtml(user.displayName)}</h2><p>${escapeHtml(user.email)}</p></div></div><div class="account-divider"></div><div class="account-row"><span>登入方式</span><strong>模擬 Google 登入</strong></div><div class="account-row"><span>收藏數量</span><strong>${state.allArtworks.length} 件</strong></div><button class="button button-secondary" type="button" data-action="logout">登出展示帳戶</button></div>
      <aside class="account-note panel">${icon("lock")}<h2>你的資料只在這個瀏覽器保存</h2><p>此階段使用本機模擬服務：作品資訊存在瀏覽器儲存空間，圖片存在 IndexedDB。清除網站資料會移除本機收藏。正式版串接 Firebase 後，才會改為 Google 登入與私人雲端儲存。</p><span class="mock-badge">前端模擬模式</span></aside>
    </section>`;
}

export function renderApp(state) {
  if (state.view === "login") return renderLogin();
  let content = "";
  if (state.view === "home") content = renderHome(state);
  if (state.view === "recognition") content = renderRecognition(state);
  if (state.view === "collection") content = renderCollection(state);
  if (state.view === "edit") content = renderEdit(state);
  if (state.view === "detail") content = renderDetail(state);
  if (state.view === "account") content = renderAccount(state);
  return renderShell(state, content);
}

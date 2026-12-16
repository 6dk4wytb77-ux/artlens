import { belongsToExhibition, getArtworkExhibitionId } from "../domain/exhibition.js";

export function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function localDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function safeExternalUrl(value) {
  const url = String(value || "").trim();
  return /^https?:\/\//i.test(url) ? escapeHtml(url) : "";
}

const icons = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/></svg>',
  collection: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  exhibition: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18M5 20V8l7-4 7 4v12M9 11h1m4 0h1m-6 4h1m4 0h1m-3 5v-4"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4zM14.5 6l3.5 3.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5"/></svg>',
  external: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6m0-6-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.6 6.4L20 11l-6.4 1.6L12 19l-1.6-6.4L4 11l6.4-1.6zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>'
};

function icon(name, extra = "") {
  return `<span class="icon ${extra}">${icons[name] || ""}</span>`;
}

function avatar(user = {}) {
  const initial = (user.displayName || "A").trim().slice(0, 1);
  return `<span class="avatar" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

function sidebarLink(view, current, label, symbol) {
  const active = current === view;
  return `<button class="nav-link ${active ? "active" : ""}" type="button" data-action="navigate" data-view="${view}" aria-label="${label}" title="${label}" ${active ? 'aria-current="page"' : ""}>${icon(symbol)}<span>${label}</span></button>`;
}

function renderLogin(state = {}) {
  return `
    <main class="login-page">
      <section class="login-story">
        <div class="wordmark wordmark-light"><span class="brand-mark">A</span><span>ArtLens <b>AI</b></span></div>
        <div class="story-copy">
          <p class="eyebrow light-eyebrow">藝術，近一點</p>
          <h1>把每一次藝術相遇<br />留成自己的記錄。</h1>
          <p class="story-description">手動建立作品與展覽資料，再向 AI 詢問作品內容、創作背景與畫家故事。</p>
          <div class="story-art" role="img" aria-label="日光下的風景作品示意圖"><span class="story-sun"></span><span class="story-hill hill-back"></span><span class="story-hill hill-front"></span><span class="story-person"></span></div>
          <div class="story-caption"><span>01 / 03</span><span>記錄、提問、回味</span></div>
        </div>
        <p class="login-footer">ARTLENS AI <span>藝術探索與私人圖鑑</span></p>
      </section>
      <section class="login-panel"><div class="login-panel-inner">
        <p class="eyebrow">你的藝術圖鑑，從這裡開始</p><h2>歡迎回來</h2>
        <p class="muted">登入後手動記錄作品與展覽，並使用 AI 問答探索藝術故事。</p>
        <button class="button button-google" type="button" data-action="login" ${state.loginBusy ? "disabled" : ""}><span class="google-g" aria-hidden="true">G</span><span>${state.loginBusy ? "正在連線 Google…" : "使用 Google 帳戶登入"}</span>${icon("arrow", "button-end-icon")}</button>
        ${state.loginError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.loginError)}</p>` : ""}
        <div class="demo-note">${icon("lock")}<span><strong>安全登入與資料說明</strong><br />使用 Firebase Authentication 驗證 Google 帳戶。作品與展覽紀錄保存在目前瀏覽器；Gemini 問答透過 Firebase AI Logic 呼叫。</span></div>
        <div class="login-benefits"><div><span class="benefit-number">01</span><span>手動建立作品資料</span></div><div><span class="benefit-number">02</span><span>記錄展覽、評分與心得</span></div><div><span class="benefit-number">03</span><span>向 Gemini 詢問藝術故事</span></div></div>
        <p class="privacy-line">${icon("lock")}作品照片僅保存在目前瀏覽器</p>
      </div></section>
    </main>`;
}

function renderShell(state, content) {
  const user = state.user || {};
  const exhibitionActive = ["exhibitions", "exhibition-detail", "exhibition-edit"].includes(state.view);
  const artworkActive = ["collection", "detail", "edit"].includes(state.view);
  const themeActive = ["themes", "theme-detail", "theme-edit"].includes(state.view);
  return `
    <div class="app-shell">
      <aside class="sidebar" aria-label="主要導覽">
        <button class="wordmark" type="button" data-action="navigate" data-view="home"><span class="brand-mark">A</span><span>ArtLens <b>AI</b></span></button>
        <div class="sidebar-label">工作區</div><nav class="side-nav">
          ${sidebarLink("home", state.view, "首頁", "home")}${sidebarLink("collection", artworkActive ? "collection" : state.view, "我的作品", "collection")}${sidebarLink("exhibitions", exhibitionActive ? "exhibitions" : state.view, "展覽與心得", "exhibition")}${sidebarLink("recap", state.view, "藝術旅程回顧", "sparkle")}${sidebarLink("map", state.view, "觀展地圖", "exhibition")}${sidebarLink("themes", themeActive ? "themes" : state.view, "主題收藏", "collection")}${sidebarLink("plans", state.view, "待看清單", "exhibition")}${sidebarLink("account", state.view, "帳戶設定", "user")}
        </nav>
        <div class="sidebar-bottom"><div class="privacy-card">${icon("lock")}<span><strong>私人圖鑑</strong><small>目前資料保存在本機</small></span></div><button class="user-button" type="button" data-action="navigate" data-view="account">${avatar(user)}<span><strong>${escapeHtml(user.displayName || "ArtLens 會員")}</strong><small>Google 帳戶</small></span><span class="user-chevron">⌄</span></button></div>
      </aside>
      <div class="main-column">
        <header class="topbar"><div class="topbar-brand">${icon("home")}<span>ArtLens AI</span></div><div class="mock-status" aria-live="polite"><span class="status-dot ${state.firebaseStatus?.state === "ready" ? "connected" : state.firebaseStatus?.state === "error" ? "connection-error" : ""}"></span>${state.firebaseStatus?.state === "ready" ? `Firebase ${escapeHtml(state.firebaseStatus.projectId)} 已初始化 · Google 登入 · 作品資料為本機` : "Firebase AI Logic · Google 登入"}</div><button class="topbar-user" type="button" data-action="navigate" data-view="account" aria-label="帳戶設定">${avatar(user)}<span>${escapeHtml(user.displayName || "ArtLens 會員")}</span></button></header>
        <main class="main-content" id="main-content">${content}</main>
        <nav class="mobile-nav" aria-label="手機導覽"><button class="${state.view === "home" ? "active" : ""}" data-action="navigate" data-view="home" type="button">${icon("home")}<span>首頁</span></button><button class="${artworkActive ? "active" : ""}" data-action="navigate" data-view="collection" type="button">${icon("collection")}<span>作品</span></button><button class="${exhibitionActive ? "active" : ""}" data-action="navigate" data-view="exhibitions" type="button">${icon("exhibition")}<span>展覽</span></button><button class="${["map", "recap", "themes", "plans"].includes(state.view) ? "active" : ""}" data-action="navigate" data-view="map" type="button">${icon("exhibition")}<span>探索</span></button><button class="${state.view === "account" ? "active" : ""}" data-action="navigate" data-view="account" type="button">${icon("user")}<span>帳戶</span></button></nav>
        ${state.toast ? `<div class="toast ${state.toast.type || ""}" role="status">${escapeHtml(state.toast.message)}</div>` : ""}
      </div>
    </div>`;
}

function artworkImage(artwork, className = "") {
  const src = artwork.displayImageUrl || artwork.imageUrl || "";
  const title = artwork.titleZh || "目前選擇的作品";
  return src ? `<img class="${className}" src="${escapeHtml(src)}" alt="${escapeHtml(title)}" loading="lazy" />` : `<span class="${className} artwork-no-image" role="img" aria-label="${escapeHtml(title)}尚未上傳圖片">${icon("collection")}<span>未上傳圖片</span></span>`;
}

function renderArtworkCard(artwork) {
  const visit = artwork.visitDate ? artwork.visitDate.slice(0, 7).replace("-", ".") : "尚未記錄";
  return `<button class="artwork-card" type="button" data-action="open-artwork" data-id="${escapeHtml(artwork.id)}"><span class="card-image-wrap">${artworkImage(artwork, "card-image")}${artwork.isDemo ? '<span class="demo-tag">展示資料</span>' : ""}</span><span class="card-info"><span class="card-title">${escapeHtml(artwork.titleZh || "未命名作品")}</span><span class="card-artist">${escapeHtml(artwork.artistOriginal || artwork.artistZh || "藝術家未填")}${artwork.creationPeriod ? ` · ${escapeHtml(artwork.creationPeriod)}` : ""}</span><span class="card-meta"><span>參觀 · ${escapeHtml(visit)}</span><span class="card-style">${escapeHtml(artwork.styles?.[0] || "未分類")}</span></span></span></button>`;
}

function renderStars(rating, className = "rating-stars") {
  const numeric = Number(rating) || 0;
  return `<span class="${className}" aria-label="${numeric ? `${numeric} 顆星` : "尚未評分"}">${[1, 2, 3, 4, 5].map((star) => `<span class="${star <= numeric ? "filled" : ""}" aria-hidden="true">★</span>`).join("")}</span>`;
}

function renderExhibitionCard(item, state = {}) {
  const date = item.visitDate || "日期未記錄";
  const artworkCount = (state.allArtworks || []).filter((artwork) => belongsToExhibition(artwork, item)).length;
  return `<article class="exhibition-card panel"><div class="exhibition-card-top">${icon("exhibition")}<span>${escapeHtml(date)}</span></div><h3><button class="exhibition-title-button" type="button" data-action="open-exhibition" data-id="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button></h3><p class="exhibition-venue">${escapeHtml([item.venue, item.location].filter(Boolean).join(" · ") || "地點未記錄")}</p><div class="exhibition-rating">${renderStars(item.rating)}<span>${item.rating ? `${item.rating}.0` : "未評分"}</span></div>${item.review ? `<p class="exhibition-review">${escapeHtml(item.review)}</p>` : '<p class="exhibition-review muted">尚未撰寫心得</p>'}<div class="exhibition-card-footer"><span>${artworkCount} 幅作品</span><button class="text-button" type="button" data-action="edit-exhibition" data-id="${escapeHtml(item.id)}">編輯紀錄 ${icon("arrow")}</button></div></article>`;
}

function renderHome(state) {
  const recent = (state.recentArtworks || []).slice(0, 3);
  const exhibitions = (state.exhibitions || []).slice(0, 2);
  const upcoming = (state.plannedExhibitions || []).filter((item) => !item.completed && item.targetDate && item.targetDate >= localDateString()).sort((a, b) => a.targetDate.localeCompare(b.targetDate)).slice(0, 2);
  const duePlans = (state.plannedExhibitions || []).filter((item) => !item.completed && item.targetDate && item.targetDate <= localDateString());
  return `<section class="page-heading home-heading"><div><p class="eyebrow">YOUR ART JOURNAL</p><h1>記錄你的藝術相遇。</h1><p class="page-lead">手動輸入作品與展覽資料，再向 AI 詢問作品內容和藝術背景。</p></div><span class="heading-stamp">${icon("sparkle")}作品與展覽日記</span></section>
    <section class="feature-shortcuts"><button class="feature-shortcut panel" type="button" data-action="navigate" data-view="recap"><span>✦</span><strong>藝術旅程回顧</strong><small>查看你的觀展足跡與收藏統計</small></button><button class="feature-shortcut panel" type="button" data-action="navigate" data-view="map"><span>⌖</span><strong>觀展地圖</strong><small>用地圖找回去過的展覽</small></button><button class="feature-shortcut panel" type="button" data-action="navigate" data-view="themes"><span>▤</span><strong>主題收藏</strong><small>依自己的標籤整理作品</small></button><button class="feature-shortcut panel" type="button" data-action="navigate" data-view="plans"><span>＋</span><strong>待看清單</strong><small>${upcoming.length ? `${upcoming.length} 個近期展覽待安排` : "收藏想去的展覽並設定日期"}</small></button></section>
    ${duePlans.length ? `<div class="plan-reminder-banner panel"><strong>${duePlans.length} 個展覽到提醒日期了</strong><span>查看待看清單，安排今天或近期的參觀。</span><button class="text-button" type="button" data-action="navigate" data-view="plans">開啟清單 ${icon("arrow")}</button></div>` : ""}
    ${upcoming.length ? `<section class="upcoming-panel panel"><div class="section-heading"><div><p class="eyebrow">UP NEXT</p><h2>近期想看的展覽</h2></div><button class="text-button" type="button" data-action="navigate" data-view="plans">查看清單 ${icon("arrow")}</button></div><div class="upcoming-list">${upcoming.map((item) => `<div><span class="upcoming-date">${escapeHtml(item.targetDate)}</span><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.venue || item.location || "日期已安排")}</span></div>`).join("")}</div></section>` : ""}
    <section class="home-actions"><button class="home-action-card panel" type="button" data-action="new-artwork"><span class="home-action-icon">${icon("plus")}</span><span><strong>手動新增作品</strong><small>輸入作品名稱與你知道的資料，圖片可選填。</small></span>${icon("arrow")}</button><button class="home-action-card panel" type="button" data-action="new-exhibition"><span class="home-action-icon">${icon("exhibition")}</span><span><strong>新增展覽紀錄</strong><small>記下展覽資訊，為參觀體驗評分並寫下心得。</small></span>${icon("arrow")}</button></section>
    <section class="recent-section"><div class="section-heading"><div><p class="eyebrow">YOUR ARTWORKS</p><h2>最近新增的作品</h2></div><button class="text-button" type="button" data-action="navigate" data-view="collection">查看全部 ${icon("arrow")}</button></div><div class="artwork-grid recent-grid">${recent.length ? recent.map(renderArtworkCard).join("") : '<div class="empty-inline">手動新增作品後，記錄會顯示在這裡。</div>'}</div></section>
    <section class="recent-section"><div class="section-heading"><div><p class="eyebrow">YOUR EXHIBITIONS</p><h2>展覽與心得</h2></div><button class="text-button" type="button" data-action="navigate" data-view="exhibitions">查看全部 ${icon("arrow")}</button></div><div class="exhibition-grid">${exhibitions.length ? exhibitions.map((item) => renderExhibitionCard(item, state)).join("") : '<div class="empty-inline">新增展覽紀錄，開始整理每次參觀的感受。</div>'}</div></section>`;
}

function renderCollection(state) {
  const filters = state.filters || { query: "", visitMonth: "", period: "", style: "" };
  const artworks = state.allArtworks || [];
  const styles = [...new Set(artworks.flatMap((item) => item.styles || []))].sort();
  const periods = [...new Set(artworks.map((item) => item.creationPeriod).filter(Boolean))].sort();
  return `<section class="page-heading collection-heading"><div><p class="eyebrow">YOUR ART JOURNAL</p><h1>我的藝術圖鑑</h1><p class="page-lead">每一次遇見作品，都成為日後可尋回的記錄。</p></div><button class="button button-primary add-button" type="button" data-action="new-artwork">${icon("plus")}新增作品</button></section>
    <section class="collection-tools panel" aria-label="搜尋及篩選作品"><label class="search-field">${icon("search")}<input id="collection-query" type="search" placeholder="搜尋作品名稱、藝術家或地點" value="${escapeHtml(filters.query)}" aria-label="搜尋作品名稱、藝術家或地點" /></label><label class="filter-field"><span>參觀月份</span><input id="collection-month" type="month" value="${escapeHtml(filters.visitMonth)}" aria-label="依參觀月份篩選" /></label><label class="filter-field"><span>創作時期</span><select id="collection-period" aria-label="依創作時期篩選"><option value="">全部時期</option>${periods.map((period) => `<option value="${escapeHtml(period)}" ${filters.period === period ? "selected" : ""}>${escapeHtml(period)}</option>`).join("")}</select></label><label class="filter-field"><span>風格</span><select id="collection-style" aria-label="依風格篩選"><option value="">全部風格</option>${styles.map((style) => `<option value="${escapeHtml(style)}" ${filters.style === style ? "selected" : ""}>${escapeHtml(style)}</option>`).join("")}</select></label><button class="clear-filters" type="button" data-action="clear-filters">清除</button></section>
    <div class="collection-summary"><span id="collection-count">共 ${(state.filteredArtworks || []).length} 件作品</span><span>依收藏時間排序</span></div><section id="collection-results" class="artwork-grid collection-grid" aria-live="polite">${renderCollectionResults(state)}</section>`;
}

export function renderCollectionResults(state) {
  const artworks = state.allArtworks || [];
  const filtered = state.filteredArtworks || [];
  const empty = artworks.length ? "找不到符合的作品" : "圖鑑還是空的";
  const help = artworks.length ? "試試清除部分條件，或換個關鍵字搜尋。" : "新增作品時可手動輸入資料，也可選擇上傳圖片。";
  return filtered.length
    ? filtered.map(renderArtworkCard).join("")
    : `<div class="empty-state">${icon("collection")}<h2>${empty}</h2><p>${help}</p>${artworks.length ? '<button class="button button-secondary" data-action="clear-filters" type="button">清除篩選</button>' : '<button class="button button-primary" data-action="new-artwork" type="button">新增作品</button>'}</div>`;
}

function field(label, name, value, options = {}) {
  const { required = false, type = "text", placeholder = "", wide = false, rows = 0, maxLength } = options;
  const cls = wide ? "form-field form-field-wide" : "form-field";
  const requiredMark = required ? '<span class="required-mark">*</span>' : "";
  const length = maxLength ? `maxlength="${maxLength}"` : "";
  const control = rows
    ? `<textarea id="field-${name}" name="${name}" rows="${rows}" placeholder="${escapeHtml(placeholder)}" ${length}>${escapeHtml(value || "")}</textarea>`
    : `<input id="field-${name}" name="${name}" type="${type}" value="${escapeHtml(value || "")}" placeholder="${escapeHtml(placeholder)}" ${required ? "required" : ""} ${length} />`;
  return `<label class="${cls}" for="field-${name}"><span>${label}${requiredMark}</span>${control}</label>`;
}

function renderArtworkExhibitionSelect(state, draft) {
  const exhibitions = state.exhibitions || [];
  const selectedId = getArtworkExhibitionId(draft, exhibitions);
  return `<div class="form-field form-field-wide exhibition-select-field"><label for="field-exhibitionId">所屬展覽</label><div class="exhibition-select-row"><select id="field-exhibitionId" name="exhibitionId" aria-label="選擇已建立的展覽"><option value="">未指定展覽</option>${exhibitions.map((item) => `<option value="${escapeHtml(item.id)}" ${selectedId === item.id ? "selected" : ""}>${escapeHtml(item.title)}${item.visitDate ? ` · ${escapeHtml(item.visitDate)}` : ""}</option>`).join("")}</select><button class="button button-secondary" type="button" data-action="new-exhibition">${icon("plus")}新增展覽</button></div><small>${exhibitions.length ? "選擇展覽後會自動帶入參觀日期、場館與城市；仍可再修改。" : "目前還沒有展覽；新增後會帶入日期、場館與城市，並返回作品表單。"}</small></div>`;
}

function renderArtworkLookup(state) {
  return `<section class="artwork-lookup-panel" aria-labelledby="artwork-lookup-heading"><div class="artwork-lookup-heading"><span class="assistant-mark">${icon("sparkle")}</span><div><p class="eyebrow">ARTLENS AI</p><h2 id="artwork-lookup-heading">查詢作品相關資料</h2><p>可依作品名稱、藝術家與目前填寫內容提問。</p></div></div><label class="visually-hidden" for="artwork-lookup-question">輸入想查詢的作品資料</label><textarea id="artwork-lookup-question" rows="2" maxlength="1200" placeholder="例如：這件作品的創作背景和時代特色是什麼？">${escapeHtml(state.artworkLookupQuestion || "")}</textarea><button class="button button-secondary" type="button" data-action="lookup-artwork-info" ${state.artworkLookupBusy ? "disabled" : ""}>${state.artworkLookupBusy ? "AI 查詢中…" : "使用 AI 查詢"}${icon("arrow")}</button>${state.assistantConfigured === false ? '<p class="form-error form-error-box" role="status">Gemini 問答尚未啟用：請先設定 Firebase App Check 的 reCAPTCHA Enterprise site key。</p>' : ""}${state.artworkLookupError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.artworkLookupError)}</p>` : ""}${state.artworkLookupBusy ? '<p class="artwork-lookup-status" role="status">正在整理作品資料…</p>' : ""}${state.artworkLookupAnswer ? `<div class="artwork-lookup-answer"><strong>AI 查詢結果</strong><p>${escapeHtml(state.artworkLookupAnswer)}</p><button class="text-button" type="button" data-action="apply-artwork-lookup">附加至作品詳細介紹</button></div>` : ""}${state.artworkLookupNotice ? `<p class="artwork-lookup-status" role="status">${escapeHtml(state.artworkLookupNotice)}</p>` : ""}<p class="artwork-lookup-disclaimer">AI 內容可能不完整或有誤。回答不會自動存入作品資料，你可以檢視後再選擇附加。</p></section>`;
}

function renderEdit(state) {
  const draft = state.draft || {};
  const editing = Boolean(draft.id);
  const image = state.selectedPreviewUrl || state.detailImageUrl || draft.imageUrl || "";
  return `<section class="form-page"><div class="form-page-heading"><button class="back-button" type="button" data-action="cancel-edit">${icon("back")}返回</button><p class="eyebrow">COLLECTION DETAILS</p><h1>${editing ? "編輯作品" : "手動新增作品"}</h1><p class="muted">作品名稱為必填，其他資訊及圖片都可依需要補充。</p></div>
    <form id="artwork-form" class="edit-layout"><div class="edit-main panel">${state.formError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.formError)}</p>` : ""}<div class="form-section-heading"><span class="section-number">01</span><div><h2>作品資料</h2><p>直接輸入你知道的內容；不必使用圖片辨識。</p></div></div>
      <div class="image-picker-row"><input class="visually-hidden" id="artwork-image-input" type="file" accept="image/jpeg,image/png,image/webp" /><div class="image-picker-preview">${image ? artworkImage({ ...draft, displayImageUrl: image }, "edit-preview-image") : `${icon("collection")}<span>沒有圖片也可以保存作品</span>`}</div><div><button class="button button-secondary" type="button" data-action="pick-artwork-image">${icon("plus")}${image ? "更換圖片" : "選擇圖片"}</button>${state.selectedPreviewUrl ? '<button class="text-button" type="button" data-action="clear-image">移除新圖片</button>' : ""}<p class="muted small-copy">選填，JPG、PNG 或 WebP，最大 10 MB。</p></div></div>
      <div class="form-grid">${field("作品名稱", "titleZh", draft.titleZh, { required: true, placeholder: "例如：星夜" })}${field("原文名稱", "titleOriginal", draft.titleOriginal, { placeholder: "Artwork title" })}${field("藝術家", "artistZh", draft.artistZh, { placeholder: "中文姓名" })}${field("藝術家原文", "artistOriginal", draft.artistOriginal, { placeholder: "Artist name" })}${field("創作年代／時期", "creationPeriod", draft.creationPeriod, { placeholder: "例如：1889" })}${field("媒材", "medium", draft.medium, { placeholder: "例如：油彩、畫布" })}${field("風格標籤", "styles", (draft.styles || []).join("，"), { placeholder: "以逗號分隔，例如：後印象派、風景畫", wide: true })}${field("我的自訂標籤", "customTags", (draft.customTags || []).join("，"), { placeholder: "以逗號分隔，例如：最喜歡、想再研究、藍色", wide: true })}<div class="form-field form-field-wide"><span>加入主題收藏</span><div class="theme-check-list">${(state.collections || []).length ? state.collections.map((collection) => `<label><input type="checkbox" name="collectionIds" value="${escapeHtml(collection.id)}" ${(draft.collectionIds || []).includes(collection.id) ? "checked" : ""} /><span>${escapeHtml(collection.title)}</span></label>`).join("") : `<small>尚未建立主題收藏。</small>`}<button class="inline-link" type="button" data-action="new-theme-from-artwork">新增主題</button></div></div>${field("作品摘要", "summaryZh", draft.summaryZh, { placeholder: "簡短描述作品", rows: 3, wide: true })}${field("詳細介紹", "detailsZh", draft.detailsZh, { placeholder: "補充作品背景、故事或你的觀察", rows: 4, wide: true })}</div>${renderArtworkLookup(state)}
      <div class="form-section-heading visit-heading"><span class="section-number">02</span><div><h2>參觀紀錄</h2><p>選填；展覽名稱從已建立的展覽中選擇。</p></div></div><div class="form-grid">${renderArtworkExhibitionSelect(state, draft)}${field("參觀日期", "visitDate", draft.visitDate, { type: "date" })}${field("地點／場館", "venue", draft.venue, { placeholder: "例如：美術館名稱" })}${field("城市或地點", "location", draft.location, { placeholder: "例如：臺北" })}${field("個人備註", "notes", draft.notes, { placeholder: "記下當時的感受", rows: 3, wide: true })}</div>
    </div><aside class="edit-aside"><div class="save-panel panel">${icon("lock")}<strong>私人作品圖鑑</strong><p>目前作品資料保存在這個瀏覽器中。儲存後可從作品詳情使用 Gemini AI 問答。</p><button class="button button-primary button-wide" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "正在保存…" : editing ? "儲存修改" : "保存作品"}</button><button class="button button-quiet button-wide" type="button" data-action="cancel-edit">取消</button></div></aside></form></section>`;
}

function renderAssistant(state, item) {
  const modes = [["question", "詢問作品"], ["artworkBackground", "作品背景"], ["artistBackground", "畫家背景"]];
  const messages = state.assistantMessages || [];
  return `<section class="assistant-panel panel" aria-labelledby="assistant-heading"><div class="assistant-heading"><span class="assistant-mark">${icon("sparkle")}</span><div><p class="eyebrow">ARTLENS AI</p><h2 id="assistant-heading">和 AI 一起讀作品</h2><p>點選作品或畫家背景即可取得介紹；也可輸入自訂問題。Gemini 會參考目前作品資料回答。</p></div></div>
    <div class="assistant-modes" role="group" aria-label="AI 問答主題">${modes.map(([mode, label]) => `<button type="button" class="assistant-mode ${state.assistantMode === mode ? "active" : ""}" data-action="assistant-mode" data-mode="${mode}" aria-pressed="${state.assistantMode === mode}" ${state.assistantBusy ? "disabled" : ""}>${label}</button>`).join("")}</div>${state.formError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.formError)}</p>` : ""}
    <div class="assistant-messages" aria-live="polite">${messages.length ? messages.map((message) => `<article class="assistant-message ${message.role === "user" ? "user-message" : message.role === "error" ? "error-message" : "ai-message"}"><strong>${message.role === "user" ? "你" : message.role === "error" ? "連線提示" : "ArtLens AI"}</strong><p>${escapeHtml(message.text)}</p></article>`).join("") : `<p class="assistant-empty">例如：「這幅畫的夜空為什麼有旋轉的筆觸？」</p>`}${state.assistantBusy ? '<div class="assistant-message ai-message assistant-thinking" role="status"><strong>ArtLens AI</strong><p>正在整理回答…</p></div>' : ""}</div>
    <form id="assistant-form" class="assistant-form"><label class="visually-hidden" for="assistant-question">輸入想詢問的內容</label><textarea id="assistant-question" rows="2" maxlength="1200" placeholder="輸入你想了解的內容…">${escapeHtml(state.assistantQuestion || "")}</textarea><button class="button button-primary" type="submit" ${state.assistantBusy ? "disabled" : ""}>${state.assistantBusy ? "回答中…" : "送出問題"}${icon("arrow")}</button></form>${state.assistantConfigured === false ? '<p class="form-error form-error-box" role="status">Gemini 問答尚未啟用：請在 Firebase App Check 設定 reCAPTCHA Enterprise，並填入 Firebase 設定中的 site key。</p>' : ""}<div class="assistant-notice">${icon("lock")}<span>送出後，問題與目前頁面的作品資料會傳送至 Firebase AI Logic／Gemini 以產生回答。作品圖片不會傳送。AI 內容可能有誤，重要資料請再查證。</span></div>
    ${messages.length ? `<button class="text-button clear-chat" type="button" data-action="clear-assistant">清除對話紀錄</button>` : ""}</section>`;
}

function renderDetail(state) {
  const item = state.currentArtwork;
  if (!item) return `<section class="empty-state panel"><h1>找不到這筆作品</h1><button class="button button-primary" data-action="navigate" data-view="collection" type="button">返回我的作品</button></section>`;
  const exhibition = state.exhibitions?.find((entry) => entry.id === item.exhibitionId);
  const exhibitionName = exhibition?.title || item.exhibition || "尚未記錄";
  return `<section class="detail-page"><div class="result-topline"><button class="back-button" type="button" data-action="navigate" data-view="collection">${icon("back")}返回我的作品</button><div class="detail-actions"><button class="button button-secondary" type="button" data-action="edit-artwork" data-id="${escapeHtml(item.id)}">${icon("edit")}編輯</button><button class="button button-danger-quiet" type="button" data-action="confirm-delete-artwork">${icon("trash")}刪除</button></div></div>
    ${state.confirmDeleteArtwork ? `<div class="confirm-banner" role="alert"><div><strong>確定刪除這筆作品？</strong><span>作品資料與對應圖片會一併移除。</span></div><button class="button button-quiet" type="button" data-action="cancel-delete-artwork">取消</button><button class="button button-danger" type="button" data-action="delete-artwork">確認刪除</button></div>` : ""}
    <div class="detail-layout"><div class="detail-visual">${artworkImage({ ...item, displayImageUrl: state.detailImageUrl || item.displayImageUrl || item.imageUrl }, "detail-image")}<span>${item.isDemo ? "展示資料" : "私人作品記錄"}</span></div><article class="detail-content"><p class="eyebrow">ARTWORK RECORD</p><h1>${escapeHtml(item.titleZh)}</h1><p class="detail-original">${escapeHtml(item.titleOriginal || "原文名稱未填")}</p><p class="detail-artist">${escapeHtml(item.artistOriginal || item.artistZh || "藝術家未填")}${item.creationPeriod ? ` · ${escapeHtml(item.creationPeriod)}` : ""}</p><div class="tag-list">${(item.styles || []).map((style) => `<span>${escapeHtml(style)}</span>`).join("")}${(item.customTags || []).map((tag) => `<span class="custom-tag">${escapeHtml(tag)}</span>`).join("")}${item.medium ? `<span>${escapeHtml(item.medium)}</span>` : ""}</div>${(item.collectionIds || []).length ? `<div class="detail-theme-links">${(state.collections || []).filter((entry) => item.collectionIds.includes(entry.id)).map((entry) => `<button class="theme-chip" type="button" data-action="open-theme" data-id="${escapeHtml(entry.id)}">${escapeHtml(entry.title)}</button>`).join("")}</div>` : ""}${item.summaryZh ? `<section class="prose-block"><h2>作品摘要</h2><p>${escapeHtml(item.summaryZh)}</p></section>` : ""}${item.detailsZh ? `<section class="prose-block"><h2>作品介紹</h2><p>${escapeHtml(item.detailsZh)}</p></section>` : ""}
      <section class="visit-record"><p class="eyebrow">VISIT RECORD</p><h2>參觀紀錄</h2><dl><div><dt>參觀日期</dt><dd>${escapeHtml(item.visitDate || "尚未記錄")}</dd></div><div><dt>地點</dt><dd>${escapeHtml([item.venue, item.location].filter(Boolean).join(" · ") || "尚未記錄")}</dd></div><div><dt>展覽</dt><dd>${exhibition?.id ? `<button class="inline-link" type="button" data-action="open-exhibition" data-id="${escapeHtml(exhibition.id)}">${escapeHtml(exhibitionName)} ${icon("arrow")}</button>` : escapeHtml(exhibitionName)}</dd></div></dl>${item.notes ? `<p class="personal-note">${escapeHtml(item.notes)}</p>` : ""}</section>
    </article></div>${renderAssistant(state, item)}</section>`;
}

function renderExhibitions(state) {
  const items = state.exhibitions || [];
  return `<section class="page-heading"><div><p class="eyebrow">EXHIBITION JOURNAL</p><h1>展覽與心得</h1><p class="page-lead">整理看過的展覽，並把每個展覽中的作品集中在一起。</p></div><button class="button button-primary add-button" type="button" data-action="new-exhibition">${icon("plus")}新增展覽</button></section><section class="exhibition-grid exhibition-list">${items.length ? items.map((item) => renderExhibitionCard(item, state)).join("") : `<div class="empty-state exhibition-empty">${icon("exhibition")}<h2>還沒有展覽紀錄</h2><p>新增展覽名稱、參觀日期、評分和心得，日後可以回顧每次藝術體驗。</p><button class="button button-primary" type="button" data-action="new-exhibition">新增展覽紀錄</button></div>`}</section>`;
}

function renderExhibitionDetail(state) {
  const item = state.currentExhibition;
  if (!item) return `<section class="empty-state panel"><h1>找不到這筆展覽</h1><button class="button button-primary" data-action="navigate" data-view="exhibitions" type="button">返回展覽與心得</button></section>`;
  const artworks = (state.allArtworks || []).filter((artwork) => belongsToExhibition(artwork, item));
  const photos = (item.photos || []).filter((photo) => photo.displayUrl);
  const photoSection = photos.length ? `<section class="recent-section exhibition-photo-section"><div class="section-heading"><div><p class="eyebrow">EXHIBITION PHOTOS</p><h2>展覽照片 <span class="count-badge">${photos.length}</span></h2></div></div><div class="exhibition-photo-grid">${photos.map((photo, index) => `<figure class="exhibition-photo-tile"><img src="${escapeHtml(photo.displayUrl)}" alt="${escapeHtml(`${item.title} 展覽照片 ${index + 1}`)}" loading="lazy" /></figure>`).join("")}</div></section>` : "";
  return `<section class="detail-page exhibition-detail-page"><div class="result-topline"><button class="back-button" type="button" data-action="navigate" data-view="exhibitions">${icon("back")}返回展覽與心得</button><div class="detail-actions"><button class="button button-secondary" type="button" data-action="edit-exhibition" data-id="${escapeHtml(item.id)}">${icon("edit")}編輯展覽</button><button class="button button-danger-quiet" type="button" data-action="confirm-delete-exhibition">${icon("trash")}刪除</button></div></div>${state.confirmDeleteExhibition ? `<div class="confirm-banner" role="alert"><div><strong>確定刪除此展覽紀錄？</strong><span>關聯作品會保留，並解除與此展覽的連結。</span></div><button class="button button-quiet" type="button" data-action="cancel-delete-exhibition">取消</button><button class="button button-danger" type="button" data-action="delete-exhibition">確認刪除</button></div>` : ""}<section class="exhibition-detail-summary panel"><p class="eyebrow">EXHIBITION JOURNAL</p><h1>${escapeHtml(item.title)}</h1><p class="exhibition-venue">${escapeHtml([item.venue, item.location].filter(Boolean).join(" · ") || "地點未記錄")}${item.visitDate ? ` · 參觀 ${escapeHtml(item.visitDate)}` : ""}</p><div class="exhibition-rating">${renderStars(item.rating)}<span>${item.rating ? `${item.rating}.0 / 5` : "尚未評分"}</span></div>${item.description ? `<p class="exhibition-description">${escapeHtml(item.description)}</p>` : ""}${item.review ? `<div class="exhibition-detail-review"><h2>參觀心得</h2><p>${escapeHtml(item.review)}</p></div>` : ""}</section>${photoSection}<section class="recent-section exhibition-artworks-section"><div class="section-heading"><div><p class="eyebrow">ARTWORKS IN THIS EXHIBITION</p><h2>展覽中的作品 <span class="count-badge">${artworks.length}</span></h2></div><button class="button button-secondary" type="button" data-action="new-artwork">${icon("plus")}新增作品</button></div><div class="artwork-grid collection-grid">${artworks.length ? artworks.map(renderArtworkCard).join("") : `<div class="empty-state">${icon("collection")}<h2>這個展覽還沒有作品</h2><p>新增作品時選擇此展覽，作品就會集中顯示在這裡。</p><button class="button button-primary" type="button" data-action="new-artwork">新增作品</button></div>`}</div></section></section>`;
}

function renderExhibitionPhotoEditor(state, draft) {
  const existing = draft.photos || [];
  const pending = state.selectedExhibitionFiles || [];
  return `<section class="exhibition-photo-editor form-field-wide"><div class="exhibition-photo-editor-heading"><div><strong>展覽照片</strong><p>可一次選取多張 JPG、PNG 或 WebP；每張最多 10 MB，最多 20 張。</p></div><button class="button button-secondary" type="button" data-action="pick-exhibition-photos">${icon("plus")}新增照片</button></div><input class="visually-hidden" id="exhibition-image-input" type="file" accept="image/jpeg,image/png,image/webp" multiple />${existing.length || pending.length ? `<div class="exhibition-photo-grid exhibition-photo-edit-grid">${existing.map((photo, index) => `<figure class="exhibition-photo-tile">${photo.displayUrl ? `<img src="${escapeHtml(photo.displayUrl)}" alt="${escapeHtml(`${draft.title || "展覽"} 現有照片 ${index + 1}`)}" />` : '<span class="photo-missing">無法載入照片</span>'}<button class="photo-remove-button" type="button" data-action="remove-exhibition-photo" data-id="${escapeHtml(photo.id)}" aria-label="移除這張展覽照片">移除</button></figure>`).join("")}${pending.map((photo, index) => `<figure class="exhibition-photo-tile"><img src="${escapeHtml(photo.previewUrl)}" alt="${escapeHtml(`${draft.title || "展覽"} 新增照片 ${index + 1}`)}" /><span class="photo-new-badge">新照片</span><button class="photo-remove-button" type="button" data-action="remove-pending-exhibition-photo" data-id="${escapeHtml(photo.id)}" aria-label="移除這張待新增照片">移除</button></figure>`).join("")}</div>` : `<p class="exhibition-photo-empty">尚未加入照片。可一次選擇多張，之後也能在展覽詳情中查看。</p>`}</section>`;
}

function renderExhibitionEdit(state) {
  const draft = state.draft || {};
  const editing = Boolean(draft.id);
  return `<section class="form-page"><div class="form-page-heading"><button class="back-button" type="button" data-action="cancel-edit">${icon("back")}返回展覽與心得</button><p class="eyebrow">EXHIBITION JOURNAL</p><h1>${editing ? "編輯展覽心得" : "新增展覽心得"}</h1><p class="muted">記下展覽資訊與你的參觀感受。</p></div>${state.confirmDeleteExhibition ? `<div class="confirm-banner" role="alert"><div><strong>確定刪除此展覽紀錄？</strong><span>這項評分與心得將從本機移除。</span></div><button class="button button-quiet" type="button" data-action="cancel-delete-exhibition">取消</button><button class="button button-danger" type="button" data-action="delete-exhibition">確認刪除</button></div>` : ""}
    <form id="exhibition-form" class="edit-layout exhibition-form-layout"><div class="edit-main panel">${state.formError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.formError)}</p>` : ""}<div class="form-section-heading"><span class="section-number">01</span><div><h2>展覽資料</h2><p>展覽名稱必填，其他內容可選填。</p></div></div><div class="form-grid">${field("展覽名稱", "title", draft.title, { required: true, placeholder: "例如：印象派的光與色彩" })}${field("展覽場館", "venue", draft.venue, { placeholder: "例如：國立美術館" })}${field("城市或地點", "location", draft.location, { placeholder: "例如：臺中" })}${field("參觀日期", "visitDate", draft.visitDate, { type: "date" })}${field("展覽簡介", "description", draft.description, { placeholder: "展覽主題或印象", rows: 3, wide: true })}</div>${renderExhibitionPhotoEditor(state, draft)}<div class="form-section-heading visit-heading"><span class="section-number">02</span><div><h2>評分與心得</h2><p>評分可留白；心得最多 5,000 字。</p></div></div><fieldset class="rating-picker"><legend>整體評分</legend><div class="rating-options">${[1, 2, 3, 4, 5].map((star) => `<label class="${Number(draft.rating) >= star ? "filled" : ""}"><input type="radio" name="rating" value="${star}" ${Number(draft.rating) === star ? "checked" : ""} /><span aria-label="${star} 顆星">★</span></label>`).join("")}<label class="rating-clear"><input type="radio" name="rating" value="" ${!draft.rating ? "checked" : ""} /><span>不評分</span></label></div></fieldset><div class="form-grid">${field("參觀心得", "review", draft.review, { placeholder: "記下最喜歡的作品、展覽動線或參觀感受…", rows: 7, wide: true, maxLength: 5000 })}</div></div><aside class="edit-aside"><div class="save-panel panel">${icon("exhibition")}<strong>保存展覽心得</strong><p>評分、心得與照片會保存在目前瀏覽器。</p><button class="button button-primary button-wide" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "正在保存…" : editing ? "儲存修改" : "儲存展覽紀錄"}</button><button class="button button-quiet button-wide" type="button" data-action="cancel-edit">取消</button>${editing ? `<button class="button button-danger-quiet button-wide" type="button" data-action="confirm-delete-exhibition">${icon("trash")}刪除此紀錄</button>` : ""}</div></aside></form></section>`;
}

function renderRecap(state) {
  const dated = (state.exhibitions || []).filter((item) => item.visitDate);
  const years = [...new Set(dated.map((item) => item.visitDate.slice(0, 4)))].sort().reverse();
  const year = state.recapYear || "all";
  const visits = dated.filter((item) => year === "all" || item.visitDate.startsWith(year));
  const artworks = (state.allArtworks || []).filter((item) => item.visitDate && (year === "all" || item.visitDate.startsWith(year)));
  const cities = new Set(visits.map((item) => item.location).filter(Boolean));
  const rated = visits.filter((item) => Number(item.rating) > 0);
  const average = rated.length ? (rated.reduce((total, item) => total + Number(item.rating), 0) / rated.length).toFixed(1) : "—";
  const monthCounts = Array.from({ length: 12 }, (_, index) => visits.filter((item) => Number(item.visitDate.slice(5, 7)) === index + 1).length);
  const peak = Math.max(1, ...monthCounts);
  const maxMonth = Math.max(...monthCounts);
  const topStyles = Object.entries((state.allArtworks || []).filter((item) => year === "all" || String(item.visitDate || "").startsWith(year)).flatMap((item) => item.styles || []).reduce((counts, style) => { counts[style] = (counts[style] || 0) + 1; return counts; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const recent = [...visits].sort((a, b) => b.visitDate.localeCompare(a.visitDate)).slice(0, 5);
  return `<section class="page-heading"><div><p class="eyebrow">YOUR ART JOURNEY</p><h1>藝術旅程回顧</h1><p class="page-lead">把每一次參觀、喜歡的作品與藝術風格串成自己的旅程。</p></div><label class="filter-field recap-year"><span>回顧年度</span><select id="recap-year"><option value="all" ${year === "all" ? "selected" : ""}>所有年度</option>${years.map((item) => `<option value="${escapeHtml(item)}" ${year === item ? "selected" : ""}>${escapeHtml(item)}</option>`).join("")}</select></label></section>
    <section class="recap-stats"><article class="panel"><span>參觀展覽</span><strong>${visits.length}</strong><small>筆有日期的展覽紀錄</small></article><article class="panel"><span>記錄作品</span><strong>${artworks.length}</strong><small>件有參觀日期的作品</small></article><article class="panel"><span>探索城市</span><strong>${cities.size}</strong><small>個不同地點</small></article><article class="panel"><span>平均評分</span><strong>${average}</strong><small>${rated.length ? `來自 ${rated.length} 筆評分` : "尚無展覽評分"}</small></article></section>
    <section class="recap-layout"><article class="panel recap-chart-panel"><div class="section-heading"><div><p class="eyebrow">VISITS THROUGH THE YEAR</p><h2>每月參觀足跡</h2></div><span class="muted small-copy">${maxMonth ? `最常參觀：${monthCounts.indexOf(maxMonth) + 1} 月` : "新增日期後開始累積"}</span></div><div class="month-chart" role="img" aria-label="每月展覽參觀次數長條圖">${monthCounts.map((count, index) => `<div class="month-bar-column"><span class="month-bar-value">${count || ""}</span><div class="month-bar-track"><span class="month-bar ${count === maxMonth && count > 0 ? "month-bar-peak" : ""}" style="height:${Math.max(count ? 8 : 0, count / peak * 100)}%"></span></div><span class="month-bar-label">${index + 1}月</span></div>`).join("")}</div></article><article class="panel recap-styles"><p class="eyebrow">YOUR ARTISTIC TASTE</p><h2>常見風格</h2>${topStyles.length ? `<ol>${topStyles.map(([style, count]) => `<li><span>${escapeHtml(style)}</span><strong>${count}</strong></li>`).join("")}</ol>` : `<p class="muted">為作品加上風格後，這裡會整理常見主題。</p>`}<button class="text-button" type="button" data-action="navigate" data-view="themes">整理主題收藏 ${icon("arrow")}</button></article></section>
    <section class="recent-section"><div class="section-heading"><div><p class="eyebrow">RECENT VISITS</p><h2>最近的藝術相遇</h2></div><button class="text-button" type="button" data-action="navigate" data-view="map">開啟觀展地圖 ${icon("arrow")}</button></div><div class="recap-timeline">${recent.length ? recent.map((item) => `<article class="recap-timeline-item"><span class="timeline-date">${escapeHtml(item.visitDate)}</span><div><button class="inline-link" type="button" data-action="open-exhibition" data-id="${escapeHtml(item.id)}">${escapeHtml(item.title)} ${icon("arrow")}</button><p>${escapeHtml([item.venue, item.location].filter(Boolean).join(" · ") || "地點未記錄")}</p></div>${renderStars(item.rating)}</article>`).join("") : `<div class="empty-state"><h2>還沒有可回顧的參觀日期</h2><p>在展覽紀錄中填入參觀日期，這裡就會開始整理你的藝術旅程。</p><button class="button button-secondary" type="button" data-action="navigate" data-view="exhibitions">查看展覽紀錄</button></div>`}</div></section>`;
}

function renderMap(state) {
  const places = (state.exhibitions || []).filter((item) => [item.venue, item.location].some((value) => String(value || "").trim()));
  const selected = places.find((item) => item.id === state.mapExhibitionId) || null;
  const query = selected ? [selected.venue, selected.location].filter(Boolean).join(" ") : "";
  const mapUrl = query ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed` : "";
  return `<section class="page-heading"><div><p class="eyebrow">PLACES YOU HAVE VISITED</p><h1>觀展地圖</h1><p class="page-lead">依展覽紀錄中的場館與城市搜尋地圖，找回每一次藝術相遇的地點。</p></div><button class="button button-secondary" type="button" data-action="navigate" data-view="exhibitions">展覽紀錄 ${icon("arrow")}</button></section><div class="map-privacy-note panel">地圖由 Google Maps 提供。選擇地點後，場館與城市文字會傳送給 Google Maps 顯示搜尋結果。</div>${places.length ? `<section class="map-layout"><div class="map-place-list" aria-label="有地點資料的展覽">${places.map((item) => `<button class="map-place ${selected?.id === item.id ? "active" : ""}" type="button" data-action="select-map-place" data-id="${escapeHtml(item.id)}"><span class="map-pin">⌖</span><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml([item.venue, item.location].filter(Boolean).join(" · "))}</small><small>${escapeHtml(item.visitDate || "參觀日期未填")}</small></span></button>`).join("")}</div>${selected ? `<section class="map-frame panel"><div class="map-frame-heading"><div><p class="eyebrow">SELECTED PLACE</p><h2>${escapeHtml(selected.title)}</h2><p>${escapeHtml(query)}</p></div><a class="button button-secondary" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}" target="_blank" rel="noopener noreferrer">在 Google Maps 開啟 ${icon("external")}</a></div><iframe title="${escapeHtml(`${selected.title} 地圖`)}" src="${escapeHtml(mapUrl)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></section>` : `<section class="map-frame panel map-select-prompt"><span class="map-pin">⌖</span><h2>選擇要查看的展覽地點</h2><p>點選左側清單後，才會向 Google Maps 查詢該場館。</p></section>`}</section>` : `<section class="empty-state panel map-empty"><span class="map-pin">⌖</span><h2>還沒有可標示的觀展地點</h2><p>新增展覽紀錄時填入場館或城市，就會出現在這張地圖清單。</p><button class="button button-primary" type="button" data-action="new-exhibition">新增展覽地點</button></section>`}`;
}

function renderThemes(state) {
  const collections = state.collections || [];
  const tags = [...new Set((state.allArtworks || []).flatMap((item) => item.customTags || []))].sort((a, b) => a.localeCompare(b, "zh-Hant"));
  return `<section class="page-heading"><div><p class="eyebrow">YOUR CURATED COLLECTIONS</p><h1>自訂標籤與主題收藏</h1><p class="page-lead">用自己的標籤和主題，把不同展覽遇見的作品重新串在一起。</p></div><button class="button button-primary add-button" type="button" data-action="new-theme">${icon("plus")}建立主題</button></section><section class="recent-section"><div class="section-heading"><div><p class="eyebrow">THEME COLLECTIONS</p><h2>我的主題收藏</h2></div><span class="muted small-copy">${collections.length} 個主題</span></div><div class="theme-grid">${collections.length ? collections.map((item) => { const count = (state.allArtworks || []).filter((artwork) => (artwork.collectionIds || []).includes(item.id)).length; return `<article class="theme-card panel" style="--theme-color:${escapeHtml(item.color || "#8b9e8e")}"><button class="theme-card-main" type="button" data-action="open-theme" data-id="${escapeHtml(item.id)}"><span class="theme-swatch"></span><span class="theme-card-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.description || "尚未新增描述")}</small><em>${count} 件作品</em></span>${icon("arrow")}</button><button class="text-button" type="button" data-action="edit-theme" data-id="${escapeHtml(item.id)}">編輯主題</button></article>`; }).join("") : `<div class="empty-state"><h2>建立第一個主題收藏</h2><p>例如「想再研究的作品」、「旅行中的美術館」或「喜歡的藍色」。</p><button class="button button-primary" type="button" data-action="new-theme">建立主題</button></div>`}</div></section><section class="recent-section"><div class="section-heading"><div><p class="eyebrow">CUSTOM TAGS</p><h2>作品自訂標籤</h2></div><button class="text-button" type="button" data-action="navigate" data-view="collection">到作品中編輯 ${icon("arrow")}</button></div><div class="custom-tag-cloud">${tags.length ? tags.map((tag) => `<button type="button" class="custom-tag-chip" data-action="filter-tag" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)} <span>${(state.allArtworks || []).filter((item) => (item.customTags || []).includes(tag)).length}</span></button>`).join("") : `<p class="muted">編輯任一作品，加入你的自訂標籤。</p>`}</div></section>`;
}

function renderThemeDetail(state) {
  const item = state.currentCollection;
  if (!item) return `<section class="empty-state panel"><h1>找不到這個主題</h1><button class="button button-primary" type="button" data-action="navigate" data-view="themes">返回主題收藏</button></section>`;
  const artworks = (state.allArtworks || []).filter((artwork) => (artwork.collectionIds || []).includes(item.id));
  return `<section class="page-heading"><div><button class="back-button" type="button" data-action="navigate" data-view="themes">${icon("back")}主題收藏</button><p class="eyebrow">CURATED COLLECTION</p><h1>${escapeHtml(item.title)}</h1><p class="page-lead">${escapeHtml(item.description || "收集在這個主題中的作品。")}</p></div><button class="button button-secondary" type="button" data-action="edit-theme" data-id="${escapeHtml(item.id)}">${icon("edit")}編輯主題</button></section><p class="collection-summary">${artworks.length} 件作品</p><section class="artwork-grid collection-grid">${artworks.length ? artworks.map(renderArtworkCard).join("") : `<div class="empty-state"><h2>這個主題還沒有作品</h2><p>編輯作品並將它加入「${escapeHtml(item.title)}」。</p><button class="button button-secondary" type="button" data-action="navigate" data-view="collection">瀏覽作品</button></div>`}</section>`;
}

function renderThemeEdit(state) {
  const draft = state.themeDraft || {};
  const colors = ["#8b9e8e", "#bd9161", "#879caf", "#b37d79", "#9a89aa", "#b7a44f"];
  return `<section class="form-page"><div class="form-page-heading"><button class="back-button" type="button" data-action="cancel-theme-edit">${icon("back")}返回主題收藏</button><p class="eyebrow">CURATED COLLECTION</p><h1>${draft.id ? "編輯主題收藏" : "建立主題收藏"}</h1><p class="muted">建立主題後，可在作品表單將作品加入其中。</p></div><form id="theme-form" class="theme-edit-form panel">${state.formError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.formError)}</p>` : ""}${field("主題名稱", "title", draft.title, { required: true, placeholder: "例如：想再研究的作品" })}${field("主題描述", "description", draft.description, { rows: 3, wide: true, placeholder: "說明你想用什麼方式整理作品" })}<fieldset class="theme-color-picker"><legend>主題顏色</legend>${colors.map((color) => `<label style="--theme-color:${color}" title="選擇主題顏色"><input type="radio" name="color" value="${color}" ${draft.color === color || (!draft.color && color === colors[0]) ? "checked" : ""} /><span></span></label>`).join("")}</fieldset><div class="form-actions"><button class="button button-primary" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "正在保存…" : "保存主題"}</button><button class="button button-quiet" type="button" data-action="cancel-theme-edit">取消</button>${draft.id ? `<button class="button button-danger-quiet" type="button" data-action="delete-theme" data-id="${escapeHtml(draft.id)}">刪除主題</button>` : ""}</div></form></section>`;
}

function renderPlans(state) {
  const items = state.plannedExhibitions || [];
  const activeItems = items.filter((item) => !item.completed);
  const completedItems = items.filter((item) => item.completed);
  const today = localDateString();
  const card = (item) => { const due = !item.completed && item.targetDate && item.targetDate <= today; const url = safeExternalUrl(item.url); return `<article class="plan-card panel ${due ? "plan-due" : ""} ${item.completed ? "plan-completed" : ""}"><div class="plan-date-block"><strong>${escapeHtml(item.targetDate ? item.targetDate.slice(5).replace("-", "/") : "待安排")}</strong><span>${escapeHtml(item.targetDate ? item.targetDate.slice(0, 4) : "參觀日期")}</span></div><div class="plan-card-main"><div class="plan-card-heading"><h2>${escapeHtml(item.title)}</h2>${item.completed ? '<span class="plan-done-badge">已標記參觀</span>' : due ? '<span class="plan-due-badge">提醒日期已到</span>' : ""}</div><p>${escapeHtml([item.venue, item.location].filter(Boolean).join(" · ") || "地點尚未填寫")}</p>${item.notes ? `<p class="plan-notes">${escapeHtml(item.notes)}</p>` : ""}${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">展覽資訊 ${icon("external")}</a>` : ""}<div class="plan-actions">${!item.completed ? `<button class="button button-secondary" type="button" data-action="add-calendar" data-id="${escapeHtml(item.id)}">下載行事曆事件</button>` : ""}<button class="text-button" type="button" data-action="edit-plan" data-id="${escapeHtml(item.id)}">編輯</button><button class="text-button" type="button" data-action="toggle-plan-completed" data-id="${escapeHtml(item.id)}">${item.completed ? "移回待看" : "標記已看"}</button><button class="text-button plan-remove" type="button" data-action="delete-plan" data-id="${escapeHtml(item.id)}">移除</button></div></div></article>`; };
  return `<section class="page-heading"><div><p class="eyebrow">UP NEXT</p><h1>觀展提醒與待看清單</h1><p class="page-lead">先收藏想看的展覽，設定日期後可下載含提醒的行事曆事件。</p></div><button class="button button-primary add-button" type="button" data-action="new-plan">${icon("plus")}加入展覽</button></section>${activeItems.some((item) => item.targetDate && item.targetDate <= today) ? `<div class="plan-reminder-banner panel"><strong>有展覽到提醒日期了</strong><span>開啟行事曆或查看展覽資訊，安排你的參觀計畫。</span></div>` : ""}<section class="plan-list">${activeItems.length ? activeItems.map(card).join("") : `<div class="empty-state panel"><h2>待看清單還是空的</h2><p>先加入感興趣的展覽，再設定想去的日期。</p><button class="button button-primary" type="button" data-action="new-plan">加入第一個展覽</button></div>`}</section>${completedItems.length ? `<section class="recent-section"><div class="section-heading"><div><p class="eyebrow">VISITED</p><h2>已標記參觀</h2></div></div><section class="plan-list">${completedItems.map(card).join("")}</section></section>` : ""}`;
}

function renderPlanEdit(state) {
  const draft = state.planDraft || {};
  return `<section class="form-page"><div class="form-page-heading"><button class="back-button" type="button" data-action="cancel-plan-edit">${icon("back")}返回待看清單</button><p class="eyebrow">EXHIBITIONS TO VISIT</p><h1>${draft.id ? "編輯待看展覽" : "加入待看清單"}</h1><p class="muted">設定日期後，可匯入行事曆並使用行事曆提醒。</p></div><form id="plan-form" class="theme-edit-form panel">${state.formError ? `<p class="form-error form-error-box" role="alert">${escapeHtml(state.formError)}</p>` : ""}${field("展覽名稱", "title", draft.title, { required: true, placeholder: "例如：梵谷與他的時代" })}${field("展覽場館", "venue", draft.venue, { placeholder: "例如：國立故宮博物院" })}${field("城市或地點", "location", draft.location, { placeholder: "例如：臺北" })}${field("預計參觀日期／提醒日期", "targetDate", draft.targetDate, { type: "date" })}${field("展覽資訊網址", "url", draft.url, { type: "url", placeholder: "https://…", wide: true })}${field("備註", "notes", draft.notes, { rows: 4, wide: true, placeholder: "票券、開放時間、想看的作品…" })}<div class="form-actions"><button class="button button-primary" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "正在保存…" : "保存待看展覽"}</button><button class="button button-quiet" type="button" data-action="cancel-plan-edit">取消</button></div></form></section>`;
}

function renderAccount(state) {
  const user = state.user || {};
  return `<section class="page-heading"><div><p class="eyebrow">ACCOUNT</p><h1>帳戶設定</h1><p class="page-lead">查看目前登入狀態與資料保存方式。</p></div></section><section class="account-layout"><div class="account-card panel"><div class="account-profile">${avatar(user)}<div><span class="eyebrow">Google 帳戶</span><h2>${escapeHtml(user.displayName || "ArtLens 會員")}</h2><p>${escapeHtml(user.email || "")}</p></div></div><div class="account-divider"></div><div class="account-row"><span>登入方式</span><strong>Firebase Authentication · Google</strong></div><div class="account-row"><span>作品數量</span><strong>${state.allArtworks?.length || 0} 件</strong></div><div class="account-row"><span>展覽紀錄</span><strong>${state.exhibitions?.length || 0} 筆</strong></div><div class="account-row"><span>主題收藏</span><strong>${state.collections?.length || 0} 個</strong></div><div class="account-row"><span>待看展覽</span><strong>${state.plannedExhibitions?.length || 0} 筆</strong></div><button class="button button-secondary" type="button" data-action="logout">登出 Google 帳戶</button></div><aside class="account-note panel">${icon("lock")}<h2>文字資料已同步至 Firestore</h2><p>作品、展覽紀錄、主題收藏及待看清單會依 Google 帳戶保存在 Firestore，可在其他裝置登入後查看。既有本機紀錄會在首次登入後匯入雲端，瀏覽器中的原始資料仍保留。作品圖片與展覽照片目前留在這個瀏覽器，不會同步到其他裝置。地圖搜尋會傳送場館／城市文字給 Google Maps；Gemini 問答會傳送問題與作品文字給 Firebase AI Logic。</p><span class="mock-badge">Firestore 雲端同步 · 圖片本機保存</span></aside></section>`;
}

export function renderApp(state) {
  if (state.view === "login") return renderLogin(state);
  if (state.user && state.cloudSyncState === "syncing") return `<main class="app-shell"><section class="empty-state panel"><p class="eyebrow">FIREBASE CLOUD SYNC</p><h1>正在同步你的資料…</h1><p>首次登入時會把這個瀏覽器中的紀錄匯入雲端，完成後可在其他裝置查看。</p></section></main>`;
  if (state.user && state.cloudSyncError) return `<main class="app-shell"><section class="empty-state panel"><p class="eyebrow">FIREBASE CLOUD SYNC</p><h1>雲端同步尚未完成</h1><p>${escapeHtml(state.cloudSyncError)}</p><p>本機資料仍保留。請先完成同步，再繼續使用作品與展覽資料。</p><div class="form-actions"><button class="button button-primary" type="button" data-action="retry-cloud-sync">重試同步</button><button class="button button-quiet" type="button" data-action="logout">登出 Google 帳戶</button></div></section></main>`;
  let content = "";
  if (state.view === "home") content = renderHome(state);
  if (state.view === "collection") content = renderCollection(state);
  if (state.view === "edit") content = renderEdit(state);
  if (state.view === "detail") content = renderDetail(state);
  if (state.view === "exhibitions") content = renderExhibitions(state);
  if (state.view === "exhibition-detail") content = renderExhibitionDetail(state);
  if (state.view === "exhibition-edit") content = renderExhibitionEdit(state);
  if (state.view === "recap") content = renderRecap(state);
  if (state.view === "map") content = renderMap(state);
  if (state.view === "themes") content = renderThemes(state);
  if (state.view === "theme-detail") content = renderThemeDetail(state);
  if (state.view === "theme-edit") content = renderThemeEdit(state);
  if (state.view === "plans") content = renderPlans(state);
  if (state.view === "plan-edit") content = renderPlanEdit(state);
  if (state.view === "account") content = renderAccount(state);
  return renderShell(state, content);
}

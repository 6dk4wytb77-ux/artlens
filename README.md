# ArtLens AI

網站：[https://6dk4wytb77-ux.github.io/artlens/](https://6dk4wytb77-ux.github.io/artlens/)

ArtLens AI 是藝術作品與展覽日記 Web Application。使用者可手動建立作品資料（作品圖片為選填），從已建立的展覽清單選擇作品所屬展覽，並在展覽頁集中瀏覽該展覽中的作品。新增作品時可先用 Gemini 查詢作品資料，查看回答後自行選擇是否附加到介紹；儲存後也可在作品詳情提問作品內容、作品背景或畫家背景。系統不提供 AI 圖片辨識。

## 目前開發狀態

- 前端：HTML、CSS、原生 JavaScript ES modules，支援手機與桌面版面。
- 作品及展覽 CRUD：目前使用瀏覽器 localStorage／IndexedDB 模擬資料層。
- 作品與展覽關聯：Artwork 保存 `exhibitionId`；選取展覽會帶入參觀日期、場館及城市，展覽詳情依關聯 ID 群組顯示作品。從作品表單新增展覽後，會帶回表單並自動選取新展覽。
- 登入：Firebase Authentication Google provider；登入狀態由 Firebase 持續保存與同步。
- AI 問答：Firebase AI Logic 已啟用，使用 Firebase App Check 的 reCAPTCHA Enterprise provider 呼叫 Gemini；Gemini 4 Hydrogen 遇到暫時過載時會自動短暫重試，必要時改用 Gemini 3.8 Flash。
- 雲端資料庫：Firestore 尚未接入；目前資料只保存在目前瀏覽器。
- 部署與版本控制：GitHub repository 與 GitHub Pages。

Firebase AI Logic 問答不使用模擬回答。作品文字資料與問題會傳送至 Gemini；圖片不會用於辨識或問答。正式 App Check site key 限定 GitHub Pages 網域；本機預覽使用 Git 忽略的 debug token 設定。

## 本機啟動

使用支援 ES modules 的本機靜態伺服器開啟專案根目錄，例如：

```sh
python -m http.server 8000
```

接著瀏覽 `http://localhost:8000`。本機與 GitHub Pages 均使用 Firebase Authentication Google 登入；本機 Gemini 問答需設定忽略提交的 `src/firebase/firebaseConfig.local.js` debug token。作品、展覽及圖片仍只保存在登入者目前使用的瀏覽器，尚未接入 Firestore。

## 測試

```sh
npm test
```

測試涵蓋手動作品欄位、圖片驗證、作品搜尋與本機 CRUD、展覽評分心得驗證與 CRUD、Gemini prompt，以及主要介面入口。

## 專案結構

- `src/app.js`：前端狀態、頁面導覽與操作流程。
- `src/ui/templates.js`：登入、首頁、作品、AI 問答、展覽與帳戶頁面模板。
- `src/domain/`：作品與展覽欄位正規化、驗證及搜尋。
- `src/services/`：本機模擬儲存、Firebase Authentication Google 登入及 Firebase AI Logic 問答服務。
- `src/firebase/`：Firebase Web App 設定及初始化。
- `styles.css`：視覺樣式與 RWD。

## Firebase AI Logic 設定

1. Firebase AI Logic 已啟用於 ArtLens AI Web App。
2. Firebase App Check 已設定 reCAPTCHA Enterprise provider，正式 site key 僅允許 `6dk4wytb77-ux.github.io`。
3. 正式 site key 已填入 `src/firebase/firebaseConfig.js`；本機預覽使用選擇性載入的 `src/firebase/firebaseConfig.local.js`。
4. 在本機測試時，先使用 Firebase CLI 為 ArtLens Web App 建立 debug token，再將 token 放進被 Git 忽略的本機設定檔；不可將 debug token 提交至 GitHub。

App Check debug token 不可提交至 GitHub。Firebase Web API 設定為前端公開設定；不得加入 Gemini 私密 API key、服務帳戶憑證或其他祕密。

## Firebase Authentication

Google provider 設定於 `firebase.json`，已部署至 `artlens-24dc6`。GitHub Pages 使用的授權網域為 `6dk4wytb77-ux.github.io`；本機開發需允許 `localhost`。如更換部署網域，需在 Firebase Console 的 Authentication > Settings > Authorized domains 加入新主機名稱。

## 下一階段

將 `localArtworkRepository` 與 `localExhibitionRepository` 替換為 Firestore repositories。Firestore 路徑預定使用 `users/{uid}/artworks/{artworkId}` 和 `users/{uid}/exhibitions/{exhibitionId}`，並以 Security Rules 強制擁有者隔離。

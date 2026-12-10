# ArtLens AI 前端展示版

本階段使用 HTML、CSS、原生 JavaScript ES modules。前端已初始化 Firebase Web App `artlens-24dc6`；登入、作品辨識與收藏資料仍由本機模擬服務提供，尚未啟用 Firebase Authentication、Firestore 或外部 AI API。

## 本機執行

在專案根目錄啟動靜態伺服器：

```powershell
python -m http.server 4173
```

再以瀏覽器開啟 `http://localhost:4173`。請透過 HTTP 伺服器執行，以確保 JavaScript modules 與 IndexedDB 正常運作。

## 功能檢查

使用 Node.js 內建測試執行：

```powershell
node --test
```

測試涵蓋圖片檢查、搜尋與篩選、表單正規化、模擬登入／辨識，以及本機作品資料存取。

## 前端分層

- `src/ui/templates.js`：頁面與元件呈現。
- `src/app.js`：畫面狀態、導覽與使用者操作。
- `src/domain/artwork.js`：圖片與作品資料驗證、搜尋邏輯。
- `src/services/`：模擬登入、辨識及本機資料存取。後續可替換為 Firebase adapters。
- `src/firebase/`：Firebase Web App 公開設定及 SDK 初始化入口。
- `src/data/demoArtworks.js`：展示使用者、作品資料及辨識候選。

模擬收藏欄位存於 localStorage，已確認收藏的圖片 Blob 存於 IndexedDB。清除該網站資料會移除展示資料。

目前 Firebase 專案尚未啟用 Cloud Firestore；建立資料庫前需先選擇資料庫位置。

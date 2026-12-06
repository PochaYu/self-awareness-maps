# 心之書：自我覺察手冊

個人自我覺察用的心理主題地圖，輸出成可列印的 A4 PDF 和網頁版。
結構參考「12 大主題 × 10 個主題」的視覺地圖形式，文字全部自行撰寫，
並在每張地圖標示理論來源與證據等級。

**僅供個人自我覺察，不能取代專業診斷或治療。**

## 目前進度

- v1.4：主題 01「焦慮、恐懼與擔憂」、主題 02「情緒與情緒調節」、主題 03「自尊與自我認同」、主題 04「關係與依附」、主題 05「家庭與原生家庭」、主題 06「壓力、創傷與安全感」、主題 07「自我破壞與行為模式」、主題 08「界線與溝通」、主題 09「哀傷、失落與轉變」、主題 10「身體、身體意象與親密」、主題 11「工作、金錢與人生目標」、主題 12「自我覺察與內在資源」，共 121 張地圖，12 個主題全部完成；v1.4 在主題 12 增加地圖 121「品味愉快經驗」
- 目錄：封面後兩頁，列出章節、12 個主題和 121 張地圖；電子檔中目錄、主題首頁和「延伸閱讀」都可以點選跳頁，頁尾左邊的書名可回到目錄，PDF 也附側邊書籤
- 視覺量尺：A 情緒強度、B 容納之窗（附示意圖）、C 情緒詞彙表（六大類改編自 Willcox 1982 的感受輪，每組 18 個詞由弱到強排列）
- 調節工具箱：難受的當下可以用的 9 個工具，依容納之窗的三個區域（太激動、太麻木、還在窗內但很難受）分類，每個都標明證據等級；另附「個人安全計畫」，可以事先寫好。網頁版的「延長吐氣」和「漸進式肌肉放鬆」可以跟著節奏做
- PDF：`dist/self-awareness-maps.pdf`（288 頁）
- 網頁版：https://pochayu.github.io/self-awareness-maps/ （GitHub Pages，`main` 更新後自動部署；加了 noindex，搜尋引擎不會收錄），另有一份放在 claude.ai 的 Artifact。內容和 PDF 用同一份 `content/*.mjs`；只有淺色版面，不跟著系統切換深色模式；頁尾有版號、最後更新日期和版權宣告；不在瀏覽器裡儲存任何資料；分頁圖示和分享連結時的縮圖都用封面的等高線

## 內容在哪裡

| 檔案 | 內容 |
|---|---|
| `content/catalog.mjs` | 12 大主題、121 個主題的編號總表 |
| `content/front.mjs` | 封面、使用說明、八個理論取向、證據等級、三個視覺量尺 |
| `content/tools.mjs` | 調節工具箱：9 個工具和個人安全計畫 |
| `content/theme01.mjs`–`theme12.mjs` | 各主題的地圖，每個主題 10 張，主題 12 有 11 張（新主題加一個檔案，再放進 `src/build.mjs` 的 `parts`） |
| `content/references.mjs` | 參考文獻（APA 7；每條都已查證，查不到的不收） |
| `src/build.mjs`, `src/styles.css` | 排版與 PDF 產生 |
| `src/figures.mjs` | 示意圖（目前是容納之窗），PDF 和網頁版共用同一支程式 |
| `src/build-web.mjs`, `src/web/index.html` | 網頁版的資料輸出與頁面 |
| `src/build-icons.mjs`, `src/web/assets/` | 網站的分頁圖示、iPhone 主畫面圖示和分享縮圖（產生後一起 commit） |
| `.github/workflows/pages.yml` | 網頁版自動部署到 GitHub Pages |

## 每張地圖的結構

第 1 頁：理解 → 辨識（身體／想法／行為）→ 觀察循環（四步驟＋觸發點）→ 情境範例（虛構）
第 2 頁：探索提問 → 需要與信念 → 下一步 → 依據與證據等級 → 延伸閱讀 → 我的筆記

## 每個工具的結構

一個工具一頁：什麼時候用 → 怎麼做 → 為什麼有用（附注意事項）→ 試用紀錄 → 依據與證據等級 → 相關的地圖

## 重新產生 PDF

需要 Node.js 20 以上。

```bash
npm install
npx playwright install chromium
npm run build
```

加上 `-- --png` 會另外在 `dist/png/` 輸出每一頁的圖片，方便檢查版面。

## 重新產生網頁版

```bash
npm run build:web
```

會產生兩份內容相同的網頁：

- `dist/web/`：`index.html`（頁面）和 `book.json`（全部內容），兩個檔案一起發布成 claude.ai 的 Artifact。
- `dist/site/`：GitHub Pages 用的完整網頁，另外補上 `<head>`、分頁圖示、分享縮圖和 noindex。

這些檔案是產生出來的，不放進 git；頁面本身的原始檔是 `src/web/index.html`。

分頁圖示和分享縮圖放在 `src/web/assets/`，部署時原樣複製。改了設計就執行 `npm run build:icons` 重新產生（需要 Playwright），產生的圖檔一起 commit。

頁尾的版號來自 `content/front.mjs` 的 `edition`。「最後更新」會自動帶入目前 commit 的日期（臺灣時間）；`content/` 或 `src/` 還有沒提交的改動時，用當天的日期。

## 部署到 GitHub Pages

`main` 有更新時，`.github/workflows/pages.yml` 會重新產生 `dist/site/`，發布到 https://pochayu.github.io/self-awareness-maps/ 。

- 第一次使用前，要在 repo 的 Settings → Pages → Build and deployment → Source 選「GitHub Actions」。
- 想手動重新部署，可以到 Actions 分頁執行「部署網頁版」。

## 證據等級

- **實證支持**：有多項實證研究或統合分析支持
- **臨床理論**：臨床常用、有理論基礎，但作為單一概念的研究較少
- **通俗概念**：流行用語，學術界尚無一致定義或研究支持

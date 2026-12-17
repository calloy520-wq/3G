# 3G — 三國小農場（單機版在 game/）

請用**繁體中文**、白話回覆使用者 Alsea（稱呼「妳」）。規則只有底線，其餘照她的喜好。

## 底線規則
1. **她的決定就是規格**：說了就照做，不自己收緊、不偷降級；好不好看以她為準。少問多做，只有改玩法、花錢、上線才問。
2. **遊戲是全年齡、純文字互動、內建圖片**（2026-12-02 她定為終點）：遊戲劇情不生圖、沒有成人內容（例外：12-17 她定裁縫台「自訂外觀」打字→Workers AI 轉提示→她電腦 ComfyUI 當場畫立繪＋Q版，測試和正式都開，程式 `game/scripts/draw.mjs`；成人模式時立繪不限、Q 版一律穿衣），調情只到牽手、摸頭、抱抱、親臉頰。全員成年。12-16 她加了「成人模式」開關（設定裡、要按我已滿 18 歲，`adultOn()`），成人劇情入口留在 `game/src/data/adult.ts`（床→只選一位妻子→「💗 共度良宵」），目前留空：她 12-16 說不要我們寫。我們自己（各 thread）內部出圖另有底線，**只限內部、絕不寫進遊戲程式**（內容在專案設定，不寫進 md）。內部生圖提示詞與 LoRA 標籤**不自己加身材詞**（mature female、adult woman、胸部大小、細腰等，她明說才加），身材照角色設定；防幼態只用負面詞（child, loli, childlike）＋最多中性 adult。
3. **固定美術**：新圖由我們畫好放 `assets/`，圖不能和劇情明確矛盾；髮色特徵大致對就好。
4. **NovelAI 絕不花錢**（2026-11-29 事故：一萬 Anlas 被扣光，原因是多 thread 同時生圖＋免費額度用完自動改扣點）：
   - 整個專案**同一時間只送一個請求**，一次一張，由大總管排隊放行；不准平行。
   - 我們測試一律用 **V4.5 Full**；V5 只用在去背（Q 版、地圖小物、物品透明圖）和她指定的大圖。V5 每張送出前查剩餘量，**剩不到 200 張或 Anlas 減少就停**（`tools/nai-quota.js`）；出現 402 全部停工，等她說恢復。
   - **不碰任何要錢的功能**（Director Tools、Upscale、Inpaint、底圖、Vibe Transfer、官方去背工具…）。程式只准呼叫 `ai/generate-image` 與 `user/data`。去背只用提示詞 `2.1::transparent background::`，不送任何額外參數。
   - 免費範圍：一次 1 張、像素量 ≤ 1024×1024、steps ≤ 28、不用底圖（帳號已被封；`tools/nai-gen.js` 依賴的舊 Api.js 生圖寫法要從 git 歷史取回）。
5. **玩家存檔不能壞**：改版一律走 `Farm.html` 的 `migrate()`，不換存檔 key、不讓玩家重來。
6. **「上線」才合併 main**：平常在工作分支 commit＋push；上線集中成一批（每次部署一個 GAS 版本，上限 200，她用手機不好刪）。只改文件／tools／技能不要單獨上線。
7. **機密**：線上 `/exec` 網址、部署 ID、金鑰都不寫進任何檔案；`.clasp.json`、`.clasprc.json` 不進 repo；API Key 只放 GAS 指令碼屬性。
8. **回報照實說**：沒驗證不說做好了；失敗直接講原因與下一步。改功能順手同步相關文件。開工前先 `git fetch origin main` 並合併。
9. **規則檔要精簡**（2026-11-30 事故：CLAUDE.md 膨脹到約 105 KB，每個 thread 每一輪都會讀，白白燒掉大量 Claude 額度）：規則檔保持一頁以內，不留歷史紀錄、不開新規則檔，舊內容直接刪。

## 檔案
- `Farm.html`＋`FarmServer.js`：三國小農場（首頁；前端全在瀏覽器算，伺服器只管存檔與多人）。`Api.js`：OpenRouter 聊天共用層（遊戲不生圖）。`Code.js`／`Index.html`：舊接接樂與 `doGet`。
- `tests/run-tests.js`：單元測試。`tools/`：開發工具（`nai-gen.js`、`real-ai.js`、`nai-quota.js`、`pw-play.js`）。
- `.claspignore` 是白名單，新增要上 GAS 的檔案要加 `!檔名`；**tests/、tools/ 絕對不能推上 GAS**。
- 美術在 `assets/`（`Farm.html` 從 jsDelivr 載入），`ASSET_VER` 在 repo 永遠維持 `'main'`。
- 文件：`docs/handoff.md`（交接、工具、提示詞範本）、`docs/cast.md`（角色資料正本在哪）、`docs/farm-roadmap.md`、`docs/local-pc.md`（她電腦與本機作業入門）；技能在 `.claude/skills/`。舊的完整規格與歷史紀錄已刪除，要查請看 git 歷史。

## 正式版：單機版 `game/`（2026-12-15 上線）
- 完全單機、沒有伺服器、可選男女主角（10 位角色 12-17 改男生，`core/gender.ts` 的 gx 換稱呼；設定裡的「全女版」開關換回 20 位女生，做法見 `game/allf/`；情侶一般版 3 對、全女版原本 4 對；12-17 起 20 位角色都有 AI 聊天：「💬 多聊幾句」全年齡、成人模式才有「💗 說悄悄話」可露骨，Workers AI 免費額度，見功能目錄）；TS＋Vite 靜態網頁，存檔在瀏覽器 IndexedDB（3 欄位＋匯出 .json）。計畫與玩法盤點：https://claude.ai/artifact/HdZWAb4ahwgYv2jfD3qiHQ
- 測試：`cd game && npx tsc --noEmit && npx vitest run && npx vite build && node tests/play.mjs`。
- **有人在玩（12-17）**：每次部署前再跑 `node scripts/save-compat.mjs <線上正式版 commit>`（用正式版做中期存檔→新版讀、換日），產生的存檔留在 `tests/saves/` 一起 commit。
- 部署（雲端代理擋 Wrangler 靜態上傳，不用她的金鑰）：`node scripts/embed-deploy.mjs`＝測試網址（worker `3g-farm-test`），`node scripts/embed-deploy.mjs 3g-farm`＝正式網址；正式版只在她說「上線」時部署。進度對照表 `docs/migration.md`；**功能目錄 `game/docs/features.md`**（每個功能在哪開、規則數值、對應檔案，找東西先查這份，改功能順手更新）。
- 舊 GAS 版已退役：`doGet` 只回 `Moved.html`（搬家了），`Farm.html` 等留著備查；下面 GAS 規則只在動舊版時適用。

## 技術注意
- 推送前：`for f in *.js; do node --check $f; done` 與 `node tests/run-tests.js`；改到 `Farm.html` 再跑 `node tests/play-tests.js`（Playwright 實玩換日、金錢、節慶、天氣、舊存檔、男主角稱呼）。
- `Farm.html`／`Index.html` 的 JS 裡不能有雙斜線字串（GAS 會當註解刪掉），網址寫 `'https:' + '/' + '/...'`。
- 部署：push 到 `main` 會觸發 GitHub Actions 自動部署（只改 `*.md`、`docs/`、`.claude/`、`tools/`、`tests/` 不會）。
- 人數一律含玩家共 4 人：群聊／泡湯／睡前時光最多 3 位角色。

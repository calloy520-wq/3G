# 3G — 三國小農場（單機版在 game/）

請用**繁體中文**、白話回覆使用者 Alsea（稱呼「妳」）。規則只有底線，其餘照她的喜好。做法細節（測試、部署、出圖、寫台詞）在 `docs/工作流程.md`。

## 底線規則
1. **她的決定就是規格**：說了就照做，不自己收緊、不偷降級、不偷加限制或預設值；好不好看以她為準。少問多做，只有改玩法方向、花錢、開雲端資源才問。
2. **遊戲是全年齡、純文字互動、內建圖片**；調情只到牽手、摸頭、抱抱、親臉頰。全員成年。例外：
   - 裁縫台「自訂外觀」與「📷 畫這一幕」：Workers AI 轉提示→她電腦 ComfyUI 當場畫（`game/scripts/draw.mjs`，測試和正式都開；立繪可以性感但不露點、自然遮掩，Q 版一律穿衣）。成人模式 12-18 她說拿掉，不要再加回。
   - 我們內部出圖另有範圍，**只限內部、絕不寫進遊戲程式**（內容在專案設定，不寫進 md）。提示詞不自己加身材詞（她明說才加），身材照人設正本；防幼態只用負面詞 child, loli, childlike。
3. **固定美術**：新圖由我們畫好放 `assets/`，圖不能和劇情明確矛盾。出圖用她電腦 ComfyUI（12-19 她說以後只用 **Anima**，WAI 不再用）、Gemini、Google Flow、Google AI Studio，都不花錢；透明圖一律 Gemini 系列 Nano Banana 3 直接出透明，不准白底自己去背。**NovelAI 已不用**。每一輪圖（含失敗的）都給她看。雲端 RunPod 會花錢，每次開之前問她。
4. **測過就直接上正式**（新功能、修正都一樣，她 12-17 定的）。只部署正式（測試網址 12-19 起不再更新）。部署由總管串統一做，不要多串重疊。
5. **玩家存檔不能壞**（有真玩家在玩）：改資料走 `game/src/core/state.ts` 的 `migrate()`（升 SAVE_VERSION），不換存檔 key；數值只增不減。部署前跑存檔兼容檢查（見工作流程）。
6. **機密**：網址、帳號 ID、金鑰、閘道 token 都不寫進任何檔案或記憶。Worker 用到的機密（畫圖閘道 `GW_URL`／`GW_HEADER`／`GW_TOKEN`）只放在 Cloudflare 的 Worker secrets。
7. **回報照實說**：沒驗證不說做好了；失敗直接講原因與下一步。改功能順手更新 `game/docs/features.md`。開工前從正式版來源分支開分支（`claude/project-thread-ze6s00`；main 只是不定期同步的副本）。
8. **規則檔要精簡**（2026-11-30 事故：CLAUDE.md 膨脹到約 105 KB，每輪都讀、白燒額度）：保持一頁以內，不留歷史紀錄、不開新規則檔，舊內容直接刪。

## 檔案
- `game/`：TS＋Vite 純靜態網頁，存檔在瀏覽器 IndexedDB（3 欄位＋匯出 .json）。可選男女主角（10 位角色永久改男生，`core/gender.ts` 的 gx 換稱呼）。全女版 12-19 她說整個砍掉（含設定開關），不要再加回。CP 預設沒有，關係面板「牽紅線」只能湊原本三對。20 位角色有 AI 聊天和畫師（Workers AI＋她電腦 ComfyUI，要邀請碼）；Steam 版要做成純單機不放 AI。
- **功能目錄 `game/docs/features.md`**：每個功能在哪開、規則數值、對應檔案；找東西先查。
- 人設唯一正本：專案檔 `3g/立繪/角色提示詞整理.md`；改長相要同步 `game/scripts/draw.mjs` 的 CAST。
- `assets/`：全部美術（打包時複製進 dist）。
- 技能在 `.claude/skills/`。根目錄 `Farm.html`、`*.js`、`docs/handoff.md` 等是已退役的 GAS 舊版，留著備查（`doGet` 只回 `Moved.html`），不要改。舊 GAS 的 GitHub Actions 只在 main 改到根目錄 GAS 檔時才跑，跟遊戲部署無關。

## 常用指令（在 game/）
- 測試：`npx tsc --noEmit && npx vitest run && npx vite build && node tests/play.mjs`
- 部署（從雲端，用 `embed-deploy.mjs`，不走 GitHub Actions）：`node scripts/embed-deploy.mjs 3g-farm`＝正式（測試網址 `3g-farm-test` 已不更新）。部署前先跑存檔兼容 `node scripts/save-compat.mjs <上一個正式 commit>`。環境變數 `CLOUDFLARE_API_TOKEN=dummy`（代理換成真的）＋現查的 `CLOUDFLARE_ACCOUNT_ID`；連續部署隔 90 秒。
- 人數一律含玩家共 4 人：群聊／睡前時光最多 3 位角色。泡湯例外，照溫泉等級 6／10／14／17／20 位（12-18 她定，最大級全員）。

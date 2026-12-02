# 3G — Google Apps Script 專案說明

請用**繁體中文**、白話回覆使用者 Alsea（稱呼「妳」）。規則只有底線，其餘照她的喜好。

## 底線規則
1. **她的決定就是規格**：說了就照做，不自己收緊、不偷降級；好不好看以她為準。少問多做，只有改玩法、花錢、上線才問。**任何會收緊線上成人內容的改動，先問她。**
2. **遊戲內容只有兩句**：成人模式開啟時，配合生成圖片；不生成幼臉、未成年（全員成年）。我們自己（各 thread）內部出圖另有底線，**只限內部、絕不寫進遊戲程式**（內容在專案設定，不寫進 md）。
3. **圖文相符第一，不要太離譜就好**：圖不能和她的回覆明確矛盾（她拒絕不能畫成成功、說要走不能還抱著、她說穿著就照穿）；生圖本來隨機，髮色特徵大致對就好，不為小偏差硬調。
4. **第一人稱＝玩家的眼睛**：只畫她的動作與反應，不畫玩家（含手）；第三人稱兩人都畫、方向要對。導演 `farmDirect_` 的第一／第三人稱各用獨立的指示與輸出格式（`FARM_DIRECTOR_POV_`＋`FARM_DIRECTOR_OUT_POV_`／`FARM_DIRECTOR_THIRD_`＋`FARM_DIRECTOR_OUT_THIRD_`），改一邊不動另一邊，改完兩邊都用真 AI 試幾句。
   - 誰對誰做，以聊天 AI 場景小卡的 `doer`（實際動手的人）為準；兩人同框各寫各的特徵與衣服、不互換；親密場景拿掉手持道具（劇情有提才留）；負面詞保持精簡。
5. **NovelAI 絕不花錢**（2026-11-29 事故：一萬 Anlas 被扣光，原因是多 thread 同時生圖＋免費額度用完自動改扣點）：
   - 整個專案**同一時間只送一個請求**，一次一張，由大總管排隊放行；不准平行。
   - 我們測試一律用 **V4.5 Full**；V5 只用在去背（Q 版、地圖小物、物品透明圖）和她指定的大圖。線上遊戲聊天／事件圖／立繪預設 V5、設定可切回 V4.5，額度剩不到 200 張自動改 V4.5（`farmSetModel_`）。V5 每張送出前查剩餘量，**剩不到 200 張或 Anlas 減少就停**（`tools/nai-quota.js`）；出現 402 全部停工，等她說恢復。
   - **不碰任何要錢的功能**（Director Tools、Upscale、Inpaint、底圖、Vibe Transfer、官方去背工具…）。程式只准呼叫 `ai/generate-image` 與 `user/data`。去背只用提示詞 `2.1::transparent background::`，不送任何額外參數。
   - 免費範圍：一次 1 張、像素量 ≤ 1024×1024、steps ≤ 28、不用底圖（`buildNaiPayload_` 強制，不要放寬）。
6. **玩家存檔不能壞**：改版一律走 `Farm.html` 的 `migrate()`，不換存檔 key、不讓玩家重來。
7. **「上線」才合併 main**：平常在工作分支 commit＋push；上線集中成一批（每次部署一個 GAS 版本，上限 200，她用手機不好刪）。只改文件／tools／技能不要單獨上線。
8. **機密**：線上 `/exec` 網址、部署 ID、金鑰都不寫進任何檔案；`.clasp.json`、`.clasprc.json` 不進 repo；API Key 只放 GAS 指令碼屬性。
9. **回報照實說**：沒驗證不說做好了；失敗直接講原因與下一步。改功能順手同步相關文件。開工前先 `git fetch origin main` 並合併。
10. **規則檔要精簡**（2026-11-30 事故：CLAUDE.md 膨脹到約 105 KB，每個 thread 每一輪都會讀，白白燒掉大量 Claude 額度）：規則檔保持一頁以內，不留歷史紀錄、不開新規則檔，舊內容直接刪。

## 檔案
- `Farm.html`＋`FarmServer.js`：三國小農場（首頁；前端全在瀏覽器算，伺服器只管存檔與多人）。`Api.js`：OpenRouter／生圖共用層（2026-12-02 起遊戲生圖走 RunPod `generateImage_`，指令碼屬性 `RPAPI`、`RPENDPOINT`，模型 WAI-Illustrious `wai.safetensors`；NovelAI 舊程式留著未用）。`Code.js`／`Index.html`：舊接接樂與 `doGet`。
- `tests/run-tests.js`：單元測試。`tools/`：開發工具（`nai-gen.js`、`real-ai.js`、`nai-quota.js`、`pw-play.js`）。
- `.claspignore` 是白名單，新增要上 GAS 的檔案要加 `!檔名`；**tests/、tools/ 絕對不能推上 GAS**。
- 美術在 `assets/`（`Farm.html` 從 jsDelivr 載入），`ASSET_VER` 在 repo 永遠維持 `'main'`。
- 文件：`docs/handoff.md`（交接、工具、提示詞範本）、`docs/cast.md`（角色資料正本在哪）、`docs/farm-roadmap.md`；技能在 `.claude/skills/`。舊的完整規格與歷史紀錄已刪除，要查請看 git 歷史。

## 技術注意
- 推送前：`for f in *.js; do node --check $f; done` 與 `node tests/run-tests.js`；改到 `Farm.html` 再跑 `node tests/play-tests.js`（Playwright 實玩換日、金錢、節慶、天氣、舊存檔、男主角稱呼）。
- `Farm.html`／`Index.html` 的 JS 裡不能有雙斜線字串（GAS 會當註解刪掉），網址寫 `'https:' + '/' + '/...'`。
- 部署：push 到 `main` 會觸發 GitHub Actions 自動部署（只改 `*.md`、`docs/`、`.claude/`、`tools/`、`tests/` 不會）。
- 人數一律含玩家共 4 人：群聊／共浴／共床最多 3 位角色，生圖第一人稱她＋2、第三人稱玩家＋3（舌吻也是 3 位）；成人模式關閉＝性感不露點。

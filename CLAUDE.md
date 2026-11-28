# 3G — Google Apps Script 專案說明

請用**繁體中文**回覆使用者。

## 檔案
- `Api.js`：外部 API 共用層（OpenRouter 文字、NovelAI 繪圖、JSON 容錯解析）。
- `appsscript.json`：GAS 設定（以部署者身分執行、任何人可開）。
- `tests/run-tests.js`：Node 單元測試（假的 GAS 物件，不呼叫真 API）。
- `tools/nai-gen.js`：開發用生圖工具；`.claude/skills/3g-art/`：生圖技能（鎖定畫風、一次一張給使用者看、遮擋測試）；`.claude/skills/3g-pose-check/`：肢體與畫風檢查（一般姿勢與戀愛互動，成人模式關閉，不生性行為姿勢）。
- `.claspignore`：白名單，只推要上 GAS 的 `.js`／`.html`／`appsscript.json`。新增檔案要加 `!檔名`；**tests/、tools/ 絕對不能推**（GAS 所有 .js 共用全域，會函式衝突）。

## 部署
- push 到 `main` 才會部署（GitHub Actions：語法檢查＋測試 → `clasp push --force` → `clasp deploy -i <部署ID>`，網址不變）。
- 每次部署產生一個 GAS 版本，上限 200。**平常在工作分支累積，使用者說「上線」才合併 main。**
- 憑證在 GitHub Secrets（`CLASPRC_JSON`、`SCRIPT_ID`），不需要看。`.clasp.json`、`.clasprc.json` 不可進 repo。

## 規則
- **登場人物全部是成年人**。設定、台詞、立繪都以成年人呈現（角色的正面提示詞寫成年外觀即可）。
- API Key 只放 GAS「指令碼屬性」：`OAPIKEY`（OpenRouter）、`NAI_API_KEY`（NovelAI），程式只用名稱讀取。
- OpenRouter 模型 `google/gemini-3.1-flash-lite`；JSON 回傳用 `callOpenRouterJson_`（容錯解析、失敗重試一次）。
- 生圖的成人模式（`adultMode`）：**關閉＝性感但不露點**（可以有浴巾、乳溝、濕髮、泳裝等性感畫面，負面詞擋住裸露），開啟＝不加排除裸露的負面詞。關閉時 `stripNudeTags_` 先從正面提示詞拿掉裸露標籤，負面詞再擋一次。兩種模式都固定排除馬賽克（`censored, mosaic censoring, bar censor`）。不要為了保守把關閉模式改成更多限制。
- NovelAI 只能在免費範圍：一次 1 張、像素量 ≤ 1024×1024、steps ≤ 28、不用底圖（`buildNaiPayload_` 強制套用，不要放寬）。生圖用 LockService 排隊。
- `Index.html` 的 JS 裡不能出現雙斜線字串（GAS 會當註解刪掉），網址寫成 `'https:' + '/' + '/...'`。
- 推送前：`node --check` 所有根目錄 `.js`，並跑 `node tests/run-tests.js`。

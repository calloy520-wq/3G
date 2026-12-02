# 三樓的燈（dorm）

現代女生合租公寓三樓的戀愛聊天遊戲。概念稿：https://claude.ai/artifact/J8qaPC2GLXqcE441ZzYpeY

這個資料夾和 3G 農場完全分開：不推上 GAS（`.claspignore` 是白名單），也不會觸發 3G 的自動部署。

## 結構

| 路徑 | 內容 |
| --- | --- |
| `index.html`、`css/`、`js/` | 遊戲本體（純前端，ES modules，不用打包） |
| `js/content/` | **所有內容資料**：角色（一人一檔）、地點、樓層格局、關係階段 |
| `js/state.js` | 存檔（localStorage＋相簿 IndexedDB），改格式一律走 `migrate()` |
| `js/world.js` | 現實時鐘→時段、角色作息、現場小卡 |
| `js/chat.js` | 聊天提示詞、結果卡解析與套用（好感、表情、跟著走、記憶） |
| `worker/` | Cloudflare Worker：放網頁＋ `/api/chat`（OpenRouter）、`/api/image`（RunPod）|
| `assets/chars/<角色>/<衣服>_<表情>.webp` | 去背立繪 |
| `assets/places/<地點>.webp` | 房間背景 |
| `tools/` | 開發工具：`sprite-list.js`（從角色資料產生畫圖清單）、`gen-sprites.js`（一次一張）、`cutout.py`（BiRefNet 去背）、`try-chat.js`（真 AI 試聊）、`build.sh` |
| `tests/` | `unit.js` 單元測試、`play.js` Playwright 手機實玩 |

## 加角色

1. 複製 `js/content/characters/baizhi.js` 改內容。
2. 在 `js/content/index.js` 的 `CHARACTERS` 加進去，`PLACES`／`FLOOR` 加她的房間。
3. `node tools/sprite-list.js > tools/sprites.json`，再畫圖、去背。
4. 跑測試。舊存檔會自動補上新角色。

## 開發

```sh
# 本機（雲端環境的代理會帶 RunPod 金鑰）
NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt RUNPOD_ENDPOINT=<endpoint> node dorm/dev/server.js
node dorm/tests/unit.js && (cd dorm && node tests/play.js)
```

## 部署

```sh
export NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt CLOUDFLARE_API_TOKEN=dummy CLOUDFLARE_ACCOUNT_ID=<帳號 ID>
sh dorm/tools/build.sh && node dorm/tools/upload-static.cjs && (cd dorm/worker && npx -y wrangler@4 deploy)
```

- 網頁靜態檔放 KV（`dorm-static`），不用 Wrangler 的 assets：雲端代理會把 assets 上傳用的臨時憑證換掉，造成 401。
- 雲端環境連不到 `*.workers.dev`（代理 403），上線後要用手機開來確認；本機可用 Playwright 攔截請求、直接呼叫 `worker/index.js` 驗證。

Worker 的加密變數（在 Cloudflare 後台 Worker → Settings → Variables and Secrets 設，不寫進任何檔案）：`OPENROUTER_KEY`、`RUNPOD_KEY`、`RUNPOD_ENDPOINT`，可選 `ACCESS_PASS`（通關密語，遊戲「我的」頁填同一個）。

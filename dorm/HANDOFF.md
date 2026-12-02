# 交接：三樓的燈（ROOM）

給下一個接手的 Claude。請用**繁體中文**、白話回覆使用者 Alsea（稱呼「妳」），她多半用手機。她的決定就是規格，少問多做，只有改玩法、花錢、上線才問。

概念稿（完整設計、待辦問題的決定）：https://claude.ai/artifact/J8qaPC2GLXqcE441ZzYpeY

## 1. 遊戲是什麼

現代城市女生合租公寓的三樓。玩家（女生）住 302，隔壁 301 尹玲瓏、303 白芷。整個介面像一支手機：

- **樓層**：看誰在哪個房間／共用區、誰外出，點一下走過去。
- **聊天**：角色站在房間背景前（去背立繪），AI 回話時同時回「結果卡」，遊戲照結果卡改好感、換表情、一起換地點、寫記憶。
- **相簿**：私人照片，只存在手機（IndexedDB）。第 2 階段開始放事件圖。
- **我的**：關係、名字、成人模式開關、通關密語、存檔匯出匯入。

時間跟現實時鐘走（早上 6–11、下午 11–17、晚上 17–23、深夜 23–6，深夜算前一天），每個角色有作息表。

關係階段沿用 3G 門檻：新室友 0 → 朋友 30（可進她房間）→ 曖昧 50 → 戀人 80。聊天好感每人每天最多 +10。

### 已定案（她同意照建議）
主角女生；白芷＝診所醫師、玲瓏＝桌遊酒吧老闆；兩人原本的戀人（翠微、如煙）拿掉，改成互虧的老鄰居；AI 住戶只會「約走角色一晚」製造小壓力，不跟角色親密；現實時鐘；暫名「三樓的燈」。

## 2. 角色

一位角色＝一個檔：`js/content/characters/<id>.js`，在 `js/content/index.js` 登記。欄位：`look`（生圖外觀標籤）、`outfits`（work／home／out）、`persona`、`voice`、`likes`、`secret`、`ties`、`call`／`stage`（依好感 0/30/50/80）、`schedule(day, slot)`、`spriteUc`（該角色立繪專用負面詞）。

| 角色 | 年齡 | 身分 | 外觀重點 |
| --- | --- | --- | --- |
| 白芷（303） | 24 | 診所醫師，偶爾值夜班 | 黑長直、瀏海左側粗白挑染、齊瀏海、灰眼、胸部很大 |
| 尹玲瓏（301） | 24 | 巷口桌遊酒吧「金骰」老闆 | 銀白長髮雙丸子、黃緞帶、黃眼、胸部豐滿 |

個性、口吻、秘密都沿用 3G 的角色卡（3G repo `FarmServer.js` 的 `FARM_CARDS_`），只換成現代身分。口味：嘴硬帶過、不說破、溫暖有梗；二十出頭的口氣，不要老成、不要 AI 腔。

加新角色：複製一個角色檔 → 登記 → `PLACES`／`FLOOR` 加房間 → 產生畫圖清單 → 畫圖去背 → 跑測試。舊存檔會由 `migrate()` 自動補上新角色。

## 3. 內容底線（遊戲內）

- **成人模式開啟時要能畫、能寫色色**：聊天提示詞依關係深淺放寬（戀人可以有成人親密情節）；生圖不加任何安全負面詞。成人模式關閉＝可以戀愛、親吻，但不寫裸露與性行為，生圖加 SFW 負面詞。這段在 `js/chat.js` 的【尺度】與 `worker/index.js` 的 `SFW_UC`。
- **所有角色都是成年人**（角色檔 `age` ≥ 20，單元測試會擋）。不畫、不寫未成年或幼態外表；生圖負面詞固定含 `child, loli, petite child`；提示詞寫 `adult woman, mature female`。
- **不用真人**（不畫、不模仿真實人物）。
- 遊戲畫面上的說明文字不要提「成人模式」，只留在設定頁開關。
- 任何會收緊線上成人內容的改動，先問她。

## 4. 生圖

- 引擎：她自架的 RunPod Serverless（官方 ComfyUI worker），模型 **WAI-illustrious v17**（`wai.safetensors`）。Endpoint ID 存在 Worker 的 secret `RUNPOD_ENDPOINT` 和專案記憶裡，**不寫進檔案**。
- 參數：euler_ancestral、normal、cfg 5.5、26 步（上限 30）、品質詞 `masterpiece, best quality, newest, absurdres, highres, very aesthetic`。畫風詞用 `anime coloring, soft shading`（`pastel colors`／`soft lighting` 會洗淡顏色）。
- **RunPod 要錢，省著畫**：一次一張、不平行；畫前先說要畫幾張；圖有問題直接重畫，最多 3 次。熱機每張約 6–10 秒，冷啟動 1–2 分鐘。
- 立繪流程：`node tools/sprite-list.js > tools/sprites.json`（從角色資料產生，白底 cowboy shot）→ `node tools/gen-sprites.js tools/sprites.json`（經本機 dev 伺服器，一次一張）→ `python3 tools/cutout.py 原圖.png 輸出.webp`（rembg BiRefNet，免費、本機跑；第一次會下載約 1 GB 模型）。原圖放 `assets/raw/`（不進 git）。
- 已知：白芷的提示詞寫 `white streak` 會在胸口畫出白色污漬，要寫 `streaked hair, white streaked hair in bangs`；玲瓏頭髮常混到黃色（小偏差，未調）。
- 單人多人：WAI 用一般單段提示最穩；分區外掛試過，貼身互動更差，不要再走那條。
- **第一人稱／第三人稱導演（第 2 階段要做）**：沿用 3G 的規則（3G `FarmServer.js` 的 `farmDirect_`、`FARM_DIRECTOR_POV_`＋`FARM_DIRECTOR_OUT_POV_`、`FARM_DIRECTOR_THIRD_`＋`FARM_DIRECTOR_OUT_THIRD_`）：
  - 第一人稱＝玩家的眼睛：只畫她的動作與反應，不畫玩家（含手）。舌吻特寫她的臉與舌頭，構圖最多到胸。
  - 第三人稱：兩人都畫、方向要對；誰對誰做以聊天結果卡的 `doer` 為準；兩人同框各寫各的特徵與衣服、不互換；親密場景拿掉手持道具。
  - 圖文相符第一：圖不能和她的回覆明確矛盾（拒絕不能畫成成功、說要走不能還抱著、說穿著就照穿）；髮色特徵大致對就好。
  - 改一邊不動另一邊，改完兩邊都用真 AI 試幾句。
  - 流程：聊天劇情 → 導演（只做選擇題：鏡頭類型＋誰做什麼）→ 程式模板組提示詞 → RunPod。

## 5. 架構

| 部分 | 放哪 |
| --- | --- |
| 網頁＋API | 一個 Cloudflare Worker（`worker/index.js`）。靜態檔放 KV `dorm-static`，Worker 自己讀出來回給瀏覽器 |
| 聊天 AI | `/api/chat` → OpenRouter，模型 `google/gemini-3.1-flash-lite`（`gemini-2.5-flash` 已下架），回 JSON 結果卡 |
| 生圖 | `/api/image` 開工、`/api/image/status?id=` 查進度 → RunPod |
| 存檔 | 手機 localStorage `dorm.save`，有版本號，改格式一律走 `js/state.js` 的 `migrate()`，不換 key、不讓玩家重來 |
| 相簿 | IndexedDB；之後備份到 Cloudflare R2 私人桶（未開） |
| 多人（第 4 階段） | Firebase Realtime Database 只放「誰、在哪、什麼狀態、誰鎖了誰」，聊天和圖永遠不經過 Google；保持 Spark 免費方案 |

**Worker secrets（只列名稱，值由 Alsea 自己在 Cloudflare 後台 Worker → Settings → Variables and Secrets 貼）**：`OPENROUTER_KEY`、`RUNPOD_KEY`、`RUNPOD_ENDPOINT`，可選 `ACCESS_PASS`（通關密語，遊戲「我的」頁填同一個）、`ALLOW_ORIGINS`、`CHAT_MODEL`。

## 6. 開發與部署

雲端環境的代理會自動帶 RunPod、OpenRouter、Cloudflare 金鑰（Network secrets），程式裡一律給假值。Node 內建 fetch 不吃代理設定，要加環境變數：

```sh
export NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt
```

- 本機：`RUNPOD_ENDPOINT=<endpoint> node dev/server.js`（同一份 Worker 程式處理 /api）
- 測試：`node tests/unit.js && node tests/play.js`（Playwright 手機尺寸實玩，聊天用假回應；含返回鍵流程）
- 真 AI 試口氣：`node tools/try-chat.js baizhi 30 "訊息1" "訊息2"`
- 部署：`CLOUDFLARE_API_TOKEN=dummy CLOUDFLARE_ACCOUNT_ID=<帳號 ID> sh tools/build.sh && node tools/upload-static.cjs && (cd worker && npx -y wrangler@4 deploy)`
  - 不用 Wrangler 的 assets：代理會把 assets 上傳的臨時憑證換掉，造成 401，所以改 KV。
  - 雲端環境連不到 `*.workers.dev`（代理 403），上線後請她用手機開來確認。
- 前端是純 ES modules，不用打包。

## 7. 她的規則

- **不貼金鑰**：永遠不要請她把金鑰貼進聊天；金鑰只放 Network secrets 或 Cloudflare 後台。新的 Network secret 要在新開的 thread 才生效。
- **上線網址、部署 ID、帳號 ID 不寫進任何檔案**。
- **Google Drive 不要主動動**（不刪不改不移），成人圖只有她明確說「放」才上傳。
- **生圖省著用**（見第 4 節）。NovelAI 已不用。
- 回報照實說：沒驗證不說做好了；失敗講原因與下一步。改功能順手同步文件。
- 規則檔、交接檔保持精簡，不留歷史紀錄。

## 8. 現況與下一步

- ✅ 第 1 階段：介面四頁、兩位角色、作息、聊天結果卡、好感／階段、一起換地點、記憶、存檔與 migrate、立繪 14 張（每人居家 4 表情、上班 2、外出 1）、房間背景 8 張、返回鍵防誤觸（最上層跳離開確認）、已部署到 Cloudflare、真 AI 試口氣通過。
- ⬜ 第 2 階段：劇情事件＋固定大圖、她傳照片（即時生圖、每天上限）、第一／第三人稱導演、私人相簿、房間擺設會變、更多表情（難過、想睡）與睡衣／浴巾等衣服。
- ⬜ 第 3 階段：AI 住戶（304–306）、住戶群組、門牌狀態、專屬鎖定（本機模擬）。
- ⬜ 第 4 階段：Firebase 多人（她要開帳號，步驟在概念稿）。
- ⬜ 第 5 階段：加角色、加樓層、R2 備份與換手機還原。
- 便利商店目前只是「之後開放」的按鈕。

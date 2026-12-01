# 交接文件（工具與提示詞範本）

規則只看根目錄 `CLAUDE.md`。這份只放「用什麼工具、怎麼測、畫風提示詞範本」。

## 要點
- 和 Alsea 溝通：白話繁體中文，說做了什麼、為什麼、下一步；選擇最多問 1 題 3 選項；詳細說明收進可展開處，不要畫面太多字。
- 架構：`Farm.html`（前端全在瀏覽器）＋`FarmServer.js`（存檔、AI、多人）＋`Api.js`（OpenRouter／NovelAI）。分支：平常推工作分支，「上線」才 `git push origin HEAD:main`（fast-forward），用 GitHub Actions 看部署。
- 角色長相正本在 `FARM_CAST_`；全部成年、名字原創。

## 開發工具（都在 `tools/`，不會推上 GAS）
| 工具 | 用途 |
|---|---|
| `tools/nai-gen.js` | （另有 `WxH` 自訂尺寸、`--style none`／`--raw`、每張存 `.json`、`--from 上一張.json` 沿用參數只改一項）用遊戲同一套 `buildNaiPayload_` 送 NovelAI。`--out 檔.png --prompt "…" [--uc "…"] [--size portrait/landscape/square] [--seed N] [--style sweet/official/painterly/flat/…] [--scale 7] [--adult] [--chars '<JSON>'] [--dry]`。`--dry` 只印最終提示詞不出圖。金鑰由雲端代理自動帶，不要找、不要印。 |
| `tools/story-img.js` | **生圖預設**：照遊戲流程（聊天 AI → 導演 → NovelAI）出一張圖，用法見檔頭與 3g-art 技能。 |
| `tools/real-ai.js` | 本機跑 `FarmServer.js` 任一函式、**真的**呼叫 OpenRouter／NovelAI（測聊天、群聊、智能合成、事件圖）。用法見檔頭。 |
| `tools/voice-test.js` | 用真 AI 跟 20 位角色各聊 8 輪（剛認識、問年紀、套還沒發生的劇情、問過去、好感高、吃醋、回顧主線、成親後），檢查口吻；只打 OpenRouter、不生圖。改角色卡或聊天提示後跑一次：`node tools/voice-test.js 輸出資料夾 [代號,…]`（`GENDER=m` 男主角）。 |
| `tools/pw-play.js` | Playwright 本機開遊戲（假伺服器、不碰真存檔），可掛 `window.__T` 拿內部函式、可用手機尺寸。用法見檔頭。Chromium 已預裝，不要 `playwright install`。 |
| `tests/play-tests.js` | 用 pw-play 真的開遊戲跑流程回歸測試（換日、金錢與債、節慶、天氣澆水、舊存檔 migrate、男主角稱呼），約 1 分鐘。 |
| `tools/cutout-white.py` | 白底圖去背。 |
| `tools/img-card.py` | 把圖＋對話＋檢查結論做成卡片給使用者看。 |
| `.claude/skills/3g-art`、`3g-pose-check`、`3g-pair-test` | 生圖、肢體檢查、陪測流程（技能檔）。 |

圖片轉檔（Python PIL）：裁掉透明邊 `im.crop(im.getbbox())`，再縮圖存 WebP（quality 82）：
- 物品圖示（圖鑑卡）160px → `assets/icons/i_<代號>.webp`，並把代號加進 `Farm.html` 的 `ITEM_PIC` 清單；畫法與工具（`tools/icon-card-batch.js`、`tools/icon-card-install.py`）見 `docs/icon-card.md`。
- 地圖小物 220px → `assets/props/<k>.webp`。
- 動物 320px → `assets/animal/<k>.webp`。
圖從 jsDelivr 載入：上線時部署流程會把 `ASSET_VER` 換成那次的 commit 編號，**上線當下玩家就看得到新圖**；本機測試仍讀 main。

## 畫風與提示詞（全部實際用過）
NovelAI 只能免費範圍：一次 1 張、≤1024×1024、steps ≤ 28、不用底圖（`buildNaiPayload_` 強制，不要放寬）。所有角色寫 `adult woman`／`adult man`。共用負面詞與品質詞在 `Api.js`（`NAI_DEFAULT_UC_`、`NAI_QUALITY_TAGS_`）。

### 4.1 畫風預設組（`Api.js` 的 `ART_STYLE_PRESETS_`）
- `sweet`（**遊戲預設**）：`soft lighting, pastel colors, detailed background, anime painting, illustration, clean lineart`
- `official`：`official art, game cg, detailed shading`
- `anime`（**玩家可選的第二畫風「🎬 動畫」**）：`anime screencap, cinematic lighting, depth of field, soft glow`
- `painterly`：`painterly, impasto, rich colors, high contrast, dramatic lighting`
- `flat`：`anime coloring, clean lineart, vibrant colors, cel shading`
- `manga`、`ink`（水墨）也有。
- `glam`（華麗暗光，已從遊戲選單拿掉；舊玩家存的 glam 會當成 anime。預設組還留在 `Api.js` 給開發工具用）：`sharp lineart, detailed lineart, dark atmosphere, deep shadows, glossy lips, dark background, dramatic lighting, rim lighting, cinematic lighting, high contrast, shiny skin, glossy, shiny hair, detailed shading, intricate details, gold accents, sparkle, light particles, bokeh, depth of field, sharp focus`。注意：使用者不喜歡一直堆畫風詞，偏好照參考圖的構圖去試。

### 4.2 角色立繪（甜美，鎖定畫風；動畫風把 `--style` 換成 `anime` 即可）
```
--size portrait --uc "ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips"
--prompt "1girl, solo, adult woman, anime, cute, beautiful face, detailed eyes, long eyelashes, <長相 look>, <表情>, <姿勢>, <服裝 outfit>, cowboy shot, <背景>"
```
遊戲生圖：導演 `farmDirect_` 讀劇情與場景卡寫標籤，`farmImgPrompt_` 只組「固定畫風 `FARM_IMG_STYLE_`＋導演寫的＋`FARM_CAST_` 的 look（3～4 個特徵＋胸部大小；穿平常衣服且不親密時再接 `gear` 招牌配件，`farmGear_`）＋`FARM_IMG_TAIL_`」，不用 Api 的共用畫風組與品質詞（Alsea：越少越好）。負面詞只有 `FARM_IMG_UC_`＋擋童顏 `FARM_IMG_YOUNG_UC_`。同框兩人髮色相同時 `farmHairApart_` 互擋髮型髮飾、各自加權 1.3。場景小卡的全裸、誰動手（`doer`）由 `farmCardFacts_` 用英文講給導演。導演出來後只做固定校正：`farmNude_`、`farmEyesAngle_`、`farmFaceViewer_`、`farmNoIds_`、兩人同一直線時左右錯開。成人模式關閉由 `Api.js` 拿掉裸露標籤。

### 4.3 生圖導演（選擇題版，`FarmShot.js`）
- 流程：聊天 AI（回覆＋場景小卡，群聊也有小卡 `card.people`／`focus`）→ `farmShot_`（Gemini 只做選擇題，嚴格 JSON schema：鏡頭 talk／hug／rest／touch／other、誰動手、部位、前後上下、站坐躺水、每人角色與穿著）→ `farmShotPrompt_` 依鏡頭套模板（第一人稱 `farmShotPov_`、第三人稱 `farmShotThird_` 各自獨立）。
- 導演不寫長相、不寫動作標籤；只有背景 `bg`、手上的事 `pose`、特殊服裝 `wear_tags` 三格自由寫，且會過濾。角色只能從在場名單的代號選，漏人自動補回。
- **清單外（`other`：性行為、清單外部位、脫衣等）與導演失敗，整張圖退回舊導演 `farmDirect_`，舊流程不刪不改。** 開關 `FARM_SHOT_ON_`（`FarmServer.js`）。
- touch 的 `by`：mouth（親）／tongue（舔）／nose／hand；部位含腋下、小腿、腳。背後抱＋手揉胸口＝touch/hand/chest/behind。小卡 `head` 寫誰枕誰的腿就強制膝枕。
- 多人：大家做同一件事（一起舌吻、一起依偎）＝`same`；只有一對在互動、其他人看＝`near`；旁人自己另外對玩家做事（貼著、抱、從背後抱、撫摸）＝`near`＋`own`，各畫各的。不要把多人互動改成只剩兩人。
- 擴充姿勢的做法：先選大類再填細項 `how`：`hold`（公主抱、揹、坐腿上、跨坐、壁咚、挽手臂）、`touch`（額頭貼額頭、蹭臉、悄悄話、托下巴、捧臉、十指交扣、餵、擦、洗背洗頭、擦頭髮、按摩、蓋被）、`rest`（枕手臂）、`talk`（出浴、伸懶腰、招手、趴著翹腳、跳舞、回眸）。玩家的話有明確字眼時由 GAS 直接定細項與誰動手，不靠模型猜。拿不準一樣選 other 走舊導演。
- 口對口 `farmFeedKind_`（FarmShot.js）：玩家打的字有「餵口水／口對口餵藥／嚼碎餵」而且導演判成接吻時，換成對應姿勢（餵口水＝她俯身垂下口水；玩家餵她＝她仰躺張嘴）。只看玩家的話，地點不會自己觸發。
- 保險 `FARM_SHOT_SEX_RE_`：這一句出現性交、口交、性器官字眼就不問選擇題導演、直接走舊導演。**名單只放真正的性行為字眼**，全裸、舌吻、摸舔胸、同床、共浴、事後不要加進去（加了會讓一般親密場景退回舊導演）。
- 只測文字不出圖：`node tools/shot-test.js [--only 關鍵字,關鍵字] [--view pov|third] [--n 2]`（題庫 `tools/shot-cases.json`，逐格比對導演選的對不對）。出圖照舊用 `tools/story-img.js`。

### 4.4 多人同框
- 實測上限：6 人穩、10 人用官方寫法全對、19 人只畫出 16～17 人；遊戲同框建議她＋4 位以內。小特徵（髮飾、鈴鐺、那撮白髮）容易漏或跳到隔壁人頭上，挑髮色差最大的組合最穩。
- 寫法：主提示詞 `3girls, adult women, …`（6 人以上一律 `6+girls, multiple girls`），橫圖；`--chars '[{"prompt":"girl, adult woman, <look>, <outfit>, <動作>","uc":"<其他人的髮色、髮型、眼色>"}, …]'`，每人的 uc 只擋 1～2 個易混特徵＋比自己大的胸部。三人站成一排、各做各的動作最穩。
- 成人模式開 3 人全裸溫泉實測沒有肢體歪掉、特徵沒跑；沒寫胸部大小會畫很大，要小就寫 `medium breasts`。浴巾常畫成無肩帶連身裙。
- 年輕感角色同框曾被畫小一號：她的提示詞加 `mature body, adult proportions, tall`、uc 加 `child, petite, short stature, small body`，主提示詞 `same height`，主負面加 `petite, size difference`。
- 互動標籤有效：`source#leaning on shoulder`＋`target#leaning on shoulder` 真的會靠肩。
- 測遊戲生圖走遊戲函式：`node tools/real-ai.js out.png farmChatImage 測試 <id> smile '' false '<ctx JSON>'`（`SEED=` 固定 seed）。

### 4.5 物品圖示與去背
- 物品圖示現在畫圖鑑卡，見 `docs/icon-card.md`；下面的透明圖寫法用在工具與地圖小物。
- 去背只用提示詞 `2.1::transparent background::`（V5 會直接回 RGBA 透明 PNG），不送任何額外參數。漏寫只寫 white background 就會變白底，用 `tools/cutout-white.py` 補救。轉 WebP 保留 RGBA。
- 一律 `--style none`：`sweet` 畫風組含 `detailed background`，會在物品底下長出草地、圓圈，連透明提示詞都去不掉。
- 放進遊戲：`python3 tools/icon-put.py 圖.png 物品代號`；自帶一塊底先跑 `tools/strip-backdrop.py`（底是草地加 `--green`；白牆半透明用 `--fill`；房子沒有草地不要用 `--green`；用完一定要看圖）。
```
--size square --scale 7 --seed 9711（重畫換 9811、9733、9801…）
--uc "bottle, glass, jar, orb, bubble, sphere, crystal ball, diamond shape, card, badge, frame, scenery, detailed background, table, multiple different objects, people, human, hand, text, border, pixel art, blurry"
--prompt "no humans, game item icon, painted rpg inventory item, single object, isolated, <英文描述>, vivid colors, cel shading, bold clean outline, centered, 2.1::transparent background::"
```
- 常見問題：一根的東西畫成一綑 → `one single ..., solo, only one`、uc 擋 `multiple ..., bundle`；魚 → `realistic shape, side view`、uc 擋 `fantasy, goldfish, fancy fins, seaweed, water, ring`；背景漩渦光圈 → uc 擋 `swirl, splash, aura, ripple, sparkles, circle`；像塑膠 → uc `plastic, modern`；長柄工具斜放＋深色寬刀片最好認；陶土寫成「切開的方塊濕陶土＋插木棒」。

### 4.6 地圖小物（採集點、攤子、海邊、溫泉旁）
```
--size square --scale 7 --seed 9202（攤子用 9311）
--uc "scenery, detailed background, landscape, sky, horizon, floating island, platform, plate, disc, pedestal, multiple objects, people, human, text, frame, border, pixel art, blurry, faded, pale, watercolor, building"
--prompt "no humans, game asset, painted rpg map prop, single object, isolated, <描述>, vivid colors, cel shading, bold clean outline, three-quarter view, centered, 2.1::transparent background::"
```
常見問題：底下自帶一塊浮島／地板 → uc 加 `ground, base, floor, sand, grass, platform`。

### 4.6.1 小鎮街景（`assets/props/town_*.webp`，最大邊 480px）
- 寫法同 4.6，但**建築改正面**（`front view, facing viewer, slightly from above`，拿掉 `three-quarter view`），才跟 `assets/bld/` 的店家一致；負面詞加 `shop, banner, lanterns, palace, temple, pagoda, door handle, modern door, isometric, side view`（不然會畫成現代單片門＋門把、或斜 45 度）。
- 可以一直接下去的圖（`town_wall_h`、`town_wall_v`、`town_canal`）：負面詞擋 `dragon, finial, ornament, closed ends, frame, border`，提示詞寫「延伸出左右邊緣、seamless tileable」，畫好再把兩端各切 3～7% 讓邊緣切齊，三段並排檢查接縫。
- 直向院牆 NovelAI 畫不太出來（會畫成從牆端看過去的柱子），目前用純俯視瓦頂長條。
- 八角涼亭：NovelAI 數不準邊數，加重 `1.4::octagonal::`、擋 `hexagonal` 還是六角，放棄。
- 水：NovelAI V5 會把水畫成真的半透明；要不透明寫 `1.3::solid opaque teal blue water::`、負面詞擋 `see-through water, transparent water`。補實（`--fill`）半透明的水會變泥水色，不要用。
- 樹：預設 `vivid colors` 讓柳樹變螢光黃綠 → 拿掉 `vivid colors`、寫 `natural muted colors`，負面詞擋 `neon, fluorescent, saturated, fallen leaves`。

### 4.6.2 官方做法畫地圖小物
- `--style none`（不套畫風組，避免 detailed background 長出底座）＋提示詞 `vivid colors, cel shading, bold clean outline, three-quarter view from above, centered, 2.1::transparent background::`（只用提示詞，不送任何去背參數）。**不做任何後製**，原圖直接轉 WebP。
- 角色提示詞正式結構：`v4_prompt.caption.char_captions[] = { char_caption, centers: [{x,y}] }`，`use_coords: true` 才會照 centers 排位置（多人想指定站位時用）。
- 節慶擺設 `assets/props/f_newyear|f_dragon|f_qixi|f_moon|f_laba|f_eve.webp`：中秋會自己多畫一個大月亮 → 負面詞 `1.4::moon::, full moon, sky`；春聯要加重 `1.4::two long vertical red couplet paper scrolls on the wall on the left and right of the door::` 才會出現（字是假字，地圖上看不出）。

### 4.6.3 研發後的地圖小物（`assets/props/r_*.webp`）
- 寫法同 4.6.2（`--style none --scale 7 --seed 9202 --model nai-diffusion-5-full`），四樣都一張就過：水車（`front view of the wheel face`，負面詞加 `river, pond, water surface, mill house`）、堆肥堆、帳桌、招牌（`--text "新貨"` 兩個字寫對）。完整參數在專案資料夾 `qa/research-props/*.json`。
- 轉檔注意：V5 透明底有 alpha=1 的雜點，`getbbox()` 會裁不掉邊，要先把 alpha 小於 16 的當成透明再算外框。

### 4.7 動物
```
--size square --style flat --scale 7 --seed 9901
--uc "flowers, plants, bush, grass, water, mud, multiple animals, group, scenery, background, text, frame, border, people"
--prompt "no humans, solo, single animal, a chubby <動物>, standing, side view facing left, simple clean cartoon, bold outline, white sticker outline, 2.1::transparent background::"
```

### 4.8 遊戲內自動生的圖（程式裡，改程式才會變）
- 聊天圖、事件圖：`FarmServer.js` 的 `farmChatImage`／`farmEventImage`，先經 AI 導演 `farmDirect_` 決定構圖服裝，規則見 `CLAUDE.md` 底線規則第 4 條。
- 聊天分類（2026-12-01）：一對一聊天分 💬閒聊／🚶約會（好感 30）／💕調情（50）／🔥親密（80，且只在成人模式開啟時出現；已成婚不鎖），🎁送禮在好感列旁；結果只顯示 💗／💔；自動生圖只在調情、親密與約會剛到地點（紀念照），閒聊與約會中按 📷 才畫；快捷話題收在 💡，前端 `chatModeHtml`；類別以 `ctx.mode` 傳給 `farmChat`（`farmChatModeLine_`，非閒聊時回 `ok` 是否答應，只在背後用、不顯示給玩家）與導演（`farmDirModeLine_`）。約會答應後換場景（`DATE`，不存檔），背景圖放 `assets/bg/date_<地點>.webp`（market／river／tavern／peach／home），沒有圖時用漸層色。
- 牽手（2026-12-01）：聊天時好感列旁「🤝 牽手」（好感 30，同伴／妻子不限），Q 版跟著玩家走、一起換地圖，最多 3 位（`HAND`，不存檔、隔天放開）。到溫泉／臥房／後山／河邊／桃樹下／海邊／田邊／樹林／牛棚，或酒館／香凝閣／醫館／鐵匠鋪門口一帶（`handSpot`，親熱地點在 `LOVE_PLACES`，換地方按鈕只列 `LOVE_MAIN` 六個），上方 🤝 條或點她開「在這裡聊／親熱」：1 位走一對一（地點由 `chatPlace`→`handPlace` 帶進聊天與導演），2～3 位走群聊 `kind:'hand'`（母女、戀人用原本的 family／couple），親熱沿用床的 `BED_LOVE`＋`LOVE_AT`（`GROUP_HAND` 時底下是離開，按換地方 `handMove` 玩家和小人真的傳送過去；床上勾人按親熱也會自動牽起 `handTake`）。錢金鈴＋錢寶兒同時被牽不給多人親熱。被牽時的對話記 `turn.g`，戀人互通記憶（`partnerCtx`）只帶大概、不帶細節。
- 男主角預設圖（2026-12-01）：3 種體型 m1～m3 的農家衣立繪 `assets/hero/m1～m3.webp`、Q 版只有走路 `assets/chibi/male_m*/walk.webp`（鋤地澆水共用）；換到沒畫過 Q 版的其他衣服時沿用上一張自己的 Q 版（`maleKeep`）。
- 主角立繪姿勢：`FARM_ME_POSES_`；自訂 Q 版：`farmMakeChibi`（`chibi, super deformed, cute … walking, full body, transparent background, white outline`）。
- 建築：`buildNaiPayload_` 的 `text` 可放中文招牌（`Text:` 在提示詞最後）。
- 成人模式：關閉＝性感不露點（`stripNudeTags_`＋負面詞擋裸露，`convenient censoring`）；開啟＝主提示詞前補 `nsfw`、不擋裸露，兩種都擋馬賽克與幼態詞。

## 測試方法
- **單元測試**：`node tests/run-tests.js`。
- **畫面**：寫一個小腳本用 `tools/pw-play.js` 開遊戲 → `page.evaluate` 呼叫 `window.__T.<函式>` → 截圖 → 自己看圖再給使用者。手機用 `phone: true`。
- **大量模擬**（例如殺價機率）：注意遊戲會一邊跑一邊加經驗值，每次都要重設技能，不然數字會失真。
- **真 AI**：`tools/real-ai.js`，會花使用者的 OpenRouter／NovelAI 額度，先說清楚。
- 測完把 `.farm-test.html` 刪掉（pw-play 的 close() 會刪）。


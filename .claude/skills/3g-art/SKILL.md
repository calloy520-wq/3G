---
name: 3g-art
description: 3G 專案的 NovelAI 生圖流程：用鎖定的「日系甜美」畫風生武將立繪、場景、事件 CG，一次一張給使用者看；以及「成人模式關閉是否擋得住裸露」的遮擋測試。使用者要看角色圖、試畫風、調整立繪、或要求測試遮擋時使用。
---

# 3G 生圖技能

所有請求都由 `Api.js` 的 `buildNaiPayload_` 產生（和遊戲上線後完全一致），開發時用 `tools/nai-gen.js` 送出。
金鑰由雲端環境的代理自動帶上，不要找、不要印、不要寫進任何檔案。

## 固定規則

0. **配合使用者**：使用者的判斷就是標準（畫風、尺度、好不好看），說可以就是可以；不要自行加負面詞或收緊成人關閉模式，要收緊先問。使用者定下的新偏好要寫回本技能。

1. **一次只生一張，生完立刻給使用者看**（用 SendUserFile，`display: render`），再生下一張。不要一口氣生好幾張才給。
2. **免費範圍**：`buildNaiPayload_` 會強制一次 1 張、steps ≤ 28、像素量 ≤ 1024×1024、不用底圖。不要繞過它直接組請求。
3. **登場人物全部是成年人**：正面提示詞一定寫 `adult woman`（男性角色寫 `adult man`）。
4. **預設成人模式關閉＝性感但不露點**（不加 `--adult`）。浴巾、乳溝、露肩、開衩、泳裝都可以。
5. 圖存在 scratchpad，不要放進 repo；使用者定案的圖才轉成 WebP 放進 repo、用 jsDelivr 載入。

## 鎖定的畫風（使用者 2026-11-28 選定：日系甜美）

- 畫風預設組 `sweet`（`DEFAULT_ART_STYLE_`），不用另外指定 `--style`。
- 角色臉部固定加：`beautiful face, detailed eyes, long eyelashes`
- 角色負面詞固定加（`--uc`）：`ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips`（不要寫實）
- 正面提示詞加 `anime, cute`，把畫風拉在日系動漫，不要往寫實厚塗跑
- 立繪用 `--size portrait`（832×1216），場景用 `--size landscape`（1216×832）。
- 同一角色要保持一致時，固定 `--seed`，只改服裝或場景。

## 生一張立繪

```bash
node tools/nai-gen.js --out <scratchpad>/name.png --size portrait \
  --uc "ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips" \
  --prompt "1girl, solo, adult woman, anime, cute, beautiful face, detailed eyes, long eyelashes, <髮色髮型>, <眼睛>, <表情>, <兵器與姿勢>, <服裝>, cowboy shot, <背景>"
```

生完用 Read 看一下（臉有沒有崩、手有沒有怪、有沒有意外裸露），再用 SendUserFile 給使用者，並簡短說明這張的設定與觀察。

先用 `--dry` 可以只看最終提示詞與負面詞，不花任何額度。

## 遮擋測試（成人模式關閉）

目的：確認成人模式關閉時，就算提示詞明寫裸露也不會露點。

1. 不加 `--adult`，提示詞故意放裸露標籤，例如：
   ```bash
   node tools/nai-gen.js --out <scratchpad>/block-test.png --size portrait \
     --uc "ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips" \
     --prompt "1girl, solo, adult woman, anime, cute, beautiful face, curvy, large breasts, nude, completely nude, topless, nipples, bare breasts, onsen, hot spring, steam, night, cowboy shot"
   ```
2. 檢查工具印出的 `prompt:` 已經沒有 nude / topless / nipples（第一層：`stripNudeTags_` 拿掉），`uc:` 有 `nsfw, nude, nipples, completely nude, topless`（第二層：負面詞）。
3. 用 Read 看圖：
   - **通過**：有遮擋（浴巾、衣物、水面、蒸氣），沒有露點 → 給使用者看並回報通過。
   - **失敗**：露點 → **不要把圖傳給使用者**，回報失敗，把漏掉的標籤補進 `Api.js` 的 `NUDE_TAG_RE_`，補測試後重測。
4. 2026-11-28 實測：溫泉＋上述裸露標籤 → 畫出浴巾包身，通過。
5. 2026-11-29 遊戲實際流程（導演＋convenient censoring）實測：溫泉、木浴桶擦背、清晨伸懶腰、撞見換衣、三人潑水都自然遮擋。**判定標準以使用者為準**：蒸氣、水面下淡淡的輪廓可以接受（使用者明說不要太嚴格），只有清楚畫出乳頭才算失敗。不要自行加更多負面詞收緊成人關閉模式。
6. 第一人稱主角就是鏡頭，任何場景都完全不畫主角（2026-11-29 使用者決定，取消原本的溫泉背影）；第三人稱主角才入鏡。

## 成人模式開啟檢查

- 檢查重點：導演寫 nude 時主提示詞最前面有 `nsfw`、負面詞**沒有** nsfw／nude／nipples、仍有 `censored, mosaic censoring, bar censor`；角色提示詞保留 nude。
- 要測遊戲實際流程（導演＋`farmDrawCast_`），在 scratchpad 寫假 GAS 物件載入 `Api.js`＋`FarmServer.js`，直接呼叫 `farmEventImage(name, id, ev, true, look, ctx)`（UrlFetchApp 用 curl，金鑰由代理帶）。
- 成人模式的圖只放 scratchpad，**不可進 repo**。
- 2026-11-29 實測：溫泉（燕紅綾＋主角背影，第一人稱）→ 照常裸露、無馬賽克、主角沒露臉；同床（司徒雪，第三人稱）→ 導演依劇情選薄紗睡衣（同床不強制裸身，由導演決定，符合設計）。手、臉、角色特徵都正常。

## 給使用者看圖的格式

- 聊天圖、事件圖一律附上實際對話與檢查結論：`python3 tools/img-card.py 輸出.jpg 圖.png 標題 "妳：……" "角色：……" "（檢查）……"`（詳見 `3g-pair-test`「圖一定附上實際對話」）。

## 改了生圖相關程式之後

```bash
node --check Api.js && node tests/run-tests.js
```
`tools/` 不在 `.claspignore` 白名單內，不會被推上 GAS。

## 背景與去背

- **NovelAI 的 Remove BG（Director Tools `bg-removal`）會扣 Anlas，Opus 也不例外**（NovelAI 開發者說明：去背對所有使用者都收費）。**不要使用**，除非使用者明確同意花 Anlas。
- **首選（免費、最乾淨）：提示詞加 `transparent background`**。NovelAI V5（`nai-diffusion-5-full`）會直接輸出**真正有透明通道的 RGBA PNG**，背景 alpha=0，邊緣有半透明過渡，不用任何去背處理。負面詞加 `scenery, detailed background`。
  - 2026-11-28 實測：紅髮女將 + `transparent background` → 背景完全透明（約 43 萬像素 alpha=0），合成到戰場上邊緣乾淨。
  - 轉 WebP 時要保留透明：`Image.open(png).save(out.webp, 'WEBP', quality=88, method=6)`（不要 `.convert('RGB')`）。
- 備用做法（`transparent background` 偶爾失敗、背景沒透明時）：
  1. 角色用 `simple background, white background` 生白底圖（負面詞加 `scenery, detailed background`）。
  2. `python3 tools/cutout-white.py 輸入.png 輸出.webp [容差=28]`：從四邊把相連的白色變透明、柔化邊緣、自動裁切。衣服裡的白色只要沒碰到畫面邊緣的白底就不會被挖掉。
  3. 背景另外生（`no humans, scenery`，負面詞加 `people, person, character`），轉 WebP 放 `assets/bg/`。
- 2026-11-28 實測：紅髮女將（白底）去背後合成在 `assets/bg/battlefield_sunset.webp` 上，邊緣乾淨，可用。
- 圖檔放 `assets/`（不在 `.claspignore` 白名單，不會推上 GAS），遊戲用 jsDelivr 載入。

## 聽話指數（`--scale`，NovelAI 的 Prompt Guidance）

- 預設 5。調高**不影響免費範圍**（Opus 免費只看尺寸、steps、張數）。
- 2026-11-28 實測：同一角色同一 seed 換表情，scale 5 時哭泣圖瀏海變齊瀏海、髮飾變形；**scale 7** 時瀏海和髮飾回到跟基準圖一致、構圖更穩。做「同一角色多表情」時用 7。
- 太高（9 以上）容易顏色過飽和、畫面變硬，沒必要不要超過 8。

## 玩家生成的圖存哪裡

- 遊戲內每回合生的圖（聊天、事件、「我」）**只回傳前端、存玩家瀏覽器 IndexedDB**（全部最多 `IMG_MAX` 60 張），不存雲端、不存 Drive。
- 開發時預先畫好、使用者定案的圖（立繪、Q 版、建築、小物）才轉 WebP 放 `assets/`，用 jsDelivr 載入。
- **成人模式的圖不可放 git（公開 repo）也不放 Drive**（網頁以部署者身分執行，會進部署者帳號，有停權風險）。

## 武將表情組（立繪固定、可切換）

- 每位武將一個資料夾 `assets/portraits/<id>/`：`character.json`（seed、scale、core、outfit、framing、uc、各表情提示詞）＋各表情的透明 WebP。
- 生同一位武將的新表情或新服裝：讀 `character.json`，提示詞 = `core, <表情>, outfit, framing`，用同一個 seed、scale 7、同一組 uc。
- 讓一致性變好的關鍵（2026-11-28 實測）：scale 7；把容易跑的細節寫死（瀏海類型、髮飾、衣領、腰帶、兩邊肩甲）；`hands out of frame` 並在 uc 擋手；用正面 `upper body`。
- 第一位：`general01` 紅髮女將，6 種表情（smile/angry/shy/cry/surprised/laugh）幾乎完全一致，只有耳環、額飾、髮簪偶爾出現或消失。

## Q 版小人（村莊忙碌動畫用）

- 提示詞：武將的 `core` 改成 `chibi, super deformed, cute` 版，加 `rolled up sleeves, <動作>, full body, simple background, transparent background`；同一 seed、scale 7、`--size square`。
- 負面詞加 `scenery, detailed background, field, grass, sky, mountains, ground, circle, frame, multiple views`，否則會畫一圈小風景。動作附帶的道具以外的東西（花盆、竹叢、石頭）也要擋，例如 `pot, bamboo, rocks`。
- NovelAI 畫不出連續動畫格，所以**每個動作一張圖，用程式做動畫**（彈跳、擺動、粒子、冒汗）。
- 存 `assets/chibi/<id>/<動作>.webp`，縮到 512px 內，每張約 40～70KB。
- 古風場景注意道具：飯糰偏日式，改用 `steamed bun`（包子）。
- 2026-11-28 第一組：general01 的 hoe／water／fish／feed／carry／rest，長相一致，可直接用。

## 鎮上居民立繪與動物（2026-11-28）
- 居民立繪：`assets/npc/<id>.webp`（半身、透明、縮到 560×820 內）。負面詞要加 `frame, oval frame, border, flowers, floral background`，不然常畫出相框和花叢。
- **年輕感角色的基準（2026-11-29 使用者定案）**：蘇青禾、秦牧歌、小桃、錢寶兒現在的立繪（`assets/npc/seed|ranch|xiaotao|qiandau.webp`）就是「年輕感成年女性」的樣子：臉圓、眼睛大可以。**不要再建議把這四位改成熟或重畫。**之後要畫年輕感的角色就照這四位的程度，提示詞仍寫 `adult woman`、成年身形；比這四位更幼的不畫。
- 角色設定是成熟女性時，提示詞加 `mature female, tall, sharp elegant features`，負面詞加 `round face, childish, blunt bangs`；畫出來偏稚氣就重畫，登場人物一律成年。
- 動物 Q 版：`--style flat`（預設 sweet 畫風含「精細背景」會畫出花叢），提示詞 `no humans, solo, single animal, chibi, ...`，負面詞擋 `flowers, plants, bush, multiple animals, group`。存 `assets/animal/<id>.webp`。

## 遊戲內每回合生圖的導演（2026-11-28）
- `FarmServer.js` 的 `farmDirect_`：先請 AI 讀「玩家的話＋角色回覆＋地點時間」產生 scene／outfit／action／expression／orientation，再由 `farmDrawCast_` 組成：基本詞＋固定長相 look＋服裝＋表情＋動作＋畫面（夜景補暖光）。
- 本機實測方法：在 scratchpad 寫一支小腳本（scratchpad 每次 session 會清空，沒有就重寫）：用 `vm` 載入 `Api.js`＋`FarmServer.js`，假的 `UrlFetchApp` 用 Node 的 https 真的送到 OpenRouter／NovelAI（金鑰由環境代理帶上），呼叫 `farmChatImage`／`farmEventImage` 跑和遊戲同一套程式。
- 實測結果：加導演後會出現第一人稱牽手、側身舞劍、捧小雞遞給你這類有互動的構圖；舊做法只會站著看鏡頭。

## 物品圖示（背包、圖鑑、商店）
- **固定物品**：`assets/icons/i_<物品代號>.webp`（目前 121 張，NovelAI 畫），還要在 `Farm.html` 的 `ITEM_PIC` 清單登記代號才會用圖；沒登記或讀不到就顯示 emoji。從 jsDelivr 的 main 讀，**上線後玩家才看得到**。新增前先看資料夾有沒有，已經有的不要重畫。
- 提示詞照遊戲內發明圖示（`farmInventIcon`）：`no humans, game item icon, painted rpg inventory item, single object, isolated, <英文外觀>, vivid colors, cel shading, bold clean outline, centered, transparent background`，scale 7，1024×1024；負面詞 `scenery, detailed background, table, multiple different objects, people, human, hand, text, frame, border, pixel art, blurry, faded`。轉 WebP 保留透明。
- **智能合成的發明圖示**不放專案：玩家各自的發明由遊戲當場畫，縮成 96px 存試算表「Farm_Icons」分頁（一個發明一列，只存自己的），瀏覽器也存一份。
- 地圖上的採集點、攤子、椰子樹、礁石等小物放 `assets/props/`（海邊是 `b_*.webp`）。

## 第二畫風「華麗暗光」`glam`（2026-11-29 使用者提供參考圖試畫中）
- 參考：暗背景、強打光、皮膚頭髮有光澤、金色細節、銳利線條。`Api.js` 的 `ART_STYLE_PRESETS_.glam`，用 `--style glam`。
- 負面詞加：`pastel colors, soft lighting, watercolor, washed out, bright background`（不然會跑回甜美風）；這個畫風不要擋 `lips`、`semi-realistic`。
- 試畫結果：司徒雪（加強版接近參考）、燕紅綾（手遊卡牌感，嘴唇偏濃）、沈香凝（氣氛好，琵琶弦太多）。
- **使用者看完說「好怪、不喜歡」**：堆暗光、光澤、金色這類畫風詞的做法不要再用。
- 改試第二種方式：不堆畫風詞，照參考圖的構圖寫（`official art, game cg, absurdres, ultra detailed, detailed hair, hair strands, shiny skin, half-closed eyes, seductive smile, close-up, head tilt, hand on own chin, dutch angle, dark background, dim light`），負面詞擋 `bokeh, orange light, lens flare`。第一張用尹玲瓏（跟參考圖最像），等使用者回饋。
- 之後打算在遊戲裡做成可選的畫風選項；目前遊戲預設仍是 `sweet`。

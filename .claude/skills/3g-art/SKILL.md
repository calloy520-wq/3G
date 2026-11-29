---
name: 3g-art
description: 3G 專案的 NovelAI 生圖流程：照使用者要求的任何畫風、構圖、尺寸、角色、服裝出圖（預設日系甜美），一次一張給使用者看、照回饋反覆修改；以及「成人模式關閉是否擋得住裸露」的遮擋測試。使用者要任何圖（角色、場景、事件 CG、Q 版、道具、建築、UI 素材、試畫風、改圖）或要求測試遮擋時使用。
---

# 3G 生圖技能

所有請求都由 `Api.js` 的 `buildNaiPayload_` 產生（和遊戲上線後完全一致），開發時用 `tools/nai-gen.js` 送出。
金鑰由雲端環境的代理自動帶上，不要找、不要印、不要寫進任何檔案。

## 最高原則：使用者要什麼樣式就畫什麼樣式

使用者是美術總監。下面的「鎖定畫風」只是**沒指定時的預設值**，使用者一指定就以使用者為準，不要拿預設值頂回去、不要自行改保守、不要先問一堆問題才動手。

1. **先畫再說**：需求有模糊的地方，自己挑最合理的解讀直接生一張，在說明裡寫「我把 X 解讀成 Y，要換說一聲」。只有完全猜不出來才問，且一次問完。
2. **照字面翻成標籤**：把使用者的中文逐項翻成 NovelAI 標籤（畫風、角色、髮型、眼睛、服裝、表情、姿勢、鏡頭、光線、背景、色調），一項都不能漏；畫出來漏了哪項，下一張就把那項往前挪、必要時加權（`1.3::標籤::`）或調高 `--scale`。
3. **衝突時拿掉預設**：使用者要的畫風跟預設衝突時，把衝突的預設拿掉。例：要寫實／厚塗 → 不加 `anime, cute`，負面詞也不擋 `realistic, 3d`，用 `--style painterly` 或 `--raw`；要像素風、水彩、版畫等預設組沒有的 → `--style none` 或 `--raw`，自己寫畫風標籤。
4. **改圖要穩**：「這張很好，只改 X」→ 用 `--from 上一張.json` 沿用同一個 seed 與全部參數，只改那一項。不要每次重抽 seed。
5. **每張都回報**：這張用了什麼提示詞重點、哪些要求有畫到、哪些沒畫好、下一張打算怎麼修。使用者說「不對」就換做法，同一個失敗做法不要重試超過兩次。
6. **做不到的直接說原因並給最接近的替代**（例如免費範圍尺寸上限 → 先畫最大比例，再說明要放大得另外處理），不要默默畫別的東西交差。

僅有的邊界（專案規則，跟畫風無關）：所有人物都是成年人；不畫性行為；裸露只在使用者明確要求開成人模式（`--adult`）時才畫，關閉時照下方規則是「性感不露點」；不在免費範圍外花 Anlas。除此之外的畫風、題材、服裝、性感程度都照使用者要求。

## 工具參數速查（`tools/nai-gen.js`）

| 參數 | 用途 |
|---|---|
| `--size portrait／landscape／square／tall／wide` 或 `WxH` | 直圖 832×1216、橫圖 1216×832、方形、超長直 704×1472、超寬 1472×704；`WxH` 自訂，超過 1024×1024 像素量自動等比縮小 |
| `--style <組>` | 畫風預設組，`--list-styles` 列出全部；`--style none` 不加預設畫風 |
| `--raw` | 不加畫風、不加品質詞，提示詞原封不動 |
| `--scale 3～9` | 聽話指數，要求多、常漏東西就調到 6～7 |
| `--seed N` | 固定構圖；每張圖旁的 `.json` 會記下實際用的 seed |
| `--from x.json` | 沿用上一張全部參數，命令列再寫的會覆蓋 |
| `--chars '[...]'` | 兩人以上分開描述每個人（避免特徵互換） |
| `--text "字"` | 畫面裡要出現的字（中文可） |
| `--adult` | 成人模式開啟，只在使用者明確要求時加 |
| `--dry` | 只看最終提示詞，不花額度 |

## 常見畫風對照（使用者說 → 怎麼下）

| 使用者說 | 參數與標籤 |
|---|---|
| 日系甜美（預設） | 不用指定；加 `anime, cute` |
| 官方遊戲 CG／立繪 | `--style official` |
| 動畫截圖感 | `--style anime` |
| 厚塗、油畫、寫實一點 | `--style painterly`，拿掉 `anime, cute` 與負面詞裡的 realistic 類 |
| 平塗、賽璐璐、貼紙感 | `--style flat` |
| 黑白漫畫 | `--style manga` |
| 水墨、國畫 | `--style ink` |
| 水彩 | `--style none`，加 `watercolor (medium), traditional media, soft edges, paper texture` |
| 像素風 | `--raw`，加 `pixel art, 16-bit, limited palette, sprite`，尺寸用小比例再放大 |
| Q 版、三頭身 | 加 `chibi, super deformed`，見下方 Q 版段落 |
| 古風插畫、仙俠 | 加 `wuxia, xianxia, chinese clothes, hanfu, flowing sleeves` |
| 復古 90 年代動畫 | `--style none`，加 `1990s (style), retro artstyle, cel animation` |
| 線稿、草稿 | `--raw`，加 `lineart, monochrome, sketch, white background` |
| 透明背景素材 | 加 `transparent background`，負面詞 `scenery, detailed background` |

沒在表裡的畫風：照字面翻成 NovelAI／Danbooru 標籤直接試，第一張不像就換同義標籤或加權，並告訴使用者試了什麼。

## 固定規則（使用者沒另外指定時）

1. **一次只生一張，生完立刻給使用者看**（用 SendUserFile，`display: render`），再生下一張。不要一口氣生好幾張才給。
2. **免費範圍**：`buildNaiPayload_` 會強制一次 1 張、steps ≤ 28、像素量 ≤ 1024×1024、不用底圖。不要繞過它直接組請求。
3. **登場人物全部是成年人**：正面提示詞一定寫 `adult woman`（男性角色寫 `adult man`）。
4. **預設成人模式關閉＝性感但不露點**（不加 `--adult`）。浴巾、乳溝、露肩、開衩、泳裝都可以。
5. 圖存在 scratchpad，不要放進 repo；使用者定案的圖才轉成 WebP 放進 repo、用 jsDelivr 載入。

## 預設畫風（使用者 2026-11-28 選定：日系甜美；使用者指定別的畫風時以使用者為準）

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
6. 第一人稱溫泉主角要只畫背影：主角的角色負面詞加 `face, looking at viewer, looking back, eyes, profile`（`parts.playerBack`）。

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

- 一般圖（成人模式關閉）：可存 Drive 或預先畫好放 `assets/`。
- **成人模式的圖不可放 git（公開 repo）也不建議放 Drive**：網頁以部署者身分執行，圖會進部署者帳號，透過 Drive 傳給玩家等於散布露骨內容，有帳號被停用的風險。改存玩家瀏覽器（IndexedDB），存檔只記生圖參數（提示詞、seed、尺寸、scale）以便重畫。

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
- 角色設定是成熟女性時，提示詞加 `mature female, tall, sharp elegant features`，負面詞加 `round face, childish, blunt bangs`；畫出來偏稚氣就重畫，登場人物一律成年。
- 動物 Q 版：`--style flat`（預設 sweet 畫風含「精細背景」會畫出花叢），提示詞 `no humans, solo, single animal, chibi, ...`，負面詞擋 `flowers, plants, bush, multiple animals, group`。存 `assets/animal/<id>.webp`。

## 遊戲內每回合生圖的導演（2026-11-28）
- `FarmServer.js` 的 `farmDirect_`：先請 AI 讀「玩家的話＋角色回覆＋地點時間」產生 scene／outfit／action／expression／orientation，再由 `farmDrawCast_` 組成：基本詞＋固定長相 look＋服裝＋表情＋動作＋畫面（夜景補暖光）。
- 本機實測方法：`node <scratchpad>/real_director.js <輸出資料夾> '<情境 JSON>'`，用真的 OpenRouter＋NovelAI 跑 FarmServer.js 的同一套程式（金鑰由環境代理帶上）。
- 實測結果：加導演後會出現第一人稱牽手、側身舞劍、捧小雞遞給你這類有互動的構圖；舊做法只會站著看鏡頭。

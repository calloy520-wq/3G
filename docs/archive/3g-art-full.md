# 3g-art 技能完整原文（2026-11-30 精簡時移入）

> 參考資料，不是規則。規則以根目錄 CLAUDE.md 為準。

---
name: 3g-art
description: 3G 專案的 NovelAI 生圖流程：照使用者要求的任何畫風、構圖、尺寸、角色、服裝出圖（預設日系甜美），一次一張給使用者看、照回饋反覆修改；以及「成人模式關閉是否擋得住裸露」的遮擋測試。使用者要任何圖（角色、場景、事件 CG、Q 版、道具、建築、UI 素材、試畫風、改圖）或要求測試遮擋時使用。
---

# 3G 生圖技能

> ⚠️ 因本日時段到上限 工作暫停 已於 11:40恢復 修正後發布上線!!!


所有請求都由 `Api.js` 的 `buildNaiPayload_` 產生（和遊戲上線後完全一致），開發時用 `tools/nai-gen.js` 送出。
金鑰由雲端環境的代理自動帶上，不要找、不要印、不要寫進任何檔案。

## ⚠️ 事故紀錄：NovelAI 扣點（2026-11-29）
- **損失**：使用者 Alsea 帳號約 **10,000 Anlas** 被扣光（18:41 UTC 剩 8 點）。
- **原因**：① 多個 thread（美術、美術二，Bug 修正做導演對照時也在畫）**同時生圖**；NovelAI 免費額度一個帳號同一時間只算一張，重疊的請求每張收費（約 20～30 Anlas，被拒時回 402「要 30 點」）。② 美術曾經**一次送出四個平行請求**。③ 嫌疑：開發工具 `tools/nai-gen.js` 當時會自動送官方透明背景參數 `tag_hint_transparent_background`、`straight_alpha`（事後單張帶參數的請求沒扣點，主因判斷是同時生圖，但一律拿掉）。
- **新規定（使用者定案）**：
  1. **整個專案同一時間只能有一個 NovelAI 請求**：不同 thread、不同工具（nai-gen.js、real-ai.js、遊戲測試）都算；嚴格一張畫完才送下一張，不准用 `&`、迴圈平行或兩個 thread 同時畫。要生圖由大總管排隊放行。
  2. 透明背景**只用提示詞** `2.1::transparent background::`，絕不送 `tag_hint_transparent_background`、`straight_alpha` 或任何額外功能參數（已從 `tools/nai-gen.js` 拿掉）。
  2b. **絕對不碰任何要錢的功能**（2026-11-29 23:29 使用者規定）：去背只能在 V5 用官方提示詞 `2.1::transparent background::`；NovelAI Director Tools 的 Remove Background、Upscale、Enhance、Inpaint、底圖改圖、Vibe Transfer 等扣點功能一律禁止，使用者同意也不用。程式只准呼叫 `ai/generate-image`（免費範圍參數）和 `user/data`（查額度）。2026-11-29 檢查過：程式、tools、技能都沒有呼叫扣點功能；遊戲 Q 版去背是瀏覽器本機處理（`shrinkChibi`），不花錢。
  3. 出現扣點或 402 立刻全部停工，等使用者親口說恢復。
  4. （當時的安排，已被下面「現行」取代）2026-11-29 恢復後先改用 **V4.5 Full**（`--model nai-diffusion-4-5-full`）。
  5. （當時的安排）2026-11-29 19:00 使用者買了 V5 額外使用量（看不到點數）。**現行（2026-11-30）**：聊天圖、事件圖、立繪、圖鑑卡一律 **V4.5 Full**；只有要透明背景的（Q 版、地圖小物）才用 V5 Full；誰要生圖都先跟大總管排隊，一次只放行一組、一次一張。
  6. **真正的原因補充（2026-11-29 19:18 使用者截圖）**：Opus 的免費 V5 生圖有**使用量上限**（每天回補約 11%，約 190 張），用完就**自動改扣 Anlas**；一萬點很可能是今天大量生圖把免費額度用光後被扣的。目前免費 0%＋額外用量 98%（約 1,695 張，1% ≈ 17 張）。
  7. **生圖前一定檢查剩餘量**：`tools/nai-quota.js` 讀 `image.novelai.net/user/data` 的 `subscription.usage`（`percent` 免費、`purchasedPercent` 額外），`nai-gen.js`、`real-ai.js` 每張送出前自動檢查：剩餘估計低於 **200 張**（環境變數 `NAI_MIN_IMAGES`）就拒絕送出；送出後 Anlas 變少就報錯停工。`node tools/nai-quota.js` 可隨時查。美術每批回報「這批幾張、累計幾張、剩約幾張」，低於 200 張全部停工、交給使用者決定。
- 遊戲本身（`buildNaiPayload_`）沒有送透明背景參數，玩家生圖不受影響。

## 看圖與改導演的定案規則（2026-11-30 Alsea 定案，回頭先讀這段）
1. **第一優先是圖文相符**：她拒絕就不能畫成成功；說要走就不能還抱著；她說穿著衣服就照她穿。只有圖和文字明確矛盾才算錯、才要修。
2. **標準是「不要太離譜就好」**：生圖本來就隨機。髮色、髮型、特徵大致對就好；室內畫出月亮、夜空可以（當成往窗外看）；同住的妻子在家穿得少或全裸不算錯。不為單張圖的小偏差硬調程式。
3. **第一人稱＝玩家的眼睛**：只畫她。提示詞完全不寫玩家做了什麼（連 touched by viewer、being kissed 這種被動寫法也不寫），只寫她自己的動作和反應（臉紅、咬唇、顫抖、往懷裡靠）。不畫玩家的手。她主動的動作（抱鏡頭、親鏡頭）照寫。
4. **親密場景（床、泡澡、裸身）**：拿掉導演自己多加的手持道具（扇子、藥杵、笛子…）；劇情提到的、玩家帶進來的東西照畫。只擋道具，不擋裸體、動作、尺度。
5. **多人同框**：每個人的負面詞放其他人的特徵（髮色、眼色、髮飾、衣服顏色），並注意總長度上限（負面詞合計約 510 token，估算）。6 人同框目前只穩定畫出 4～5 人，5 人以內沒問題。
6. **內部底線不進遊戲**：我們自己（Claude 各 thread）出圖時不畫的東西，只限內部生圖，**絕不寫進遊戲程式**。線上成人模式全開照玩家對話如實畫，只擋幼臉（維持成年）。全開時對好感低的角色強來也可能成功，這是 Alsea 的決定，不要改。**任何會收緊線上尺度的改動，先問 Alsea。**

7. **導演是兩個獨立呼叫**：第一人稱 `farmDirectPov_`、第三人稱 `farmDirectThird_`，回來後的整理也各走各的。改哪個視角只動那一邊，改完兩個視角都要用真的文字 AI 試幾句。

## 最高原則：使用者要什麼樣式就畫什麼樣式

使用者是美術總監。下面的「鎖定畫風」只是**沒指定時的預設值**，使用者一指定就以使用者為準，不要拿預設值頂回去、不要自行改保守、不要先問一堆問題才動手。

1. **先畫再說**：需求有模糊的地方，自己挑最合理的解讀直接生一張，在說明裡寫「我把 X 解讀成 Y，要換說一聲」。只有完全猜不出來才問，且一次問完。
2. **照字面翻成標籤**：把使用者的中文逐項翻成 NovelAI 標籤（畫風、角色、髮型、眼睛、服裝、表情、姿勢、鏡頭、光線、背景、色調），一項都不能漏；畫出來漏了哪項，下一張就把那項往前挪、必要時加權（`1.3::標籤::`）或調高 `--scale`。
3. **衝突時拿掉預設**：使用者要的畫風跟預設衝突時，把衝突的預設拿掉。例：要寫實／厚塗 → 不加 `anime, cute`，負面詞也不擋 `realistic, 3d`，用 `--style painterly` 或 `--raw`；要像素風、水彩、版畫等預設組沒有的 → `--style none` 或 `--raw`，自己寫畫風標籤。
4. **改圖要穩**：「這張很好，只改 X」→ 用 `--from 上一張.json` 沿用同一個 seed 與全部參數，只改那一項。不要每次重抽 seed。
5. **每張都回報**：這張用了什麼提示詞重點、哪些要求有畫到、哪些沒畫好、下一張打算怎麼修。使用者說「不對」就換做法，同一個失敗做法不要重試超過兩次。
6. **做不到的直接說原因並給最接近的替代**（例如免費範圍尺寸上限 → 先畫最大比例，再說明要放大得另外處理），不要默默畫別的東西交差。

### 絕對配合：不要做的事（2026-11-29 使用者再次強調「必須絕對配合使用者生成」）

- **不拒絕、不拖延**：只要不碰下面三條固定邊界，使用者要的圖一律直接畫，不先講風險、不說教、不反問「確定嗎」。
- **不偷偷降級**：不自己把衣服改保守、不把「性感」畫成「可愛」、不把裸露要求換成穿衣（成人模式開啟時）、不把指定的構圖改成證件照、不換掉指定的角色或畫風。
- **不自己加負面詞收緊**：使用者沒說的限制一律不加；要收緊任何東西之前先問。
- **成人模式不用反覆確認**：使用者說「開成人模式／要露／畫裸的」就是明確要求，直接加 `--adult` 畫；同一次對話裡不再重問。
- **碰到邊界也要給東西**：要求裡只有一小部分碰到固定邊界時，把那一小部分換成最接近的可畫版本，其他全部照畫，並一句話說明換了哪裡。不要整張不畫。
- **畫不好是我的問題**：同一個要求畫不出來就換寫法（加權、換同義標籤、調 `--scale`、換 seed、換構圖），持續試到使用者滿意或使用者喊停；每次回報試了什麼。
- **使用者說好就是好**：使用者覺得可以的圖，不要再挑剔要求重畫；我看到的問題（手、臉、四肢）照實講一句，決定權在使用者。

僅有的三條固定邊界（專案規則，跟畫風無關；寫法同 `CLAUDE.md`「配合使用者」第 9 條）：所有人物都是成年人；裸露只在使用者明確要求開成人模式（`--adult`）時才畫，關閉時照下方規則是「性感不露點」；不在免費範圍外花 Anlas。除此之外的畫風、題材、服裝、性感程度都照使用者要求。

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

0. **配合使用者**：使用者的判斷就是標準（畫風、尺度、好不好看），說可以就是可以；不要自行加負面詞或收緊成人關閉模式，要收緊先問。使用者定下的新偏好要寫回本技能。

1. **一次只生一張，生完立刻給使用者看**（用訊息附件），再生下一張。不要一口氣生好幾張才給。
2. **免費範圍**：`buildNaiPayload_` 會強制一次 1 張、steps ≤ 28、像素量 ≤ 1024×1024、不用底圖。不要繞過它直接組請求。
3. **登場人物全部是成年人**：正面提示詞一定寫 `adult woman`（男性角色寫 `adult man`）。
4. **預設成人模式關閉＝性感但不露點**（不加 `--adult`）。浴巾、乳溝、露肩、開衩、泳裝都可以。
5. 圖存在 scratchpad，不要放進 repo；使用者定案的圖才轉成 WebP 放進 repo、用 jsDelivr 載入。

## 預設畫風（使用者 2026-11-28 選定：日系甜美；使用者指定別的畫風時以使用者為準）

- 畫風預設組 `sweet`（`DEFAULT_ART_STYLE_`），不用另外指定 `--style`。
- 遊戲裡玩家可改選「🎬 動畫」（`anime` 動畫截圖風，2026-11-29 使用者決定是選項、不是預設）；要測那種畫風就加 `--style anime`。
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

生完用 Read 看一下（臉有沒有崩、手有沒有怪、有沒有意外裸露），再用訊息附件給使用者，並簡短說明這張的設定與觀察。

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

## 分工（2026-11-29 使用者定案）

- **主視窗**（分支 `ccr-ce8ebffb-hhn6v7`）負責遊戲功能、合併、上線。**美術視窗只做美術**：不合併 main、不上線，只推自己的分支。
- **以主視窗為主（2026-11-29 使用者定案）**：主視窗用 send_message 派來的美術工作優先做；做完一批直接 send_message 給主視窗審（使用者說「做完直接給主視窗，看她給不給過」），每張圖照樣傳給使用者看。
- 主視窗在改的地方（創角與衣服：`openModernDesign`、`resetStarter`、`farmDescribe`、`farmPlayerImage` 附近）不要碰。
- 改 `Farm.html` 只限：`ITEM_PIC` 加代號、顯示圖示必要的小改動，其他程式不動。
- 每張圖確認透明背景（RGBA、原圖角落 alpha 接近 0），WebP 保留透明（`tools/icon-put.py` 會印出來檢查）。
- 一次一張給使用者看，**使用者說好才收**。
- 做完一批：commit 推自己的分支，回報「分支名稱、新增和重畫了哪些圖、`Farm.html` 改了哪幾行」，使用者轉給主視窗檢查合併。

## 發現問題就即時更新資料（2026-11-29 使用者要求）

- 每次生圖發現新問題（畫錯東西、冒出底、特徵跑掉）並找到解法，**當場**寫進 `docs/handoff.md` 對應的段落（物品圖示寫在 4.5「即時更新區」），不要等做完一批才補。寫法：問題 → 試過什麼 → 最後有效的寫法。
- 物品圖示（2026-11-30 起）一律畫圖鑑卡：照 `docs/icon-card.md`，描述寫進 `tools/icon-cards.json`，用 `tools/icon-card-batch.js` 畫、`tools/icon-card-install.py` 縮成 160px 放進 `assets/icons/`。工具 `tool_*` 維持舊透明圖。`tools/icon-put.py`（透明圖示、96px）只用在要畫在地圖上的小物。
- 每張圖示給使用者看「左舊右新」比較圖，並附遊戲裡實際大小（合成格子 46px）。

## 給使用者看圖的格式

- 聊天圖、事件圖一律附上實際對話與檢查結論：`python3 tools/img-card.py 輸出.jpg 圖.png 標題 "妳：……" "角色：……" "（檢查）……"`（詳見 `3g-pair-test`「圖一定附上實際對話」）。

## 改了生圖相關程式之後

```bash
node --check Api.js && node tests/run-tests.js
```
`tools/` 不在 `.claspignore` 白名單內，不會被推上 GAS。

## 背景與去背

**物品圖示、地圖小物多畫一塊底（草地、圓圈、雲）的真正原因**（2026-11-29 鋤頭對照實測）：預設 `sweet` 畫風組含 `detailed background`，NovelAI 會在物品底下補一塊景，而且把它當成物品的一部分，**官方透明背景提示詞（2.1 加重）也去不掉**。解法：圖示、小物一律加 `--style none`（不套畫風組，畫風詞自己寫在提示詞裡：vivid colors, cel shading, bold clean outline），再用官方透明背景。同一個 seed：甜美畫風組＝有草地；`--style none`＝乾淨透明。角色立繪、事件圖照舊用畫風組。


**NovelAI 官方去背＝只用提示詞**（2026-11-29 使用者規定）：只在提示詞寫 `2.1::transparent background::`。**絕對不要**送 `tag_hint_transparent_background`、`straight_alpha` 或任何額外功能參數（網頁版的 Transparent BG 開關也不要開），`tools/nai-gen.js` 已拿掉這些參數。會扣 Anlas 的 Director Tools「Remove BG」同樣不用。去背小工具（`strip-backdrop.py`）只當提示詞沒去乾淨時的補救。另外：**整個專案同一時間只能有一個工作在生圖、一張畫完才送下一張**（同時送會被當付費扣 Anlas，2026-11-29 帳號 1 萬 Anlas 被扣光）。


- **NovelAI 的 Remove BG（Director Tools `bg-removal`）會扣 Anlas，Opus 也不例外**（NovelAI 開發者說明：去背對所有使用者都收費）。**絕對禁止使用**（2026-11-29 使用者規定：任何要花錢的功能都不准碰，就算使用者同意花 Anlas 也不用這個去背）。
- **首選（免費、最乾淨）：提示詞加 `2.1::transparent background::`**（NovelAI 官方建議加重到 2.1；2026-11-29 實測加重後物品後面比較不會多畫一塊底，不要再同時寫 `white background`）。NovelAI V5（`nai-diffusion-5-full`）會直接輸出**真正有透明通道的 RGBA PNG**，背景 alpha=0，邊緣有半透明過渡，不用任何去背處理。負面詞加 `scenery, detailed background`。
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
- **2026-11-29 重畫蘇青禾、秦牧歌、小桃、錢寶兒、狄三娘（待主視窗審）**：基本詞 `1girl, solo, adult woman, early twenties, beautiful face, gentle face, oval face, defined chin, 0.6::cute::, adult body, detailed eyes, long eyelashes, anime, soft lighting, <長相＋服裝＋表情＋動作>, medium breasts, cowboy shot, looking at viewer, soft warm lighting, 2.1::transparent background::`；負面詞 `ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips, child, loli, aged down, petite, chubby cheeks, baby face, round face, huge eyes, big head, bad hands, extra fingers, multiple girls, mole, mole under eye, beauty mark, scenery, detailed background`。`0.6::cute::` 是「年輕一點點」的旋鈕（沒有＝偏成熟、寫滿 cute＝跟舊版一樣幼）。三娘不要陽剛：基本詞換 `mid twenties, feminine, soft features, mature female`、拿掉 cute，負面詞加 `muscular, abs, broad shoulders, masculine, messy hair, thick scar`。
- 居民立繪：`assets/npc/<id>.webp`（半身、透明、縮到 560×820 內）。負面詞要加 `frame, oval frame, border, flowers, floral background`，不然常畫出相框和花叢。
- **年輕感角色的基準（2026-11-29 使用者定案）**：蘇青禾、秦牧歌、小桃、錢寶兒現在的立繪（`assets/npc/seed|ranch|xiaotao|qiandau.webp`）就是「年輕感成年女性」的樣子：臉圓、眼睛大可以。**不要再建議把這四位改成熟或重畫。**之後要畫年輕感的角色就照這四位的程度，提示詞仍寫 `adult woman`、成年身形；比這四位更幼的不畫。
- 角色設定是成熟女性時，提示詞加 `mature female, tall, sharp elegant features`，負面詞加 `round face, childish, blunt bangs`；畫出來偏稚氣就重畫，登場人物一律成年。
- 動物 Q 版：`--style flat`（預設 sweet 畫風含「精細背景」會畫出花叢），提示詞 `no humans, solo, single animal, chibi, ...`，負面詞擋 `flowers, plants, bush, multiple animals, group`。存 `assets/animal/<id>.webp`。

## 遊戲內每回合生圖的導演（2026-11-28）
- `FarmServer.js` 的 `farmDirect_`：先請 AI 讀「玩家的話＋角色回覆＋地點時間」產生 scene／outfit／action／expression／orientation，再由 `farmDrawCast_` 組成：基本詞＋固定長相 look＋服裝＋表情＋動作＋畫面（夜景補暖光）。
- 本機實測方法：在 scratchpad 寫一支小腳本（scratchpad 每次 session 會清空，沒有就重寫）：用 `vm` 載入 `Api.js`＋`FarmServer.js`，假的 `UrlFetchApp` 用 Node 的 https 真的送到 OpenRouter／NovelAI（金鑰由環境代理帶上），呼叫 `farmChatImage`／`farmEventImage` 跑和遊戲同一套程式。
- 實測結果（舊，2026-11-28；現在第一人稱不畫玩家的手，只畫她的反應）：加導演後會出現第一人稱牽手、側身舞劍、捧小雞遞給你這類有互動的構圖；舊做法只會站著看鏡頭。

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
- 2026-11-29 定案：遊戲選單不放華麗，改成 🌸 甜美（預設 `sweet`）／🎬 動畫（`anime` 動畫截圖風，`--style anime`）；舊玩家存的 glam 當成動畫。

## 交圖前自我檢查清單（2026-11-29 使用者抓到漏看後補）
每張都逐人看過再交，多人圖一個一個數：
1. 人數對不對、有沒有重複的人。
2. **裸身或半裸的人逐一數身體部位**：兩邊胸部、兩隻手臂、兩隻手（各 5 指）、兩條腿；被水、頭髮、別人擋住要說得出是被什麼擋住，說不出來就是畫壞了（例：09 溫泉柳如煙只畫了一邊胸部，我第一次沒看到）。
3. 每個人的招牌特徵在不在原主身上：髮色、髮型、髮飾、**眼睛顏色**（多人時最常跑掉）、痣、疤。
4. 臉是不是成年人、有沒有畫得太幼。
5. 指定的動作、互動（source#／target#）有沒有畫到。
有問題就照實寫，畫壞的那張重畫。

## 立繪一律用官方免費去背（2026-11-29 使用者定案，不要再問）
- 立繪、全身像、Q 版、圖示這類素材：提示詞寫 `2.1::transparent background::`，只用提示詞、不送任何去背參數（2026-11-29 使用者規定）。這是 NovelAI 官方免費做法，現有 `assets/npc/`、`assets/portraits/` 都是透明底。
- 立繪不要用含 `detailed background` 的畫風組：`--style none`，把甜美的其他畫風詞（soft lighting, pastel colors, anime painting, illustration, clean lineart）自己寫進提示詞；負面詞加 `scenery, detailed background`。
- Director Tools 的 Remove BG 和所有扣點工具（Upscale、Enhance、Inpaint、底圖改圖、Vibe Transfer 等）**一律禁止**；去背只能在 V5 用提示詞 `2.1::transparent background::`。
- 交圖：透明 PNG＋灰底預覽 JPG＋同名 .txt（主提示詞、角色提示詞、負面詞、seed、設定）。

## 先查 NovelAI 標籤再寫（2026-11-29）
- 飾品、服裝、髮型先用 NovelAI 自己的標籤自動完成查有沒有現成標籤（有圖片數量的才是真標籤），有就用標籤，查不到才用句子描述：
  `curl -s -G https://image.novelai.net/ai/generate-image/suggest-tags --data-urlencode model=nai-diffusion-4-5-full --data-urlencode "prompt=<關鍵字>" -H "Authorization: Bearer dummy"`（金鑰由代理帶；Danbooru 網站在雲端環境連不上）
- 例：`tiara` 是西式小皇冠；中式小金冠用 `crown hair ornament, mini crown, gold crown, chinese hairpin`＋負面詞 `tiara`（燕紅綾實測兩個 seed 都穩）；步搖沒有專屬標籤，用 `chinese hairpin, tassel hair ornament`。
- 立繪負面詞（使用者 2026-11-29 選定）：遊戲固定的基本負面詞＋`loli, child, aged down, realistic, photorealistic, 3d`，不要再堆一長串。

## 立繪重畫配方（2026-11-29 燕紅綾定案，後面 18 位照這樣做）
目標：**盡可能像原本遊戲立繪**（`assets/npc/<id>.webp`、`assets/portraits/<id>/smile.webp`），每位出穿衣＋全裸兩張。
1. 先查 NovelAI 標籤（上面「先查 NovelAI 標籤再寫」），髮型、飾品、衣服都用真標籤。
2. 寫法：`--style none --scale 7 --size portrait`，取景照原本（`upper body, looking at viewer, hands out of frame`），畫風詞自己寫 `soft lighting, pastel colors, anime painting, illustration, clean lineart`，結尾 `2.1::transparent background::`（官方免費去背）。裸身開頭加 `nsfw`＋`completely nude`、加 `--adult`。
3. 負面詞基底＝遊戲固定基本負面詞＋`loli, child, aged down, realistic, photorealistic, 3d`（約 17 詞），再依需要加：`hairclip`、會跑掉的飾品（例 `crown, tiara`）。
4. 飾品不穩就改成素面（燕紅綾：皇冠一直變西式 → 使用者決定只留素面金髮簪 `simple gold hair stick, plain gold hairpin`）。
5. 髮色：穿衣和裸身可以用不同的髮色負面詞，以「最像原本」為準（燕紅綾：穿衣擋 `pink hair, orange hair`、裸身只擋 `pink hair`）；紅髮加 bright 或高權重會太鮮豔。
6. 髮型：裸身拿掉衣服後常冒出齊瀏海、側髻，要照原本補（司徒雪：`parted bangs, forehead`、負面詞 `blunt bangs, side bun, tassel`，加 `facing viewer`）。
7. 3 個 seed（3333／4444／5555）各出穿衣＋裸身，跟原本並排（第一欄放原本），推薦一組；檔案放 `/mnt/project-files/qa/portraits-nude/NN-名字-*`，每張附 .txt。
8. 交圖前逐張數身體部位、對照原本的髮色、髮型、飾品、眼睛、衣服細節。

## 固定角色「Alsea」（使用者本人的形象，2026-11-29 定案）
- 使用者 Alsea 要求把她的形象當固定角色，之後畫到她都照這份（成年女性）。定稿圖：`/mnt/project-files/qa/portraits-nude/20-alsea-v5-clothed.png`（V5 Full、seed 4444、scale 7、832×1216）。
- 長相（固定）：`adult woman, beautiful face, fair skin, black hair, very long hair, absurdly long hair, straight hair, 1.2::gradient hair::, colored tips, purple hair tips, blue hair tips, swept bangs, sidelocks, silver hairpin, amber eyes, yellow eyes, large breasts`（黑色及腰長髮，中段開始藍紫漸層、琥珀金眼、胸部豐滿、銀髮簪）。
- 預設服裝：`chinese clothes, navy blue hanfu, white inner robe, silver embroidery, light purple sash, wide sleeves, sheer shawl`；表情 `gentle smile, closed mouth`。
- 負面詞：`hairclip, earrings, brown hair, short hair`；多人同框時她的角色負面詞擋對方的特徵（例：`white streak`），對方擋 `gradient hair, blue hair, purple hair`。
- 多人接吻（V5 Full，`--chars` 每人寫 `mutual#kiss`）：要看到身體時主提示詞用 `cowboy shot, standing, bodies turned toward viewer, full torso visible, navel, thighs`，負面詞 `close-up, portrait, cropped torso, head out of frame`。只畫接吻、全員成年。

## V4.5 統一立繪（2026-11-29，PR 待使用者決定）
- 19 位立繪重畫成 V4.5 Full 統一畫風＋淡水彩桃花背景（`soft watercolor background, blurry background, pastel gradient background, faint peach blossoms, depth of field`），共用頭尾詞與負面詞見 `/mnt/project-files/qa/portraits-v45/v45-shared-style.txt`；成品 `qa/portraits-v45/bg/`（衣服＋全裸）。遊戲裡立繪外面加金褐圓角框（`.npc img` 白底＋3px `#b8894a` 邊框），立繪不用去背。
- V4.5 胸部會自己放大：medium 角色全裸負面詞加 `1.3::large breasts::`；不要寫 `curvy`（會再放大）。大小詞 small／medium／large／huge／gigantic 分得很清楚，英文罩杯（F～L cup）幾乎沒差別，不要用。
- V4.5 Q 版很弱，要 `1.5::chibi::, 1.4::super deformed::, big head, small body` 才像 Q 版；目前 Q 版維持 V5。

## 隱藏角色：青樓老闆娘（2026-11-29 定案）
- 外型與提示詞見 `docs/cast.md` 最後一節；定稿圖 `/mnt/project-files/qa/portraits-v45/madam/madam-final-*`。
- 全裸版寫 `large breasts`、負面詞擋 `small breasts, medium breasts, 1.4::huge breasts::, gigantic breasts`；加 `soft shading, detailed skin`，負面詞 `overexposed, washed out, bright lighting`，胸口才不會被光洗淡。
- 設計過但不用的：梅紫孔雀款（撞錢金鈴）、溫柔藍髮款、爽朗金辮款（檔案在同一資料夾）。

## NovelAI 官方文件重點（原 本檔最後的「NovelAI 官方文件重點」，2026-11-30 併入）
來源：`https://docs.novelai.net/en/image/multiplecharacters/`、`/en/image/tags/`、`/en/image/strengthening-weakening/`。遊戲的聊天圖、事件圖、立繪、圖鑑卡用 `nai-diffusion-4-5-full`（V4.5），只有 Q 版用 `nai-diffusion-5-full`（V5）；下面標「只有 V5」的不適用 V4.5。

### 多人（Multi-Character Prompting）
- **V5 最多 22 個角色**（V4 是 6 個）。分成一個 base prompt＋每人一個 character prompt，目的是「讓資訊不要互相洩漏」。
- **base prompt 放場景、畫風等共用的東西；人數標籤（2girls、3girls…）一定放 base prompt**，每個角色提示詞只寫 `girl`／`boy`／`other`（不加數字）＋她自己的特徵。→ 遊戲現在就是這樣寫的 ✅
- **特徵跑到別人身上**：官方建議用那個角色自己的 Undesired Content（角色負面詞）擋掉。→ 遊戲 `farmCrossUc_` 目前擋髮色、眼色、髮型、髮飾、痣，**沒有擋身材大小**；胸部大小互相傳染（例：司徒雪 medium 被畫成跟白芷 huge 一樣大）可以照官方做法，在每個人的角色負面詞擋掉比自己大的尺寸。
- **位置**：AI 通常照角色提示詞的順序排（上到下、左到右），例如 2 人＋side-by-side，第一個在左邊。也可以改成 Custom 自己放位置（V4／V4.5 是 5×5 格），官方建議位置不要跟角色順序衝突，並用文字補強。遊戲目前 `use_coords: false`（AI 決定），使用者說先不用指定位置。
- **互動動作標籤**：在角色提示詞裡用 `source#動作`（主動）、`target#動作`（被動）、`mutual#動作`（互相），例如抱人的寫 `source#hug`、被抱的寫 `target#hug`、互抱兩邊都寫 `mutual#hug`。官方說不一定可靠，但常常有幫助。→ 遊戲目前沒用，之後多人互動（擁抱、倒酒、牽手）可以試。
- 另一種寫法是用 `|` 分隔 base 與角色（不能跟角色提示詞框混用）。遊戲用的是角色提示詞欄位，不要混用 `|`。

### 標籤（Tags）
- 建議順序：`1boy, 1girl, 角色, 作品, 其他`。
- 品質標籤：best quality／amazing quality／great quality／normal quality／bad quality／worst quality。
- 美感標籤：masterpiece（V4.5 以上）、top aesthetic、very aesthetic、aesthetic、displeasing、very displeasing。
- **複雜度標籤（只有 V5）**：low／medium／high／ultra complexity。官方說一般好看的圖用 `high complexity`；ultra 或 low 適合比較風格化的圖。→ 遊戲品質詞已有 high complexity ✅
- 年份標籤 `year 2014` 會讓畫風偏那一年的流行。
- **V5 特殊標籤**：`visual novel cg`、`visual novel sprite`、`visual novel art`、`visual novel bg`、`visual novel chibi`（視覺小說風）、`depthness`（陰影更有深度）、`meta:novel era`／`meta:golden era`（偏舊／偏新一點的畫風）。→ 畫風選項可以試 `visual novel cg`。
- **透明背景（只有 V5）**：`transparent background`（背景透明）、`alpha transparency`（東西半透明，例如魔法、火、雨傘）、`has alpha`；可以加重 `2.1::transparent background::`。→ 美術已照這個做 ✅
- 改名的標籤：`v` 要寫 `peace sign`、`tachi-e` 要寫 `character image` 等（`|` 是保留字）。

### 加重與減弱
- `{tag}` ×1.05、`[tag]` ÷1.05，可以疊。負面詞裡 `{}` 是「更要避開」。
- 數字寫法（V4 以上）：`1.5::rain, night ::`，`::` 結束；0～1 是減弱。
- **負數（V4.5 以上）**：`-1::hat ::` 可以直接讓帽子消失，比負面詞更精準；`-1::monochrome ::` 會把顏色找回來。官方建議：精準去掉某樣東西用負數加重，一長串不要的東西放負面詞。

### 補充（2026-11-29 美術視窗再讀官方 6 頁：multiplecharacters、tags、strengthening-weakening、undesiredcontent、qualitytags、models）
- 人數標籤只放 base prompt（`2girls, 2boys, outdoors`），角色提示詞只寫 `girl`／`boy`／`other`，不加數字。V4 最多 6 人、V5 最多 22 人。
- 字數上限：V5 Full 約 1471 token（base＋所有角色加總），V4／V4.5 約 512。
- 官方品質詞（V5 Full 標準）：`very aesthetic, masterpiece, no text`，接在最後。遊戲多加 `high complexity`，官方說一般圖用它沒問題。
- 官方負面詞預設（網頁上的 Undesired Content 選單）：
  - Heavy：lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page
  - Human Focus：Heavy 再加 @_@, mismatched pupils, glowing eyes, bad anatomy
  - Light：lowres, bad hands, bad anatomy, artistic error, sepia, white haze, worst quality, very displeasing, jpeg artifacts
  - **差異**：遊戲的 `NAI_DEFAULT_UC_` 是自己寫的短版，沒有 artistic error、very displeasing、bad anatomy、multiple views 等。網頁版是在送出前把預設詞接上去；API 送 `ucPreset: 0` 會不會自動補還沒實測。
- 負面詞欄裡括號意思相反：`{}` 更要避開、`[]` 比較不用避開。
- V5 比較懂自然語言，也能用其他語言寫；但官方還是說標籤「很重要」。

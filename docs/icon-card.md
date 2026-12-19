# 圖鑑卡規則（智能合成的發明圖示）

> **已過時（NovelAI 時代）**，只留著備查。現在的圖鑑圖示做法看 `docs/工作流程.md` 出圖段。


2026-11-29 Alsea 選定：發明圖示不再去背，改成「圖鑑卡」。目標是融合 AI 一次就寫對、NovelAI 一次就畫對。

## 分工：誰負責什麼
| 部分 | 誰決定 | 在哪裡 |
| --- | --- | --- |
| 物品長什麼樣 | 融合 AI（`farmInvent`）只填三格 | `FARM_ICON_SPEC_`、`FARM_ICON_RULE_` |
| 把三格組成一句、丟掉不該有的字 | 伺服器 | `farmIconSpec_`、`FARM_ICON_BAN_RE_` |
| 畫風、背景、構圖 | 固定模板，每張一樣 | `FARM_ICON_CARD_`（V4.5 Full，1024×1024，scale 6） |
| 外框 | 遊戲 CSS，每張一樣 | `Farm.html` 的 `img.icard`（金棕圓角框，比照立繪） |

## 融合 AI 要輸出的格式
```json
"icon": { "item": "silk sachet", "look": "pink embroidered silk, round", "marks": ["lotus pattern", "green tassel"] }
```
- `item`：成品本體的英文名詞（一樣東西）。
- `look`：材質、顏色、形狀，10 字內。食物飲料可以寫器皿（`on a blue porcelain plate`、`in a celadon bowl`），本體永遠放最前面，後面接材質顏色形狀、再接特徵；長工具寫 lying diagonally（斜放才填得滿方卡）。
- `marks`：1～2 個最明顯的特徵，多的丟掉。
- 不寫：背景、場景、桌子、人、手、文字、外框、光線、畫風、第二樣東西、味道、用途。

伺服器組出來（本體在最前面）：`silk sachet, pink embroidered silk, round, lotus pattern, green tassel`（最多 120 字，整段放得下才放、不切半個字）。
逗號分段裡只要有禁字（background、table、girl、hand、text、frame、multiple…）整段丟掉；本體本身是禁字就留空，畫圖時改用中文名稱請 AI 照同一套格式補寫。舊存檔裡的一句英文 `iconEn` 也走同一套清理。

## 固定模板（只換 `{item}`）
- 正面：`no humans, still life, single object, centered, close-up, {item}, object focus, large object filling the frame, cute, kawaii item illustration, rounded shapes, soft plump shapes, soft rich colors, subtle glossy highlight, light parchment background, soft watercolor wash background, soft lighting, pastel colors, anime painting, illustration, clean lineart, simple background`
- 負面：`people, human, hand, multiple objects, text, frame, border, card, table, scenery, detailed background, realistic, photorealistic, 3d, oversaturated, dark background, pixel art, blurry, cropped, small object, empty space, face, eyes, mouth, anthropomorphic, sharp edges`
- 「可愛小物插畫感」（圓潤、柔和飽滿、淡淡高光）是 2026-11-30 使用者要求加的；負面詞擋 face／eyes／anthropomorphic，免得物品長出臉。
- 「物品畫大」是 2026-11-29 對照後加的：不加的話物品在合成格子裡太小。對照圖 `/mnt/project-files/qa/icon-card/sheet-icon-card-big.jpg`。

## 前端
- `shrinkIcon`：整張置中裁正方形縮 160px webp（約 2～10KB），存 `Farm_Icons` 分頁與本機。
- `img.icard`：一般 38～46px（合成格子 46px）、配方畫面上方 72px（點一下看大圖）、文字裡 16px 只留細框。
- 不准用任何 NovelAI 扣點的去背或工具；透明背景只在 V5 用提示詞，圖鑑卡不需要。

## 改規則時
改了上面任何一項，要一起改 `tests/run-tests.js` 的「圖鑑卡物品描述」測試和本檔。

## 固定物品圖示重畫（2026-11-30 Alsea 決定全部重畫）
- 2026-11-30 完成：114 個物品全部換成圖鑑卡（`assets/icons/i_<代號>.webp`，160px、不透明羊皮紙底），總表 `qa/icon-card/sheet-final.jpg`（左舊右新）。全程 V4.5，額度與 Anlas 沒變。
- **工具不重畫**（Alsea 決定）：鋤頭、水壺、斧頭、十字鎬、釣竿、捕蟲網（`tool_*`）沿用舊的透明圖，前端 `img.icard.itool` 套同一個金框＋羊皮紙漸層底、`contain` 留邊；工作模式按鈕 `work_*` 是介面按鈕，也維持舊圖。`tools/icon-card-install.py` 會自動跳過這兩類。
- **海邊沙灘上的撿拾物**（貝殼、海帶、海星、珊瑚）畫在地圖上要透明，改用 `assets/props/find_<代號>.webp`（舊的透明圖示），不用圖鑑卡。之後新物品若也要畫在地圖上，另外放一張透明的 `find_` 圖。
- 新增物品圖示的流程：描述加進 `tools/icon-cards.json` → 找大總管排隊 → `node tools/icon-card-batch.js 資料夾 代號` → 看圖 → `python3 tools/icon-card-install.py 資料夾 代號` → 代號加進 `ITEM_PIC`。
- 描述表 `tools/icon-cards.json`（127 項：120 個物品 `i_*`＋7 個工作模式 `work_*`），格式同上。
- `node tools/icon-card-batch.js 輸出資料夾 [代號...] [--dry]`：照遊戲同一套 `FARM_ICON_CARD_`＋`farmIconSpec_` 一張一張畫（嚴格串行，nai-gen.js 每張查額度與 Anlas，出錯就停；已經畫好的跳過，可以接著畫）。要先找大總管排隊。
- 樣本學到的：寫「cute」時動物做的料理容易畫成一隻可愛動物（蜜汁烤鴨變成鴨子果凍），料理要寫切好、擺盤的樣子（sliced、carved）；礦石要寫「rough rock chunk with … crystals」才不會變成圓球。
- 正式批次重畫的 10 張學到的：可愛模板會把東西捏成「圓團」。圓的東西要寫出輪廓和紋路：扇貝寫成圓的會變粉紅麻糬（改寫螺旋海螺 `spiral conch seashell, pointed tip, side view`）；茶葉寫 fresh leaves 會變綠色圓球（改成「乾茶葉堆在小青花碟裡」）；爆米花要寫紅白條紋紙桶，不然變成一籠米飯；生肉要寫「切片、紅肉白脂、攤在荷葉上」；鐵礦寫 jagged angular gray rock；米寫「麻布袋、米滿出來」才填得滿畫面；竹籃要寫 open top、arched handle、crisscross weave。
- 鋤頭（2026-11-30 試 3 次）：V4.5 對「hoe」常畫成斧頭或十字鎬。最接近的寫法是 `hoe, long wooden handle, lying diagonally, flat iron blade on top, blade perpendicular to handle, l shape`（`qa/icon-card/hoe-tries.jpg` 第 1 張）；寫寬方刃朝下、短粗柄反而更像斧頭。

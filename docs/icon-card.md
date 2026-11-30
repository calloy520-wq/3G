# 圖鑑卡規則（智能合成的發明圖示）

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
- `look`：材質、顏色、形狀，10 字內。食物飲料可以寫器皿（`on a blue porcelain plate`、`in a celadon bowl`），伺服器會把 on／in／with 開頭的段落放到本體後面。
- `marks`：1～2 個最明顯的特徵，多的丟掉。
- 不寫：背景、場景、桌子、人、手、文字、外框、光線、畫風、第二樣東西、味道、用途。

伺服器組出來：`pink embroidered silk, round silk sachet, lotus pattern, green tassel`（最多 100 字，整段放得下才放、不切半個字）。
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

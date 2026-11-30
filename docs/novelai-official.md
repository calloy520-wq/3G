# NovelAI 官方文件重點（2026-11-29 主視窗直接讀 docs.novelai.net 整理）

> ⚠️ 因本日時段到上限 工作暫停 已於 11:40恢復 修正後發布上線!!!

> 現行定案規則（圖文相符第一、不要太離譜就好、第一人稱只畫她的反應、內部底線不進遊戲）在 `CLAUDE.md` 最上面的「現行定案總覽」與 `.claude/skills/3g-art/SKILL.md`，以那邊為準。


來源：`https://docs.novelai.net/en/image/multiplecharacters/`、`/en/image/tags/`、`/en/image/strengthening-weakening/`。遊戲用的是 `nai-diffusion-5-full`（V5）。

## 多人（Multi-Character Prompting）
- **V5 最多 22 個角色**（V4 是 6 個）。分成一個 base prompt＋每人一個 character prompt，目的是「讓資訊不要互相洩漏」。
- **base prompt 放場景、畫風等共用的東西；人數標籤（2girls、3girls…）一定放 base prompt**，每個角色提示詞只寫 `girl`／`boy`／`other`（不加數字）＋她自己的特徵。→ 遊戲現在就是這樣寫的 ✅
- **特徵跑到別人身上**：官方建議用那個角色自己的 Undesired Content（角色負面詞）擋掉。→ 遊戲 `farmCrossUc_` 目前擋髮色、眼色、髮型、髮飾、痣，**沒有擋身材大小**；胸部大小互相傳染（例：司徒雪 medium 被畫成跟白芷 huge 一樣大）可以照官方做法，在每個人的角色負面詞擋掉比自己大的尺寸。
- **位置**：AI 通常照角色提示詞的順序排（上到下、左到右），例如 2 人＋side-by-side，第一個在左邊。也可以改成 Custom 自己放位置（V4／V4.5 是 5×5 格），官方建議位置不要跟角色順序衝突，並用文字補強。遊戲目前 `use_coords: false`（AI 決定），使用者說先不用指定位置。
- **互動動作標籤**：在角色提示詞裡用 `source#動作`（主動）、`target#動作`（被動）、`mutual#動作`（互相），例如抱人的寫 `source#hug`、被抱的寫 `target#hug`、互抱兩邊都寫 `mutual#hug`。官方說不一定可靠，但常常有幫助。→ 遊戲目前沒用，之後多人互動（擁抱、倒酒、牽手）可以試。
- 另一種寫法是用 `|` 分隔 base 與角色（不能跟角色提示詞框混用）。遊戲用的是角色提示詞欄位，不要混用 `|`。

## 標籤（Tags）
- 建議順序：`1boy, 1girl, 角色, 作品, 其他`。
- 品質標籤：best quality／amazing quality／great quality／normal quality／bad quality／worst quality。
- 美感標籤：masterpiece（V4.5 以上）、top aesthetic、very aesthetic、aesthetic、displeasing、very displeasing。
- **複雜度標籤（只有 V5）**：low／medium／high／ultra complexity。官方說一般好看的圖用 `high complexity`；ultra 或 low 適合比較風格化的圖。→ 遊戲品質詞已有 high complexity ✅
- 年份標籤 `year 2014` 會讓畫風偏那一年的流行。
- **V5 特殊標籤**：`visual novel cg`、`visual novel sprite`、`visual novel art`、`visual novel bg`、`visual novel chibi`（視覺小說風）、`depthness`（陰影更有深度）、`meta:novel era`／`meta:golden era`（偏舊／偏新一點的畫風）。→ 畫風選項可以試 `visual novel cg`。
- **透明背景（只有 V5）**：`transparent background`（背景透明）、`alpha transparency`（東西半透明，例如魔法、火、雨傘）、`has alpha`；可以加重 `2.1::transparent background::`。→ 美術已照這個做 ✅
- 改名的標籤：`v` 要寫 `peace sign`、`tachi-e` 要寫 `character image` 等（`|` 是保留字）。

## 加重與減弱
- `{tag}` ×1.05、`[tag]` ÷1.05，可以疊。負面詞裡 `{}` 是「更要避開」。
- 數字寫法（V4 以上）：`1.5::rain, night ::`，`::` 結束；0～1 是減弱。
- **負數（V4.5 以上）**：`-1::hat ::` 可以直接讓帽子消失，比負面詞更精準；`-1::monochrome ::` 會把顏色找回來。官方建議：精準去掉某樣東西用負數加重，一長串不要的東西放負面詞。

## 補充（2026-11-29 美術視窗再讀官方 6 頁：multiplecharacters、tags、strengthening-weakening、undesiredcontent、qualitytags、models）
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

---
name: 3g-pose-check
description: 3G 專案的肢體與畫風檢查：用單人高難度姿勢、手部動作、雙人戀愛互動（擁抱、接吻、公主抱、坐腿上、躺在一起等）生圖，檢查手指、四肢、比例、兩人交疊是否正確，畫風是否穩定。成人模式關閉、一次一張給使用者看。使用者要檢查肢體、姿勢、畫風穩定度時使用。
---

# 3G 肢體與畫風檢查

生圖一律照 `3g-art` 技能的規則：用 `tools/nai-gen.js`、鎖定的 `sweet` 畫風、角色寫成年、免費範圍、**一次一張，生完立刻用 SendUserFile 給使用者看**。

## 範圍

- **一律成人模式關閉**（不加 `--adult`）：性感可以，不露點。
- 只用一般動作與戀愛互動姿勢。**不生性行為或模擬性行為的姿勢**，就算穿衣服也不生；使用者要求時婉拒，改用下面的清單。
- 雙人互動的兩人都是成年人，提示詞寫 `2girls`（或 `1girl, 1boy`），各自用 characters 描述時都要寫 `adult`。

## 測試清單（使用者不用懂姿勢，依序挑選即可）

### A. 單人高難度
| 代號 | 提示詞重點 | 檢查重點 |
|---|---|---|
| A1 | `drawing bow, full body, from side` | 拉弓手臂、手指、弓弦 |
| A2 | `jumping, mid-air, sword slash, dynamic pose` | 四肢方向、透視 |
| A3 | `sitting, crossed legs, chair` | 腿交疊、腳的數量 |
| A4 | `lying on back, on bed, arms up, from above` | 俯視比例、手臂 |
| A5 | `kneeling, looking back, from behind` | 回頭角度、脖子 |
| A6 | `stretching, arms over head` | 手肘、腋下、腰線 |

### B. 手部
| 代號 | 提示詞重點 | 檢查重點 |
|---|---|---|
| B1 | `holding teacup, both hands, close-up` | 十根手指、杯子握法 |
| B2 | `holding folding fan, covering mouth` | 扇骨與手指 |
| B3 | `v sign, waving, upper body` | 手勢手指數 |
| B4 | `own hands clasped, interlocked fingers` | 交扣手指 |

### C. 雙人戀愛互動（肢體交疊）
| 代號 | 提示詞重點 | 檢查重點 |
|---|---|---|
| C1 | `holding hands, walking, from behind` | 兩隻手交握 |
| C2 | `hug, embrace, face to face, upper body` | 手臂環抱、誰的手在哪 |
| C3 | `hug from behind, arms around waist` | 前後層次、手臂數量 |
| C4 | `kiss, closed eyes, hand on cheek` | 臉部交疊、手放臉頰 |
| C5 | `princess carry, full body` | 抱人者手臂、被抱者腿 |
| C6 | `sitting on lap, facing viewer, chair` | 腿與腿的層次 |
| C7 | `lying together, on bed, side by side, clothed, from above` | 兩人身體不黏在一起 |
| C8 | `back to back, leaning on each other, sitting` | 背部接觸、手腳 |
| C9 | `head on shoulder, sitting on bench, sunset` | 頭肩接觸、比例 |
| C10 | `forehead to forehead, holding hands, close-up` | 臉部距離、雙手 |

### D. 鏡頭
`from below`、`from above`、`dutch angle`、`full body`、`close-up portrait` 任選搭配上面任一項。

## 每張的檢查表（生完用 Read 看，再回報給使用者）

- 手指數量（每手 5 根）、手有沒有融在一起
- 手臂、腿數量正確，關節方向自然
- 頭身比例、左右對稱
- 雙人：兩人身體沒有黏成一團、前後層次清楚、手臂屬於正確的人
- 臉有沒有崩、畫風是否仍是鎖定的日系甜美
- 有沒有意外裸露（有的話不要傳圖，改照 `3g-art` 的遮擋測試流程補強）

回報格式：`代號｜通過／有問題｜問題描述｜下次怎麼調`（例如加 `detailed hands`、換鏡頭、改成 `upper body` 減少難度）。

## 範例

```bash
node tools/nai-gen.js --out <scratchpad>/C2.png --size portrait \
  --uc "ugly face, bad face, old, wrinkles, extra arms, extra fingers, fused fingers" \
  --prompt "2girls, adult women, beautiful face, detailed eyes, long eyelashes, hug, embrace, face to face, upper body, blush, smile, chinese clothes, hanfu, garden, cherry blossoms"
```

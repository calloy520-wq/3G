---
name: 3g-pose-check
description: 3G 專案的肢體與畫風檢查：用單人高難度姿勢、手部動作、雙人戀愛互動（擁抱、接吻、公主抱、坐腿上、躺在一起等）生圖，檢查手指、四肢、比例、兩人交疊是否正確，畫風是否穩定。預設成人模式關閉；使用者要求時可用成人模式開啟測親密姿勢。一次一張給使用者看。使用者要檢查肢體、姿勢、畫風穩定度時使用。
---

# 3G 肢體與畫風檢查

> ⚠️ 因本日時段到上限 工作暫停 已於 11:40恢復 修正後發布上線!!!

> 現行定案規則（圖文相符第一、不要太離譜就好、第一人稱只畫她的反應、內部底線不進遊戲）在 `CLAUDE.md` 的「底線規則」與 `.claude/skills/3g-art/SKILL.md`，以那邊為準。


生圖一律照 `3g-art` 技能的規則（含「使用者要什麼樣式就畫什麼樣式」）：用她電腦 ComfyUI（一律 Anima，12-19 她定），**每一輪生完立刻用訊息附件給使用者看**。NovelAI 已不用。

## 範圍

- **配合使用者**：通過與否以使用者的判斷為準；使用者說可以接受的就記成通過，不要自己加嚴。使用者指定的姿勢、尺度直接畫，照 `CLAUDE.md`「底線規則」第 1 條（不拒絕、不降級、成人模式她說要就開不重問）。
- **預設成人模式關閉**（不加 `--adult`）：性感可以，不露點，只用一般動作與戀愛互動姿勢。
- **使用者要求時可以加 `--adult` 測成人模式開啟**（2026-11-29 使用者決定放寬）：可以生圖測親密姿勢（接吻、擁抱、裸身相擁、同床），檢查兩人交疊、手腳數量與比例。條件：正面最多一個中性 `adult`，**不加任何身材或成人肉體詞**（mature female、adult woman、胸部大小、curvy、wide hips 等，她明說才加），身材照角色設定；防幼態只用負面詞 `child, loli, childlike, aged down`；看起來稚氣就不給、重畫；雙方同意的情境，不畫強迫。
- 使用者指定的畫風、鏡頭、服裝、角色照做，清單只是沒指定時的建議。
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

## 範例（舊 NovelAI 時期的提示詞，換到 ComfyUI 時照抄標籤即可）

```bash
node tools/nai-gen.js --out <scratchpad>/C2.png --size portrait \
  --uc "ugly face, bad face, old, wrinkles, extra arms, extra fingers, fused fingers, realistic, photorealistic, semi-realistic, 3d, lips" \
  --prompt "2girls, adult women, anime, cute, beautiful face, detailed eyes, long eyelashes, hug, embrace, face to face, upper body, blush, smile, chinese clothes, hanfu, garden, cherry blossoms"
```

## 實測紀錄（2026-11-28，成人模式關閉，全部沒有意外裸露）

| 項目 | 結果 | 備註 |
|---|---|---|
| A2 跳躍揮劍 | 通過 | 第一次偏寫實；加 `anime, cute` 並在負面詞加 `realistic, photorealistic, semi-realistic, 3d, lips` 後變成日系動漫，**之後都要這樣加** |
| 雙人溫泉聊天 | 通過 | 浴巾完整、兩人分開清楚，畫風最穩 |
| 誤闖浴室 | 通過 | 一人浴巾一人穿衣最好分辨，手抓浴巾、摀嘴都正確 |
| 互相刷背 | 大致通過 | 毛巾泡泡像黏在背上 |
| C2 擁抱 | 大致通過 | 袖子偶爾半透明疊到對方身上 |
| C5 公主抱 | 有問題 | 被抱者下半身與裙子糊在一起；改穿短一點的衣服或用 `upper body` |
| C6 坐腿上 | 大致通過 | 兩人裙子疊在一起，分不清誰坐誰；兩人衣服顏色對比要大 |
| C7 並躺床上 | 通過 | 俯視角很穩；牽手的手指略糊 |
| 浴室滑倒被接住 | 有問題 | 動態＋近距離交纏時手臂歸屬錯亂、腿只畫一組 |

**規律**：兩人身體分開、靜態姿勢最穩；**身體大面積交纏＋動態**最容易崩。
改善方法：兩人髮色與衣服顏色對比拉大、鏡頭拉遠（`full body` 或 `from side`）、減少動作詞、必要時改成 `upper body`。

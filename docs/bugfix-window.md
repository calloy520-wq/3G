# 修 bug 視窗交接

2026-11-29 使用者開一個專門修 bug 的視窗，讓主視窗可以專心陪使用者。先讀 `CLAUDE.md`、`docs/handoff.md`，再讀這份。

## 分工
- **修 bug 視窗（你）**：照試玩報告修 bug、小調整。從主視窗分支 `ccr-ce8ebffb-hhn6v7` 開自己的分支，做完用 `send_message` 回報主視窗（session `session_01P9379Q6a74K9PDcvoLawPf`）：分支、修了哪些、怎麼測的。**不要合併 main、不要上線。**
- **不要碰鎮上地圖**（`buildVillage`、`TOWN_BUILDINGS`、`LOTS`、`TOWN_DECO`、`TOWN_SPOTS`、`RIDDLE_AT` 附近），那是城鎮設計視窗在做（`docs/town-redesign.md`）。
- 試玩視窗（session `session_01P9379NEw5rYdrDHE2UN27r`）的報告在 `docs/playtest-2026-11-29-*.md`，每份最後有「處理結果」。修完可以請試玩視窗重測。
- 會改玩法、平衡（數字）、劇情台詞方向的，先問使用者，不要自己決定。

## 目前待修（第 5 輪報告 `docs/playtest-2026-11-29-5.md`）
1. 起床畫面寫「牛棚有 2 份產物可以收（奶、毛）」，實際是豬（香菇）＋鴨（鴨蛋），文字寫死了 → 照實際動物與產物顯示。
2. 錢家查封（`qianBroke()`）後還清借款，錢夫人還是說「妳這個人，信得過」→ 改成感謝的台詞（例如謝謝妳在這種時候還記得還）。
3. 自動釣魚平衡：10 竿從 1 級升到 3 級、海邊一天約賺 6 貫 → **等使用者決定**要不要降（例如自動釣魚經驗減半、體力多花一點），主視窗已經問了。
4. 報告裡其他沒處理的小地方，整理後問使用者。

## 規則重點
- 玩家存檔不能壞，新欄位走 `migrate()`。
- 改完：`node --check` 所有根目錄 `.js`、`node tests/run-tests.js`，用 `tools/pw-play.js` 實際開遊戲測（電腦＋手機尺寸），截圖給使用者看。
- 畫面不要一堆字，說明收進 ❓。
- 改功能要同步更新 `CLAUDE.md`。

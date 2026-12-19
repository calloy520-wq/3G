# 角色資料在哪裡（20 位，10 男 10 女，全員成年，名字原創）

每種資料只有一份正本：

| 資料 | 唯一正本 |
|---|---|
| 長相、身材、衣服、配件、表情（生圖提示詞） | 專案檔 `3g/立繪/角色提示詞整理.md`（12-16 整理成唯一一份） |
| 名字、身分、登場順序 | `game/src/data/cast.ts` |
| 台詞、個性 | `game/src/data/talk/` |
| 立繪（長相依據） | `assets/npc/`、`assets/portraits/`（表情差分在 `assets/portraits/<id>/`，登記在 `game/src/data/art.ts` 的 EXPR） |

舊 GAS 版（`FarmServer.js`）裡的角色資料已退役，不再當正本。

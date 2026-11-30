# 角色資料在哪裡（全部成年女性，名字原創）

每種資料只有一份正本，都在程式裡，文件不再手抄：

| 資料 | 唯一正本 |
|---|---|
| 外觀（髮色、髮型、眼睛、胸部大小、最多一個身上特徵）＋平常衣服、表情 | `FarmServer.js` `FARM_CAST_` |
| 個性（身分、人設、後宮態度、口吻、好惡、人際、秘密、各階段稱呼） | `FarmServer.js` `FARM_CARDS_` |
| 遊戲規則（地點、喜歡／討厭的禮物、同伴與結婚條件、婚後加成、店家台詞） | `Farm.html` `CAST` |
| 原本一對的戀人 | `FarmServer.js` `FARM_COUPLES_` |
| 世界觀與世界書條目 | `FarmServer.js` `FARM_WORLD_`、`FARM_LORE_` |
| 立繪（外觀的長相依據） | `assets/npc/`、`assets/portraits/` |

要看人能讀的總表：`node tools/cast-sheet.js > /mnt/project-files/reports/角色總表.md`（每次從程式產生，不存進 repo）。

外觀規則：只寫髮色、髮型、眼睛、胸部大小，最多一個身上特徵；不寫髮飾、武器、道具；要和立繪一致。胸部：白芷 huge、錢金鈴 large、冷月 small，其他人 medium。

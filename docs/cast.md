# 角色資料在哪裡（全部成年女性，名字原創）

每種資料只有一份正本，都在程式裡，文件不再手抄：

| 資料 | 唯一正本 |
|---|---|
| 外觀（髮色、髮型、眼睛、胸部大小、最多一個身上特徵）＋平常衣服、表情＋招牌配件 `gear` | `FarmServer.js` `FARM_CAST_` |
| 個性（身分、人設、後宮態度、口吻、好惡、人際、秘密、各階段稱呼）＋給聊天 AI 的中文外觀一句 `looks` | `FarmServer.js` `FARM_CARDS_` |
| 遊戲規則（地點、喜歡／討厭的禮物、同伴與結婚條件、婚後加成、店家台詞） | `Farm.html` `CAST` |
| 原本一對的戀人 | `FarmServer.js` `FARM_COUPLES_` |
| 別人眼裡的她（一句話，玩家提到誰就帶給正在聊天的角色） | `FarmServer.js` `FARM_BRIEF_` |
| 世界觀與世界書條目 | `FarmServer.js` `FARM_WORLD_`、`FARM_LORE_` |
| 立繪（外觀的長相依據） | `assets/npc/`、`assets/portraits/` |

要看人能讀的總表：`node tools/cast-sheet.js > /mnt/project-files/reports/角色總表.md`（每次從程式產生，不存進 repo）。

外觀規則：look 只寫髮色、髮型、眼睛、胸部大小，最多一個身上特徵；髮飾、頭巾、面罩、繃帶放 `gear`（只在平常衣服、不親密時加，`farmGear_`）；手持道具不寫；三份（`FARM_CAST_`、`FARM_CARDS_.looks`、立繪）要一致，改一份記得同步另外兩份。單元測試會擋：兩份角色名單不同、中文外觀的胸部大小和 look 不符、少了立繪檔。胸部（Alsea 2026-12-01 定）：small 司徒雪、冷月、錢寶兒、小桃；medium 燕紅綾、蘇青禾、秦牧歌、公輸妍、影娘、沈香凝、狄三娘、劉鐵英；large 林翠微、程婉、柳如煙、尹玲瓏、溫晚棠、蘇媚兒；huge 白芷、錢金鈴。

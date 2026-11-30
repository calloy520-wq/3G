# 三國小農場：全隊專案簡報（2026-11-29 大總管整理）

> ⚠️ 因本日時段到上限 工作暫停 已於 11:40恢復 修正後發布上線!!!


**每個 thread 開工前必讀**：這份 → `CLAUDE.md`（完整規格）→ `docs/handoff.md`（工具與提示詞範本）→ 自己負責的程式區塊。這份是地圖，細節以 CLAUDE.md 和程式為準。

## ⚠️ 事故紀錄：NovelAI 扣點（2026-11-29）
- **損失**：使用者 Alsea 帳號約 **10,000 Anlas** 被扣光（18:41 UTC 剩 8 點）。
- **原因**：① 多個 thread（美術、美術二，Bug 修正做導演對照時也在畫）**同時生圖**；NovelAI 免費額度一個帳號同一時間只算一張，重疊的請求每張收費（約 20～30 Anlas，被拒時回 402「要 30 點」）。② 美術曾經**一次送出四個平行請求**。③ 嫌疑：開發工具 `tools/nai-gen.js` 當時會自動送官方透明背景參數 `tag_hint_transparent_background`、`straight_alpha`（事後單張帶參數的請求沒扣點，主因判斷是同時生圖，但一律拿掉）。
- **新規定（使用者定案）**：
  1. **整個專案同一時間只能有一個 NovelAI 請求**：不同 thread、不同工具（nai-gen.js、real-ai.js、遊戲測試）都算；嚴格一張畫完才送下一張，不准用 `&`、迴圈平行或兩個 thread 同時畫。要生圖由大總管排隊放行。
  2. 透明背景**只用提示詞** `2.1::transparent background::`，絕不送 `tag_hint_transparent_background`、`straight_alpha` 或任何額外功能參數（已從 `tools/nai-gen.js` 拿掉）。
  2b. **絕對不碰任何要錢的功能**（2026-11-29 23:29 使用者規定）：去背只能在 V5 用官方提示詞 `2.1::transparent background::`；NovelAI Director Tools 的 Remove Background、Upscale、Enhance、Inpaint、底圖改圖、Vibe Transfer 等扣點功能一律禁止，使用者同意也不用。程式只准呼叫 `ai/generate-image`（免費範圍參數）和 `user/data`（查額度）。2026-11-29 檢查過：程式、tools、技能都沒有呼叫扣點功能；遊戲 Q 版去背是瀏覽器本機處理（`shrinkChibi`），不花錢。
  3. 出現扣點或 402 立刻全部停工，等使用者親口說恢復。
  4. 2026-11-29 恢復後改用 **V4.5 Full**（`--model nai-diffusion-4-5-full`），只由美術一組畫；Bug 修正組暫不生圖。
  5. 2026-11-29 19:00 使用者買了 V5 額外使用量（看不到點數），剩下的立繪改由「美術三」用 **V5 Full**（遊戲預設 `nai-diffusion-5-full`）畫；舊美術 thread 停止生圖。排隊照舊，一次只放行一組。
  6. **真正的原因補充（2026-11-29 19:18 使用者截圖）**：Opus 的免費 V5 生圖有**使用量上限**（每天回補約 11%，約 190 張），用完就**自動改扣 Anlas**；一萬點很可能是今天大量生圖把免費額度用光後被扣的。目前免費 0%＋額外用量 98%（約 1,695 張，1% ≈ 17 張）。
  7. **遊戲線上生圖改模型（2026-11-29 使用者決定）**：聊天圖 `farmChatImage`、事件圖 `farmEventImage`、主角立繪 `farmPlayerImage` 用 **V4.5 Full**（`NAI_MODEL_V45_`）；Q 版 `farmMakeChibi`、發明圖示 `farmInventIcon` 要透明背景，維持 **V5 Full**。`buildNaiPayload_` 的 `model` 參數指定（V4.5 拿掉 V5 專用的 complexity 標籤與畫面文字、params_version 3）。所有 V5 請求送出前 `naiQuotaOk_` 讀 `image.novelai.net/user/data` 的剩餘使用量（快取 5 分鐘），估計不到 200 張或讀不到就不送、回「今天生圖額度不足」（Q 版用預設造型、圖示用 emoji）。
  7. **生圖前一定檢查剩餘量**：`tools/nai-quota.js` 讀 `image.novelai.net/user/data` 的 `subscription.usage`（`percent` 免費、`purchasedPercent` 額外），`nai-gen.js`、`real-ai.js` 每張送出前自動檢查：剩餘估計低於 **200 張**（環境變數 `NAI_MIN_IMAGES`）就拒絕送出；送出後 Anlas 變少就報錯停工。`node tools/nai-quota.js` 可隨時查。美術每批回報「這批幾張、累計幾張、剩約幾張」，低於 200 張全部停工、交給使用者決定。
- 遊戲本身（`buildNaiPayload_`）沒有送透明背景參數，玩家生圖不受影響。

## 1. 遊戲是什麼
- 古風三國田園遊戲（像《礦物鎮》），主角是穿越到「桃源鎮」的成年女子（可選男主角），欠里長安家錢 1 萬文，種田、養動物、釣魚、採集、合成、開店，跟鎮上 19 位成年女性角色聊天（AI）、交往、結婚（可多位）。
- 主線六章：錢夫人想買地 → 還債開店 → 試吃會收服錢寶兒 → 萬利錢莊夜襲 → 縣令新商稅 → 收購地契成為鎮主。壞人只有鏡頭外的縣令與萬利錢莊。
- 地圖：農場 40×30（家、田、牧場、溫泉、老梨樹）、鎮上 58×30（十字路口＋節慶廣場）、後山、海邊；屋內、雞舍、牛棚。
- 多人：在鎮上看得到其他玩家、可拜訪別人農場、送禮交易走信箱。
- 使用者 Alsea 一個人開發、多用手機，不一定懂技術：**用白話繁中回報**，圖由她看過說好才算數。

## 2. 架構
| 檔案 | 做什麼 |
|---|---|
| `Farm.html`（約 6200 行） | 整個遊戲前端：畫面、規則、存檔升級 `migrate()`、角色遊戲資料 `CAST`、衣服 `OUTFITS`、物品 `GOODS`… 全在瀏覽器算 |
| `FarmServer.js` | 伺服器：雲端存檔（試算表 `Farm_Save`）、多人同步、AI 聊天 `farmChat`／`farmGroupChat`、生圖 `farmChatImage`／`farmEventImage`／`farmPlayerImage`／`farmMakeChibi`、智能合成 `farmInvent`、角色長相 `FARM_CAST_` |
| `Api.js` | 共用：OpenRouter（`google/gemini-3.1-flash-lite`）、NovelAI 請求 `buildNaiPayload_`（強制免費範圍）、畫風組 `ART_STYLE_PRESETS_` |
| `tests/run-tests.js` | 64 個單元測試（假 GAS，不呼叫真 API） |
| `tools/` | 開發工具（**絕不推上 GAS**）：`nai-gen.js` 直接生圖、`real-ai.js` 用遊戲函式真呼叫 AI／生圖、`pw-play.js` 開遊戲截圖、`img-card.py` 圖卡 |
| `assets/` | 美術圖（jsDelivr 從 GitHub 載入）：`npc/` 立繪、`chibi/` Q 版、`bld/` 建築、`props/` 地圖小物、`icons/` 物品圖示 … |

部署：只有合併到 `main` 才上線（GitHub Actions 自動測試＋`clasp push`＋deploy）。**使用者說「上線」才合併，而且要湊成一批**（GAS 版本上限 200、她用手機不好刪舊版）。

## 3. 生圖流程（美術、測試必懂）
遊戲裡的角色圖不是手寫提示詞，而是這條管線產生的：
1. **生圖導演 `farmDirect_`**：AI 讀「玩家的話＋角色回覆＋地點時間＋最近劇情」，決定構圖、姿勢、服裝、表情、直橫、同框的人。規則：人物優先、姿勢要活、第一人稱（玩家是鏡頭，不畫主角、不寫主角的動作，只畫她的反應）、她的回覆才是真相。
2. **`farmGuardShot_`**：硬檢查，裸露／睡衣只有劇情真的提到（脫、浴、溫泉、床）才保留，否則退回預設服裝。
3. **`farmDrawCast_`**：組合 `FARM_CAST_` 的固定長相 `look`（V4.5 定稿；裸體場景換 `nudeBust`、負面詞 `ucN`，穿衣用 `ucC`）＋導演的服裝表情動作 → NovelAI。多人時用角色提示詞分開描述，`farmCrossUc_` 互擋別人特徵（髮色、眼色、痣、胸部大小只擋比自己大的）、`farmWeightLook_` 加權、`farmHairLook_` 換髮型、`farmCountUc_` 擋多一人。
4. **成人模式**（玩家開關，伺服器只認 `adult === true`）：關閉＝性感不露點（`farmNudeOutfit_` 換成 `convenient censoring`、負面詞擋 nude/nipples）；開啟＝前面補 `nsfw`、不擋裸露。兩者都擋馬賽克、開啟時擋幼態。
5. **畫風只有兩種**：🌸 甜美 `sweet`（預設）、🎬 動畫 `anime`（`farmSetStyle_`）。`Api.js` 裡其他畫風組（painterly、glam 等）是開發工具用，**遊戲裡沒有**，不要拿來當遊戲畫風。

**測遊戲角色圖的正確做法**：用遊戲自己的函式跑，例如
`node tools/real-ai.js out.png farmEventImage 測試 xue spring false '' '{}'`
（參數依序是玩家名、角色代號、事件、adult、外形、ctx），或 `farmChatImage`。送出的請求會存在 `$OUTDIR/last-nai.json` 可檢查。`tools/nai-gen.js` 手寫提示詞只用在**新素材**（立繪重畫、地圖小物、建築、圖示）或使用者指定特殊畫風時。

**交圖前自查**：手指、四肢數量、臉、畫風；**裸體或半裸的人物一定要數身體部位**（兩邊胸部、兩手兩腳），少一個多一個都算失敗，重畫再交。

## 4. 角色（全部成年女性、名字原創；長相正本在 `FARM_CAST_`）
| 代號 | 名字 | 身分 | 長相重點 | 胸 |
|---|---|---|---|---|
| hongling | 燕紅綾 | 赤焰槍將 | 紅色高馬尾、金頭冠、橘眼 | large |
| xue | 司徒雪 | 白衣軍師 | 銀直長髮半盤、白玉簪、冰藍眼 | medium |
| cuiwei | 林翠微 | 翠羽弓手 | 棕高馬尾、綠緞帶、綠眼、白皙 | medium |
| seed | 蘇青禾 | 種子鋪 | 二十出頭鵝蛋臉、棕低馬尾、綠眼、花飾 | medium |
| ranch | 秦牧歌 | 牧場商行 | 二十出頭、橘短髮側辮、琥珀眼 | medium |
| carpenter | 公輸妍 | 木匠 | 黑高髻、木簪、銳利黑眼 | medium |
| mayor | 程婉 | 里長 | 深綠髮髻、玉簪、琥珀眼 | large |
| tavern | 柳如煙 | 酒館 | 黑波浪髮鬆髻、紫眼、眼下痣 | large |
| casino | 尹玲瓏 | 骰坊 | 銀髮雙丸子、金眼 | large |
| black | 影娘 | 黑街 | 深紫長髮、發光紫眼 | medium |
| xiangning | 沈香凝 | 香凝閣頭牌 | 黑長髮、金鳳步搖、紅眼紅眼影、眼下痣 | large |
| meier | 蘇媚兒 | 舞姬 | 粉波浪側馬尾、金鈴、金眼 | large |
| lengyue | 冷月 | 劍舞 | 極長黑直髮、銀月簪、紫眼 | small |
| xiaotao | 小桃 | 侍女 | 二十出頭、桃色側辮、粉緞帶、棕眼 | medium |
| scar | 狄三娘 | 刀疤三娘 | 二十五六、暗紅高馬尾、左頰淡疤、纖細 | large |
| qianmom | 錢金鈴 | 錢夫人 | 成熟豐滿、黑高髻金簪、琥珀眼、眼下痣 | large |
| qiandau | 錢寶兒 | 傲嬌大小姐 | 二十出頭、黑雙馬尾金緞帶、琥珀眼、小虎牙 | medium |
| doctor | 白芷 | 女大夫 | 黑髮一縷白、低鬆髻、灰眼 | huge |
| smith | 劉鐵英 | 鐵匠 | 深棕亂低馬尾、紅頭巾、琥珀眼 | large |

戀人組（要娶一起娶）：劉鐵英×公輸妍、冷月×蘇媚兒、柳如煙×尹玲瓏、白芷×林翠微。蘇青禾、秦牧歌、小桃、錢寶兒畫成「明顯成年、二十出頭」（`early twenties, oval face`，負面詞擋 baby face、round face、child、loli）。

## 5. 固定規則（違反就是錯）
1. **使用者的決定就是規格**，不自己收緊、不偷偷降級；判斷好不好以她為準。
2. 全員成年；成人模式照玩家開關。
3. NovelAI 只用免費範圍（一次 1 張、≤1024×1024 像素量、steps ≤28、無底圖）。**整個專案同一時間只能一個 NovelAI 請求**（跨 thread 也算，要生圖先跟大總管排隊）；透明背景只用提示詞 `2.1::transparent background::`，不送任何額外參數。2026-11-29 起全面停工，等 Alsea 親口說恢復。
4. 玩家存檔不能壞：新欄位走 `migrate()`，不換存檔 key。
5. 推送前 `node --check *.js` ＋ `node tests/run-tests.js`；`Farm.html` JS 不能有 `//` 字串。
6. 改功能同步 `CLAUDE.md`、技能、`docs/farm-roadmap.md`；在自己的工作分支 commit＋push，**不合併 main**。
7. 回報照實說，沒驗證不說做好了；圖一次一張、生完就給使用者看。

## 6. 分工（2026-11-29 起）
- **coordinator**：陪 Alsea、生圖質檢、處理大總管的請示、上線。
- **大總管**：派工、追進度、合併各分支到整合分支並測試、把要 Alsea 決定的事交給 coordinator。
- **美術**：新素材與角色圖；角色圖測試一律走遊戲函式。
- **測試**：用 `tools/pw-play.js` 實際開遊戲（電腦＋手機）玩、寫報告 `docs/playtest-*.md`。
- **Bug 修正**：照測試報告修；不碰別人負責的區塊。

## 7. 目前狀態
- 2026-11-29 16:47 已全部上線（main `a2d714e`），64 測試通過，沒有待修 bug。
- 還沒做（等 Alsea 指定）：下雨、「不知情試玩員」、代步馬、打獵、作物分季、鄰鎮、三國戰略層。

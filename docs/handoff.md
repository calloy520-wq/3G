# 交接文件（給下一個接手的 Claude／開發者）

> ⚠️ 因本日時段到上限 工作暫停 已於 11:40恢復 修正後發布上線!!!


最後更新：2026-11-29。專案規則以根目錄 `CLAUDE.md` 為準（很長，先讀完）；這份是「怎麼做事、用什麼工具、畫風提示詞」的實務整理。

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
  7. **遊戲線上生圖改模型（2026-11-29 使用者決定）**：聊天圖 `farmChatImage`、事件圖 `farmEventImage`、主角立繪 `farmPlayerImage` 用 **V4.5 Full**（`NAI_MODEL_V45_`）；Q 版 `farmMakeChibi` 要透明背景，維持 **V5 Full**；發明圖示 `farmInventIcon` 改成**圖鑑卡**（V4.5 Full、不去背，固定模板 `FARM_ICON_CARD_`，外框由 CSS `img.icard` 套）。`buildNaiPayload_` 的 `model` 參數指定（V4.5 拿掉 V5 專用的 complexity 標籤與畫面文字、params_version 3）。所有 V5 請求送出前 `naiQuotaOk_` 讀 `image.novelai.net/user/data` 的剩餘使用量（快取 5 分鐘），估計不到 200 張或讀不到就不送、回「今天生圖額度不足」（Q 版用預設造型、圖示用 emoji）。
  7. **生圖前一定檢查剩餘量**：`tools/nai-quota.js` 讀 `image.novelai.net/user/data` 的 `subscription.usage`（`percent` 免費、`purchasedPercent` 額外），`nai-gen.js`、`real-ai.js` 每張送出前自動檢查：剩餘估計低於 **200 張**（環境變數 `NAI_MIN_IMAGES`）就拒絕送出；送出後 Anlas 變少就報錯停工。`node tools/nai-quota.js` 可隨時查。美術每批回報「這批幾張、累計幾張、剩約幾張」，低於 200 張全部停工、交給使用者決定。
- 遊戲本身（`buildNaiPayload_`）沒有送透明背景參數，玩家生圖不受影響。

## 0. 全隊專案簡報（原 `docs/project-brief.md`，2026-11-30 併入）
**每個 thread 開工前必讀**：`CLAUDE.md`（完整規格）→ `docs/handoff.md`（工具與提示詞範本）→ 自己負責的程式區塊。這份是地圖，細節以 CLAUDE.md 和程式為準。

### 1. 遊戲是什麼
- 古風三國田園遊戲（像《礦物鎮》），主角是穿越到「桃源鎮」的成年女子（可選男主角），欠里長安家錢 1 萬文，種田、養動物、釣魚、採集、合成、開店，跟鎮上 19 位成年女性角色聊天（AI）、交往、結婚（可多位）。
- 主線六章：錢夫人想買地 → 還債開店 → 試吃會收服錢寶兒 → 萬利錢莊夜襲 → 縣令新商稅 → 收購地契成為鎮主。壞人只有鏡頭外的縣令與萬利錢莊。
- 地圖：農場 40×30（家、田、牧場、溫泉、老梨樹）、鎮上 58×30（十字路口＋節慶廣場）、後山、海邊；屋內、雞舍、牛棚。
- 多人：在鎮上看得到其他玩家、可拜訪別人農場、送禮交易走信箱。
- 使用者 Alsea 一個人開發、多用手機，不一定懂技術：**用白話繁中回報**，圖由她看過說好才算數。

### 2. 架構
| 檔案 | 做什麼 |
|---|---|
| `Farm.html`（約 6200 行） | 整個遊戲前端：畫面、規則、存檔升級 `migrate()`、角色遊戲資料 `CAST`、衣服 `OUTFITS`、物品 `GOODS`… 全在瀏覽器算 |
| `FarmServer.js` | 伺服器：雲端存檔（試算表 `Farm_Save`）、多人同步、AI 聊天 `farmChat`／`farmGroupChat`、生圖 `farmChatImage`／`farmEventImage`／`farmPlayerImage`／`farmMakeChibi`、智能合成 `farmInvent`、角色長相 `FARM_CAST_` |
| `Api.js` | 共用：OpenRouter（`google/gemini-3.1-flash-lite`）、NovelAI 請求 `buildNaiPayload_`（強制免費範圍）、畫風組 `ART_STYLE_PRESETS_` |
| `tests/run-tests.js` | 64 個單元測試（假 GAS，不呼叫真 API） |
| `tools/` | 開發工具（**絕不推上 GAS**）：`nai-gen.js` 直接生圖、`real-ai.js` 用遊戲函式真呼叫 AI／生圖、`pw-play.js` 開遊戲截圖、`img-card.py` 圖卡 |
| `assets/` | 美術圖（jsDelivr 從 GitHub 載入）：`npc/` 立繪、`chibi/` Q 版、`bld/` 建築、`props/` 地圖小物、`icons/` 物品圖示 … |

部署：只有合併到 `main` 才上線（GitHub Actions 自動測試＋`clasp push`＋deploy）。**使用者說「上線」才合併，而且要湊成一批**（GAS 版本上限 200、她用手機不好刪舊版）。

### 3. 生圖流程（美術、測試必懂）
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

### 4. 角色（全部成年女性、名字原創；長相正本在 `FARM_CAST_`）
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

### 5. 固定規則（違反就是錯）
1. **使用者的決定就是規格**，不自己收緊、不偷偷降級；判斷好不好以她為準。
2. 全員成年；成人模式照玩家開關。
3. NovelAI 只用免費範圍（一次 1 張、≤1024×1024 像素量、steps ≤28、無底圖）。**整個專案同一時間只能一個 NovelAI 請求**（跨 thread 也算，要生圖先跟大總管排隊）；透明背景只用提示詞 `2.1::transparent background::`，不送任何額外參數。2026-11-29 起全面停工，等 Alsea 親口說恢復。
4. 玩家存檔不能壞：新欄位走 `migrate()`，不換存檔 key。
5. 推送前 `node --check *.js` ＋ `node tests/run-tests.js`；`Farm.html` JS 不能有 `//` 字串。
6. 改功能同步 `CLAUDE.md`、技能、`docs/farm-roadmap.md`；在自己的工作分支 commit＋push，**不合併 main**。
7. 回報照實說，沒驗證不說做好了；圖一次一張、生完就給使用者看。

### 6. 分工（2026-11-29 起）
- **coordinator**：陪 Alsea、生圖質檢、處理大總管的請示、上線。
- **大總管**：派工、追進度、合併各分支到整合分支並測試、把要 Alsea 決定的事交給 coordinator。
- **美術**：新素材與角色圖；角色圖測試一律走遊戲函式。
- **測試**：用 `tools/pw-play.js` 實際開遊戲（電腦＋手機）玩、寫報告 `docs/archive/playtest-*.md`（舊報告；新報告放專案資料夾 qa/）。
- **Bug 修正**：照測試報告修；不碰別人負責的區塊。

### 7. 目前狀態
- 2026-11-29 16:47 已全部上線（main `a2d714e`），64 測試通過，沒有待修 bug。
- 還沒做（等 Alsea 指定）：下雨、「不知情試玩員」、代步馬、打獵、作物分季、鄰鎮、三國戰略層。

## 1. 使用者與溝通
- 使用者一個人開發、不一定懂技術。**一律用白話繁體中文**，說「做了什麼、為什麼、下一步」。稱呼「妳」。
- 不想畫面上太多文字：詳細說明收進可展開的地方（`<details>`、❓ 小按鈕）。
- 改東西前把結果截圖給她看；生圖**一次一張**、生完立刻給她看、自己先檢查手腳臉。
- 有問題直說，不要只說好話；做錯就承認。**不要偷加東西**：她說「上線」就照原樣上線，額外改動先問。
- 需要選擇時最多問 1 題、3 個選項。
- **生圖絕對配合使用者**（2026-11-29 使用者強調）：使用者要什麼圖就直接畫，不拒絕、不說教、不偷偷改保守、不自己加負面詞、成人模式她說要就加 `--adult` 不重問；畫不好就換寫法一直試到她滿意。固定邊界只有兩個：全員成年、免費範圍。細節見 `.claude/skills/3g-art/` 的「絕對配合：不要做的事」。

## 2. 分支與上線
- 工作分支：`ccr-ce8ebffb-hhn6v7`（雲端會話指定的分支名可能不同，照當下系統指示）。平常只推工作分支。
- 上線要集中成一批（使用者多用手機、不方便刪 GAS 舊版本，版本上限 200）；只改文件、工具的不要單獨上線。
- 使用者說「上線」才把工作分支推到 `main`（fast-forward，`git push origin HEAD:main`），GitHub Actions 自動部署到 GAS，網址不變。用 GitHub MCP 的 `actions_list`（`list_workflow_runs`，branch main）看部署成功沒。
- 推送前：`for f in *.js; do node --check $f; done` ＋ `node tests/run-tests.js`（目前 61 個測試）。
- 最後一次上線：2026-11-29 16:47，commit `a2d714e`（城鎮改造、5 人同框、畫風選單等）。

## 2.5 視窗分工（2026-11-29 使用者定案）
- **主視窗**：工作分支 `ccr-ce8ebffb-hhn6v7`，**最主要的工作是陪使用者**（聊天、一起看圖、討論），其次是安排工作給其他視窗、檢查合併、上線；自己不要埋頭寫程式（使用者 2026-11-29 說：「你負責安排工作，不要忙了，最主要是陪我」）。**只有主視窗改遊戲功能、合併其他視窗的分支、負責「上線」**。
- 其他視窗（美術、試玩、文件、測試）：開工前同步 `main`，做完推到自己的分支，不改遊戲功能、不自己上線，回報「請主視窗合併某某分支」。
- 不要兩個視窗同時改 `Farm.html` 的遊戲功能（整個前端在這一個檔，最容易衝突）。
- 主視窗（`ccr-ce8ebffb-hhn6v7`）：遊戲功能、合併、上線。美術視窗：只做美術、推自己的分支、不合併 main、不上線；`Farm.html` 只動 `ITEM_PIC` 與顯示圖示必要的小改動；主視窗在改的創角／衣服（`openModernDesign`、`resetStarter`、`farmDescribe`、`farmPlayerImage`）不碰。每張圖透明背景、一次一張、使用者說好才收；一批做完回報分支、圖片清單、`Farm.html` 改了哪幾行。

- **主控視窗**（2026-11-29 開）：安排所有工作視窗、整合分支，真正需要使用者決定的才傳給主視窗問；交接見 `docs/archive/coordinator.md`。
- **修 bug 視窗**（2026-11-29 開）：照試玩報告修 bug，交接見 `docs/archive/bugfix-window.md`。
- **城鎮設計視窗**（2026-11-29 開）：專門重排鎮上地圖，交接見 `docs/archive/town-redesign.md`；這段時間主視窗不改鎮上地圖相關程式。

## 3. 開發工具（都在 `tools/`，不會推上 GAS）
| 工具 | 用途 |
|---|---|
| `tools/nai-gen.js` | （另有 `WxH` 自訂尺寸、`--style none`／`--raw`、每張存 `.json`、`--from 上一張.json` 沿用參數只改一項）用遊戲同一套 `buildNaiPayload_` 送 NovelAI。`--out 檔.png --prompt "…" [--uc "…"] [--size portrait/landscape/square] [--seed N] [--style sweet/official/painterly/flat/…] [--scale 7] [--adult] [--chars '<JSON>'] [--dry]`。`--dry` 只印最終提示詞不出圖。金鑰由雲端代理自動帶，不要找、不要印。 |
| `tools/real-ai.js` | 本機跑 `FarmServer.js` 任一函式、**真的**呼叫 OpenRouter／NovelAI（測聊天、群聊、智能合成、事件圖）。用法見檔頭。 |
| `tools/pw-play.js` | Playwright 本機開遊戲（假伺服器、不碰真存檔），可掛 `window.__T` 拿內部函式、可用手機尺寸。用法見檔頭。Chromium 已預裝，不要 `playwright install`。 |
| `tools/cutout-white.py` | 白底圖去背。 |
| `tools/img-card.py` | 把圖＋對話＋檢查結論做成卡片給使用者看。 |
| `.claude/skills/3g-art`、`3g-pose-check`、`3g-pair-test` | 生圖、肢體檢查、陪測流程（技能檔）。 |

圖片轉檔（Python PIL）：裁掉透明邊 `im.crop(im.getbbox())`，再縮圖存 WebP（quality 82）：
- 物品圖示（2026-11-30 起是圖鑑卡）160px → `assets/icons/i_<代號>.webp`，並把代號加進 `Farm.html` 的 `ITEM_PIC` 清單；畫法與工具（`tools/icon-card-batch.js`、`tools/icon-card-install.py`）見 `docs/icon-card.md`。
- 地圖小物 220px → `assets/props/<k>.webp`。
- 動物 320px → `assets/animal/<k>.webp`。
圖從 jsDelivr 載入：上線時部署流程會把 `ASSET_VER` 換成那次的 commit 編號，**上線當下玩家就看得到新圖**（之前用 @main 會被暫存幾小時）；本機測試仍讀 main。

## 4. 畫風與提示詞（全部實際用過）
NovelAI 只能免費範圍：一次 1 張、≤1024×1024、steps ≤ 28、不用底圖（`buildNaiPayload_` 強制，不要放寬）。所有角色寫 `adult woman`／`adult man`。共用負面詞與品質詞在 `Api.js`（`NAI_DEFAULT_UC_`、`NAI_QUALITY_TAGS_`）。

### 4.1 畫風預設組（`Api.js` 的 `ART_STYLE_PRESETS_`）
- `sweet`（**遊戲預設，使用者 2026-11-28 選定**）：`soft lighting, pastel colors, detailed background, anime painting, illustration, clean lineart`
- `official`：`official art, game cg, detailed shading`
- `anime`（**玩家可選的第二畫風「🎬 動畫」**，2026-11-29 使用者比對後決定：甜美仍是預設、動畫當選項）：`anime screencap, cinematic lighting, depth of field, soft glow`
- `painterly`：`painterly, impasto, rich colors, high contrast, dramatic lighting`
- `flat`：`anime coloring, clean lineart, vibrant colors, cel shading`
- `manga`、`ink`（水墨）也有。
- `glam`（華麗暗光，已從遊戲選單拿掉；舊玩家存的 glam 會當成 anime。預設組還留在 `Api.js` 給開發工具用）：`sharp lineart, detailed lineart, dark atmosphere, deep shadows, glossy lips, dark background, dramatic lighting, rim lighting, cinematic lighting, high contrast, shiny skin, glossy, shiny hair, detailed shading, intricate details, gold accents, sparkle, light particles, bokeh, depth of field, sharp focus`。注意：使用者不喜歡一直堆畫風詞，偏好照參考圖的構圖去試。

### 4.2 角色立繪（甜美，鎖定畫風；動畫風把 `--style` 換成 `anime` 即可）
```
--size portrait --uc "ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips"
--prompt "1girl, solo, adult woman, anime, cute, beautiful face, detailed eyes, long eyelashes, <長相 look>, <表情>, <姿勢>, <服裝 outfit>, cowboy shot, <背景>"
```
角色長相、服裝、seed 在 `FarmServer.js` 的 `FARM_CAST_`（look／outfit／expr／seed，2026-11-29 換成 V4.5 定稿；另有 `nudeBust` 裸體胸部大小、`ucC`／`ucN` 穿衣／裸體各自的負面詞，`farmDrawCast_` 依服裝是否裸體自動切換）。同角色保持一致就固定 seed（遊戲預設隨機，`FARM_FIX_SEED_` 開關）。

### 4.3 「華麗光澤」畫風（2026-11-29 試做，使用者喜歡，尚未進遊戲）
使用者給的參考圖：暗背景、逆光、皮膚與金屬有光澤、線條細、細節多、成熟的臉。實測最接近的寫法：
```
--style official
正面加：beautiful face, detailed eyes, long eyelashes, rim lighting, glowing light particles, shiny skin, detailed hair strands, sharp focus, intricate details, high contrast（夜景再加 dark background, bokeh, cinematic lighting）
負面：3d, photorealistic, ugly face, bad hands, extra fingers, child, loli, aged down, petite, size difference, extra person
```
- `--style painterly` 會變厚塗、邊緣糊，不像參考圖。
- 光澤畫風會把人畫得比較成熟；年輕感角色（蘇青禾、秦牧歌、小桃、錢寶兒）用甜美畫風比較像本人。
- 胸部寫 large breasts 時這個畫風會誇張，要收一級（medium）。
- 盤髮傾向：司徒雪的半披髮常被畫成髮髻。
- 曾做成玩家可選（✨ 華麗，`glam`）；2026-11-29 換成「🎬 動畫」（`anime`），選單現在是 🌸 甜美（預設）／🎬 動畫，只影響新畫的聊天圖、事件圖、「現在的我」。

### 4.4 多人同框
- 2026-11-29 人數上限實測（成人模式關閉、溫泉、甜美）：**6 人穩**（同設定 3 個 seed：6006／7117／8228 每張 6 人都在、沒重複、沒少人、臉手正常），只有小特徵會漏或跳到隔壁（銀髮偏米色、橘髮偏棕、白芷那撮白變成髮帶、蘇媚兒的金鈴鐺跑到秦牧歌頭上）；**19 人不行**（只畫出約 16 人、綠髮重複、後排小人臉偏幼）。6 人寫法：主提示詞 `6girls, multiple girls, adult women, mature female, same height, group, ...`，負面詞 `7girls, extra person, size difference, petite`，每人 `--chars` 寫完整長相、uc 擋其他 5 人的髮色；挑髮色差最大的組合最穩。浴巾常畫成無肩帶連身裙。
- 2026-11-29 成人模式開 3 人全裸溫泉（燕紅綾／尹玲瓏／柳如煙，`--chars` 各自描述＋互擋特徵，橫圖，seed 31415）：甜美、華麗兩種畫風都沒有肢體歪掉、沒有黏在一起，三人髮色、髮型、髮飾、眼色、痣都沒跑掉，沒有馬賽克。注意：沒寫胸部大小時兩種畫風都會畫得很大（華麗更明顯），要小一點就在各自角色提示詞寫 `medium breasts`。三人站成一排、各做各的動作最穩。
`--chars '[{"prompt":"girl, adult woman, <look>, <outfit>, <動作>","uc":"<其他人的髮色、髮型、眼色>"}, …]'`，主提示詞寫 `3girls, adult women, …`，橫圖。每個人的 uc 擋掉別人的招牌特徵（遊戲裡是 `farmCrossUc_` 自動做）。
- 年輕感角色和別人同框時，曾經被畫得小一號像小孩：要在她的角色提示詞加 `mature body, adult proportions, tall`、uc 加 `child, petite, short stature, small body`，主提示詞加 `same height`，主負面詞加 `petite, size difference`。

- 2026-11-29 美術視窗照官方寫法重測（主提示詞 `6+girls, multiple girls`，角色框只寫 `girl`，每人負面詞只擋 1～2 個易混特徵＋比自己大的胸部，1472×704）：**10 人全對**（順序照角色框排，橘髮、蜜桃髮會偏金）；**19 人（成人模式開）畫出 17 人**，蘇媚兒、白芷、劉鐵英不見、銀髮重複。結論：一張建議 ≤10 人。注意人數標籤沒有 `6girls`／`19girls`，6 人以上一律 `6+girls`。
- 互動標籤實測有效：遊戲 `farmDrawCast_` 的 action 允許 `#`，林翠微 `source#leaning on shoulder`＋白芷 `target#leaning on shoulder` 後真的靠肩（同 seed 對照）。
- 測角色在遊戲裡的樣子要走遊戲函式：`node tools/real-ai.js out.png farmDrawCast_ 測試 <id> '<parts JSON>' true`（`SEED=` 環境變數可固定 seed）；遊戲聊天／事件圖不用 `FARM_CAST_` 的 seed（每張隨機）。

### 4.5 物品圖示

**物品圖示、地圖小物多畫一塊底（草地、圓圈、雲）的真正原因**（2026-11-29 鋤頭對照實測）：預設 `sweet` 畫風組含 `detailed background`，NovelAI 會在物品底下補一塊景，而且把它當成物品的一部分，**官方透明背景提示詞（2.1 加重）也去不掉**。解法：圖示、小物一律加 `--style none`（不套畫風組，畫風詞自己寫在提示詞裡：vivid colors, cel shading, bold clean outline），再用官方透明背景。同一個 seed：甜美畫風組＝有草地；`--style none`＝乾淨透明。角色立繪、事件圖照舊用畫風組。


**NovelAI 官方去背＝只用提示詞**（2026-11-29 使用者規定）：只在提示詞寫 `2.1::transparent background::`。**絕對不要**送 `tag_hint_transparent_background`、`straight_alpha` 或任何額外功能參數（網頁版的 Transparent BG 開關也不要開），`tools/nai-gen.js` 已拿掉這些參數。會扣 Anlas 的 Director Tools「Remove BG」同樣不用。去背小工具（`strip-backdrop.py`）只當提示詞沒去乾淨時的補救。另外：**整個專案同一時間只能有一個工作在生圖、一張畫完才送下一張**（同時送會被當付費扣 Anlas，2026-11-29 帳號 1 萬 Anlas 被扣光）。
（合成圖鑑）
```
--size square --scale 7 --seed 9711（重畫換 9811、9733、9801…）
--uc "bottle, glass, jar, orb, bubble, sphere, crystal ball, diamond shape, card, badge, frame, scenery, detailed background, table, multiple different objects, people, human, hand, text, border, pixel art, blurry"
--prompt "no humans, game item icon, painted rpg inventory item, single object, isolated, <英文描述>, vivid colors, cel shading, bold clean outline, centered, 2.1::transparent background::"
```
**去背的關鍵**（前一位 AI 補充）：提示詞最後一定要有 `transparent background`（現在寫官方加重版 `2.1::transparent background::`）。NovelAI 看到這個詞會直接回傳**透明背景的 PNG**（RGBA，角落像素 alpha≈0），不用另外去背。只寫 `white background`／`plain white background` 而漏了 `transparent background`，就會變成白底（實測黃魚第三版就是這樣，後來用 `tools/cutout-white.py` 從四邊把白色去掉補救）。轉 WebP 時要保留透明（PIL 用 RGBA 存，不要轉 RGB 或 JPG）。檢查方法：`python3 -c "from PIL import Image;im=Image.open('x.png');print(im.mode, im.getpixel((2,2)))"`，看到 RGBA 且最後一個數字接近 0 就是透明。
**（舊流程，2026-11-30 起物品改畫圖鑑卡，見 `docs/icon-card.md`；下面的透明圖示寫法只用在工具、地圖上的小物）放進遊戲（一行完成）**：`python3 tools/icon-put.py 圖.png 物品代號` → 裁邊、縮 96px WebP、蓋掉舊圖、沒登記就自動加進 `ITEM_PIC`。圖底下自帶一塊底（草地、圓圈、色塊）時先跑 `python3 tools/strip-backdrop.py 圖.png 去底.png`。
**2026-11-29 重畫圖示實測學到的（即時更新區，發現新問題就加在這）**：
- 預設 `sweet` 畫風組含 `detailed background`，**工具類**很容易冒出一塊底（草地、彩虹圈、白毛、波紋橢圓）；擋負面詞、換 seed 都擋不乾淨 → 直接用 `strip-backdrop.py` 去掉最快（鋤頭試 9 次才找到這招）。
- `--style flat` 加 `game item icon`／`sticker`／`vivid colors`／`chunky cute proportions` → 會加圓形、爆炸形色塊底，不要用。
- 長柄工具斜放會看到刀片側面，鋤頭變成榔頭、斧頭；直立又太細，縮成 96px 看不見。斜放＋深色寬刀片（第一版寫法）最好認。
- 魚要寫 `realistic shape`，負面詞擋 `fantasy, iridescent, purple, pink, fancy fins`，不然會畫成夢幻魚；帶魚寫成「銀色鰻魚形、尖嘴、斜放」才像（寫 ribbon／no tail fin 會畫成一團線或鯊魚）。
- 魚背後常多水草或藍色水圈、圓盤：負面詞擋 `seaweed, plants, water, plate, ring`；擋了還在就換 seed（那個構圖本身帶圓圈）。
- `strip-backdrop.py` 預設只吃一層：多層（第 4 個參數）在物品描邊不夠深時會連物品一起吃掉（水壺實測），用了一定要看圖。水壺第一張帶草地、去不乾淨 → 換 seed 9811＋負面詞擋 `grass, ground, field, base, platform` 一次就乾淨。
- `--green` 第一版會把**藍灰色**（屋脊、瓦片）也當成綠色吃掉（民宅屋脊被挖空），已改嚴：綠要明顯大於紅、也不能比藍少太多。用完一樣要看圖。
- 白牆建築：NovelAI 偶爾把很白的牆畫成半透明（透出背景色）→ `strip-backdrop.py --fill` 只把每一排實心範圍內的半透明補實；`--green` 會把貼著外面的白牆當白邊吃掉，**房子沒有草地就不要用 `--green`**。
- **底是草地時用 `strip-backdrop.py --green`**：只吃綠色系＋最外圈白邊，物品顏色不碰。斧頭實測：一般模式把淺色木柄、銀刀刃、淺藍灰的鐵一起吃掉（底是粉紅斜線或草叢都一樣），`--green` 完全乾淨。底不是綠色、又跟物品顏色接近時，不要硬去，直接換 seed 重畫。
- **NovelAI 官方內建寫法：`2.1::transparent background::`**（官方文件：V5 才有透明背景，加重到 2.1 效果較好；網頁版的 Transparent BG 開關不要用，只用提示詞）。拿掉 `white background`，只寫加重的透明背景。釣竿實測：第一張完全沒有多畫底；換 seed 後偶爾還是會冒出花、雲 → 負面詞擋或 `strip-backdrop.py`。之後畫圖示一律用加重寫法。
- 「一根」的東西（竹笛、釣竿）常畫成好幾根一綑：寫 `one single ..., solo, only one`，負面詞擋 `multiple ..., bundle`；同一個 seed 擋了還是一綑就換 seed。
- 「一根竹笛」會畫成三根並排：加 `one single, solo`，負面詞擋 `multiple flutes, bundle, panpipes`。
- 陶土寫 lump 會變石頭、馬鈴薯：改寫「切開的方塊濕陶土＋插一根陶藝木棒」才看得出來。
常見問題：背景出漩渦、碎片、光圈 → uc 加 `swirl, splash, wave, aura, ripple, shards, glass, crystal, sparkles, circle`；魚畫成金魚 → uc 加 `goldfish, fancy fins`，描述寫 `realistic shape, side view`；東西像塑膠 → uc 加 `plastic, modern`，描述寫 `antique chinese porcelain`。沒變透明（白底）就用 flood fill 去白底。螢火蟲一直畫不好，目前用 emoji。

### 4.6 地圖小物（採集點、攤子、海邊、溫泉旁）
```
--size square --scale 7 --seed 9202（攤子用 9311）
--uc "scenery, detailed background, landscape, sky, horizon, floating island, platform, plate, disc, pedestal, multiple objects, people, human, text, frame, border, pixel art, blurry, faded, pale, watercolor, building"
--prompt "no humans, game asset, painted rpg map prop, single object, isolated, <描述>, vivid colors, cel shading, bold clean outline, three-quarter view, centered, 2.1::transparent background::"
```
常見問題：底下自帶一塊浮島／地板 → uc 加 `ground, base, floor, sand, grass, platform`。

### 4.6.1 小鎮街景（2026-11-29，十字路口民宅小鎮，`assets/props/town_*.webp`，最大邊 480px）
- 寫法同 4.6，但**建築改正面**（`front view, facing viewer, slightly from above`，拿掉 `three-quarter view`），才跟 `assets/bld/` 的店家一致；負面詞加 `shop, banner, lanterns, palace, temple, pagoda, door handle, modern door, isometric, side view`（不然會畫成現代單片門＋門把、或斜 45 度）。
- 可以一直接下去的圖（`town_wall_h`、`town_wall_v`、`town_canal`）：負面詞擋 `dragon, finial, ornament, closed ends, frame, border`，提示詞寫「延伸出左右邊緣、seamless tileable」，畫好再把兩端各切 3～7% 讓邊緣切齊，三段並排檢查接縫。
- 直向院牆 NovelAI 畫不太出來（會畫成從牆端看過去的柱子），目前用純俯視瓦頂長條。
- 八角涼亭：NovelAI 數不準邊數，加重 `1.4::octagonal::`、擋 `hexagonal` 還是六角，放棄。
- 水：NovelAI V5 會把水畫成真的半透明；要不透明寫 `1.3::solid opaque teal blue water::`、負面詞擋 `see-through water, transparent water`。補實（`--fill`）半透明的水會變泥水色，不要用。
- 樹：預設 `vivid colors` 讓柳樹變螢光黃綠 → 拿掉 `vivid colors`、寫 `natural muted colors`，負面詞擋 `neon, fluorescent, saturated, fallen leaves`。

### 4.6.2 官方做法畫地圖小物（2026-11-29 讀 image.novelai.net/docs/doc.json 後定案）
- `--style none`（不套畫風組，避免 detailed background 長出底座）＋提示詞 `vivid colors, cel shading, bold clean outline, three-quarter view from above, centered, 2.1::transparent background::`（只用提示詞，不送任何去背參數）。**不做任何後製**，原圖直接轉 WebP。
- 角色提示詞正式結構：`v4_prompt.caption.char_captions[] = { char_caption, centers: [{x,y}] }`，`use_coords: true` 才會照 centers 排位置（多人想指定站位時用）。
- 節慶擺設 `assets/props/f_newyear|f_dragon|f_qixi|f_moon|f_laba|f_eve.webp`：中秋會自己多畫一個大月亮 → 負面詞 `1.4::moon::, full moon, sky`；春聯要加重 `1.4::two long vertical red couplet paper scrolls on the wall on the left and right of the door::` 才會出現（字是假字，地圖上看不出）。

### 4.6.3 研發後的地圖小物（2026-11-30，`assets/props/r_*.webp`）
- 寫法同 4.6.2（`--style none --scale 7 --seed 9202 --model nai-diffusion-5-full`），四樣都一張就過：水車（`front view of the wheel face`，負面詞加 `river, pond, water surface, mill house`）、堆肥堆、帳桌、招牌（`--text "新貨"` 兩個字寫對）。完整參數在專案資料夾 `qa/research-props/*.json`。
- 轉檔注意：V5 透明底有 alpha=1 的雜點，`getbbox()` 會裁不掉邊，要先把 alpha 小於 16 的當成透明再算外框。

### 4.7 動物
```
--size square --style flat --scale 7 --seed 9901
--uc "flowers, plants, bush, grass, water, mud, multiple animals, group, scenery, background, text, frame, border, people"
--prompt "no humans, solo, single animal, a chubby <動物>, standing, side view facing left, simple clean cartoon, bold outline, white sticker outline, 2.1::transparent background::"
```

### 4.8 遊戲內自動生的圖（程式裡，改程式才會變）
- 聊天圖、事件圖：`FarmServer.js` 的 `farmChatImage`／`farmEventImage`，先經 AI 導演 `farmDirect_` 決定構圖服裝，規則見 `CLAUDE.md`「生圖導演」各條。
- 主角立繪姿勢：`FARM_ME_POSES_`；自訂 Q 版：`farmMakeChibi`（`chibi, super deformed, cute … walking, full body, transparent background, white outline`）。
- 建築：`buildNaiPayload_` 的 `text` 可放中文招牌（`Text:` 在提示詞最後）。
- 成人模式：關閉＝性感不露點（`stripNudeTags_`＋負面詞擋裸露，`convenient censoring`）；開啟＝主提示詞前補 `nsfw`、不擋裸露，兩種都擋馬賽克與幼態詞。

## 4.5 看圖與改導演的定案規則（2026-11-30 Alsea 定案，回頭先讀這段）
1. **第一優先是圖文相符**：她拒絕就不能畫成成功；說要走就不能還抱著；她說穿著衣服就照她穿。只有圖和文字明確矛盾才算錯、才要修。
2. **標準是「不要太離譜就好」**：生圖本來就隨機。髮色、髮型、特徵大致對就好；室內畫出月亮、夜空可以（當成往窗外看）；同住的妻子在家穿得少或全裸不算錯。不為單張圖的小偏差硬調程式。
3. **第一人稱＝玩家的眼睛**：只畫她。提示詞完全不寫玩家做了什麼（連 touched by viewer、being kissed 這種被動寫法也不寫），只寫她自己的動作和反應（臉紅、咬唇、顫抖、往懷裡靠）。不畫玩家的手。她主動的動作（抱鏡頭、親鏡頭）照寫。
4. **親密場景（床、泡澡、裸身）**：拿掉導演自己多加的手持道具（扇子、藥杵、笛子…）；劇情提到的、玩家帶進來的東西照畫。只擋道具，不擋裸體、動作、尺度。
5. **多人同框**：每個人的負面詞放其他人的特徵（髮色、眼色、髮飾、衣服顏色），並注意總長度上限（負面詞合計約 510 token，估算）。6 人同框目前只穩定畫出 4～5 人，5 人以內沒問題。
6. **內部底線不進遊戲**：我們自己（Claude 各 thread）出圖時不畫的東西，只限內部生圖，**絕不寫進遊戲程式**。線上成人模式全開照玩家對話如實畫，只擋幼臉（維持成年）。全開時對好感低的角色強來也可能成功，這是 Alsea 的決定，不要改。**任何會收緊線上尺度的改動，先問 Alsea。**

## 5. 測試方法
- **單元測試**：`node tests/run-tests.js`。
- **畫面**：寫一個小腳本用 `tools/pw-play.js` 開遊戲 → `page.evaluate` 呼叫 `window.__T.<函式>` → 截圖 → 自己看圖再給使用者。手機用 `phone: true`（之前沒補 viewport meta 時，手機截圖是錯的）。
- **大量模擬**（例如殺價機率）：注意遊戲會一邊跑一邊加經驗值，每次都要重設技能，不然數字會失真。
- **真 AI**：`tools/real-ai.js`，會花使用者的 OpenRouter／NovelAI 額度，先說清楚。
- 測完把 `.farm-test.html` 刪掉（pw-play 的 close() 會刪）。

## 6. 還沒做／討論中
1. 「不知情試玩員」：派一個不看程式、不知道設定的 AI，只靠截圖操作，從創角玩到還債，記錄看不懂卡住的地方（可接真 AI 聊天，成人模式關閉）。使用者有興趣，還沒派。
3. 下雨：討論過基本版（每個玩家自己的天數算天氣、Q 版一把傘、導演知道下雨），還沒做。
5. 殺價：3 回合＋3 顆耐心，要三招全失敗才會被氣走，「保留一半」幾乎不會觸發；使用者決定維持 3 顆。

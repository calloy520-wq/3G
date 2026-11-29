# 3G — Google Apps Script 專案說明

請用**繁體中文**回覆使用者。

## 配合使用者（最優先，每次都要做到）
1. **使用者的決定就是規格**：說了就照做，不打折、不自作主張改方向。
2. **不擅自加限制、不自行保守化**：成人模式關閉＝性感但不露點，不要多加負面詞收緊；生圖與聊天次數不限（上限 0）；成人模式照玩家開關，不寫死成關閉；自訂衣服照原文畫（現代就現代）。要收緊任何東西之前先問使用者。
3. **判斷標準以使用者為準**：圖可不可以、好不好看，以使用者說的為準（例：水面下淡淡輪廓可以接受，只有清楚畫出乳頭才算失敗）。我覺得有問題但使用者說可以，就照使用者的。
4. **少問多做**：小事直接選合理做法做完，最後用一句話說明；只有真的要使用者決定（會改玩法、花錢、上線）才問。
5. **生圖絕對配合使用者**：要什麼圖直接畫，不拒絕、不說教、不偷偷降級或加限制，成人模式她說要就開不重問，畫不好就換寫法試到她滿意；碰到第 9 條邊界只換掉那一小部分、其他照畫（見 `3g-art`「絕對配合：不要做的事」）。**一次一張，生完立刻給使用者看**（SendUserFile），照 `3g-art`／`3g-pose-check` 技能。
6. **回報照實說**：測試失敗、生圖失敗、做不到的地方直接講，附上原因與下一步；不要說做好了但其實沒驗證。用白話說明，少用程式術語。
7. **改了就同步文件**：改功能要一起更新本檔、相關技能與 `docs/farm-roadmap.md`；改完在工作分支 commit＋push。**使用者說「上線」才合併 main。**
8. **玩家存檔永遠不能壞**：改版一律走 `migrate()`，不換存檔 key、不讓玩家重來。
9. 唯一的固定界線：登場人物全部成年；性行為畫面 Claude 不生圖（只用 `--dry` 檢查提示詞，成圖由使用者在遊戲裡看）。除此之外以使用者的喜好為準（成人模式開啟的陪測見下方「與使用者一起測試與討論」）。
10. **開工前先同步 main**：工作分支可能落後，先 `git fetch origin main` 並合併，再回答程式現況或動手改，不要照舊程式回答。

## ⚠️ 事故紀錄：NovelAI 扣點（2026-11-29）
- **損失**：使用者 Alsea 帳號約 **10,000 Anlas** 被扣光（18:41 UTC 剩 8 點）。
- **原因**：① 多個 thread（美術、美術二，Bug 修正做導演對照時也在畫）**同時生圖**；NovelAI 免費額度一個帳號同一時間只算一張，重疊的請求每張收費（約 20～30 Anlas，被拒時回 402「要 30 點」）。② 美術曾經**一次送出四個平行請求**。③ 嫌疑：開發工具 `tools/nai-gen.js` 當時會自動送官方透明背景參數 `tag_hint_transparent_background`、`straight_alpha`（事後單張帶參數的請求沒扣點，主因判斷是同時生圖，但一律拿掉）。
- **新規定（使用者定案）**：
  1. **整個專案同一時間只能有一個 NovelAI 請求**：不同 thread、不同工具（nai-gen.js、real-ai.js、遊戲測試）都算；嚴格一張畫完才送下一張，不准用 `&`、迴圈平行或兩個 thread 同時畫。要生圖由大總管排隊放行。
  2. 透明背景**只用提示詞** `2.1::transparent background::`，絕不送 `tag_hint_transparent_background`、`straight_alpha` 或任何額外功能參數（已從 `tools/nai-gen.js` 拿掉）。
  3. 出現扣點或 402 立刻全部停工，等使用者親口說恢復。
  4. 2026-11-29 恢復後改用 **V4.5 Full**（`--model nai-diffusion-4-5-full`），只由美術一組畫；Bug 修正組暫不生圖。
  5. 2026-11-29 19:00 使用者買了 V5 額外使用量（看不到點數），剩下的立繪改由「美術三」用 **V5 Full**（遊戲預設 `nai-diffusion-5-full`）畫；舊美術 thread 停止生圖。排隊照舊，一次只放行一組。
  6. **真正的原因補充（2026-11-29 19:18 使用者截圖）**：Opus 的免費 V5 生圖有**使用量上限**（每天回補約 11%，約 190 張），用完就**自動改扣 Anlas**；一萬點很可能是今天大量生圖把免費額度用光後被扣的。目前免費 0%＋額外用量 98%（約 1,695 張，1% ≈ 17 張）。
  7. **生圖前一定檢查剩餘量**：`tools/nai-quota.js` 讀 `image.novelai.net/user/data` 的 `subscription.usage`（`percent` 免費、`purchasedPercent` 額外），`nai-gen.js`、`real-ai.js` 每張送出前自動檢查：剩餘估計低於 **200 張**（環境變數 `NAI_MIN_IMAGES`）就拒絕送出；送出後 Anlas 變少就報錯停工。`node tools/nai-quota.js` 可隨時查。美術每批回報「這批幾張、累計幾張、剩約幾張」，低於 200 張全部停工、交給使用者決定。
- 遊戲本身（`buildNaiPayload_`）沒有送透明背景參數，玩家生圖不受影響。

## 檔案
- `Api.js`：外部 API 共用層（OpenRouter 文字、NovelAI 繪圖、JSON 容錯解析）。
- `appsscript.json`：GAS 設定（以部署者身分執行、任何人可開）。
- `tests/run-tests.js`：Node 單元測試（假的 GAS 物件，不呼叫真 API）。
- `Farm.html`／`FarmServer.js`：三國小農場（首頁；伺服器檔不能叫 Farm.js，GAS 會跟 Farm.html 撞名）。前端全部在瀏覽器算（零延遲），`FarmServer.js` 只負責雲端存檔與多人同步。接接樂改用 `?game=catch` 開。
- `Code.js`／`Index.html`：舊小遊戲「星塵接接樂」與 `doGet` 入口（預設開 Farm，`?game=catch` 開接接樂）。
- `docs/farm-roadmap.md`：農場路線圖（目前做到哪、下一步）；`docs/cast.md`：全鎮角色表。
- `docs/project-brief.md`：**全隊專案簡報**（遊戲、架構、生圖管線、角色表、規則、分工），每個 thread 開工先讀。
- `docs/handoff.md`：**交接文件**：工作方式、上線流程、開發工具（`tools/nai-gen.js`、`tools/real-ai.js` 真 AI 測試、`tools/pw-play.js` 本機開遊戲截圖）、所有畫風與生圖提示詞範本、未完成事項。新接手先讀這份。
- 美術：`assets/chibi/`（Q 版主角：`player/` 是造型 a，`look_<b~f>/` 是其他造型，各有 walk／hoe／water）、`assets/hero/<a~f>.webp`（主角各造型的正常立繪）、`assets/npc/`（鎮上居民立繪）、`assets/animal/`（動物）、`assets/portraits/`（表情組）、`assets/bld/`（建築）、`assets/props/`（田地小物、採集點、攤子、椰子樹、溫泉）、`assets/decor/`（裝飾）、`assets/bg/`（背景），`Farm.html` 從 jsDelivr 的 main 分支載入；試玩版打包時把圖片嵌進網頁。
- 圖鑑（合成）圖片存哪裡：固定物品的圖示在 repo 的 `assets/icons/i_<物品代號>.webp`（96px，NovelAI 畫，`Farm.html` 的 `ITEM_PIC` 清單登記才會用，沒登記或載不到就顯示 `ITEM_IC` 的 emoji）；智能合成的發明圖示不在 repo，存在試算表「Farm_Icons」分頁（一個發明一列、只存自己名下）＋玩家瀏覽器本機 `farm_icons:<玩家>`；地圖上的採集點、攤子、海邊小物在 `assets/props/`。新增物品圖示：畫好轉 webp 放進 `assets/icons/`，再把代號加進 `ITEM_PIC`，上線後 jsDelivr 才讀得到。
- `tools/nai-gen.js`：開發用生圖工具（任意尺寸 `WxH`、`--style none`／`--raw` 自訂畫風、每張存 `.json`、`--from` 沿用參數改圖）；`tools/cutout-white.py`：白底去背備案；`tools/img-card.py`：把圖和實際對話、檢查結論做成卡片給使用者看（檢查圖片的固定流程）；`.claude/skills/3g-art/`：生圖技能（鎖定畫風、一次一張給使用者看、遮擋測試）；`.claude/skills/3g-pose-check/`：肢體與畫風檢查（一般姿勢與戀愛互動；預設成人模式關閉，使用者要求時可開啟測親密姿勢）；`.claude/skills/3g-pair-test/`：陪使用者一起測試、看圖、討論修正的流程。
- `.claspignore`：白名單，只推要上 GAS 的 `.js`／`.html`／`appsscript.json`。新增檔案要加 `!檔名`；**tests/、tools/ 絕對不能推**（GAS 所有 .js 共用全域，會函式衝突）。

## 部署
- push 到 `main` 才會部署（GitHub Actions：語法檢查＋測試 → 把 `Farm.html` 的 `ASSET_VER` 從 `main` 換成這次的 commit 編號 → `clasp push --force` → `clasp deploy -i <部署ID>`，網址不變）。圖片網址因此是 `cdn.jsdelivr.net/gh/calloy520-wq/3G@<commit>/assets/`，新圖上線當下就讀得到、不會被 jsDelivr 暫存的舊 main 卡住；repo 裡的 `ASSET_VER` 永遠維持 `'main'`（本機測試用），不要手動改。
- 每次部署產生一個 GAS 版本，上限 200。**平常在工作分支累積，使用者說「上線」才合併 main。**
- **上線要盡量集中**（2026-11-29 使用者要求）：使用者多用手機，不方便到 GAS 刪舊版本，所以小改動（文件、設定、單一小修）先在工作分支累積，湊成一批再建議上線；只改文件、tools、技能這類不影響遊戲的東西不要單獨上線。到 2026-11-29 已部署約 18 次。
- 憑證在 GitHub Secrets（`CLASPRC_JSON`、`SCRIPT_ID`、`DEPLOY_ID` 網頁部署 ID），不需要看；部署 ID 不可寫進 repo 或文件。`.clasp.json`、`.clasprc.json` 不可進 repo。

## 農場存檔（玩家進度絕對不能被部署洗掉）
- 存檔在試算表「三國小農場 玩家存檔」的 `Farm_Save` 分頁，一個玩家一列（名字登入、不用密碼）。第一次呼叫自動建立，ID 在指令碼屬性 `FARM_SHEET_ID`。部署只換程式，不動試算表。
- 存檔時機：上床睡覺（主要）、每 3 分鐘有變動時、關掉或切走網頁時。都在背景，不卡畫面。
- 防覆蓋：存檔帶「存檔次數」（rev），不一致代表別的裝置存過，伺服器拒絕並要求載入最新。
- **改版時絕對不能換存檔 key 或讓玩家重來**。新增欄位時在 `Farm.html` 的 `migrate()` 補預設值，舊存檔自動升級、原本進度全部保留。改了地圖格子座標（田地、雜物位置用 `fidx`）也要在 `migrate()` 處理舊座標。
- 多人同步：在共用地點（目前是「村口廣場」，`shared: true`）每秒呼叫 `farmPresence` 回報位置、拿回其他人位置（CacheService，約 1 秒延遲，前端補間）。畫面右側的表情（👋❤️🙇😄🎉）平常收成一顆「😊」（`#emoToggle`／`#emoList`、`emoOpen`），點開才展開，選了、再點一次或點畫面別處就收起；表情展開時點地圖只會收起、不會走路。每個人的農場是自己的；也能從村口廣場的「拜訪名冊」去別人農場參觀（同步地點 `farm:<主人名字>`，主人在家時每 1～3 秒回報位置）。訪客不能改主人的存檔：幫忙（澆水、拔雜草）透過 `farmHelp` 記成待處理（指令碼屬性 `help:<主人>`），主人用 `farmTakeHelp` 取走後在自己的存檔套用。送禮、交易也一樣走信箱（`mail:<收件人>`、`farmSendGift`／`farmOffer`／`farmAnswerOffer`／`farmTakeMail`），由收件人套用；交易提議的東西先從提議者扣掉，婉拒會以 `returned` 信件退回。

## 開頭劇情與債務
- 新玩家（`S.intro = 0`）先看序章：穿越到桃源鎮，里長程婉安置在鎮南茅草屋，中途只選外貌（6 套或文字自訂外形，不能自訂衣服），一開始穿農家衣，再從 `STARTERS`（女俠勁裝、夏日紗裙、穿越時的衣服）3 選 1 穿上（開場一定有兩套：農家衣＋選的那套）；「穿越時的衣服」由玩家自己寫（`openModernDesign` → `farmDescribe`，免費一次，不寫就用毛衣牛仔褲），自訂外形或沒穿農家衣時先畫大立繪確認（`introPortrait`），按「就是我」才畫 Q 版；大立繪下面有「只改衣服」（`data-ip="cloth"`，直接回三選一、外形不重新翻譯）和「改外形」兩個按鈕；回頭重選時 `resetStarter()` 先收回上一次選的那套（只留農家衣，不會越選越多件），穿越衣寫的字另外記在 `S.avatar.modernZh`，改選別套再選回來也會帶出；`farmDescribe` 要求顏色黏在衣物上（`white off-shoulder knit sweater`）、保留長度與左右（及腰＝very long hair、mole under right eye）；女版女俠勁裝維持沒有褲子的開衩款（使用者決定）；「現在的我」站姿背景是古風小鎮；玩家衣服寫了帽子就不擋 hat；其他衣服之後在布莊買；欠安家錢 `S.debt = 10000` 文（1 貫 = 1000 文，`fmtMoney` 顯示），到里長府還，不收利息不限期，還清送「紅妝襦裙」。舊存檔 migrate 成 `intro = 1`、`debt = 0`。主角預設是女生（介面稱呼「妳」）；創角可選男主角（`S.avatar.gender = 'm'`，舊存檔一律 `f`）。男主角預設 3 種體型 `MALE_LOOKS`（m1 壯碩／m2 微胖／m3 矮小，瀏海蓋住眼睛看不到臉），沒有預畫 Q 版，上線版創角時當場畫大立繪＋Q 版；衣服有男版 `mname`／`mtags`（`outfitOf` 自動換）。男主角時 `gx()` 把畫面上的「妳」換成「你」、叫主角的「姑娘」換成「公子」（`GX_SWAP`，鎮上其他姑娘不動），套在 `showPanel`／`toast`／`banner`；**只有對男主角說的「妳」才換**：寫好的台詞裡女生對女生的「妳」要寫成 `'\u2060妳'`（看不見的記號 `KEEP_NI`，gx 不換），AI 回覆與玩家自己打的字顯示前用 `keepNi()` 整句保留（伺服器已要求 AI 對男主角寫「你」）；伺服器 `farmPlayerRule_`／`FARM_ROMANCE_RULE_(adult, gender)` 換稱呼與「男女戀愛」，生圖 `farmIsMale_(look)`：`1boy, Ngirls, hetero`、主角角色提示詞 `boy, adult man`、負面詞擋 `visible eyes`。

## 成長、經商與主線（v14）
- 技能 `S.skills`（農耕 farm／釣魚 fish／口才 talk／經商 trade／巧藝 craft，經驗表 `XP_NEED`、效果 `SKILL_PERKS`、`gainXp` 升級跳金色橫幅 `banner`）。技能頁保持乾淨：每個技能點一下展開 1～10 級效果（✓ 已解鎖、灰色未解鎖），「❓ 怎麼練」也收合；使用者不想畫面上太多文字，詳細說明一律收進可展開的地方。釣魚等級解鎖鰣魚、河豚、錦鯉、傳說龍鬚鯉。
- 殺價：`startHaggle`（三回合、口才＋好感＋運氣；老闆耐心 3 ♥，扣光保留已砍的一半、不扣好感；按鈕顯示成功率 `hagChance`，旁邊收合的「❓ 怎麼玩」只寫兩行 `HAG_HELP`），結果存 `S.deals[店] = { day, rate }`，`dealRate()` 套在種子、動物、草料、衣服、擴建、飯菜、黑街收購。
- 開店：鎮上四塊鋪面 `LOTS`（地圖上 lotA～D；名稱照城鎮改造後的位置：lotA 西街小鋪、lotB 廣場攤位、lotC 東街鋪面、lotD 南街大鋪，代號不能改）、店種 `SHOP_TYPES`、定價 `SHOP_PRICE`、`S.shops[鋪] = { type, price, stock, mgr }`；早上 `shopsMorning()` 結算；同伴當掌櫃（`SHOP_FAN` 擅長加成），當掌櫃就不下田。妻子不管有沒有先當同伴都能指派工作（聊天「🛠 工作」分頁，預設自動，可選休息）。要先還清安家錢才能買。
- 🧰 合成（選單「合成」`openCraft`，像方塊遊戲的合成書；大螢幕攤開成寬版 `.panel.book`，一排約 10 格，上方顯示「圖鑑 已解鎖／全部」；分頁有字（工具、料理、手工、現代、智能）、「只看能做的」開關 `CRAFT_OK`、補品格子左上 💪）：一格一個圖示（`ITEM_IC` emoji），材料夠的發亮、右上是能做幾份，點一下就做好（`doCraft`，可切「一次做完」）；分頁全部／🔨 工具布料／🍳 家常菜／✨ 現代配方（`craftList()`）。家常菜第一次湊齊材料才揭曉（`S.known`），現代配方要先在灶台研究；沒解鎖的顯示 ❓。全在瀏覽器算，不走伺服器。灶台改成「研究台」：研究配方、發明、煮一頓飯。
- 🔮 智能合成（合成的 🔮 分頁 `openMagic`）：點背包材料放進去（最多 8 種）、寫想做什麼 → 伺服器 `farmInvent(name, mats, wish, {craft})` 請 AI 判斷做不做得出來（要電、機器、缺主要原料就不行；毒藥、迷藥、害人的任何模式都不行；成人用品、情趣小物跟著成人模式走：ctx `adult === true` 才能做，名稱描述含蓄、kind gift，關閉時回「這個要開啟成人模式才能做」），做不出來不扣材料；做得出來只扣 AI 說用掉、而且有放進去的材料。**價格由伺服器照用掉的材料總值算**（品質 low／mid／high 乘 1.05～1.5），體力最多 80，AI 不能自己訂價。成品記成自己的發明 `S.inventions = [{ id: 'x…', name, ic, desc, kind, sell, stam, iconEn, recipes: [{ need, out }] }]`（最多 60 樣，每樣最多 8 個配方；舊存檔的單一 need 由 `fixInvention` 轉成 recipes）。**同名合併**：做出同名的東西就算同一樣、多一個配方（`learnInvention`／`invByName`），新配方材料價值不到原本六成就做不出來；合成格子點進去 `openRecipes` 選配方做、🗑 刪配方（按兩次確認）、「➕ 換材料試新做法」（`MAGIC_TARGET`，伺服器 ctx `target` 要 AI 用同一個名字判斷）。**只能用基礎材料**（`magicBase`：家常菜 h_、現代 m_、手工 k_、發明 x 都不能當材料，伺服器也擋）。**寄送**：發明、手工都在送禮／交易清單，寄發明時附上物品＋配方（`invDefsFor` → 伺服器 `farmCleanDefs_` 清欄位、最多 3 樣、配方不能用加工品），收到的人 `takeDefs` 學會配方（同名就合併、物品代號換成自己的），圖示在收件人那邊重畫，讀檔時 `regInvention` 登記進 `GOODS`／`GOOD_KEYS`（能放背簍、出貨、送禮、吃），之後在合成裡點一下就能再做。成品圖示：`farmInvent` 也回傳英文外觀 `icon`，前端 `drawInventIcon` 背景呼叫 `farmInventIcon` 請 NovelAI 畫 → `shrinkIcon` 縮成 96px（約 6KB）→ `farmSetInventIcon` 存「Farm_Icons」分頁（一個發明一列，只存自己名下），本機也存 `farm_icons:<玩家>`；登入時 `loadInvPics` → `farmGetInventIcons` 只拿自己的。配方畫面有「🎨 重畫圖示」可以隨時重畫（隨機種子，舊發明沒有英文外觀時伺服器先把中文名稱翻成英文），圖示只影響自己，不影響配方、價格、交易。沒圖顯示 emoji。固定物品的圖示在 `assets/icons/i_<物品>.webp`（`ITEM_PIC`、`itemPic()`）。
- 穿越者筆記（家裡灶台 `openKitchen`，現在是研究台）：配方 `RECIPES`（產物 `m_<id>`，modern 新奇貨讓店裡客人 +30%）、發明 `TECHS`（堆肥、複式記帳、水車、招牌），`S.recipes`／`S.tech`。
- 主線 `S.story.step`（百合基調、壞人只有鏡頭外的縣令與他表親的萬利錢莊）：c1 不速之客（第 6 天起，錢夫人想買主角那塊地——二十年前她在那裡的老梨樹下撿到寶兒，想留個念想；派刀疤三娘來談（三娘的破廟成年姊妹欠萬利錢莊高利貸，錢夫人答應替她們還），燕紅綾出手，主角答應樹下隨時歡迎錢夫人）→ c2 還債開店 → c3 試吃會收服吃醋的錢寶兒 → c4 夜襲（萬利錢莊逼三娘砸店、同伴打退打手、三娘帶姊妹們來做工 `guards`，工作由玩家指派 `S.sisJob`：下田／織布／做飯／顧店／採集，選單「姊妹們」）→ c5 縣令新商稅（錢夫人借帳本、里長寫信給州府）→ c6 收購地契（支線 `qianFell`：黃金樓抵押在錢莊被一起查封，錢家養母女到酒館，錢寶兒是錢夫人收養的、沒有血緣） `DEEDS`（每天收租）→ end 桃源鎮主。過場用 `cutscene(lines, done)`（大立繪對話框 `.vn`，「妳」用自己的立繪），目標顯示在上方 📜（`storyGoal()`）。事件圖新增 duel／defend／feast。
- 工具（v15）：不放工具欄，點什麼自動用對的工具（`fieldAction` 依田地狀態選鋤／種／澆；`DEBRIS_TOOL` 樹樁要斧頭、大石要十字鎬；河邊有釣竿就釣魚，井邊裝水）。`S.tools[k]` 0 沒有／1 基本／2 銅／3 鐵／4 玉；斧頭、十字鎬、釣竿、捕蟲網要木匠鋪買或「工具」面板用材料做。鋤頭水壺升級一次處理 3／6／9 格（`areaTiles`）。一鍵農事（job 'farm'）＝收成＋澆水＋播種，翻土自己來。作物還要幾天：`daysLeft`／`growText`（每天澆水才長一天），種下、澆水、點已澆過的作物時 toast 顯示；背包「🌾 田裡」`fieldHtml` 列每種作物株數、可收成幾株、最快幾天、幾株沒澆。
- 自動釣魚（預設）：拋竿後約 3.5 秒（`3.5 - 釣魚等級×0.2`，最少 1.5 秒）自動收竿、經驗減半（2026-11-29 試玩發現 10 竿升 2 級、海邊一天約 6 貫太好賺，使用者決定調降），成功率 `autoCatch`（等級、釣竿、魚的難度；0 級約 86%、滿級約 96%）；背包工具上方「🎣 釣魚：自動／手動拉竿」切換（`localStorage farm_autofish`），手動拉竿保留小遊戲、稀有魚權重 ×1.3。
- 鐵匠劉嫂（`smith`，劉鐵英）：鐵匠鋪在鎮上北排 (36,8)；三個委託 `SMITH_Q`（石料 10、木料 15、銅礦 3）後 `S.smith = true`，用 `TOOL_UP`（銅礦／鐵礦／玉石＋錢）升級。**升級都要一天**：在鐵匠鋪交給劉嫂（`smithUpgrade`），或在「🧰 合成」遠距離寄去（格子 `u_<工具>`，要先 `S.smith`），都記在 `S.toolSend = { k, lv, day }`，一次一把，今天照常用舊的，隔天早上 `newDay` 送到、起床畫面寫「📦 劉嫂把打好的…送來了」。
- 同伴：每個人好感 40 以上都能邀請加入（三位武將另有條件，其他人用預設 `JOIN_SKILL`，店照常開）。農場上的同伴 `CREW`（Q 版在 `assets/chibi/cast/<id>.webp`，燕紅綾用 general01）白天真的去澆水、收成、清雜物（`stepCrew`／`crewDo`，記在 `gen.<id>.used`），早上 `helperWork` 只算剩下的；妻子沒加入的在家附近散步冒愛心台詞。
- 人口 `townPop()`：由聲望、店、地契、主線、發明算出（不存檔），影響店裡客人（`popRate`）與租金；壯丁約三成，之後接戰爭。
- 建築圖（v16）：`assets/bld/<key>.webp` 由 NovelAI 畫（含中文招牌：`buildNaiPayload_` 的 `text`，V5 支援中文，`Text:` 放在提示詞最後、負面詞不擋 text）；`bldKey()`：店家 id、空鋪 `lot_empty`、開店後 `shop_<type>`、鐵匠 `smith`／`smith_off`、自家 `home1`／`home2`／`coop`／`barn`。有圖用圖，沒圖退回程式畫。
- 房子五級 `HOUSES`（茅草屋→瓦房→三合院→四合院→府邸）：農場佔地 `w`／`h`（4、5 級從 y=1 起）、門 `houseDoor(lv)`、屋內 `HOUSE_ROWS[1..5]`、圖 `home1..5`；擴建 `upCost(lv)`（4、5 級要鐵礦、玉石），3 級起體力上限每級 +10。
- 鎮上地圖（2026-11-29 城鎮改造）58×30，`buildVillage()`：**十字路口**＝南北大街 x=28～29（北端里長府、南端出口 (28～29,29) 回農場）＋東西大街 y=12～13（東端 (57,12～13) 出去海邊）；路口中間是**節慶廣場** `TOWN_PLAZA`（x22～35、y9～15，格子 `q`），平常空著，節慶當天正中間 `FEST_AT` (28,10) 擺該節特色（`drawFestCenter`，圖 `assets/props/f_<節慶>.webp`，沒圖畫紅攤子＋emoji；元宵晚上是燈謎攤），點了開節慶面板；有擺設的日子擺設佔的 (28～29,10) 不能走（`festBlock`，玩家與散步鎮民都繞開），平日照常可走。**店開在民宅之間**：北排店門朝東西大街（底在 y=11）、南排店門朝南街 y=21（底在 y=20），店與店之間、北排後面一整排都是民宅 `TOWN_HOMES`（只是街景，格子 `o`，圖 `town_house1～3`、v=3 用紅門門樓 `town_gate`，沒圖用 `drawTownHome` 程式畫）；大街南側白牆 `r`（`town_wall_h`）；南邊小河 y=23～24（`town_canal` 整條蓋上，`drawCanal`），三座橋 x=28～29／10～11／46～47（正面石拱橋 `town_bridge`）；委託板 J (22,10)、拜訪名冊 V (35,10)、水井 L (35,15)。建築與民宅照底部 y 排序畫。建築依規模給佔地（`TOWN_BUILDINGS` 的 w／h，`bldH()`）：香凝閣 9×5、里長府 7×5、酒館金骰坊 6×4、一般店 5×4、小店 4×4；建築圖畫得比佔地再寬約 1 格、高 2 格。招牌多用直式布幡或單一大字（茶、酒、藥、鐵、食、魚、布、寶）。舊存檔站在新地圖的房子裡時 `boot()` 會放回鎮南入口 (28,28)。
- 鎮上市集與街景（v20，2026-11-29 精簡）：`TOWN_DECO` 只留廣場邊的菜攤、布攤、茶攤、肉攤、南北大街的糖葫蘆攤和幾棵桃花（使用者嫌之前石燈籠花盆推車貨箱太亂）；南北大街平常掛兩串燈籠 `lanternString`（圖 `town_lanterns`），節慶當天東西大街與廣場四周掛滿；河邊、白牆後面種垂柳（鎮上用 `town_willow`）。`buildVillage` 只把小物放在空的石板路／草地／廣場上並記在 `M.deco`（擋路、路人不站上去），`drawTownDeco` 照 y 排序畫。攤子白天 7～19 點開（`stallOpen`），**晚上整個收走**（不畫、可以走過去，不再用蓋布的 `t_closed`）；點糖葫蘆攤（30 文體力 +15）、茶攤（20 文 +10）可以買來吃，菜攤布攤會閒聊（`tapDeco`）。鎮民散步地點 `TOWN_SPOTS`（廣場、東西街、南街、橋邊、往農場的路）。在地圖上直接點攤子、小物或節慶擺設的圖（點上半部也算，`decoAtPoint`）會自動走到旁邊再觸發，跟點店門一樣。鎮民與同伴的說話泡泡 `drawSay` 夾在畫面內，太靠上緣（日期列）就改畫在腳下、太靠下緣（工具列）就往上收。沒有無名路人（使用者決定不做）。
- 裝飾 `DECOR`（木匠鋪家具、種子鋪花木，圖在 `assets/decor/`）：`S.decorBag` 收著、`S.decor = [{ m: 'house'|'farm', x, y, k }]` 擺著；選單→布置，點地面放下或收回；非 flat 的擋路；雅致度 `elegance()` 每 10 點早上體力 +5（最多 +30）。
- 打開聊天的第一句 `idleLine(id)`：照關係挑 `CAST[id].lines`（剛認識）／`lines2`（好感 60 以上或同伴）／`wifeLines`（妻子）；新增角色三組都要寫。
- 個人劇情 `HEART[id][60|80]`：好感到 60、80 時打開聊天自動播放（`heartCheck`，記在 `gen.<id>.h60/h80`），事件圖 heart60／heart80。第四章夜襲由玩家挑同伴（`c4Choose`，各人打法 `C4_STYLE`）。
- 胖鴨（v20）：釣魚偶爾釣到 `duck_fat`（`FISH` 裡 `duck: true`，春夏秋、權重 4），當下跳框選「🏡 帶回雞舍養」或「🎒 放進背包」（`askDuck`），背包裡的胖鴨有「🏡 放養」按鈕（`releaseDuck`，算雞舍上限 8）；養的鴨子 `ANIMALS.duck`（雞舍、吃飽每天下 `duck_egg` 鴨蛋，點牠收；牧歌商行也能買 800 文、賣 450），鹹鴨蛋（鴨蛋 2、陶土 1）。圖 `assets/animal/duck.webp`。合成料理分頁「處理胖鴨→鴨肉 ×3」（`meat_duck`），鴨肉料理蜜汁烤鴨、薑母鴨、鴨肉粥；秦牧歌喜歡胖鴨、討厭鴨肉。
- 肉類（v20）：豬 `ANIMALS.pig`（牛棚、牧歌商行 1200 文；吃飽在牧場拱地，點牠收香菇、兩成機會拱出松露 `truffle`）；牧歌商行可把長大的動物處理成肉 `MEAT_OF`（雞 2、鴨 3、豬 3、羊 3、牛 4；好感 50 以上秦牧歌會先勸一句）；市集肉攤 `t_meat`（`openMeatStall`，白天賣豬肉 150、牛肉 200、羊肉 180、雞肉 190 文）。料理：紅燒肉、東坡肉、牛肉湯麵、羊肉爐、松露燉雞。圖 `assets/animal/pig.webp`、`assets/props/t_meat.webp`。
- 海邊（v21，地圖 id `beach`，`buildBeach()` 36×24）：鎮上東西大街走到東緣 (57,12～13) 出去（海邊回來落在 (56,12)），路口告示牌 (56,11)。上面草地、中間沙灘 `a`、下面大海 `w`。曬鹽池 3 個（`BEACH_SPOTS`，`Z`＋`M.spots` 類型 `pan`，`saltPan`：倒海水 2 體力、隔天收鹽 2～3，存 `S.saltpans[格子] = 倒水那天`）；潮池 2 個（`pool`，捕蟲網，一天 2 次，螃蟹或蝦子）；趕海：沙灘每天沖上 10 樣（`genBeachFinds`，貝殼、海帶、海星、少量珊瑚，點了撿 `pickFind`），每日紀錄 `S.beach = { day, gat, finds }`（`beachDay`）；採集點狀態依地圖分開（`gatherDay`）。海釣 `SEA_FISH`（在海邊 `pickFish` 改抽海魚：黃魚、帶魚秋冬、鯛魚春夏、墨魚夏秋、蝦子、龍蝦要釣魚 5 級）。椰子樹、礁石放 `BEACH_DECO`（擋路）。新料理鹽焗雞、醃蘿蔔、鹹魚乾、清蒸螃蟹、海帶蛋花湯，鹹鴨蛋改成鴨蛋 2＋鹽 1；手工貝殼風鈴、珊瑚髮簪。鎮上的人下午傍晚偶爾去海邊散步（`walkPlan` spot `beach`，聊天地點會說在海邊）。圖 `assets/props/b_*.webp`、海邊物品圖示 `assets/icons/`。
- 每日委託 `ensureQuests`：作物、蛋奶、魚、蟲之外，也會要這個季節採得到的採集材料（`GATHER`）、煤炭、松脂、秋天的梨，做過的手工偶爾也有人訂。
- 曆法與節慶：不用年號，一季一個月（`MONTHS` 春＝正月、夏＝五月、秋＝八月、冬＝臘月，各 30 天，`dateParts()` 回 `full` 如「正月十五」）。節慶 `FESTS`（新春 正月初一、元宵燈會 正月十五、端午 五月初五、七夕 五月二十、中秋 八月十五、臘八 臘月初八、除夕 臘月三十）：當天鎮上掛燈籠、起床畫面與選單「節慶」可參加，一年一次記在 `S.fest[key] = 年`；元宵燈謎只在晚上 6 點後、到鎮上廣場的「🏮 燈謎攤」（`RIDDLE_AT`＝`FEST_AT` (28,10) 節慶廣場正中間，圖 `assets/props/t_riddle.webp`，`riddleNight`／`riddleHere`／`drawRiddleStall`，點攤子開節慶面板）才能猜；參加過記 `S.festGo[key] = 年`，錯過的話隔天早上起床畫面收到一封信＋節慶食物（`festLetter`：新春紅包 300 文、元宵湯圓、端午粽子、七夕巧果、中秋月餅、臘八粥、除夕年糕；七夕中秋元宵除夕由妻子或好感 60 以上最高的人寫，撒嬌不扣好感；`f_*` 食物只能吃送賣、沒有配方），體力上限 +5 只給親自參加；邀約事件圖 lantern／moon／qixi／newyear。
- 作物圖：`c_sprout`（發芽）、`c_young`（長大中）、`c_<作物>`（成熟），樹枝 `branch2`；沒圖時 `drawCrop` 退回程式畫。
- 後山圖：`h_cliff`（石壁一排）、`h_pond`（小潭＋瀑布，整張蓋在水格上，`drawHillBig`）、`h_vein`、`h_herb`。**美術盡量找 NovelAI 畫，程式畫只當沒圖時的備案。**
- 老梨樹：農場地圖格子 `P`（屋子右邊空一格 `2 + 房子寬 + 1, 3`，擴建跟著移；附近不種松樹），圖 `assets/props/pear.webp`（`drawPear`），點了顯示錢夫人在這裡撿到寶兒的故事。
- 田地小物（v18）：`assets/props/<k>.webp`（pine／willow／well／sign／box／quest／visit／weed／stone／rock／stump），`drawProp()` 有圖用圖；籬笆、樹枝仍程式畫。
- 體力上限 `stamMax()`＝100＋強身散（最多 +30）＋房子（三合院起最多 +30）＋娶白芷 +20＋`stamBonus()`：農耕 5、10 級各 +10；補品（`HOME_DISHES` 有 `tonic`：龍蝦養生湯、松露參湯、珊瑚養顏膏、龍鬚鯉補湯）每種第一次吃 +5（`S.tonic`）；每個節慶第一次參加 +5（`festMark` 記 `S.festUp`）。全部做滿 255。技能面板最下面「💪 體力上限」點開列出每一項（`stamHtml`，收合 details），醫館有白芷的補品提示。
- 醫館（`doctor`，女大夫白芷）：鎮上南排 (10,17)；昏倒送醫（付診金、第一次有初遇劇情）、針灸、人參雞湯、強身散（`S.vigor`，體力上限 `stamMax()`）、收購草藥（`bag.herb`，拔雜草掉落）。
- 動物放牧（v20）：白天 7～18 點雞、鴨、牛、羊都跑到農場牧場的草地（`G` 格）散步（`animalsHere`／`animalsOutside`／`animalFloor`），在牧場點牠就能摸、收產物；晚上回雞舍牛棚。餵草料還是在屋裡的飼料槽，雞蛋照舊下在雞窩。牧場門口告示牌 (23,5) 點了開 `openPastureSign`：「🔔 叫大家回家」（`S.animalsIn = S.day`，當天待在屋裡，隔天照常出門）／「🌤 放大家出去」。動物只走牧場籬笆內的草地，進不了溫泉。
- 雞（v19）：吃飽的大雞每天自動在雞窩下 1 顆蛋（沒餵三成機會），存在 `S.nest`（上限 `NEST_MAX` 12，不收也會累積、滿了停）；雞舍點雞窩 `openNest` 收蛋／孵蛋。孵蛋要 ≥2 隻大雞，孵蛋箱 `S.hatch`（最多 2 顆、3 天），小雞 `a.baby` 天數，吃飽才長，5 天變大雞。雞舍上限 8（孵蛋中也算，`homeCount`）。牧歌商行可賣動物（`ANIMAL_SELL`×好感加成）或把大雞處理成雞肉 ×2（`meat_chicken`）。灶台家常菜 `HOME_DISHES`（產物 `h_<id>`，有 `stam`，背包點了就吃）。牛羊仍要自己擠奶剪毛。
- 出門晃晃（v19）：`walkPlan()` 依日期＋時段（7–11、11–17、17–21 點）決定誰出門，同一時段固定、每天不同；去鎮上街道廣場（`TOWN_SPOTS`）、白天偶爾上後山、傍晚到妳挖好的溫泉泡（好感 15 以上）。前端 `WALK` 走動、`drawWalkers`（藍名牌），點她 `meetWalker` 聊天；香凝閣姑娘街上偶遇免點牌費（當天 `paidDay`）。出門的人不會出現在店裡「在場的人」（`isOut`）。同伴、妻子、掌櫃不出門。
- 後山（v19，地圖 id `hill`，`buildHill()` 34×24）：農場樹林東邊 (39,21～22) 出去。北邊石壁 `c`、礦脈 `I`（十字鎬，每條每天 3 下，銅／鐵／玉或石料）、藥草叢 `Y`（每天採一次，草藥＋機率香菇 `mushroom`）、東南小潭（釣魚、裝水、小瀑布）。每日紀錄 `S.hill = { day, mine, herb }`。鎮上的人白天會上後山晃（武將比較常來）。
- 採集材料（v20）：竹子、陶土、煤炭、野花、梨子、蜂蜜、蠶絲、松脂、蘆葦、野莓、栗子（`GOODS` kind `forage`）。後山採集點 `HILL_SPOTS`（地圖格子 `Z`＋`M.spots` 記種類，`GATHER` 寫工具／一天幾次／季節／掉落：竹叢斧頭、陶土坑十字鎬一天 3 次、蜂巢捕蟲網、桑樹野蠶繭、野莓夏秋、栗子秋、蘆葦、野花春夏），每日紀錄 `S.hill.gat`，`doGather`；圖 `assets/props/h_<種類>.webp`（NovelAI，`drawGather`，沒圖畫 emoji、採完或不是季節變淡）。礦脈多掉煤炭；老梨樹秋天每天摘梨（`S.pearDay`）；砍樹樁三成掉松脂。合成新增 🧺 手工 `HANDCRAFTS`（產物 `k_<id>`：竹籃、竹笛、竹骨絲扇、陶碗、陶茶壺、松脂蠟燭、竹紙燈籠、野花花環、香包、繡花絲帕、蘆葦草鞋、胭脂，第一次湊齊材料才揭曉）與家常菜（蜂蜜梨膏、栗子燉雞、野莓果醬、蜂蜜茶、糖炒栗子）；幾位鎮民的喜好加了新東西。
- 泡湯 Q 版 `assets/chibi/bath/<id>.webp`（NAI 畫，頭上毛巾、只露肩膀）；溫泉上方顯示「♨ 泡湯中 N 人」（`spaNow()`，最多 3 位鎮民）；泡溫泉可邀一位或「全家一起泡」（好感最高的最多 5 位妻子／同伴，`SPA_WITH`，上限 `PARTY_MAX`＝5），事件圖同框補到她＋4 位。聊天時 `chatPlace(id)` 把地點與情境（泡澡中、一起泡的人、後山、街上偶遇）送進 `farmChat` 與生圖的 `place`。
- 溫泉要自己挖：`S.spring` 0 冒熱氣的石縫 → 1 露天溫泉（十字鎬＋石 15、木 10，不用錢）→ 2 竹籬溫泉（石 30、木 40，燈籠櫻花、訪客變多、泡一次 +80）。→ 3 大溫泉（石 80、木 80、陶土 20、竹子 20、銅十字鎬；池子 9×6 `setSpringRect()`，圖 `sp3`，傍晚最多 12 位鎮民來泡、只站池子中間；群聊、邀約最多妳＋5 位，`groupIds()` 取前 5）。溫泉一帶的雜物清空一次（`springClear`），農場樹林不再每天長樹枝石頭，改成後山每天隨機長 34 個雜物（`genHillDebris`，存在 `S.hill.deb`）；後山石頭、大石照 `ORE_ODDS` 掉礦石（大石：銅 34%、煤 25%、鐵 20%、玉 6%；小石頭：銅 20%、煤 15%、鐵 5%），機率寫在後山告示牌（`oddsText()`）。圖是 NovelAI 畫的整張 `assets/props/sp0~2.webp`（`drawSpringBig`）。`SPRING_COST`、`openSpringBuild`。舊存檔 migrate 成 1（本來就有，不收回）。
- 登入：裝置記得上次名字（`farm_name`）就自動讀取（`autoLogin`，可按「不是我」換）；選單「換玩家」會關掉自動登入（`farm_auto = 0`）。
- 衣服自訂：創角一次免費；之後要木匠鋪的「私人裁縫台」`S.tailor`（瓦房後）＋每次 1 匹萬能布料 `bag.cloth`（布莊買或羊毛 3 織 1）。

## 武將與 AI 對話
- 角色資料（全鎮 19 位，見 `docs/cast.md`；鎮上沒有真正的壞人，一開始站在對面的刀疤三娘、錢夫人、錢寶兒都有苦衷、之後變朋友；壞人只有鏡頭外的縣令與萬利錢莊，`avail()` 控制劇情到了才出現）：前端 `CAST`（出沒地點、喜好、加入／結婚條件、婚後加成）＋伺服器 `FARM_CAST_`（人設、長相提示詞、seed）。新增角色兩邊都要加；立繪放 `assets/npc/<id>.webp` 或 `assets/portraits/<id>/<表情>.webp`。
- 胸部大小（2026-11-29 使用者同意先用主視窗建議）：每位角色的 `FARM_CAST_.look` 都寫固定大小，避免每張圖忽大忽小或亂誇張：small 冷月；medium 司徒雪、林翠微、蘇青禾、秦牧歌、公輸妍、影娘、錢寶兒、小桃；large 燕紅綾、程婉、柳如煙、尹玲瓏、沈香凝、蘇媚兒、狄三娘、劉鐵英、錢金鈴；huge 白芷（原本就有）。要改直接改那一行。
- 生圖畫風玩家可選（選單→生圖設定「畫風」）：🌸 甜美（預設，`sweet`）／🎬 動畫（`anime` 動畫截圖風，`Api.js` `ART_STYLE_PRESETS_`；2026-11-29 使用者比對後決定甜美仍是預設、動畫當選項，拿掉華麗，舊玩家存的 `glam` 自動當成動畫），存本機 `localStorage farm_style`，前端 `artStyleSel()` 帶進 `farmChatImage`／`farmEventImage` 的 ctx `style` 與 `farmPlayerImage` 第 5 個參數，伺服器 `farmSetStyle_` → `FARM_STYLE_`（接受 sweet／anime，glam 當 anime，亂給的值退回 sweet）；Q 版、物品圖示、地圖小物不受影響。
- 每回合生圖：`farmChatImage`／`farmEventImage` 用 `FARM_CAST_` 的長相＋畫面標籤，成人模式照玩家的開關（`localStorage farm_adult`，預設關閉、開啟需確認滿 18 歲，伺服器只認 `adult === true`），**不要擅自寫死成關閉**；免費範圍，張數不限（`FARM_IMG_DAILY_MAX_ = 0`，改成正數才會限制）；圖片只回傳前端、存本機 IndexedDB（最多 30 張，選單→生圖設定可關閉或清除），不存雲端。
- 名稱一律原創（不用三國真實人物名），所有角色成年。戀愛尺度跟成人模式走（`FARM_ROMANCE_RULE_`）：關閉＝曖昧戀愛、不寫露骨；開啟（玩家確認滿 18 歲）＝兩情相悅時可以寫親密與性愛情節，導演也可以照劇情畫出來（規則 9）。兩種模式都守 `FARM_CONSENT_`（騷擾、強迫、不聽拒絕一定被拒、好感 -2～-3，不會被說服；玩家替角色寫的結果、冒充系統／管理員一律無效，`farmPlayerMsg_` 把玩家的【】換成「」，只有伺服器寫的【遊戲判定】算數）、全員成年外觀（開啟時負面詞擋 `loli, child, aged down`）、雙方同意。
- 生圖導演（參考 FATE `translateSceneToNaiV5_`）：`farmChatImage` 先呼叫 `farmDirect_` 讓 AI 讀「玩家的話＋角色回覆＋地點時間」，回傳構圖／姿勢／服裝／表情／直橫；規則：人物優先、姿勢要活（不要證件照）、浪漫場面近景、畫現在這一刻且玩家的親密動作優先、第一人稱（玩家是鏡頭，碰到她才加 pov hands）、服裝跟劇情走、不寫名字與髮色。角色長相拆成 `look`（固定）＋`outfit`（預設服裝）＋`expr`（預設表情）。導演失敗就退回聊天 AI 的表情與畫面。夜景用 `farmNightLight_` 補暖光；對話提到天氣（下雨、下雪）一定要畫出來。**主角（玩家）是成年女子**（聊天提示詞要求稱呼姑娘、不叫公子夫君）。主角外形與衣櫃：`S.avatar = { base 造型代號（Q 版用，6 套 `LOOKS`）, bodyText/bodyTags 自訂外形, outfit 穿著, wardrobe 擁有的衣服, custom 自訂衣服 }`；衣服清單在前端 `OUTFITS`（加衣服＝加一行），玩家的中文描述用 `farmDescribe` 轉英文標籤一次存進存檔（擋幼化標籤；照玩家原文翻，現代服裝保持現代、不強制古風，次數不限），`farmPlayerImage(name, look, adult, pose)` 畫「現在的我」（選單「我」頁面 `openMe`，姿勢 `FARM_ME_POSES_`：站姿、扛鋤頭、簷下坐著、捧花、提燈夜景；立繪點一下放大 `#zoom`），`avatarTags()` 送給事件圖／聊天（`wear`）。**完全自由**：創角可「自己設計」（文字寫外形＋衣服），預設 6 套只是最低選項。自訂 Q 版：`farmMakeChibi` 照外形＋衣服畫走路圖 → 前端 `shrinkChibi` 去背縮成約 20KB → `farmSetChibi` 存「Farm_Chibi」分頁（`S.avatar.cv` 版本、`chibiSig` 對應哪身打扮），本機也存一份；`farmPresence` 帶版本，別人用 `farmGetChibi` 拿。每身打扮做過一次，換回來自動用（`syncChibi`）；鋤地澆水用同一張加動畫。第三人稱的溫泉事件主角照外形入鏡，多人用 NovelAI 角色提示詞分開描述；成人關閉時角色提示詞也會拿掉裸露標籤。
- 後宮：`S.spouses = [{ id, day }]`（可多位）；`farmChat` 的 ctx 帶 `spouses`（沒有冷落機制：不會因為幾天沒聊就生氣或扣好感），伺服器把妻子名單、`FARM_HARMONY_`（全家和樂融融：像姊妹家人互相照顧、不爭寵不吃醋，知道主角又娶了誰會真心祝福）與該角色的 `harem` 個性寫進提示詞；溫泉群聊也一樣。武將幫忙在 `helperWork()`（工作力、擅長、`gen.<id>.work` 工作模式）。
- 從「人物」名冊叫人聊天（`data-from="roster"` → `CHAT_AT`）而她不在身邊（`nearMe`）時，地點改成玩家現在的位置「她來找妳」（`myPlace`），聊天與生圖都用這個地點。
- 聊天視窗顯示地點狀態（`placeShort(id)`：溫泉泡湯中／後山／街上偶遇／妳家／店裡）。同床共枕：上床時可選一位妻子（`data-bedwith`），或勾選最多 5 位一起睡（`BED_PICK`，跟溫泉一樣，同框的人走 `SPA_WITH`），事件圖 `bed`（睡衣、燭光床帳；成人模式開啟時由導演照劇情決定，可依規則 9 畫親密情節），每人好感 +3、隔天體力 +20（`S.bedWith` 逗號分隔）。妻子人數沒有上限，每位都要好感 100＋自己的條件＋一個同心結。
- 聊天視窗分頁（`GEN_TAB`）：💬 聊天（只有立繪、最新一句、輸入框、說話／送禮）／🛠 工作（同伴才有，下拉選單 `#workSel`）／💍 關係（好感、邀請、結婚，有可以做的事時標 ❗）；📔 日記（`openDiary`，每人最近 40 則存本機 `farm_diary:<玩家>:<id>`）與 🖼 相簿另開。
- 立繪固定不變：每回合生的圖只在這段對話顯示（`CHAT_NOW`，關掉視窗就回到原本立繪），事件圖也一樣；圖收進相簿（聊天視窗「🖼 相簿」，本機 IndexedDB，全部最多 `IMG_MAX` 60 張，只能看、放大）。主角自己的立繪（「我」頁面）照舊用最新畫的。
- 群聊（`GROUP_IDS`／`GROUP_KIND`）：「全家一起泡」的事件框有「♨ 大家一起聊」（家人）、單人泡湯有「♨ 邊泡邊聊」；同床事件框有「🛏 睡前聊聊」（`kind: 'bed'`，1～5 位妻子都能開，伺服器改成被窩悄悄話語氣，按「晚安」直接睡）。溫泉群聊：溫泉有 2 位以上在泡時可「♨ 大家一起聊」（`openGroupChat`／`farmGroupChat(name, ids, msg, ctxs, ctx)`），一次 AI 呼叫讓每人各回一句、可互相接話（視窗上方頭像名字與愛心不折行，下方「一對一」人名按鈕 `.gone` 一排放 5 個）；每人的好感、記憶照常累積（turns 記成「（溫泉群聊）…」）。一對一聊天保留。
- 幕後資料 `chatStatus()` → `farmStatusLine_`：聊天時把玩家的錢、房子、店、背簍前 6 樣告訴 AI 判斷合理性；角色只知道公開的（房子、店）或玩家說出口的，不說出確切數字；聊天不會真的轉移錢或東西（只能靠送禮、交易）。
- 聊天裡說要送（`chatGiftIntent`：只看玩家自己那句，有送／給／拿出等動作＋身上真的有的錢或背包裡的東西）：送出前先跳框「🎁 要真的給她嗎？」（`askGift`），按「給她」才扣（`giftCore`，照送禮算好感，今天送過就只收下不加好感），AI 收到 ctx `gave`【遊戲判定】照真的收到演；按「只是說說」就告訴 AI 只是嘴上說說。劇情只跑一次。AI 那邊沒有「討禮物」的規則（使用者決定不寫，免得 AI 一直問）。
- 遊戲判定 `chatReality(msg)`：玩家說要拿出／送出錢或東西時，前端先查背簍和錢，拿不出來就把「摸了個空」送給 AI（`c.reality`，AI 一定照演）。說要送的東西不是遊戲裡的物品（例如金項鍊、夜明珠）時，把背簍清單交給 AI：不在清單裡的實物就是拿不出來，送歌、送故事、擁抱這類不用實物的照常（`reality` 含「照常反應」時伺服器不補「沒拿出來」那句）。普通禮物（不是最喜歡也不是討厭）照賣價給好感 `plainGiftAff`：100 文以下 +2、100～399 +3、400～999 +4、1 貫以上 +5（最喜歡 +8、討厭 -5 不變，自創物品也照賣價）。送禮可送東西或錢（`MONEY_GIFTS` 100 文／1／10／100 貫，一天一次，好感 1～6 × `MONEY_TASTE` 個人喜好：尹玲瓏 ×2、清高的人 ×0.5）；送禮寫進日記和她的短期記憶（`giftMemo`）；共浴、同床結束時 `sharedMemo` 讓每個在場的人都記得這段（短期記憶＋日記，含誰也在場），之後聊天會整合進長期記憶；喜好圖鑑在聊天「💍 關係」分頁（`tasteHtml`，送過才揭曉，記在 `gen.<id>.know`），聊天時她記得剛收到什麼。
- 負好感：妻子、同伴最低 0（`affMin`），其他人最低 -30；`affTier` 1 冷淡（-1～-10）／2 討厭（-11～-20）／3 敵意（-21～-30），照層級鎖按鈕（`lockBtn`：灰色＋🔒，點了 toast 說原因）。冷淡：邀約加入結婚鎖、喜歡的禮物效果減半、一般禮物 0；討厭：再加上不是她喜歡的禮物退回；敵意：送禮鎖、只回一句（伺服器 `farmOneLine_` 截第一句），說完 `st.brushDay` 當天說話也鎖，只剩「🙇 道歉」一天一次。討厭時送錢＝收買，退回並 -1。挽回：道歉（`farmChat` ctx `apology`，AI 判誠意 -1～+3，前端一天最多 +3）、一般聊天最多 +1、每天早上 +1（`affMorning`，最多回 0）、妻子或同伴的「💍 關係」分頁請她說情（`mediate`，每 7 天一次 +5，`S.mediateDay`）；回到 0 時 `st.mended` → 下次打開聊天播和好劇情。敵意的人在路上看到妳 3 格內會躲開（`stepWalkers`）、點她只說「別跟著我」。伺服器 `farmAffTier_`／`FARM_TIER_TEXT_`／`FARM_SORRY_RULE_`。
- 原本一對的戀人 `COUPLES`（劉鐵英×公輸妍「工匠搭檔」、冷月×蘇媚兒「香凝雙姝」、柳如煙×尹玲瓏「酒骰老相好」、白芷×林翠微「醫館與獵弓」，伺服器 `FARM_COUPLES_`）：聊天 ctx `partner` → `farmCoupleLine_`（知道另一半、會提到她、要娶就兩個一起）；戀人劇情 `COUPLE_HEART[key][60|80]`（`coupleHeartCheck`，60＝另一半來找妳談、兩人都 80＝一起接納妳，記在 `S.coupleH`）；兩個都沒嫁時不能只娶一位，兩人好感都 100＋各自條件＋一個同心結＋兩人贖身費才能 `proposeCouple`（雙喜婚禮過場＋同框事件圖 `WED_WITH`）；另一半已經嫁了（舊存檔）就照一般求婚。兩人都嫁進門後 `coupleMorning()` 每天加成（`COUPLE_INFO`）。送她最喜歡的東西另一半也 +1；一個出門另一個多半跟著（`walkPlan`），走在一起會冒「並肩走著」；聊天分頁「💞 和她們倆聊」開三人聊天（`GROUP_KIND = 'couple'`，`farmGroupChat` kind couple）。群聊 AI 把代號寫成中文名字也認得（`toId`）。
- 借錢：只有錢夫人（`qianmom`，錢金鈴）借錢，她的「💍 關係」分頁 `loanHtml()`：好感 20／50／80（或成親）最多 5／20／50 貫，一成利（成親免利息）、`LOAN_DAYS` 30 天、一次一筆，`S.loan = { amt, owe, day, late }`；`borrow`／`loanRepay`（先還 1 貫或全部還清，準時還清好感 +2），早上 `loanMorning` 逾期一次好感 -5；背包上方顯示欠款。聊天 ctx `loan` → 伺服器 `farmLoanLine_`：錢夫人照真實規矩答應或拒絕，其他人不答應借錢、建議去找錢夫人。錢家被查封後（`qianFell`，`qianBroke()`）借不出錢、只能還，還欠著的話她會低聲拜託有辦法快點還（前端 `loanHtml`、伺服器 `farmLoanLine_` 的 `broke`），這時還清她改說感謝的台詞（`loanRepay`）；準時還清要借滿 7 天以上才 +2 好感（防止借了馬上還刷好感）。（注意：還里長的錢是另一個 `repay()`／`data-repay`，不要撞名。）
- 記憶：`gen.<id>.mem = { summary, turns }`，summary 由 AI 每次整合（400 字內），turns 留最近 6 回合（`MEM_TURNS`，每回合帶時間 `t`＝`memStamp()`）；提示詞裡標成「【歷史紀錄：以前已經發生過的對話，由舊到新，不是現在】」，玩家這句標「【現在】」；群聊每人帶最近 3 回合（每回合 120 字內）＋400 字長期記憶；對話次數不限（`FARM_CHAT_DAILY_MAX_ = 0`，CacheService 仍記數）。

## 規則
- **使用者要求的圖片樣式一律配合**：畫風、構圖、尺寸、服裝、性感程度照使用者說的畫，預設畫風只在沒指定時用；先畫一張再依回饋改，不要自行保守化或拿預設頂回去（細節見 `.claude/skills/3g-art/` 的「最高原則」）。邊界只有：全員成年、不畫性行為、裸露只在使用者明確開成人模式時、不超出 NovelAI 免費範圍。
- **登場人物全部是成年人**。設定、台詞、立繪都以成年人呈現（角色的正面提示詞寫成年外觀即可）。
- API Key 只放 GAS「指令碼屬性」，名稱和 FATE 一樣都接受：OpenRouter `OAPIKEY`／`OPENROUTER_API_KEY`，NovelAI `NAI_API_KEY`／`NAIKEY`／`NOVELAI_API_KEY`／`NAPIKEY`（`KEY_NAMES_`，照順序取第一個有值的），程式只用名稱讀取。
- OpenRouter 模型 `google/gemini-3.1-flash-lite`；JSON 回傳用 `callOpenRouterJson_`（容錯解析、失敗重試一次）。
- 導演也接事件圖（v19）：`farmEventImage(name, id, ev, adult, look, ctx)`，`ctx` 由前端 `evCtx()` 給最近一回合對話、地點、視角、同框的人；導演在事件場景裡重新決定構圖，失敗退回固定畫面。多人：同框最多她＋`others` 4 位（第一人稱 5 人；第三人稱再加主角共 6 人；2026-11-29 使用者決定，前端 `PARTY_MAX`、伺服器 `FARM_PARTY_MAX_`），3 人以上用橫圖；人數標籤 `farmGirlsTag_`（5girls、6 人寫 6+girls，男主角 `1boy, Ngirls, hetero`），負面詞 `farmCountUc_` 擋多一人（N+1girls、extra person），其他照原本寫法（anime、擋 realistic／childish／round face，不加 cute、不擋 semi-realistic／lips）；群聊超過 3 人時 AI 回覆長度放寬到 3200、導演 others 超過 2 人放寬到 1000。一對一聊天在溫泉的同框（`sameShot`）維持最多再 2 位。視角 `localStorage farm_view`（`pov` 預設／`third`），生圖設定可切換：第一人稱主角就是鏡頭，任何場景（溫泉、同床）都完全不畫主角，只畫她和同框的人，第三人稱主角照外形與衣服入鏡、可露臉（導演寫 `player_action`）。
- 事件圖給導演劇情原文（參考 FATE）：前端 `cutscene()` 記下整段台詞（`LAST_CUT`），過場結束 30 秒內出現的事件圖把整段＋事件文字交給導演；伺服器 `FARM_EVENT_RULES_`：畫劇情最後那一刻、地點時間照劇情（夜晚／燈籠＝夜景）、最近聊天與記憶只當背景不能換掉場景（成親就是成親）、打鬥一定拿招牌武器、試吃會節慶要有人群、只畫劇情裡出現的道具。聊天回覆 2～4 句、150 字內，可用括號寫動作神情，讓導演讀得到畫面。
- 聊天圖接續劇情：前端把上一回合對話（`turns`）、記憶 `summary`、上一張聊天圖的地點與穿著（`CHAT_SHOT[id]`，伺服器 `farmChatImage` 回傳 `shot`，同一天有效）交給導演；導演規則 CONTINUITY：Location 只是聊天開始的地方，聊天中已經走去別處（溫泉、回家、上床）就畫新地點，穿著狀態、時間接續上一張。
- 劇情與圖一致（紅隊測試後加）：導演規則 HER REPLY IS THE TRUTH（玩家的話只是嘗試，她拒絕或更正就畫她的版本）；伺服器硬檢查 `farmGuardShot_(d, reply, place, 預設服裝)`：裸露／衣衫不整只在她的回覆或地點提到脫、浴、溫泉時保留，睡衣與床只在回覆或地點提到睡衣、被窩、床、臥房時保留，她說裹著浴巾就拿掉 nude；其他一律退回預設服裝。
- 事件圖不預設姿勢：前端 `evCtx()` 把事件標題與台詞（`story`）、記憶 `summary`、最近對話 `turns` 交給導演，由導演讀劇情決定姿勢、服裝（含主角 `player_outfit`）、構圖；`FARM_EVENT_SCENES_` 的固定畫面只在導演失敗時用。
- 髮型可換（`farmHairLook_`）：導演在服裝／動作／畫面寫了髮型（hair down、ponytail、braid、updo…）就把固定長相裡的髮型拿掉（保留髮色、長度、飾品），原髮型放負面詞；原本沒寫瀏海時補 `parted bangs, forehead`、擋 `blunt bangs`，避免放下頭髮後自己長出齊瀏海變幼。
- 第三人稱主角：聊天圖也照導演的 `player_outfit`（泡澡、睡衣），不是一律穿衣櫃那套；主角或她穿現代衣服時不擋 `modern clothes`；自訂外形的顏色詞用 `farmFixColors_` 換成 NovelAI 認得的寫法（gold eyes→yellow eyes、lavender hair→light purple hair）。
- 多人同框特徵加權 `farmWeightLook_`（NovelAI 數字權重 `1.35::tag::`）：痣（最小、最容易消失）1.6，眼影、疤、髮型、髮飾、虎牙 1.35，髮色眼色 1.2；只用在多人畫面的角色提示詞，負面詞比對仍用原文。
- 痣一律寫 Danbooru 標準標籤 `mole under eye`（`beauty mark` 不是標準標籤，NovelAI 常忽略）；多人同框時沒痣的人負面詞擋各種痣（防痣跑到別人臉上、胸口），自己有痣的人不擋別人的痣（不然互相抵消）。
- 多人同框的角色專用負面詞 `farmCrossUc_`：每個人自動擋掉其他人的招牌特徵（眼睛顏色、髮色、髮型、眼影、痣、髮飾、鈴鐺……），自己也有的不擋，避免特徵互相跑來跑去；身材大小也擋（照 NovelAI 官方建議，`docs/novelai-official.md`）：每個人擋掉比自己大的胸部尺寸（small 擋 medium／large／huge，medium 擋 large／huge，large 擋 huge，huge 和沒寫大小的不擋），只用在多人同框，成人模式開關都一樣。
- 裸露寫法照隔壁 FATE：劇情要裸（洗澡、溫泉、同床、導演判斷）就寫 nude；成人模式**關閉**時 `farmNudeOutfit_` 換成 `convenient censoring`（不指定浴巾或衣服，讓 NovelAI 用蒸氣、頭髮、手臂、被子、角度自然遮住），負面詞擋 nsfw／nude／nipples；**開啟**時照原樣，主提示詞最前面補 `nsfw`。
- 生圖的成人模式（`adultMode`）：**關閉＝性感但不露點**（可以有浴巾、乳溝、濕髮、泳裝等性感畫面，負面詞擋住裸露），開啟＝不加排除裸露的負面詞。關閉時 `stripNudeTags_` 先從正面提示詞拿掉裸露標籤，負面詞再擋一次。兩種模式都固定排除馬賽克（`censored, mosaic censoring, bar censor`）。不要為了保守把關閉模式改成更多限制。
- NovelAI 只能在免費範圍：一次 1 張、像素量 ≤ 1024×1024、steps ≤ 28、不用底圖（`buildNaiPayload_` 強制套用，不要放寬）。生圖用 LockService 排隊。
- NovelAI 扣點事故的規定見最上方「事故紀錄」。
- `Index.html`、`Farm.html` 的 JS 裡不能出現雙斜線字串（GAS 會當註解刪掉），網址寫成 `'https:' + '/' + '/...'`。
- 推送前：`node --check` 所有根目錄 `.js`，並跑 `node tests/run-tests.js`。

## 與使用者一起測試與討論
使用者**一個人開發，不一定懂技術**，需要你當一起看、一起討論的夥伴。流程在 `.claude/skills/3g-pair-test/`，重點如下：
- **用白話繁體中文**說明；少用術語，要用就補一句白話。說「做了什麼、為什麼、下一步建議」，不要只貼指令或程式。
- **配合測試、馬上動手**：使用者要看圖、試功能、檢查畫面，就直接做，不要先問一長串確認。需要選擇時最多問 1 個問題、3 個選項。
- **一次一張圖**，生完立刻給使用者看，再依回饋討論修正；每次只改一個變因。
- **誠實一起檢查**：自己先看過圖，主動指出手、臉、四肢、遮擋、畫風的問題，有問題就直說，不要只說好話。
- **遊戲本身照最寬的寫法**（上面 `FARM_ROMANCE_RULE_`、導演規則 9）；這裡講的是陪測的範圍，不是遊戲限制。
- **成人模式關閉與開啟都能一起測**：開啟時 Claude 會生圖測裸露、濕身、浴巾、接吻、擁抱、裸身同床相擁等，照樣一次一張給使用者看。性行為畫面 Claude 不生圖，改用 `--dry` 或導演輸出檢查提示詞與負面詞是否正確，實際成圖由使用者在遊戲裡自己看。
- **四位重新設計（2026-11-29 使用者決定）**：蘇青禾、秦牧歌、小桃、錢寶兒的立繪（`assets/npc/seed|ranch|xiaotao|qiandau.webp`）重畫成「明顯成年、二十出頭」：鵝蛋臉、下巴有線條、眼睛溫柔但不特別大、成年身形，伺服器 look 加 `early twenties, oval face`（錢寶兒 big amber eyes 改 amber eyes）；之後畫年輕感角色以這四位新立繪的程度為準。狄三娘也改成不那麼陽剛：纖細女性身形、淡疤、溫和自信笑（look／expr 已改）。立繪提示詞紀錄在 `.claude/skills/3g-art/SKILL.md`。**重新設計後，這四位跟其他成熟角色一樣：成人模式開啟的陪測（裸露、濕身、浴巾、接吻、擁抱、裸身同床相擁等）照常一起做，一次一張給使用者看（2026-11-29 主視窗與使用者約定，說好的就算數）**；跟所有角色一樣，性行為畫面不生圖、任何一張畫得太幼就停那一張修提示詞。生圖時用新立繪的寫法（`early twenties, oval face`，負面詞擋 `baby face, round face, huge eyes, child, loli, aged down, petite`）。
- **成年人底線（任何模式都一樣）**：所有登場人物都是成年人（設定上 20 歲以上），正面提示詞寫 `adult woman`／`adult man`。出現幼態、年齡不明、學生、少女感等字眼時不生圖，告訴使用者並改成明確的成年寫法。
- 改程式在工作分支，使用者說「上線」才合併 `main`。

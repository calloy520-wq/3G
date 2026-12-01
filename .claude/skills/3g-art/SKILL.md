---
name: 3g-art
description: 3G 專案的 NovelAI 生圖流程：照使用者要求的任何畫風、構圖、尺寸、角色、服裝出圖（預設日系甜美），一次一張給使用者看、照回饋反覆修改。使用者要任何圖（角色、場景、事件 CG、Q 版、道具、建築、UI 素材、試畫風、改圖）時使用。
---

# 3G 生圖技能

規則只看根目錄 `CLAUDE.md`（NovelAI 不花錢、一次一張、成年、圖文相符都在那）；這裡只放做法。舊版長文已刪除，要查請看 git 歷史。
請求都由 `Api.js` 的 `buildNaiPayload_` 產生，開發時用 `tools/nai-gen.js` 送出；金鑰由代理自動帶上，不要找、不要印、不要寫進檔案。

## 預設：走遊戲流程（Alsea 2026-12-01 定案）
畫角色、聊天場景、事件 CG 時，**預設跟遊戲實際遊玩一樣**：聊天 AI（Gemini）寫她的回覆與場景小卡 → 導演 `farmDirect_` → NovelAI。不要自己手寫提示詞；Alsea 指定要手寫、或畫的是道具／建築／Q 版／UI 素材時，才用下面的 `nai-gen.js` 做法。
```
node tools/story-img.js 輸出.png <代號[,代號…]> '玩家說的話' [--mode one|couple|family|spa|bed|feast] [--adult] [--third] [--place '地點'] [--time '春天 晚上 8:00'] [--with 代號,代號]
```
- 聊天方式跟遊戲一樣六種：`one` 一對一（`farmChat`，`--with` 帶同框）、`couple` 和一對情侶一起聊（兩位，遊戲裡的情侶：smith＋carpenter、lengyue＋meier、tavern＋casino、doctor＋cuiwei）、`family` 錢金鈴＋錢寶兒母女三人聊、`spa` 溫泉共浴群聊、`bed` 睡前共床、`feast` 香凝閣家宴；後四種走 `farmGroupChat`，地點預設照遊戲。
- 直接呼叫遊戲的 `farmChat`／`farmGroupChat` 與 `farmChatImage`（同一份 `FarmServer.js`＋`Api.js`），提示詞、導演、生圖參數和線上一樣；一次＝聊天 1 次＋導演 1 次（OpenRouter）＋1 張圖（工具固定 V4.5 Full；線上預設 V5，要試 V5 加 `NAI_V5=1`）。`--dry` 只跑聊天不出圖。
- **兩個導演要確實切換**：第一人稱（預設）與第三人稱各一套指示與輸出格式（`FARM_DIRECTOR_POV_`／`FARM_DIRECTOR_THIRD_`），跟遊戲一樣只由視角決定；要第三人稱就加 `--third`，給 Alsea 的回報要寫明這張用哪個導演。主角外形預設創角造型 a，可用 `--look` 換。
- 存檔背景用預設：好感 100、已成婚、前情「已成婚一段時間，感情穩定、彼此熟悉」；要改用 `--aff`、`--single`、`--summary`、`--turns` 逐張覆寫。第三人稱主角外形用 `--look`。
- 輸出旁的 `.json` 記下回覆、小卡、提示詞，給 Alsea 看圖時一起附上她們的回覆。

## 做法
1. 使用者是美術總監：要什麼樣式就畫，預設畫風（`sweet` 日系甜美）只在沒指定時用；衝突時拿掉預設。需求模糊就挑最合理的解讀先畫，說明寫「我把 X 解讀成 Y」。
2. 中文逐項翻成標籤，一項不漏；漏了就往前挪、加權（`1.3::標籤::`）或調 `--scale`（5 預設，要求多用 6～7，別超過 8）。
3. 「這張好，只改 X」→ `--from 上一張.json` 沿用 seed 與參數。畫不好就換寫法（加權、同義標籤、seed、構圖），同一做法失敗不超過兩次。
4. 成人模式關閉＝性感不露點（不加 `--adult`）；使用者明說開才加 `--adult`，同一次不重問。
5. 圖存 scratchpad，不進 repo；定案的圖才轉 WebP 放 `assets/`。成人模式的圖不進 repo；使用者明說「放」時才上傳 Drive 私人資料夾「三國小農場_生圖」（不開分享），不自動放。
6. 透明背景素材：提示詞 `2.1::transparent background::`（V5），畫風用 `--style none`。備案：白底生圖後 `python3 tools/cutout-white.py 輸入.png 輸出.webp`。

## 工具參數速查（`tools/nai-gen.js`）

| 參數 | 用途 |
|---|---|
| `--size portrait／landscape／square／tall／wide` 或 `WxH` | 直圖 832×1216、橫圖 1216×832、方形、超長直 704×1472、超寬 1472×704；`WxH` 自訂，超過 1024×1024 像素量自動等比縮小 |
| `--style <組>` | 畫風預設組，`--list-styles` 列出全部；`--style none` 不加預設畫風 |
| `--raw` | 不加畫風、不加品質詞，提示詞原封不動 |
| `--scale 3～9` | 聽話指數，要求多、常漏東西就調到 6～7 |
| `--seed N` | 固定構圖；每張圖旁的 `.json` 會記下實際用的 seed |
| `--from x.json` | 沿用上一張全部參數，命令列再寫的會覆蓋 |
| `--chars '[...]'` | 兩人以上分開描述每個人（避免特徵互換） |
| `--text "字"` | 畫面裡要出現的字（中文可） |
| `--adult` | 成人模式開啟，只在使用者明確要求時加 |
| `--dry` | 只看最終提示詞，不花額度 |

## 生一張立繪

```bash
node tools/nai-gen.js --out <scratchpad>/name.png --size portrait \
  --uc "ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips" \
  --prompt "1girl, solo, adult woman, anime, cute, beautiful face, detailed eyes, long eyelashes, <髮色髮型>, <眼睛>, <表情>, <兵器與姿勢>, <服裝>, cowboy shot, <背景>"
```

生完用 Read 看一下（臉有沒有崩、手有沒有怪、有沒有意外裸露），再用訊息附件給使用者，並簡短說明這張的設定與觀察。

先用 `--dry` 可以只看最終提示詞與負面詞，不花任何額度。

## 給使用者看圖的格式

- 聊天圖、事件圖一律附上實際對話與檢查結論：`python3 tools/img-card.py 輸出.jpg 圖.png 標題 "妳：……" "角色：……" "（檢查）……"`（詳見 `3g-pair-test`「圖一定附上實際對話」）。

## 改了生圖相關程式之後

```bash
node --check Api.js && node tests/run-tests.js
```
`tools/` 不在 `.claspignore` 白名單內，不會被推上 GAS。

## Q 版小人（村莊忙碌動畫用）

- 提示詞：武將的 `core` 改成 `chibi, super deformed, cute` 版，加 `rolled up sleeves, <動作>, full body, simple background, transparent background`；同一 seed、scale 7、`--size square`。
- 負面詞加 `scenery, detailed background, field, grass, sky, mountains, ground, circle, frame, multiple views`，否則會畫一圈小風景。動作附帶的道具以外的東西（花盆、竹叢、石頭）也要擋，例如 `pot, bamboo, rocks`。
- NovelAI 畫不出連續動畫格，所以**每個動作一張圖，用程式做動畫**（彈跳、擺動、粒子、冒汗）。
- 存 `assets/chibi/<id>/<動作>.webp`，縮到 512px 內，每張約 40～70KB。
- 古風場景注意道具：飯糰偏日式，改用 `steamed bun`（包子）。
- 2026-11-28 第一組：general01 的 hoe／water／fish／feed／carry／rest，長相一致，可直接用。

## 鎮上居民立繪與動物（2026-11-28）
- **2026-11-29 重畫蘇青禾、秦牧歌、小桃、錢寶兒、狄三娘（待主視窗審）**：基本詞 `1girl, solo, adult woman, early twenties, beautiful face, gentle face, oval face, defined chin, 0.6::cute::, adult body, detailed eyes, long eyelashes, anime, soft lighting, <長相＋服裝＋表情＋動作>, medium breasts, cowboy shot, looking at viewer, soft warm lighting, 2.1::transparent background::`；負面詞 `ugly face, bad face, old, wrinkles, realistic, photorealistic, semi-realistic, 3d, lips, child, loli, aged down, petite, chubby cheeks, baby face, round face, huge eyes, big head, bad hands, extra fingers, multiple girls, mole, mole under eye, beauty mark, scenery, detailed background`。`0.6::cute::` 是「年輕一點點」的旋鈕（沒有＝偏成熟、寫滿 cute＝跟舊版一樣幼）。三娘不要陽剛：基本詞換 `mid twenties, feminine, soft features, mature female`、拿掉 cute，負面詞加 `muscular, abs, broad shoulders, masculine, messy hair, thick scar`。
- 居民立繪：`assets/npc/<id>.webp`（半身、透明、縮到 560×820 內）。負面詞要加 `frame, oval frame, border, flowers, floral background`，不然常畫出相框和花叢。
- **年輕感角色的基準（2026-11-29 使用者定案）**：蘇青禾、秦牧歌、小桃、錢寶兒現在的立繪（`assets/npc/seed|ranch|xiaotao|qiandau.webp`）就是「年輕感成年女性」的樣子：臉圓、眼睛大可以。**不要再建議把這四位改成熟或重畫。**之後要畫年輕感的角色就照這四位的程度，提示詞仍寫 `adult woman`、成年身形；比這四位更幼的不畫。
- 角色設定是成熟女性時，提示詞加 `mature female, tall, sharp elegant features`，負面詞加 `round face, childish, blunt bangs`；畫出來偏稚氣就重畫，登場人物一律成年。
- 動物 Q 版：`--style flat`（預設 sweet 畫風含「精細背景」會畫出花叢），提示詞 `no humans, solo, single animal, chibi, ...`，負面詞擋 `flowers, plants, bush, multiple animals, group`。存 `assets/animal/<id>.webp`。

## 交圖前自我檢查清單（2026-11-29 使用者抓到漏看後補）
每張都逐人看過再交，多人圖一個一個數：
1. 人數對不對、有沒有重複的人。
2. **裸身或半裸的人逐一數身體部位**：兩邊胸部、兩隻手臂、兩隻手（各 5 指）、兩條腿；被水、頭髮、別人擋住要說得出是被什麼擋住，說不出來就是畫壞了（例：09 溫泉柳如煙只畫了一邊胸部，我第一次沒看到）。
3. 每個人的招牌特徵在不在原主身上：髮色、髮型、髮飾、**眼睛顏色**（多人時最常跑掉）、痣、疤。
4. 臉是不是成年人、有沒有畫得太幼。
5. 指定的動作、互動（source#／target#）有沒有畫到。
有問題就照實寫，畫壞的那張重畫。

## 先查 NovelAI 標籤再寫（2026-11-29）
- 飾品、服裝、髮型先用 NovelAI 自己的標籤自動完成查有沒有現成標籤（有圖片數量的才是真標籤），有就用標籤，查不到才用句子描述：
  `curl -s -G https://image.novelai.net/ai/generate-image/suggest-tags --data-urlencode model=nai-diffusion-4-5-full --data-urlencode "prompt=<關鍵字>" -H "Authorization: Bearer dummy"`（金鑰由代理帶；Danbooru 網站在雲端環境連不上）
- 例：`tiara` 是西式小皇冠；中式小金冠用 `crown hair ornament, mini crown, gold crown, chinese hairpin`＋負面詞 `tiara`（燕紅綾實測兩個 seed 都穩）；步搖沒有專屬標籤，用 `chinese hairpin, tassel hair ornament`。
- 立繪負面詞（使用者 2026-11-29 選定）：遊戲固定的基本負面詞＋`loli, child, aged down, realistic, photorealistic, 3d`，不要再堆一長串。

## 固定角色「Alsea」（使用者本人的形象，2026-11-29 定案）
- 使用者 Alsea 要求把她的形象當固定角色，之後畫到她都照這份（成年女性）。定稿圖：`/mnt/project-files/qa/portraits-nude/20-alsea-v5-clothed.png`（當時用 V5 Full、seed 4444、scale 7、832×1216；之後重畫用 V4.5 Full）。
- 長相（固定）：`adult woman, beautiful face, fair skin, black hair, very long hair, absurdly long hair, straight hair, 1.2::gradient hair::, colored tips, purple hair tips, blue hair tips, swept bangs, sidelocks, silver hairpin, amber eyes, yellow eyes, large breasts`（黑色及腰長髮，中段開始藍紫漸層、琥珀金眼、胸部豐滿、銀髮簪）。
- 預設服裝：`chinese clothes, navy blue hanfu, white inner robe, silver embroidery, light purple sash, wide sleeves, sheer shawl`；表情 `gentle smile, closed mouth`。
- 負面詞：`hairclip, earrings, brown hair, short hair`；多人同框時她的角色負面詞擋對方的特徵（例：`white streak`），對方擋 `gradient hair, blue hair, purple hair`。
- 多人接吻（V4.5 Full，`--chars` 每人寫 `mutual#kiss`）：要看到身體時主提示詞用 `cowboy shot, standing, bodies turned toward viewer, full torso visible, navel, thighs`，負面詞 `close-up, portrait, cropped torso, head out of frame`。只畫接吻、全員成年。


## 章節結尾大圖（2026-12-01）
- 主線第一～五章與終章結尾用預先畫好的固定圖 `assets/cg/ch1～ch5.webp`、`ending.webp`（`storyPanel(..., 'cg/xx.webp')`，不即時生圖）；家宴是 `cg/feast.webp`。橫圖 1216×832 轉 WebP q80，約 100～150KB。
- V5 多人：每人一個 `--chars`＋座標，5 人一次就準。**20 人同框也可以**：1472×704、兩排各 10 人（y 0.35／0.7，x 從 0.06 每格約 0.098），每人只寫 4～6 個招牌特徵（太長會互相干擾），負面詞加 `border, letterboxed, white border, frame`；誰跟誰長得像就在該人 uc 擋對方特徵（例：尹玲瓏 uc `mask, hood`）。提示詞見 `/mnt/project-files/qa/chapter-cg/`。
- 終章定稿（Alsea 選；三娘 Q 版易畫成黑皮，她的 chars 加 `fair skin`、uc `dark skin, tan, dirty, bruise`）：Q 版 3 頭身圍圈俯視，`1.3::chibi::, super deformed, three heads tall`、`standing in a tight circle, from above, looking up at viewer, round banquet table in center`，20 人座標排在半徑約 0.32 的圓上（太大中間會空）、1024×1024。

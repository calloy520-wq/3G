---
name: 3g-art
description: 3G 專案的出圖流程（她電腦 ComfyUI 的 WAI／Anima，加上 Gemini、Google Flow、Google AI Studio）：照使用者要的畫風、構圖、角色出圖，每輪都給她看、照回饋改。使用者要任何圖（立繪、劇情大圖、Q 版、道具、建築、圖示、小動畫、試畫風）時使用。
---

# 3G 出圖技能

規則看根目錄 `CLAUDE.md`；工具細節（閘道開關、各服務額度、取圖技巧）看 `docs/工作流程.md` 的「出圖」段。**NovelAI 已經不用**（12-15 起），舊做法要查看 git 歷史。

## 用什麼畫
| 要畫的 | 用什麼 |
|---|---|
| 單人立繪、單人劇情大圖 | 她電腦 ComfyUI＋**WAI**；有 LoRA 的角色一定掛（白芷 baizhi_v4、尹玲瓏 linglong、司徒雪 situxue） |
| 多人同框大圖 | ComfyUI＋**Anima**（WAI 多人會歪）；盡量調得貼近 WAI 畫風。左右兩人可用 ConditioningSetArea 分區，基底加 `anime coloring, bright vivid colors` |
| Q 版小人物姿勢 | ComfyUI＋WAI＋IPAdapter（參考圖＝該套 walk.webp 貼白底，style transfer 0.5） |
| 建築、場景小圖、家具、圖鑑圖示 | Gemini 網頁版／Google AI Studio（Nano Banana 3）／Google Flow，都在她電腦 Claude 內建瀏覽器（已登入），不扣錢 |
| 劇情大圖小動畫 | Google Flow 影片（開始＋結束影格同一張＝無縫循環） |

- 她電腦 ComfyUI：直接畫，不用湊批。閘道網址與 token 不寫進檔案；ComfyUI 沒開就遠端叫閘道開，訓練中（busy）不要硬開。
- 雲端 RunPod 會花錢：每次開之前都要她點頭。
- 透明圖：Gemini／Flow／AI Studio 提示寫 `real transparent background (alpha channel PNG)` 直接出真透明；白底圖才用 rembg 或 flood-fill 去背。

## 做法
1. 她是美術總監：要什麼樣式就畫；需求模糊就挑最合理的解讀先畫，說明「我把 X 解讀成 Y」。
2. 角色長相一律照人設正本（專案檔 `3g/立繪/角色提示詞整理.md`），不要從舊程式或 git 歷史抄。身材照人設，不自己加 adult／mature 之類的詞；防幼態只用負面詞 `child, loli, childlike`。
3. **每一輪都給她看，失敗的也要**；改提示前先讓她看過，不要悶頭重畫。每張的提示、種子、參數都存 json，「這張好，只改 X」就沿用種子只改一項。
4. 劇情大圖不畫主角、不畫角色配件（髮飾、項圈…），只留手上有用途的（扇子、琵琶、劍）。角色描寫不要疤痕、不要繭。
5. 圖先放工作區，定案才轉 webp（quality 82）放 `assets/`；全女版專屬圖放 `assets/f/` 並登記 `game/src/data/art.ts` 的 F_ART。
6. 成人範圍的圖照專案指示，只限內部，不進 repo、不進遊戲。

## 年輕感角色
- **年輕感角色的基準（2026-11-29 使用者定案）**：蘇青禾、秦牧歌、小桃、錢寶兒現在的立繪（`assets/npc/seed|ranch|xiaotao|qiandau.webp`）就是「年輕感成年女性」的樣子：臉圓、眼睛大可以。**不要再建議把這四位改成熟或重畫。**之後要畫年輕感的角色就照這四位的程度，正面最多寫中性 `adult`、不加身材詞，防幼態用負面詞 `child, loli, childlike`；比這四位更幼的不畫。
- 角色設定是成熟女性時，照角色設定寫臉部特徵（例如 `sharp elegant features`），負面詞加 `round face, childish, blunt bangs`；**不加 mature female 或任何身材詞**（2026-12-02 定案：她明說才加）。畫出來偏稚氣就重畫，登場人物一律成年。

## 交圖前自我檢查清單（2026-11-29 使用者抓到漏看後補）
每張都逐人看過再交，多人圖一個一個數：
1. 人數對不對、有沒有重複的人。
2. **裸身或半裸的人逐一數身體部位**：兩邊胸部、兩隻手臂、兩隻手（各 5 指）、兩條腿；被水、頭髮、別人擋住要說得出是被什麼擋住，說不出來就是畫壞了（例：09 溫泉柳如煙只畫了一邊胸部，我第一次沒看到）。
3. 每個人的招牌特徵在不在原主身上：髮色、髮型、髮飾、**眼睛顏色**（多人時最常跑掉）、痣、疤。
4. 臉是不是成年人、有沒有畫得太幼。
5. 指定的動作、互動（source#／target#）有沒有畫到。
有問題就照實寫，畫壞的那張重畫。

## 固定角色「Alsea」（使用者本人的形象，2026-11-29 定案）
- 使用者 Alsea 要求把她的形象當固定角色，之後畫到她都照這份（成年女性）。定稿圖：`/mnt/project-files/qa/portraits-nude/20-alsea-v5-clothed.png`（當時是 NovelAI 畫的；現在用 WAI 照這組標籤畫）。
- 長相（固定）：`adult, beautiful face, fair skin, black hair, very long hair, absurdly long hair, straight hair, 1.2::gradient hair::, colored tips, purple hair tips, blue hair tips, swept bangs, sidelocks, silver hairpin, amber eyes, yellow eyes, large breasts`（黑色及腰長髮，中段開始藍紫漸層、琥珀金眼、胸部豐滿、銀髮簪）。
- 預設服裝：`chinese clothes, navy blue hanfu, white inner robe, silver embroidery, light purple sash, wide sleeves, sheer shawl`；表情 `gentle smile, closed mouth`。
- 負面詞：`hairclip, earrings, brown hair, short hair`；多人同框時她的角色負面詞擋對方的特徵（例：`white streak`），對方擋 `gradient hair, blue hair, purple hair`。
- 多人接吻（V4.5 Full，`--chars` 每人寫 `mutual#kiss`）：要看到身體時主提示詞用 `cowboy shot, standing, bodies turned toward viewer, full torso visible, navel, thighs`，負面詞 `close-up, portrait, cropped torso, head out of frame`。只畫接吻、全員成年。



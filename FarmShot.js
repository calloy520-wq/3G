/* ===== 生圖導演（選擇題版，2026-12-01）=====
   舊版導演（FarmServer.js 的 farmDirect_）自由寫英文標籤，再靠十幾道校正修；這一版導演「只做選擇題」：
   讀劇情 → 回一張全是固定選項的分鏡卡（farmShot_，嚴格 JSON schema，寫不出清單以外的字）
   → GAS 依鏡頭類型套模板組出提示詞（farmShotPrompt_，輸出形狀同 farmImgPrompt_：{ prompt, chars, uc, land }）。
   只有三格讓導演自己寫英文：背景 bg、每人手上的事 pose、特殊服裝 wear_tags，都限制字數、過濾後才用，而且有身體接觸的鏡頭不用 pose。
   第一人稱（farmShotPov_）與第三人稱（farmShotThird_）的模板各自獨立，改一邊不動另一邊。 */

const FARM_SHOT_SHOTS_ = ['talk', 'hug', 'rest', 'touch', 'hold', 'other'];
/* hold（抱起來、坐上去、壓著）的細項：先選大類 hold，再選這一格 */
const FARM_SHOT_HOLD_ = ['princess', 'piggyback', 'lap', 'straddle', 'wall', 'arm'];
/* touch（碰一個部位）的細項：臉和手的小動作，各有固定畫法；沒有細項就是一般的親／舔／摸 */
const FARM_SHOT_GEST_ = ['forehead', 'nuzzle', 'whisper', 'chin', 'cup', 'fingers', 'feed', 'wipe', 'wash', 'dry', 'massage', 'tuck'];
/* talk（沒有接觸）的細項：她自己的招牌姿勢 */
const FARM_SHOT_SOLO_ = ['bathout', 'stretch', 'beckon', 'prone', 'dance', 'lookback'];
const FARM_SHOT_SOLO_TAGS_ = { bathout: 'after bath, wet hair, wet skin, steam, towel around neck, holding towel, standing', stretch: 'stretching, arms up, arched back, one eye closed, standing', beckon: 'lying on side, on bed, beckoning, outstretched hand, come hither',
  prone: 'lying on stomach, on bed, legs up, feet up, chin rest, head rest', dance: 'dancing, arms up, twirling, dynamic pose', lookback: 'from behind, looking back, back, head turn, standing' };
const FARM_SHOT_SOLO_EYES_ = { bathout: 'upper body', stretch: 'cowboy shot', beckon: 'upper body', prone: 'full body, from side', dance: 'full body', lookback: 'upper body, from behind' };
const FARM_SHOT_SOLO_RE_ = [[/剛(洗完|泡完|出浴|洗好)|出浴/, 'bathout'], [/伸.{0,2}懶腰/, 'stretch'], [/招手|勾.{0,2}手指/, 'beckon'], [/趴.{0,8}[翹晃踢].{0,4}[腳腿]/, 'prone'], [/跳.{0,4}舞|起舞|舞一曲|獻舞/, 'dance'], [/回眸|回頭看/, 'lookback']];
const FARM_SHOT_GEST_PART_ = { forehead: 'forehead', nuzzle: 'cheek', whisper: 'ear', chin: 'cheek', cup: 'cheek', fingers: 'hand', feed: 'lips', wipe: 'cheek', wash: 'back', dry: 'hair', massage: 'back', tuck: 'shoulder' };
const FARM_SHOT_GEST_RE_ = [[/額頭.{0,4}[貼抵靠碰]|[貼抵靠碰][著住上]?.{0,6}額頭/, 'forehead'], [/蹭.{0,6}臉|臉貼.{0,2}臉|臉頰貼/, 'nuzzle'], [/耳邊.{0,8}(說|低語|悄悄|輕聲|呢喃|耳語)/, 'whisper'], [/[托抬勾捏][起著住]?.{0,6}下巴/, 'chin'], [/捧[著起住]?.{0,6}臉/, 'cup'], [/十指.{0,2}[交相緊]扣/, 'fingers'], [/餵(?![雞鴨牛羊豬魚馬狗貓兔鳥牠]|動物|飼料)/, 'feed'], [/洗.{0,6}(背|頭|髮|身體|身子)|搓背|刷背/, 'wash'], [/擦.{0,6}(頭髮|身體|身子|乾)|吹.{0,3}頭髮/, 'dry'], [/按摩|推拿|捶.{0,3}[背肩腿]/, 'massage'], [/蓋.{0,6}[被毯]|掖.{0,3}被/, 'tuck'], [/擦.{0,8}(嘴|淚|臉|汗)|拭.{0,6}(淚|嘴|汗)/, 'wipe']];
const FARM_SHOT_HOW_ = ['none'].concat(FARM_SHOT_HOLD_, FARM_SHOT_GEST_, ['armpillow'], FARM_SHOT_SOLO_);
const FARM_SHOT_HOW_RE_ = [[/公主抱|打橫抱|橫抱/, 'princess'], [/揹|背著她|背著我|背起|跳到.{0,3}背上/, 'piggyback'], [/跨坐/, 'straddle'], [/坐[在到上].{0,6}(腿上|大腿|懷裡)/, 'lap'], [/壁咚|按在牆|抵在牆|壓在牆|困在牆/, 'wall'], [/挽[著住起]?.{0,4}(手臂|胳膊|手)|勾[著住].{0,4}(手臂|胳膊)/, 'arm']];   /* 導演的選項；嘴對嘴的 touch 整理時轉成內部的 kiss */
/* 部位清單：臉、頸肩、腋下、胸口、肚子腰背、手、大腿、小腿、腳。清單以外的部位（臀…）導演選 other，整張圖走舊導演，不硬套模板 */
const FARM_SHOT_PARTS_ = ['none', 'lips', 'cheek', 'forehead', 'ear', 'hair', 'neck', 'nape', 'shoulder', 'collarbone', 'chest', 'belly', 'waist', 'back', 'hand', 'lap', 'thigh', 'armpit', 'leg', 'foot'];
const FARM_SHOT_WEAR_ = ['usual', 'sleepwear', 'underwear', 'towel', 'open', 'nude', 'other'];
const FARM_SHOT_MOODS_ = ['smile', 'laugh', 'shy', 'tender', 'aroused', 'sleepy', 'surprised', 'pout', 'angry', 'cry', 'serious', 'smug'];
const FARM_SHOT_MOOD_TAGS_ = { smile: 'smile', laugh: 'laughing, happy', shy: 'blush, shy, embarrassed', tender: 'gentle smile, blush', aroused: 'blush, half-closed eyes, parted lips', sleepy: 'sleepy, half-closed eyes',
  surprised: 'surprised, open mouth', pout: 'pout, blush', angry: 'angry, frown', cry: 'tears, sad', serious: 'serious', smug: 'smug, smirk' };

/* 導演的指示：第一／第三人稱共用同一份選項說明（選項本身不分視角），差別只有「玩家是鏡頭」還是「玩家也入鏡」這一句與人數上限 */
/* 旁邊的人自己對玩家做的事（不是主要鏡頭的那一對）：只有這幾種，各有固定寫法 */
const FARM_SHOT_OWN_ = ['none', 'lean', 'hug', 'hug_behind', 'stroke', 'lick', 'kiss'];
const FARM_SHOT_OWN_THIRD_ = { lean: 'leaning on another, head on another\'s shoulder', hug: 'hugging another, arms around another', hug_behind: 'behind another\'s back, chin on another\'s shoulder, arms around another\'s waist', stroke: 'hand on another\'s back', lick: 'licking another\'s breast, tongue out, head on another\'s chest, face on another\'s chest', kiss: 'kissing another, face close, leaning in' };
/* 第一人稱的旁人：動作一律朝玩家（鏡頭）；不寫 outstretched arms（V5 會畫成自拍手），也不寫 another（會變成兩位女生互親；Alsea 2026-12-01 實測 100 張） */
const FARM_SHOT_OWN_POV_ = { lean: 'leaning toward viewer, head tilt, face close', hug: 'leaning toward viewer, head tilt, face close, cheek-to-cheek', hug_behind: 'face close, cheek-to-cheek, head tilt', stroke: 'leaning toward viewer, face close, gentle smile', lick: 'leaning forward, looking up at viewer, tongue out, licking', kiss: 'leaning toward viewer, puckered lips, half-closed eyes, face close' };
const FARM_SHOT_SYS_ = [
  'You pick ONE picture for an ancient-China romance game by filling a form of fixed options. Everyone is an adult. The story is Traditional Chinese.',
  'FACTS: what she (they) actually do in the reply and its （） narration, plus the Scene card. The player\'s line alone is only a wish: when she accepts or simply goes along (no refusal written), it happens as the player said; when she really refuses, pushes away or dodges, set refuse true and choose what she does instead. Draw the moment at the END.',
  'VIEWLINE',
  'moment: first write one short Chinese sentence about the main two only (the lead woman and her partner): at that final moment, who does what to whom, and where their bodies are. Leave what the other women do out of this sentence. A kiss, lick, hug or touch that the PLAYERWORD\'s words or the reply state for this turn IS the moment, even when the reply then ends with her lifting her head, smiling or speaking. Only what the story states; never add a touch, kiss or hug it does not mention.',
  'lead: the woman most involved in that moment.',
  'shot: the single most important thing between the lead and her partner:',
  '- touch: a mouth, tongue, nose or hand on ONE body part: a kiss on the lips (接吻, 親嘴, 舌吻 = by mouth, part lips), a kiss anywhere else (親臉頰, 吻脖子, 親後頸, 咬耳朵 = by mouth, that part), a lick (舔臉頰, 舔耳朵, 舔脖子 = by tongue, that part), smelling (聞頭髮), or a hand (摸頭, 摸臉, 捧臉, 牽手, 揉肩, 梳頭, 擦背, 捏腳, 揉胸, 搔腋下). Kissing, licking, rubbing, squeezing, tickling or playing with a part that IS in the part list (chest included) is always touch, never other, also when it is one woman doing it to another woman. Hugging from behind while the hands touch a listed part (從背後抱住揉胸) = touch, by hand, that part, behind true. Wins over hug and rest happening at the same time. Only when the story states the touching: handing or taking an object, or only offering in words to do it later, is talk.',
  '- rest: a head or body resting on the other with no arms around (靠肩, 依偎, 膝枕／枕大腿, 躺在胸口, 臉埋進胸口, 趴在背上). A head lying on a lap (膝枕, 枕腿, 躺在腿上) is always rest with part lap, even when a hand strokes hair or a cheek at the same time. When the story says 抱, 摟, 擁 or 相擁 it is hug, not rest.',
  '- hug: arms around (抱, 摟, 擁, 撲進懷裡, 相擁而眠, 從背後抱).',
  '- hold: one lifts, carries, sits on or pins the other; then fill "how": princess (公主抱, 打橫抱起), piggyback (揹在背上), lap (坐在對方腿上), straddle (跨坐在對方身上), wall (壁咚, 按在牆上), arm (挽著手臂, 勾著胳膊). The doer is the one who carries or pins, or the one who sits on the other.',
  'how (for touch, optional): a small face or hand gesture with its own picture: forehead (額頭貼額頭), nuzzle (蹭臉, 臉貼臉), whisper (在耳邊說悄悄話), chin (托起下巴), cup (雙手捧著臉), fingers (十指交扣), feed (餵對方吃東西), wipe (幫對方擦嘴, 擦眼淚, 擦汗), wash (幫對方洗背, 洗頭), dry (幫對方擦頭髮, 擦乾身體), massage (按摩, 推拿), tuck (幫對方蓋被子). An ordinary kiss, lick or caress: how none.',
  'how (for rest, optional): armpillow (枕著對方的手臂睡). how (for talk, optional): a pose she strikes alone: bathout (剛出浴, 頭髮還濕), stretch (伸懶腰), beckon (躺著招手), prone (趴著翹腳), dance (跳舞), lookback (回眸). Otherwise how none. hug: how none.',
  '- talk: no body contact between people worth drawing: chatting, working, eating, showing or handing something, holding or smelling an object, looking, lying side by side just talking. Never talk when the Scene card\'s touch line, the reply or the PLAYERWORD\'s words state a kiss, lick, hug or touch for this turn: draw that contact.',
  '- Several contacts at once (while the PLAYERWORD kisses, licks or touches the lead, another woman also leans on, hugs or strokes someone): still choose the shot of the main contact between the lead and her partner, with its by and part; never other for that reason. A woman who is not part of that main contact but does her own thing to the PLAYERWORD at the same time is "near" with her own action in "own"; several women doing the SAME thing with the PLAYERWORD (all kissing, all cuddling) are "same".',
  '- other: everything beyond the list above: any sexual act, any touch on a body part that is not in the part list, undressing someone, or any other body action the options cannot describe. A third woman who also leans on, hugs or strokes the PLAYERWORD or the lead at the same time is NOT a reason for other. Never squeeze such a moment into hug, rest or touch: when unsure between a listed shot and other, choose other (it is drawn by a different, free director).',
  'partner: the other one of the two in that moment sentence: "player" whenever the PLAYERWORD is one of the two (also when the PLAYERWORD kisses or hugs several women in turn: then each of them is "same"); or the id of the other WOMAN when the contact is between two women in the list and the PLAYERWORD is not one of the two (如煙舔媚兒的臉頰, 她們兩個接吻; one-way or mutual): that woman also gets role "same", and doer says which of them acts ("lead" = the lead does it to her, "partner" = she does it to the lead).',
  'doer: who actively does it. "lead" = the lead woman does it to her partner; "partner" = the partner (the PLAYERWORD, when partner is player) does it to the lead woman; "both" = both equally (相擁, 互相接吻). The player\'s own words 我＋verb (我抱她, 我親她, 我摸她, 我躺在她腿上) or a verb with no subject mean the PLAYERWORD does it = "partner"; unless she refuses, that stated verb and body part (我舔她的胸部 = by tongue, part chest) also decide by and part, even when the reply or card words it more vaguely (親暱, 親吻). A hug from behind is never "both": the one behind is the doer. For rest: the doer is the one whose head or body rests on the other.',
  'by: for touch only: mouth (親, 吻, 咬, 含), tongue (舔, 舔舐), nose (聞, 嗅), hand (摸, 撫, 捧, 牽, 揉, 捏, 搔, 玩弄, 梳, 擦, 按); otherwise none. When a kiss and a hand happen together (捧著臉吻), choose mouth.',
  'part: for touch: the body part being touched; for rest: the part being rested on (靠肩 = shoulder, 膝枕／枕大腿 = lap, 躺胸口／靠懷裡 = chest); for talk and hug: none. 嘴／唇／接吻 = lips, 後頸 = nape, 鎖骨 = collarbone, 胸／胸口／乳 = chest, 肚子／小腹 = belly, 腰 = waist, 大腿 = thigh (lap only when a head rests on it), 頭／頭髮 = hair, 背／後腰 = back, 肩 = shoulder, 腋下 = armpit, 小腿 = leg, 腳／腳背／腳掌 = foot, 嘴唇 touched by a hand = lips. A mouth, tongue or hand on the hips or any part not listed = shot other.',
  'behind: true only when the doer is at the other\'s back (從背後抱, 從身後, 親後頸, 趴在背上).',
  'over: is the lead woman\'s face above or below her partner\'s? "woman_above" = she looks DOWN at the partner: she is on top (她壓著, 她跨坐, 她俯身), or the partner\'s head lies on HER lap or chest; "woman_below" = she looks UP at the partner: she lies underneath (推倒她, 壓在她身上, 趴在她身上), or HER head lies on the partner\'s lap; "level" = side by side or face to face at the same height.',
  'stage: where their bodies are: stand, sit, lie (lying on a bed or the ground), water (in a bath or hot spring).',
  'tongue: true only for a lips kiss whose words literally say 舌吻, 舌頭, 唇舌 or 口水.',
  'after: true only right after lovemaking (事後, 親熱過後, 雲雨過後, 喘息未定).',
  'frame: for talk only: "full" when the story is about her whole body or outfit (轉一圈, 跳舞, 展示衣服, 全身); "face" for an emotional close moment (眼眶泛紅, 凝視); otherwise "upper".',
  'bg: 2 to 4 short English Danbooru tags for the place they are in at that moment and its main furniture (bedroom, bed / onsen, rocks / tavern, wooden table). No time or lighting words, no people, no camera words.',
  'people: one entry for every woman listed, in left-to-right order as they would appear. role: "lead"; "same" = she does the same shot with the PLAYERWORD too (or she is the lead\'s partner when partner is woman); "near" = close by: watching, talking, or doing her own smaller contact (see own); "far" = she stands apart from the others (站在遠一點, 在窗邊／門口看著, 遠遠地); "out" = not at the scene. PEOPLECAP',
  'own: for a "near" woman only: what she herself does to the PLAYERWORD at that moment, as the story states it: none (only watches or talks), lean (貼著, 靠著, 依偎), hug (抱住, 摟著), hug_behind (從背後抱, 貼在背上), stroke (撫摸, 摸背), lick (舔或親 the PLAYERWORD\'s body), kiss (she kisses the lead woman while the PLAYERWORD does something else to the lead). Everyone else: none.',
  'wear: what she wears at that moment: usual = her normal daytime clothes; sleepwear; underwear (肚兜, 褻衣, 內衣); towel (浴巾); open = clothes half off or hanging open; nude = nothing on (全裸, 一絲不掛, 脫光, 光著身子; in the bath with no towel mentioned); other = only when the story itself says she changed into a specific different outfit (嫁衣, 舞衣, 鎧甲): then wear_tags gets 2 to 4 English tags for it, else wear_tags is "". A colour or style merely described on the Scene card is still usual. A bare 全裸／都脫了 in the player\'s line with no owner means everyone. Clothes stay as the Scene card or Previous picture says unless the story changes them.',
  'mood: her expression. pose: at most 3 short English Danbooru tags for what her own hands or body are doing if the story says so (holding cup, arms crossed, combing hair, waving, hand on hip); "" if nothing. Never the kiss, hug or touch itself, never another person, never clothes.',
  'ADULTLINE'
].join('\n');
const FARM_SHOT_VIEW_POV_ = 'VIEW: first person. The viewer is the camera, has no body and is never drawn. The story calls the viewer 玩家, 主角, 妳, 你 or a name.';
const FARM_SHOT_VIEW_THIRD_ = 'VIEW: third person. The player is drawn too, beside the women. The story calls the player 玩家, 主角, 妳, 你 or a name. player_wear / player_wear_tags: the player\'s clothes, same options as wear (usual = the player\'s normal clothes; in bed or in the bath the player is dressed like the women unless the story says otherwise).';

/* 分鏡卡的 JSON schema：ids＝在場女生代號。嚴格模式下導演只能從清單裡挑 */
function farmShotSchema_(ids, third) {
  const str = { type: 'string' }, bool = { type: 'boolean' }, en = function (a) { return { type: 'string', enum: a }; };
  const props = {
    moment: str, lead: en(ids), refuse: bool, shot: en(FARM_SHOT_SHOTS_), partner: en(['player'].concat(ids.length > 1 ? ids : [])), doer: en(['lead', 'partner', 'both']), how: en(FARM_SHOT_HOW_),
    by: en(['none', 'mouth', 'tongue', 'nose', 'hand']), part: en(FARM_SHOT_PARTS_), behind: bool, over: en(['level', 'woman_above', 'woman_below']), stage: en(['stand', 'sit', 'lie', 'water']),
    tongue: bool, after: bool, frame: en(['upper', 'full', 'face']), bg: str,
    people: { type: 'array', items: { type: 'object', properties: { id: en(ids), role: en(['lead', 'same', 'near', 'far', 'out']), wear: en(FARM_SHOT_WEAR_), wear_tags: str, mood: en(FARM_SHOT_MOODS_), pose: str, own: en(FARM_SHOT_OWN_) },
      required: ['id', 'role', 'wear', 'wear_tags', 'mood', 'pose', 'own'], additionalProperties: false } }
  };
  if (third) { props.player_wear = en(FARM_SHOT_WEAR_); props.player_wear_tags = str; }
  return { name: 'shot', strict: true, schema: { type: 'object', properties: props, required: Object.keys(props), additionalProperties: false } };
}

/* 導演讀的東西：只有這一刻的劇情事實。不給人設、好感、長期記憶（那些已經由聊天 AI 寫進回覆裡了） */
function farmShotUser_(g, ctx, ids, third) {
  const P = third ? 'Player' : 'Viewer', card = farmCardText_(ctx.card), c = farmCleanCard_(ctx.card) || {};
  const prev = ctx.prev && typeof ctx.prev === 'object' ? ctx.prev : null;
  return [
    'Women at the scene (id name): ' + ids.map(function (id) { return id + ' ' + FARM_CAST_[id].name; }).join(' / ') + (ids.length > 1 ? '' : ' (she is the lead)'),
    ctx.pname ? 'The ' + P.toLowerCase() + ' is also called ' + String(ctx.pname).slice(0, 20) + '.' : '',
    'Place: ' + String(ctx.place || '桃源鎮').slice(0, 120) + '　Time: ' + String(ctx.time || '').slice(0, 40),
    ctx.mode && !ctx.event && typeof farmDirModeLine_ === 'function' ? farmDirModeLine_(ctx.mode, ctx.ok) : '',   /* 聊天分類的提示（玩家點的是閒聊／約會／調情／親密、她有沒有答應）；只是提示，不擋玩家自己打的內容 */
    prev && /^stage:/.test(String(prev.action || '')) ? 'Previous picture: ' + String(prev.action).slice(0, 16) + (prev.outfit ? ', wear ' + String(prev.outfit).replace(/[^a-z_:, ]/gi, '').slice(0, 120) : '') + (prev.player ? ', player ' + String(prev.player).replace(/[^a-z:]/gi, '').slice(0, 20) : '') : '',
    ctx.event ? 'Event story (draw its END):\n' + String(ctx.story || '').slice(-1500) : '',
    Array.isArray(ctx.turns) && ctx.turns.length ? 'Just before (already happened; only for continuity of place and clothes): ' + ctx.turns.slice(-1).map(function (t) { return P + ': ' + String(t && t.u || '').slice(0, 120) + ' / She: ' + String(t && t.a || '').slice(0, 160); }).join(' ; ') : '',
    ctx.msg ? P + ' says: ' + String(ctx.msg).slice(0, 300) : '',
    ctx.reply ? 'Reply: ' + String(ctx.reply).slice(-1500) : '',
    card ? 'Scene card: ' + card : '',
    farmShotGroupCard_(ctx.card),
    c.head && !/^無/.test(c.head) ? 'Scene card, whose head rests where: ' + c.head : '',
    c.bare ? 'Scene card, how much she wears (穿著／半脫／全裸): ' + c.bare : '',
    c.refuse === '是' ? 'Scene card: she refuses this time.' : '',
    c.focus || (ctx.card && ctx.card.focus) ? 'Scene card, the one thing to draw: ' + String(c.focus || ctx.card.focus).replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 80) : ''
  ].filter(Boolean).join('\n');
}

/* 給舊導演的重點句：聊天 AI 小卡的鏡頭重點＋選擇題導演寫的那一句（兩者都只是劇情摘要，不含標籤） */
function farmShotFocus_(ctx) {
  const t = function (v) { return String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80); };
  const f = t(ctx.card && ctx.card.focus), m = t(ctx.moment);
  return f || m ? 'The one moment to draw: ' + [f, m].filter(Boolean).join(' / ') : '';
}
/* 舊導演寫的場景：時段與光線的字拿掉，換成跟選擇題導演同一套（由遊戲時間決定） */
const FARM_SHOT_LIGHT_RE_ = /^(night|day|daytime|morning|early morning|evening|noon|afternoon|sunset|dusk|dawn|midnight|late night|twilight|(dim|soft|warm|low|dark|bright|natural|ambient|gentle|romantic) (lighting|light|glow)|candlelight|candle light|moonlight|sunlight|lantern light|dim|dark)$/i;
function farmShotLight_(scene, time) {
  const light = farmShotTime_(time, FARM_SHOT_INDOOR_RE_.test(String(scene || '')));
  if (!light) return scene;
  return farmShotJoin_(String(scene || '').split(/\s*,\s*/).filter(function (x) { return x && !FARM_SHOT_LIGHT_RE_.test(x); }).join(', '), light);
}
/* 群聊小卡（farmGroupChat 的 card.people）：每人此刻的動作、穿著、有沒有接受玩家的動作 */
function farmShotGroupCard_(card) {
  const ppl = card && Array.isArray(card.people) ? card.people : [];
  const rows = ppl.filter(function (p) { return p && FARM_CAST_[p.id]; }).slice(0, FARM_PARTY_MAX_).map(function (p) {
    const t = function (v, n) { return String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n); };
    return FARM_CAST_[p.id].name + '：' + [t(p.act, 40), p.wear ? '穿著 ' + t(p.wear, 16) : '', p.ok === '否' ? '她拒絕、躲開了玩家的動作' : ''].filter(Boolean).join('；');
  });
  return rows.length ? 'Scene card, each woman now: ' + rows.join(' / ') : '';
}
/* 導演：回傳整理過的分鏡卡；失敗回 null（呼叫端退回舊導演或預設畫面） */
/* 保險：這一句（玩家的話、她的回覆、事件結尾）明寫性行為字眼，就不問選擇題導演，整張圖直接走舊導演，原本畫得出來的不會被模板吃掉。
   只列「性交、口交、性器官」這類字眼；全裸、舌吻、摸或舔胸口、背後抱揉胸、同床、共浴、事後都不在這裡，照常走模板。 */
const FARM_SHOT_SEX_RE_ = /性交|做愛|交合|交歡|插入|抽插|抽送|挺入|頂入|進入(她|我|妳|你)的?(體內|身體|裡面)|口交|乳交|足交|肉棒|陽具|陰莖|龜頭|陰蒂|陰唇|陰部|私處|下體|[花蜜小肉嫩]穴|穴口|射精|內射|潮吹|愛液|精液|自慰|手淫|後入|騎乘位|胯下|腿心/;
const FARM_SHOT_MSG_PART_ = [[/嘴|唇/, 'lips'], [/臉|頰/, 'cheek'], [/額/, 'forehead'], [/耳/, 'ear'], [/後頸/, 'nape'], [/脖|頸/, 'neck'], [/鎖骨/, 'collarbone'], [/肩/, 'shoulder'], [/胸|乳/, 'chest'], [/肚|小腹/, 'belly'], [/腋/, 'armpit'], [/大腿/, 'thigh'], [/小腿/, 'leg'], [/腳/, 'foot'], [/腰/, 'waist'], [/背/, 'back'], [/手/, 'hand'], [/頭髮|髮/, 'hair']];
function farmShotSexWords_(ctx) {
  return FARM_SHOT_SEX_RE_.test([ctx && ctx.msg, ctx && ctx.reply, ctx && ctx.event ? String(ctx.story || '').slice(-300) : ''].map(function (x) { return String(x || ''); }).join('\n'));
}
function farmShot_(g, charId, ctx, adult) {
  if (farmShotSexWords_(ctx)) return null;
  const third = ctx.view === 'third';
  const ids = [charId].concat((Array.isArray(ctx.others) ? ctx.others : []).filter(function (id, i, a) { return FARM_CAST_[id] && id !== charId && a.indexOf(id) === i; })).slice(0, FARM_PARTY_MAX_);
  const cap = 'At most 3 women are drawn: the lead and the 2 most involved; every other woman is "out".';   /* 含玩家共 4 人（Alsea 2026-12-01） */
  const sys = FARM_SHOT_SYS_.replace('VIEWLINE', third ? FARM_SHOT_VIEW_THIRD_ : FARM_SHOT_VIEW_POV_).replace('PEOPLECAP', cap).split('PLAYERWORD').join(third ? 'player' : 'viewer')
    .replace('ADULTLINE', adult === true ? 'Adult mode is on (players are 18+): intimacy and nudity follow the story.' : 'Adult mode is off: still follow the story (choose nude when she is naked); the picture hides it tastefully.');
  let d = null;
  try { d = callOpenRouterJson_(sys, farmAdultWords_(farmShotUser_(g, ctx, ids, third)), { model: FARM_DIRECTOR_MODEL_, temperature: 0, maxTokens: 500 + 120 * ids.length, schema: farmShotSchema_(ids, third) }); } catch (e) { d = null; }
  if (d && FARM_SHOT_SEX_RE_.test(String(d.moment || ''))) d.shot = 'other';
  if (d && !ctx.event && ctx.ok === false && /^(flirt|intimate)$/.test(String(ctx.mode || ''))) d.refuse = true;   /* 聊天 AI 已判定她這次沒答應：不能畫成成功 */
  /* 玩家自己打的「我舔／親她的＿＿」或「她舔／親我的＿＿」：她沒拒絕就照這個動詞與部位畫（導演常被小卡較含糊的字或回覆結尾的表情帶走） */
  let msgHit = false;
  if (d && d.refuse !== true && d.partner === 'player' && !ctx.event && d.shot !== 'other') {
    const V = '(舔|親吻|親|吻|揉|撫摸|摸|玩弄|捏|搓)', pm = String(ctx.msg || '').replace(/(互相|彼此)[^，。、）)\n]*/g, '');   /* 「她們互相親吻」不是玩家的動作，先拿掉 */
    const mB = pm.match(new RegExp(V + '(?:了一下|了|著)?我的?([^，。、）)\\n]{0,8})')), mA = pm.match(new RegExp('我[^，。、）)\\n]{0,8}?' + V + '(?!我)([^，。）)\\n]{0,12})')), m = mA && mB ? (mA.index <= mB.index ? mA : mB) : (mB || mA), first = m === mB;   /* 一句話裡好幾個動作：照玩家先寫的那一個 */
    const part = m ? (FARM_SHOT_MSG_PART_.filter(function (x) { return x[0].test(m[2]); })[0] || [])[1] : '';
    if (part) {
      d.shot = 'touch'; d.by = m[1] === '舔' ? 'tongue' : /親|吻/.test(m[1]) ? 'mouth' : 'hand'; d.part = part; d.doer = first || (m.index > 0 && /[幫替給]/.test(pm.charAt(m.index - 1))) ? 'lead' : 'partner'; d.how = 'none'; msgHit = true;   /* 「幫我揉肩」＝她動手 */
      /* 玩家點名對誰做（我揉白芷的胸部）：那一位就是主角 */
      const who = first ? '' : ids.filter(function (id) { const n = FARM_CAST_[id].name; return m[2].indexOf(n) >= 0 || (n.length > 2 && m[2].indexOf(n.slice(1)) >= 0); })[0];
      if (who) d.lead = who;
    }
  }
  /* 抱起來那一類：玩家的話或小卡寫了明確的詞（公主抱、揹、跨坐、壁咚…）就照那個細項，她沒拒絕、導演也沒判成清單外才套 */
  const gc = ctx.card && Array.isArray(ctx.card.people) ? ctx.card.people : [];
  const cc = farmCleanCard_(ctx.card) || {}, holdTxt = [ctx.msg, gc.length ? '' : cc.focus].map(function (x) { return String(x || ''); }).join(' ');   /* 群聊小卡的重點常混著旁人的動作，只看玩家的話 */
  const how = d && d.refuse !== true && d.shot !== 'other' ? (FARM_SHOT_HOW_RE_.filter(function (x) { return x[0].test(holdTxt); })[0] || [])[1] : '';
  if (how && !(d.shot === 'touch' && (d.by === 'mouth' || d.by === 'tongue'))) { d.shot = 'hold'; d.how = how; }
  /* 臉和手的小動作：玩家的話有明確字眼（額頭貼額頭、耳邊說悄悄話、托下巴、餵…）就照那個細項；捧著臉親、托下巴吻這類以親為主的不動 */
  const gest = d && d.refuse !== true && d.shot !== 'hold' ? (FARM_SHOT_GEST_RE_.filter(function (x) { return x[0].test(String(ctx.msg || '')); })[0] || [])[1] : '';
  if (gest && !/[親吻舔]/.test(String(ctx.msg || ''))) {
    d.shot = 'touch'; d.how = gest; d.by = 'hand'; d.part = gest === 'wash' && /頭|髮/.test(String(ctx.msg || '')) ? 'hair' : gest === 'massage' ? ((FARM_SHOT_MSG_PART_.filter(function (x) { return x[0].test(String(ctx.msg || '').replace(/我/g, '')); })[0] || [])[1] || 'back') : FARM_SHOT_GEST_PART_[gest];
    if (d.partner === 'player') { const pm3 = String(ctx.msg || ''); if (/[把將幫替給餵]我|我的?(額頭|臉|下巴|耳|嘴|眼淚|淚|手|汗|背|頭|肩|身)|在我耳/.test(pm3)) d.doer = 'lead'; else if (/我/.test(pm3)) d.doer = 'partner'; }
  }
  if (d && d.shot !== 'talk' && /脫|褪|解開|扯開|掀開|拉下/.test(String(d.moment || '')) && /衣|衫|裙|袍|褲|帶|扣|襟|肚兜|浴巾/.test(String(d.moment || ''))) d.shot = 'other';   /* 正在幫對方脫衣：模板沒有這個畫面，交給舊導演 */
  /* 枕手臂、她自己的姿勢：玩家的話有明確字眼就照填 */
  if (d && d.refuse !== true && d.shot !== 'other') {
    const pm4 = String(ctx.msg || '');
    if (/枕.{0,8}(手臂|臂彎|胳膊)|(手臂|胳膊).{0,4}[當給讓].{0,6}枕/.test(pm4)) { d.shot = 'rest'; d.how = 'armpillow'; d.part = 'shoulder'; if (d.partner === 'player') d.doer = /我枕|枕[著在上]?她/.test(pm4) ? 'partner' : 'lead'; }
    const solo = (FARM_SHOT_SOLO_RE_.filter(function (x) { return x[0].test(pm4); })[0] || [])[1];
    if (solo && d.shot === 'talk') d.how = solo;
  }
  /* 誰抱誰、誰坐誰腿上：玩家的話裡看得出來就照玩家的話（「把我／揹著我／坐到我腿上」＝她動；「我把她／我揹她／我坐到她腿上」＝玩家動） */
  if (d && d.shot === 'hold' && d.partner === 'player') {
    const pm2 = String(ctx.msg || ''), R = {
      piggyback: [/揹[著起]?我|背[著起]我|她的?背上/, /我的?背上|我揹|我背[著起]|揹[著起]?她/],
      princess: [/[把將]我|抱[著起]我/, /我/], wall: [/[把將]我|壁咚我|按住?我|對我/, /我/],
      lap: [/我的?(腿上|大腿|懷裡|身上)|坐[在到上]我/, /她的?(腿上|大腿|懷裡)|我坐/], straddle: [/我的?(腿上|大腿|身上)|跨坐[在到上]?我/, /她的?(腿上|大腿|身上)|我跨坐/],
      arm: [/挽[著住起]?我|勾[著住]我|我的?(手臂|胳膊|手)/, /我挽|我勾/] }[d.how];
    if (R) { if (R[0].test(pm2)) d.doer = 'lead'; else if (R[1].test(pm2)) d.doer = 'partner'; }
  }
  /* 群聊小卡寫每個人都在做同一件事（大家都在吻、都抱著）：導演只給主角 same 以外的人 near 時補成 same，動作才會套到每一位 */
  const sameRe = d && d.partner === 'player' ? { kiss: /吻|親嘴|舌/, touch: null, hug: /抱|摟|擁/, rest: /靠|依偎|枕|貼/ }[d.shot === 'touch' && (d.by === 'mouth' || d.by === 'tongue') && d.part === 'lips' ? 'kiss' : d.shot] : null;
  if (sameRe && Array.isArray(d.people)) d.people.forEach(function (p) {
    const row = gc.filter(function (x) { return x && farmCastId_(x.id, ids) === farmCastId_(p && p.id, ids); })[0];
    if (p && p.role === 'near' && (!p.own || p.own === 'none') && row && sameRe.test(String(row.act || '')) && !/^否/.test(String(row.ok || ''))) p.role = 'same';
  });
  /* 玩家的話或小卡重點寫明「跟她們／大家／輪流…吻」：在場沒拒絕的每一位都是 same，吻的動作套給每個人 */
  const allTxt = String(ctx.msg || '') + ' ' + String(ctx.card && ctx.card.focus || '');
  if (d && d.refuse !== true && d.partner === 'player' && Array.isArray(d.people) && /(她們|大家|妳們|你們|[兩三]個|[兩三]位|[兩三]人|一起|輪流|每個人|都)[^，。）)]{0,10}(吻|親嘴|接吻)/.test(allTxt) && !/互相|彼此/.test(allTxt) && !msgHit) {
    if (!(d.shot === 'touch' && d.part === 'lips')) { d.shot = 'touch'; d.by = 'mouth'; d.part = 'lips'; }
    if (/舌吻|舌頭|唇舌/.test(allTxt)) d.tongue = true;
    d.people.forEach(function (p) {
      const row = gc.filter(function (x) { return x && farmCastId_(x.id, ids) === farmCastId_(p && p.id, ids); })[0];
      if (p && (p.role === 'near' || p.role === 'far') && !/^否/.test(String(row && row.ok || ''))) { p.role = 'same'; p.own = 'none'; }
    });
  }
  /* 「她們互相／彼此親吻」：玩家另外有自己的動作（上面讀到了）＝其他人各自去親主角（own kiss）；玩家沒動作＝兩位女生互吻、玩家旁觀 */
  if (d && d.refuse !== true && ids.length > 1 && Array.isArray(d.people) && /(互相|彼此).{0,4}(親|吻)/.test(String(ctx.msg || ''))) {
    const leadId = farmCastId_(d.lead, ids), rest = ids.filter(function (id) { return id !== leadId; });
    if (msgHit) d.people.forEach(function (p) { if (p && farmCastId_(p.id, ids) !== leadId && p.role !== 'out') { p.role = 'near'; p.own = 'kiss'; } });
    else if (rest.length) { d.shot = 'touch'; d.by = 'mouth'; d.part = 'lips'; d.doer = 'both'; d.partner = rest[0]; d.how = 'none'; }
  }
  /* 群聊小卡寫旁人自己抱著／貼著玩家，導演卻沒填 own：照小卡補上（只看有提到玩家的那一句） */
  const meRe = new RegExp('玩家|妳|你' + (ctx.pname ? '|' + String(ctx.pname).replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '').slice(0, 20) : ''));
  if (d && Array.isArray(d.people) && d.partner === 'player' && d.shot !== 'talk') d.people.forEach(function (p) {
    const row = gc.filter(function (x) { return x && farmCastId_(x.id, ids) === farmCastId_(p && p.id, ids); })[0], act = String(row && row.act || '');
    if (!p || (p.role !== 'near' && p.role !== 'same')) return;
    if (p.role === 'same' && /舔|吸吮|吮|舌尖/.test(act) && !/吻|親嘴/.test(act) && meRe.test(act) && !/^否/.test(String(row && row.ok || ''))) { p.role = 'near'; p.own = 'lick'; return; }   /* 主角在吻、她在舔玩家：各做各的 */
    if (p.role === 'same' && (d.shot !== 'touch' || d.part === 'lips')) return;   /* 一起吻、一起抱、一起依偎的 same 不動 */
    if (p.own && p.own !== 'none') { p.role = 'near'; return; }   /* 導演填了她自己的動作卻標成 same：當旁人各做各的 */
    if (!meRe.test(act) || /^否/.test(String(row && row.ok || ''))) return;
    const own = /舔|吸吮|吮|舌尖/.test(act) ? 'lick' : /從(背後|身後|後面)|背上|背後/.test(act) ? 'hug_behind' : /抱|摟|環/.test(act) ? 'hug' : /靠|貼|依偎|埋/.test(act) ? 'lean' : /撫|摸|摩挲/.test(act) ? 'stroke' : '';
    if (own) { p.own = own; p.role = 'near'; }
  });
  /* 小卡寫明誰枕在誰腿上：一定是膝枕（導演常被「順手摸頭髮」帶去選撫摸） */
  const head = String((farmCleanCard_(ctx.card) || {}).head || '');
  if (d && /[枕躺靠].{0,6}(腿|膝)/.test(head) && d.refuse !== true && /^(touch|rest|talk|hug)$/.test(d.shot) && !(d.shot === 'touch' && d.by !== 'hand')) { d.shot = 'rest'; d.part = 'lap'; d.by = 'none'; d.doer = /^她/.test(head) ? 'lead' : 'partner'; }
  return farmShotClean_(d, charId, ids, third, adult);
}

/* 分鏡卡只收固定欄位與清單裡的值（🎲 重抽時前端送回來的也走這裡）；自由欄位只留標籤字元並過濾 */
const FARM_SHOT_BG_BAD_ = /girls?\b|boys?\b|\b(wom[ae]n|m[ae]n|people|person|crowd|couple|solo|viewer|player|pov|close-?up|upper body|full body|cowboy shot|portrait|from (above|below|behind|side)|angle|focus|shot|kiss\w*|hug\w*|nude|naked|night|day|morning|evening|noon|sunset|dusk|dawn|lighting|light|dark|dim)\b/i;
const FARM_SHOT_POSE_BAD_ = /girls?\b|boys?\b|\b(kiss\w*|hug\w*|embrac\w*|cuddl\w*|lick\w*|touch\w*|strok\w*|caress\w*|grab\w*|grop\w*|another|viewer|player|pov|nude|naked|topless|close-?up|upper body|full body|from (above|below|behind|side)|girls?|boys?|#)\b/i;
const FARM_SHOT_POSTURE_RE_ = /^(standing|sitting|seated|lying( on \w+)?|side-lying|leaning|kneeling|reclining|on bed|in water|bathing|soaking|submerged|partially submerged)$/i;   /* 站坐躺由 stage 決定，pose 不重複寫 */
function farmShotFree_(v, max, bad) {
  return farmTags_(String(v || '').replace(/_/g, ' '), 160).split(/\s*,\s*/).filter(function (x) { return x && x.split(' ').length <= 4 && !bad.test(x) && !FARM_SHOT_POSTURE_RE_.test(x); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, max).join(', ');
}
function farmShotClean_(v, charId, ids, third, adult) {
  if (!v || typeof v !== 'object' || FARM_SHOT_SHOTS_.concat(['kiss']).indexOf(v.shot) < 0) return null;
  const pick = function (x, list, dflt) { return list.indexOf(x) >= 0 ? x : dflt; };
  const wear = function (x) { const w = pick(x, FARM_SHOT_WEAR_, 'usual'); return w === 'nude' && adult !== true ? 'hidden' : w; };   /* 成人模式關閉的全裸＝convenient censoring 巧妙遮擋，不換成內衣（Alsea 2026-12-01） */
  const s = { v: 2, third: !!third, moment: String(v.moment || '').replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 80), refuse: v.refuse === true, shot: v.shot,
    partner: v.partner === 'woman' ? 'woman' : 'player', doer: pick(v.doer === 'lead' ? 'her' : v.doer, ['her', 'partner', 'both'], 'both'), by: pick(v.by, ['none', 'mouth', 'tongue', 'nose', 'hand'], 'none'), part: pick(v.part, FARM_SHOT_PARTS_, 'none'),
    behind: v.behind === true, over: pick(v.over === 'woman_above' ? 'her' : v.over === 'woman_below' ? 'partner' : v.over, ['none', 'her', 'partner'], 'none'), stage: pick(v.stage, ['stand', 'sit', 'lie', 'water'], 'stand'), tongue: v.tongue === true, feed: ['saliva', 'medicine', 'food'].indexOf(v.feed) >= 0 ? v.feed : '', after: v.after === true,
    frame: pick(v.frame, ['upper', 'full', 'face'], 'upper'), bg: farmShotFree_(v.bg, 4, FARM_SHOT_BG_BAD_), how: pick(v.how, FARM_SHOT_HOW_, 'none') };
  const seen = {};
  let people = (Array.isArray(v.people) ? v.people : []).map(function (p) {
    const id = farmCastId_(p && p.id, ids);
    if (ids.indexOf(id) < 0 || seen[id]) return null;
    seen[id] = 1;
    const w = wear(p.wear);
    return { id: id, role: pick(p.role, ['lead', 'same', 'near', 'far', 'out'], 'near'), wear: w, wear_tags: w === 'other' ? farmShotFree_(p.wear_tags, 4, FARM_SHOT_POSE_BAD_) : '', mood: pick(p.mood, FARM_SHOT_MOODS_, 'smile'), pose: farmShotFree_(p.pose, 3, FARM_SHOT_POSE_BAD_), own: pick(p.own, FARM_SHOT_OWN_, 'none') };
  }).filter(Boolean);
  /* 主角（lead）一定要有且只有一位：導演給的 lead 不在名單就用這次聊天的對象 */
  const lead = ids.indexOf(farmCastId_(v.lead, ids)) >= 0 ? farmCastId_(v.lead, ids) : charId;
  if (!seen[lead]) people.unshift({ id: lead, role: 'lead', wear: 'usual', wear_tags: '', mood: 'smile', pose: '' });
  people.forEach(function (p) { if (p.id === lead) p.role = 'lead'; else if (p.role === 'lead') p.role = 'near'; });
  /* 導演漏掉的在場女生：補回來當旁邊的人，穿著跟主角一樣（同一個場合）；清單以外的代號前面已經丟掉 */
  const leadP = people.filter(function (p) { return p.id === lead; })[0];
  ids.forEach(function (id) { if (!seen[id] && id !== lead) people.push({ id: id, role: 'near', wear: leadP.wear === 'other' ? 'usual' : leadP.wear, wear_tags: '', mood: 'smile', pose: '' }); });
  people.forEach(function (p) { if (p.role !== 'near' || !p.own) p.own = 'none'; });
  s.lead = lead;
  /* 她拒絕：不畫玩家想要的接觸，退回一般畫面（她的表情與 pose 照導演選的） */
  if (s.refuse && s.shot !== 'talk') { s.shot = 'talk'; s.by = 'none'; s.part = 'none'; s.behind = false; s.over = 'none'; s.tongue = false; s.after = false; }
  if (s.shot === 'touch' && s.by === 'tongue' && s.part === 'lips') { s.by = 'mouth'; s.tongue = true; }   /* 舔嘴唇＝舌吻 */
  if (s.shot === 'touch' && s.by === 'mouth' && s.part === 'lips') s.shot = 'kiss';   /* 嘴對嘴＝接吻鏡頭 */
  if (s.shot === 'hug' && s.behind && s.doer === 'both') s.doer = 'partner';   /* 從背後抱沒有「互相」 */
  if (s.shot === 'talk' || s.shot === 'kiss' || s.shot === 'hug') { s.part = 'none'; s.by = 'none'; }
  if (s.shot === 'touch' && s.by === 'none') s.by = 'hand';
  if (s.shot === 'touch' && s.part === 'lap') s.part = 'thigh';
  /* 躺著親或舔身體：動口的人在上面（導演的上下常填反） */
  if (s.shot === 'touch' && s.stage === 'lie' && s.over !== 'none' && (s.by === 'mouth' || s.by === 'tongue') && s.doer !== 'both' && /^(neck|collarbone|chest|belly|waist|thigh)$/.test(s.part)) s.over = s.doer === 'her' ? 'her' : 'partner';
  if (s.shot === 'touch' && s.part === 'none') s.shot = 'other';
  if (s.shot === 'rest' && (s.part === 'none' || s.part === 'lips')) s.part = 'shoulder';
  if (!(s.shot === 'hold' && FARM_SHOT_HOLD_.indexOf(s.how) >= 0) && !(s.shot === 'touch' && FARM_SHOT_GEST_.indexOf(s.how) >= 0) && !(s.shot === 'rest' && s.how === 'armpillow') && !(s.shot === 'talk' && FARM_SHOT_SOLO_.indexOf(s.how) >= 0)) s.how = 'none';
  if (s.shot === 'talk' && s.how !== 'none') { s.over = 'none'; if (s.how === 'beckon' || s.how === 'prone') s.stage = 'lie'; else if (s.stage === 'lie') s.stage = 'stand'; }
  if (s.shot === 'rest' && s.how === 'armpillow') { s.stage = 'lie'; s.part = 'shoulder'; s.over = 'none'; }
  if (s.shot === 'touch' && s.how !== 'none') { s.by = 'hand'; s.part = (s.how === 'wash' && s.part === 'hair') || (s.how === 'massage' && /^(shoulder|back|waist|leg|thigh|foot|neck)$/.test(s.part)) ? s.part : FARM_SHOT_GEST_PART_[s.how]; s.over = 'none'; if (/^(forehead|nuzzle|fingers)$/.test(s.how)) s.doer = 'both'; else if (s.doer === 'both') s.doer = 'partner'; }
  if (s.shot === 'hold') { s.part = 'none'; s.by = 'none'; s.over = 'none'; if (s.how === 'none') { if (s.stage === 'lie') s.how = 'straddle'; else s.shot = 'other'; } if (s.doer === 'both') s.doer = s.how === 'arm' ? 'her' : 'partner'; }
  if (s.shot === 'rest' && s.doer === 'both') s.doer = 'her';
  if (s.shot === 'rest' && s.part === 'lap') s.over = s.doer === 'her' ? 'partner' : 'her';   /* 膝枕：坐著的人在上面 */
  else if (s.stage === 'stand' || s.stage === 'water') s.over = 'none';   /* 站著、泡在水裡沒有誰壓著誰 */
  /* 兩個女生互動：一定要有第二位（role same），沒有就當成跟玩家 */
  /* 導演填的 partner 是另一位女生的代號：那一位就是 same、其他 same 降成 near；🎲 重抽送回來的是整理過的 'woman' */
  const pw = farmCastId_(v.partner, ids);
  if (v.partner !== 'woman' && v.partner !== 'player' && pw !== lead && people.some(function (p) { return p.id === pw && p.role !== 'out'; }) && s.shot !== 'talk') {
    s.partner = 'woman'; people.forEach(function (p) { if (p.id === pw) p.role = 'same'; else if (p.role === 'same') p.role = 'near'; });
  }
  if (s.partner === 'woman' && !people.some(function (p) { return p.role === 'same'; })) s.partner = 'player';
  /* 同框上限：主角優先，其次一起做的、近的、遠的；超過的不畫 */
  const room = FARM_IMG_MAX_ - 1, rank = { same: 0, near: 1, far: 2 };
  const keep = people.filter(function (p) { return p.role !== 'lead' && p.role !== 'out'; }).sort(function (a, b) { return rank[a.role] - rank[b.role]; }).slice(0, room).map(function (p) { return p.id; });
  s.people = people.filter(function (p) { return p.role === 'lead' || keep.indexOf(p.id) >= 0; });
  if (third) {
    s.player_wear = wear(v.player_wear); s.player_wear_tags = s.player_wear === 'other' ? farmShotFree_(v.player_wear_tags, 4, FARM_SHOT_POSE_BAD_) : '';
    /* 床上、水裡：導演沒特別寫玩家穿什麼（usual）就跟她一樣，不會她穿睡衣、玩家還穿著外出服泡在水裡 */
    const lw = (s.people.filter(function (p) { return p.role === 'lead'; })[0] || {}).wear;
    if (s.player_wear === 'usual' && (s.stage === 'lie' || s.stage === 'water') && /^(sleepwear|underwear|towel|nude|hidden)$/.test(lw)) s.player_wear = lw;
  }
  return s;
}

/* ---------- 模板共用 ---------- */
/* 衣服：usual＝角色欄的平常衣服（第三人稱的玩家＝玩家造型的衣服） */
function farmShotWear_(wear, tags, usual, face, stage) {
  if (wear === 'hidden') return 'convenient censoring';   /* 照重寫前的做法：只寫這一個，NovelAI 自己用蒸氣、頭髮、手臂、被子、角度遮 */
  return wear === 'nude' ? (face ? 'nude, collarbone' : 'nude') : wear === 'sleepwear' ? 'white sleepwear, loose neckline' : wear === 'underwear' ? 'dudou, bare shoulders, bare arms' : wear === 'towel' ? 'naked towel, bare shoulders'
    : wear === 'open' ? [farmShotNoArmor_(usual), 'open clothes, off shoulder'].filter(Boolean).join(', ') : wear === 'other' && tags ? tags : usual || '';
}
/* 衣服半脫（open）時拿掉盔甲、頭冠這類硬配件：實測 2026-12-01 燕紅綾被解開衣服時還戴著金肩甲 */
function farmShotNoArmor_(t) { return String(t || '').split(/\s*,\s*/).filter(function (x) { return x && !/armou?r|pauldron|gauntlet|helmet|crown|bracer/i.test(x); }).join(', '); }
/* 平常那套衣服：一般畫面（talk、站或坐、她穿平常衣服）才帶招牌配件，跟舊導演同一個 farmGear_；親密、床上、水裡不帶 */
function farmShotUsual_(s, p) {
  const g = FARM_CAST_[p.id];
  return s.shot === 'talk' && p.wear === 'usual' && (s.stage === 'stand' || s.stage === 'sit') && typeof farmGear_ === 'function' ? farmGear_(p.id, '', {}) : g.outfit;
}
/* 時段與光線：由遊戲時間決定，不讓導演寫 */
function farmShotTime_(time, indoor) {
  const m = String(time || '').match(/(\d{1,2})[:：]\d{2}/); if (!m) return '';
  const h = Number(m[1]) % 24;
  return h < 5 || h >= 19 ? (indoor ? 'night, dim lighting, candlelight' : 'night, moonlight') : h < 7 ? 'early morning' : h < 17 ? 'day' : 'sunset';
}
const FARM_SHOT_INDOOR_RE_ = /\b(bedroom|bed|room|indoors?|interior|tavern|shop|house|hall|kitchen|study|canopy|table|bathhouse|inn|casino|clinic|office|workshop)\b/i;
function farmShotScene_(s, ctx) {
  const bg = s.bg || (s.stage === 'water' ? 'onsen' : ''), indoor = FARM_SHOT_INDOOR_RE_.test(bg);
  return [bg, s.stage === 'water' && !/steam/i.test(bg) ? 'steam' : '', farmShotTime_(ctx && ctx.time, indoor)].filter(Boolean).join(', ');
}
/* 身體姿態（一般鏡頭用）：站、坐、躺、泡在水裡 */
function farmShotStage_(stage, third) {
  return stage === 'sit' ? 'sitting' : stage === 'lie' ? (third ? 'lying on side, on bed' : 'lying on side, on bed, head on pillow') : stage === 'water' ? 'partially submerged, wet hair, wet skin' : 'standing';
}
const FARM_SHOT_ROW_X_ = { 1: [0.5], 2: [0.3, 0.7], 3: [0.2, 0.5, 0.8], 4: [0.1, 0.35, 0.65, 0.9] };
function farmShotJoin_() { return Array.prototype.slice.call(arguments).filter(Boolean).join(', ').split(/\s*,\s*/).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(', '); }

/* ---------- 第一人稱模板：玩家是鏡頭，只畫她（們）的動作與反應 ---------- */
/* 玩家的嘴／鼻／手在她身上某處：鏡頭對準那個部位，她在畫面裡反應 */
const FARM_SHOT_POV_PART_ = {
  lips: ['close-up, face focus', 'looking at viewer, parted lips, blush'],
  cheek: ['close-up, face focus', 'looking at viewer, blush, one eye closed'],
  forehead: ['close-up, face focus, from above', 'closed eyes, blush, smile'],
  ear: ['close-up, from side, ear focus', 'profile, blush, closed eyes, head tilt'],
  hair: ['close-up, from above', 'looking up at viewer, blush, smile'],
  neck: ['close-up, neck focus', 'head tilt, head back, closed eyes, blush, parted lips, neck, collarbone'],
  nape: ['close-up, from behind, nape', 'back to viewer, blush, head down'],
  shoulder: ['close-up, from side, shoulder focus', 'bare shoulders, head tilt, closed eyes, blush'],
  collarbone: ['close-up, collarbone focus', 'head back, closed eyes, blush, collarbone'],
  chest: ['close-up, from below, breasts', 'looking down at viewer, blush, parted lips'],
  belly: ['close-up, from below, navel, stomach', 'looking down at viewer, blush'],
  waist: ['upper body, from below, stomach', 'looking down at viewer, blush'],
  thigh: ['from above, thighs, thigh focus', 'sitting, looking down at viewer, blush'],
  back: ['upper body, from behind, back focus', 'back to viewer, looking back at viewer, blush'],
  hand: ['upper body', 'reaching toward viewer, outstretched hand, looking at viewer, blush'],
  armpit: ['upper body, armpit focus', 'arm up, armpits, looking at viewer, blush'],
  leg: ['from below, legs, leg focus', 'sitting, leg up, looking down at viewer, blush'],
  foot: ['from below, feet, foot focus', 'sitting, barefoot, leg up, looking down at viewer, blush'],
};
/* 玩家只是盯著看某個部位：[鏡頭, 她的姿勢與反應, 負面] */
const FARM_SHOT_POV_GAZE_ = {
  butt: ['cowboy shot, from behind, ass focus', 'back to viewer, looking back at viewer, over shoulder', 'face focus, portrait, lying on side'],
  chest: ['close-up, breast focus, upper body', 'looking at viewer, parted lips', 'full body'],
  belly: ['from above, navel focus, stomach focus, upper body', 'lying on back, on bed, arms at sides, looking at viewer', 'lying on stomach, lying on side, face focus'],
  legs: ['full body, leg focus, from below', 'sitting, legs together, knees together, barefoot, looking at viewer', 'face focus, portrait'],
  waist: ['cowboy shot, waist focus, from side', 'hand on own hip, looking at viewer', 'face focus, portrait'],
  back: ['upper body, from behind, back focus', 'back to viewer, looking back at viewer', ''],
  collarbone: ['close-up, collarbone focus, upper body', 'head tilt, head back, looking at viewer, collarbone, bare shoulders', 'lying on side, lying on stomach'],
  face: ['1.4::close-up, face focus, portrait::', 'face close, looking at viewer', 'upper body, cowboy shot, full body, wide shot, hands'],
};
/* 回傳 { eyes 鏡頭, act 每位「一起做」的人的動作, expr 表情（空＝用她的 mood）, face 是否臉部特寫, uc, charUc } */
function farmShotPovCore_(s, n) {
  const lie = s.stage === 'lie', water = s.stage === 'water', her = s.doer === 'her', multi = n > 1;
  const place = lie ? 'on bed' : water ? 'partially submerged, wet skin' : '';
  if (s.gaze && FARM_SHOT_POV_GAZE_[s.gaze]) { const z = FARM_SHOT_POV_GAZE_[s.gaze]; return { eyes: z[0], act: farmShotJoin_(z[1], z[1].indexOf('lying') >= 0 ? '' : place, 'blush, embarrassed'), expr: 'noblend', face: s.gaze === 'face', uc: farmShotJoin_('pov hands', z[2]) }; }
  if (s.shot === 'kiss') {
    /* 口對口（Alsea 2026-12-01）：餵口水＝她俯身在上、舌尖垂下口水；餵藥／嚼碎餵食＝嘴對嘴渡過去。玩家餵她時她仰躺接著（生病躺床最常見） */
    if (s.feed && !multi) {
      if (s.feed === 'saliva') return { eyes: 'close-up, face focus, from below', act: farmShotJoin_('leaning over viewer, looking down at viewer, tongue out, saliva drip, saliva string, half-closed eyes', lie ? 'on bed' : ''), expr: 'blush', face: true, uc: 'pov hands' };
      const what = s.feed === 'medicine' ? 'liquid in mouth, mouth-to-mouth feeding' : 'food in mouth, mouth-to-mouth feeding';
      if (s.doer === 'partner' || s.over === 'partner') return { eyes: 'close-up, face focus, from above', act: farmShotJoin_('lying on back', lie ? 'on bed, pillow' : '', s.feed === 'medicine' ? 'sick, sweat, flushed face' : '', 'looking up at viewer, parted lips, waiting for kiss, half-closed eyes'), expr: 'blush', face: true, uc: 'pov hands' };
      return { eyes: 'close-up, face focus', act: farmShotJoin_('leaning forward, facing viewer, incoming kiss, closed eyes', what), expr: 'blush', face: true, uc: 'pov hands' };
    }
    const base = farmShotJoin_('facing viewer, looking at viewer, incoming kiss, half-closed eyes', s.tongue ? 'tongue out, saliva trail' : 'parted lips');
    if (multi) return { eyes: 'close-up, face focus, faces close together, all looking at viewer', act: base, expr: 'blush', face: true, uc: 'yuri, girls kissing each other, pov hands', charUc: FARM_KISS_CHAR_UC_ };
    if (s.over === 'partner') return { eyes: 'close-up, face focus, from above', act: farmShotJoin_('lying on back', lie ? 'on bed, pillow' : '', base), expr: 'blush', face: true, uc: 'pov hands' };
    if (s.lap) return { eyes: 'close-up, face focus, from above', act: farmShotJoin_('sitting on lap, leaning forward', base.replace('looking at viewer', 'looking up at viewer')), expr: 'blush', face: true, uc: 'pov hands' };   /* 她坐在玩家腿上親：玩家低頭看她 */
    if (s.over === 'her') return { eyes: 'close-up, face focus, from below', act: farmShotJoin_(lie ? 'on top, hair hanging down' : '', 'leaning forward', base.replace('looking at viewer', 'looking down at viewer')), expr: 'blush', face: true, uc: 'pov hands' };
    return { eyes: '1.3::close-up, face focus, portrait::', act: farmShotJoin_('head tilt', base), expr: 'blush', face: true, uc: 'pov hands, cowboy shot, full body, kneeling, wide shot, sitting' };
  }
  /* 躺著一上一下、沒有別的重點動作：她在上＝從下往上看她撐在上方；她在下＝從上往下看她仰躺（r2 p-over） */
  if (lie && s.over !== 'none' && (s.shot === 'talk' || s.shot === 'hug' || (s.shot === 'rest' && s.part !== 'lap' && s.part !== 'chest' && s.part !== 'belly'))) {
    const after = s.after ? 'sweat, messy hair, heavy breathing' : '';
    if (s.over === 'her') return { eyes: 'on top, from below, upper body', act: farmShotJoin_('looking down at viewer, arms supporting body, hair hanging down, on bed', after), expr: '', uc: 'pov hands, lying on side, head on pillow' };
    return { eyes: 'from above, upper body', act: farmShotJoin_('lying on back, on bed, looking up at viewer, hair spread out', after), expr: '', uc: 'pov hands' };
  }
  if (s.shot === 'hold') {   /* 抱起來、坐上去、壓著：her＝她是動的那個人 */
    const H = {
      princess: her ? ['close-up, from below, face focus', 'looking down at viewer, face close, smile'] : ['upper body, from above, face focus', 'being carried, head on viewer\'s chest, arms around viewer\'s neck, looking up at viewer, face close, blush, smile', 'upside-down, lying on bed, pillow, bed sheet, on back, lower body, legs, thighs, spread arms, outstretched arms, invisible man, transparent, ghost, 1boy, male'],   /* 玩家透明化（Alsea 2026-12-01）：只畫被抱起來的她會擺的姿勢；不畫透明人 */
      piggyback: her ? ['close-up, from behind', 'back to viewer, looking back at viewer, face close, smile'] : ['close-up, from side, face focus', 'face close, cheek-to-cheek, arms around viewer\'s neck, looking at viewer, smile'],
      lap: her ? ['cowboy shot, from above', 'straddling, sitting on lap, thighs, leaning forward, looking up at viewer, face close, blush, smile'] : ['close-up, from below, face focus', 'looking down at viewer, face close, blush, smile'],   /* 她坐玩家腿上＝玩家低頭看她；玩家坐她腿上＝抬頭看她（Alsea 2026-12-01） */
      straddle: her ? ['on top, from below, upper body', 'straddling, looking down at viewer, leaning forward, hair hanging down'] : ['from above, upper body', 'lying on back, looking up at viewer, hair spread out'],
      wall: her ? ['close-up, face focus', 'kabedon, leaning forward, looking at viewer, arm extended toward viewer'] : ['upper body', 'against wall, back against wall, looking up at viewer, hands on own chest'],
      arm: ['close-up, face focus', 'face close, looking at viewer, blush, smile'] }[s.how];
    return { eyes: H[0], act: farmShotJoin_(H[1], s.carryKiss ? 'puckered lips, half-closed eyes' : '', water ? place : ''), expr: '', face: /face focus/.test(H[0]), uc: farmShotJoin_('pov hands', H[2] || '') };
  }
  if (s.shot === 'hug') {
    if (s.behind && !her) return { eyes: 'upper body, from behind', act: farmShotJoin_('back to viewer, looking back at viewer', place), expr: '', uc: 'pov hands' };
    if (s.behind && her) return { eyes: 'close-up, face focus, from side', act: farmShotJoin_('pov, hug from behind, profile, face next to viewer\'s face, cheek-to-cheek, chin on viewer\'s shoulder, closed eyes, smile, arms around viewer\'s neck', place), expr: '', uc: 'pov hands, lying, on bed, pillow, ' + FARM_SHOT_POV_ACT_UC_ };   /* 她從背後抱玩家：臉從玩家肩旁貼近鏡頭（Alsea 2026-12-01：不畫透明人） */
    const after = s.after ? 'sweat, messy hair, heavy breathing' : '';
    if (lie) return { eyes: multi ? 'upper body, from above' : 'close-up, from above', act: farmShotJoin_('lying on side, on bed', her || s.doer === 'both' ? 'incoming hug, face close' : '', 'looking at viewer', after), expr: '', uc: 'pov hands' };
    return { eyes: 'upper body', act: farmShotJoin_(s.doer === 'partner' ? 'looking up at viewer, leaning forward, face close' : 'incoming hug, leaning forward, face close, looking at viewer', place, after), expr: '', uc: 'pov hands' };
  }
  if (s.shot === 'rest' && s.how === 'armpillow') return her ? { eyes: 'close-up, from side, face focus', act: 'lying on side, on bed, head on arm, face close, looking at viewer, sleepy, smile', expr: 'noblend', face: true, uc: 'pov hands' } : { eyes: 'close-up, from below, face focus', act: 'lying on back, on bed, looking down at viewer, face close, gentle smile', expr: 'noblend', face: true, uc: 'pov hands' };
  if (s.shot === 'rest') {
    const after = s.after ? 'sweat, messy hair, heavy breathing' : '';
    if (!her) {   /* 玩家的頭靠在她身上：鏡頭在那個部位往上看她 */
      if (s.part === 'lap') return { eyes: 'lap pillow, pov, from below, upper body, face focus', act: farmShotJoin_('looking down at viewer', after), expr: '', uc: 'pov hands, from above, full body, lower body' };   /* 只寫 from below 會畫成正面全身（r1 金樣 p-lap） */
      if (s.part === 'chest' || s.part === 'belly') return { eyes: 'close-up, from below, breasts', act: farmShotJoin_(lie ? 'lying on back, on bed' : '', 'looking down at viewer', after), expr: '', uc: 'pov hands, full body' };
      if (s.part === 'back' || s.part === 'nape' || s.behind) return { eyes: 'close-up, from behind, back focus', act: farmShotJoin_('back to viewer', place), expr: '', uc: 'pov hands' };
      return { eyes: 'close-up, from side, face focus', act: farmShotJoin_('looking at viewer, head tilt', place, after), expr: '', face: true, uc: 'pov hands' };
    }
    /* 她的頭靠在玩家身上：鏡頭從上往下看她 */
    if (s.part === 'lap') return { eyes: 'close-up, from above', act: farmShotJoin_('lying on back, looking up at viewer, hair spread out', after), expr: '', face: true, uc: 'pov hands, full body' };
    if (lie) return { eyes: 'close-up, from above, pov', act: farmShotJoin_('lying on stomach, head on chest, looking up at viewer, face close, hair spread out', after), expr: '', face: false, uc: 'pov hands, standing, full body, wide shot, solo focus, lying on bed' };   /* 躺著枕在玩家胸口：低頭看她趴在身上（實測 2026-12-01：寫 upper body＋on bed 會畫成她一個人遠遠躺在床上） */   /* 躺著枕在玩家胸口：低頭看她趴在身上 */
    return { eyes: multi ? 'upper body, from above' : 'close-up, from above', act: farmShotJoin_('leaning forward, head tilt, looking up at viewer', water ? place : '', after), expr: '', face: !multi, uc: 'pov hands' };
  }
  if (s.shot === 'touch' && s.how !== 'none') {   /* 臉和手的小動作：her＝她是動手的人 */
    const G = {
      forehead: ['close-up, face focus', 'face close, closed eyes, blush, smile'],
      nuzzle: ['close-up, face focus', 'face close, closed eyes, blush, smile, head tilt'],
      whisper: her ? ['close-up, from side', 'whispering, leaning in, hand to own mouth, face close, half-closed eyes'] : ['close-up, from side, ear focus', 'profile, blush, head tilt, listening, looking away'],
      chin: her ? ['upper body', 'reaching toward viewer, outstretched hand, looking at viewer, face close'] : ['close-up, face focus, from above', 'head tilted up, looking up at viewer, blush, parted lips'],
      cup: her ? ['close-up, face focus', 'reaching toward viewer, outstretched arms, looking at viewer, face close'] : ['close-up, face focus', 'face close, looking up at viewer, blush, parted lips'],
      fingers: ['upper body', 'reaching toward viewer, outstretched hand, looking at viewer, smile'],
      feed: her ? ['upper body', 'feeding, incoming food, holding spoon, reaching toward viewer, looking at viewer'] : ['close-up, face focus', 'open mouth, food in front of mouth, eating, leaning forward'],
      wipe: her ? ['close-up', 'face close, holding handkerchief, arm extended toward viewer, looking at viewer'] : ['close-up, face focus', 'face close, looking at viewer, blush, smile'] }[s.how];
    const C = {
      wash: her ? ['upper body', 'holding washcloth, soap bubbles, reaching toward viewer, wet, looking at viewer'] : ['upper body, from behind', farmShotJoin_('back to viewer, sitting, wet, soap bubbles, looking back at viewer', s.part === 'hair' ? 'foam on hair, shampoo' : '')],
      dry: her ? ['upper body', 'holding towel, reaching toward viewer, looking at viewer, smile'] : ['close-up, face focus', 'towel on head, wet hair, one eye closed, looking up at viewer'],
      massage: her ? ['upper body, from below', 'leaning forward, looking down at viewer, reaching toward viewer'] : lie ? ['from above, upper body', 'lying on stomach, on bed, head on pillow, looking back at viewer, relaxed'] : ['upper body, from behind', 'back to viewer, sitting, looking back at viewer, relaxed'],
      tuck: her ? ['upper body, from below', 'leaning forward, holding blanket, looking down at viewer, gentle smile'] : ['from above, upper body', 'lying on back, on bed, under covers, blanket, sleepy, looking up at viewer'] }[s.how];
    if (C) return { eyes: C[0], act: C[1], expr: /smile/.test(C[1]) ? 'noblend' : '', uc: 'pov hands' };
    return { eyes: G[0], act: farmShotJoin_(G[1], lie ? 'on bed' : water ? place : ''), expr: /smile/.test(G[1]) ? 'noblend' : '', face: /face focus/.test(G[0]), uc: 'pov hands' };
  }
  if (s.shot === 'touch') {
    if (!her) {
      const t = s.behind && /^(chest|belly)$/.test(s.part) ? ['upper body, from behind', 'back to viewer, looking back at viewer, blush, parted lips'] : s.behind && /^(hair|neck|shoulder|ear|waist)$/.test(s.part) ? ['upper body, from behind', 'back to viewer, blush'] : FARM_SHOT_POV_PART_[s.part] || FARM_SHOT_POV_PART_.cheek;   /* 玩家在她背後（梳頭、從後面親）：畫她的背影 */
      if (lie && !s.behind && s.part === 'collarbone') return { eyes: 'close-up, from above, collarbone focus', act: farmShotJoin_('lying on back, on bed, head on pillow, head tilt, closed eyes, blush, parted lips, collarbone', water ? place : ''), expr: 'noblend', face: false, uc: 'pov hands, upside-down, head back, from below' };   /* 躺著被親／舔鎖骨：head back＋躺著 V4.5 三張全倒過來（2026-12-01 r2） */
      return { eyes: t[0], act: farmShotJoin_(t[1], /lying|sitting/.test(t[1]) ? '' : lie ? 'lying on back, on bed' : '', water ? place : ''), expr: 'noblend', face: /face focus/.test(t[0]), uc: lie ? 'pov hands, upside-down' : 'pov hands' };   /* 躺著被舔鎖骨：V4.5 常畫成頭下腳上（2026-12-01） */
    }
    /* 她對玩家做：嘴＝湊上來（不是嘴對嘴就不寫 incoming kiss）；手＝朝鏡頭伸手 */
    if (s.by === 'hand') return { eyes: 'upper body', act: farmShotJoin_('reaching toward viewer, outstretched hand, looking at viewer', lie ? 'lying on side, on bed' : '', water ? place : ''), expr: '', uc: 'pov hands' };
    /* 她親或舔玩家胸口以下：玩家低頭看她，她抬眼看鏡頭 */
    if (s.by !== 'nose' && /^(chest|belly|waist|thigh|leg|foot|hand|collarbone)$/.test(s.part)) return { eyes: 'from above, upper body', act: farmShotJoin_('leaning forward, looking up at viewer', s.by === 'tongue' ? 'tongue out, licking, open mouth' : 'puckered lips', place), expr: 'blush', uc: 'pov hands' };
    return { eyes: 'close-up, face focus', act: farmShotJoin_('leaning forward, head tilt, closed eyes', s.by === 'nose' ? 'sniffing' : s.by === 'tongue' ? 'tongue out, licking, open mouth' : 'puckered lips', place), expr: 'blush', face: true, uc: 'pov hands' };
  }
  return null;   /* talk／other：走一般畫面 */
}
/* 第一人稱、玩家透明化（Alsea 2026-12-01）：想像玩家不存在，只畫她被這樣時會擺的姿勢；多人時照玩家的話指定是哪一位 */
const FARM_SHOT_POV_ACT_ = {
  behind: 'foreground, face close to viewer, very close, partially visible, from side, chin on shoulder, head tilt, looking at viewer, smile',
  lap: 'sitting on lap, straddling, leaning forward, arms around neck, looking up at viewer, face close, incoming kiss',
  lap2: 'foreground, very close, sitting on lap, looking up at viewer, face close, incoming kiss, half-closed eyes',
  side2: 'from side, partially visible, leaning in, head on viewer\'s shoulder, looking at viewer, smile',
  behind2: 'foreground, face close to viewer, very close, partially visible, head tilt, closed eyes, puckered lips, kissing viewer\'s neck' };   /* 兩位時，背後抱的那位：臉從玩家肩旁貼近鏡頭，不寫 hug（會抱到另一位） */
const FARM_SHOT_POV_ACT_UC_ = 'from behind, back, back to viewer, looking back, invisible man, transparent, ghost';
function farmShotPov_(s, ctx) {
  const drawn = s.people.slice(), pairW = false, multiAct = drawn.length > 1 && drawn.some(function (p) { return p.povAct; });   /* 第一人稱不畫女生之間互動：每一位都對著玩家（Alsea 2026-12-01：兩位一起時親的是玩家，不是彼此） */
  const joiners = drawn.filter(function (p) { return p.role === 'lead' || (p.role === 'same' && !pairW); });
  const core = pairW ? null : farmShotPovCore_(s, joiners.length);
  const pair = pairW ? farmShotPair_(s, false) : null, partnerId = pairW ? (drawn.filter(function (p) { return p.role === 'same'; })[0] || {}).id : '';
  const solo = s.shot === 'talk' && FARM_SHOT_SOLO_TAGS_[s.how] ? FARM_SHOT_SOLO_TAGS_[s.how] : '';
  const frame = s.shot === 'talk' || !core ? (solo && drawn.length === 1 ? FARM_SHOT_SOLO_EYES_[s.how] : drawn.length > 1 ? 'upper body' : s.frame === 'full' ? 'full body' : s.frame === 'face' ? 'close-up, face focus' : 'upper body') : '';
  const eyes = multiAct ? (drawn.some(function (p) { return p.povAct === 'lap'; }) ? 'close-up, face focus, from above' : 'close-up, face focus') : pair ? pair.eyes : core ? core.eyes : frame;
  const line = function (p) {
    const g = FARM_CAST_[p.id], mood = FARM_SHOT_MOOD_TAGS_[p.mood] || 'smile';
    const mine = pair ? (p.role === 'lead' ? pair.a : p.id === partnerId ? pair.b : '') : core && p.povAct ? FARM_SHOT_POV_ACT_[p.povAct + '2'] : core && multiAct && (p.role === 'lead' || p.role === 'same' || p.role === 'near') ? FARM_SHOT_POV_ACT_.side2 : core && (p.role === 'lead' || p.role === 'same') ? core.act : '';
    const face = !!(core && core.face && mine);
    const wear = farmShotWear_(p.wear, p.wear_tags, farmShotUsual_(s, p), face, s.stage);
    if (mine) return farmShotJoin_(g.look, wear, pair ? mood : core.expr === 'noblend' ? '' : core.expr || mood, mine);
    return farmShotJoin_(g.look, wear, mood, p.role === 'far' && drawn.length > 1 ? 'in background, distant' : '', solo && p.role === 'lead' ? (drawn.length > 1 ? solo.replace(/from behind, /, '') : solo) : farmShotStage_(s.stage, false), FARM_SHOT_OWN_POV_[p.own] || '', p.pose, s.frame === 'full' && drawn.length === 1 ? '' : 'looking at viewer');
  };
  const n = drawn.length, girls = n;
  let uc = FARM_IMG_YOUNG_UC_ + ', 1boy, ' + (girls + 1) + 'girls' + (core && core.uc ? ', ' + core.uc : ', pov hands') + (pair && pair.uc ? ', ' + pair.uc : '') + ', selfie' + (girls > 1 ? ', yuri, girls kissing each other, hugging each other' + (drawn.some(function (p) { return p.povAct; }) ? ', cheek-to-cheek' : '') : '') + (core && /reaching|outstretched/.test(core.act) ? '' : ', outstretched arm, outstretched hand, reaching toward viewer');
  const scene = farmShotScene_(s, ctx);
  if (n === 1) return { prompt: farmShotJoin_('1girl, solo, adult woman', FARM_IMG_STYLE_, eyes, scene, line(drawn[0])), chars: null, uc: uc, land: false };
  /* 多人：一排、平均拉開；被劇情放遠的人（far）排到最外側 */
  const order = drawn.filter(function (p) { return p.role !== 'far'; }), far = drawn.filter(function (p) { return p.role === 'far'; });
  const row = far.length ? (far.length > 1 ? [far[0]].concat(order, far.slice(1)) : order.concat(far)) : order, xs = FARM_SHOT_ROW_X_[row.length] || FARM_SHOT_ROW_X_[4];
  const chars = row.map(function (p, i) { return { prompt: 'girl, ' + line(p), look: FARM_CAST_[p.id].look, center: { x: xs[i], y: p.role === 'far' ? 0.38 : 0.5 }, uc: FARM_IMG_YOUNG_UC_ + (core && core.charUc && (p.role === 'lead' || p.role === 'same') ? ', ' + core.charUc : '') }; });
  farmHairApart_(chars);
  chars.forEach(function (c) { delete c.look; });
  return { prompt: farmShotJoin_(farmGirlsTag_(girls) + ', adult women', FARM_IMG_STYLE_, eyes, scene), chars: chars, uc: uc, land: true };
}

/* ---------- 兩人互動模板（第三人稱的她＋玩家；或第一人稱裡兩位女生互相）：回傳 { eyes, a 她的動作, b 對方的動作, ax, bx, uc } ---------- */
const FARM_SHOT_PAIR_MOUTH_ = { cheek: 'kissing cheek', forehead: 'kissing forehead', ear: 'kissing ear', hair: 'kissing hair', neck: 'kissing neck', nape: 'kissing neck', shoulder: 'kissing shoulder', collarbone: 'kissing neck', chest: 'face in another\'s chest', belly: 'kissing stomach', thigh: 'kissing thigh', waist: 'kissing stomach', back: 'kissing back', hand: 'kissing hand', armpit: 'kissing armpit', leg: 'kissing leg', foot: 'kissing foot' };
const FARM_SHOT_PAIR_LICK_ = { cheek: 'licking another\'s cheek', forehead: 'licking another\'s face', ear: 'licking ear', hair: 'licking another\'s face', neck: 'licking another\'s neck', nape: 'licking another\'s neck', shoulder: 'licking shoulder', collarbone: 'licking another\'s neck', chest: 'licking breast', belly: 'licking stomach', thigh: 'licking thigh', waist: 'licking stomach', back: 'licking back', hand: 'licking finger', armpit: 'licking armpit', leg: 'licking leg', foot: 'licking foot' };
const FARM_SHOT_PAIR_HAND_ = { lips: 'finger to another\'s mouth', cheek: 'hand on another\'s cheek', forehead: 'hand on another\'s forehead', ear: 'hand on another\'s ear', hair: 'headpat', neck: 'hand on another\'s neck', nape: 'hand on another\'s neck',
  shoulder: 'hands on another\'s shoulders', collarbone: 'hand on another\'s shoulder', chest: 'grabbing another\'s breast', belly: 'hand on another\'s stomach', thigh: 'hand on another\'s thigh', waist: 'hand on another\'s waist', back: 'hand on another\'s back', hand: 'holding hands', armpit: 'hand on another\'s armpit', leg: 'hand on another\'s leg', foot: 'holding another\'s foot' };
function farmShotPair_(s, withPlayer) {
  const lie = s.stage === 'lie', water = s.stage === 'water', her = s.doer === 'her', both = s.doer === 'both';
  const base = lie ? '' : water ? 'partially submerged, wet skin' : s.stage === 'sit' ? 'sitting' : 'standing';
  const lying = lie ? 'lying on side, on bed' : '';
  /* src＝動手的人、dst＝被動的人；最後再依 doer 換回她／對方 */
  const out = function (eyes, src, dst, extra) { const o = Object.assign({ eyes: eyes, ax: 0.4, bx: 0.6, ay: 0.5, by: 0.5 }, extra || {}); if (her || both) { o.a = src; o.b = dst; } else { o.a = dst; o.b = src; } return o; };
  const top = s.over === 'her' ? 'a' : s.over === 'partner' ? 'b' : '';
  const stack = function (o) {   /* 一上一下：上面的人俯身，下面的人仰躺 */
    if (!top || s.part === 'lap') return o;
    const sit = s.stage === 'sit', up = sit ? 'sitting, leaning forward, looking down at another' : 'on top, leaning forward, looking down at another', down = sit ? 'lying on back, head on lap, looking up at another' : 'lying on back, looking up at another';   /* 坐著＝膝枕姿勢（坐的人俯身）；躺著＝一上一下 */
    o.a = farmShotJoin_(top === 'a' ? up : down, o.a.replace(/(^|, )(standing|sitting|lying on side|on bed|facing another)(?=,|$)/g, '')); o.b = farmShotJoin_(top === 'b' ? up : down, o.b.replace(/(^|, )(standing|sitting|lying on side|on bed|facing another)(?=,|$)/g, ''));
    o.ax = o.bx = 0.5; if (top === 'a') { o.ax = 0.45; o.bx = 0.55; o.ay = 0.5; o.by = 0.7; } else { o.ax = 0.55; o.bx = 0.45; o.ay = 0.7; o.by = 0.5; }
    return o;
  };
  if (s.shot === 'kiss') {
    const k = s.feed === 'saliva' ? 'mutual#french kiss, tongue, saliva trail, saliva swap' : s.feed === 'medicine' ? 'mutual#kiss, mouth-to-mouth feeding, liquid in mouth' : s.feed === 'food' ? 'mutual#kiss, mouth-to-mouth feeding, food in mouth' : s.tongue ? 'mutual#french kiss, tongue, saliva trail' : 'mutual#kiss';
    if (s.lap) return out('cowboy shot, from side', farmShotJoin_('source#sitting on lap, straddling, facing another, arms around another\'s neck', k, 'closed eyes, blush'), farmShotJoin_('target#sitting, arms around another\'s waist', k, 'closed eyes, blush'), { ax: 0.45, bx: 0.55, ay: 0.45, by: 0.55, uc: 'lying, on back, on top' });   /* 她坐在玩家腿上親（實測 2026-12-01 畫成躺著） */
    const t = farmShotJoin_(k, 'facing another, closed eyes, blush', lying || base);
    return stack({ eyes: 'upper body, from side', a: t, b: t, ax: 0.4, bx: 0.6, ay: 0.5, by: 0.5 });
  }
  if (s.shot === 'hug') {
    const after = s.after ? 'sweat, messy hair' : '';
    if (s.behind && !both) return out(lie ? 'hug from behind, spooning' : 'hug from behind, upper body', farmShotJoin_('source#hug from behind, behind another, arms around waist', lying || base), farmShotJoin_('target#hug from behind, back to another', lying || base, after),
      { ax: her ? 0.55 : 0.45, bx: her ? 0.45 : 0.55, ay: her ? 0.45 : 0.55, by: her ? 0.55 : 0.45, uc: 'face to face, facing another' });   /* 抱人的在後上方、被抱的在前下方（r1 金樣 t-hug） */
    if (both) { const t = farmShotJoin_('mutual#hug, facing another, arms around another', lying || base, after); return stack({ eyes: 'upper body', a: t, b: t, ax: 0.4, bx: 0.6, ay: 0.5, by: 0.5 }); }
    return stack(out('upper body', farmShotJoin_('source#hug, arms around another, facing another', lying || base), farmShotJoin_('target#hug, facing another', lying || base, after)));
  }
  if (s.shot === 'hold') {   /* src＝抱人的、壓人的、坐上去的那個人 */
    const rear = s.behind;
    if (s.how === 'princess') return out('full body', 'source#princess carry, carrying person, arms under another\'s knees, standing', 'target#princess carry, carried, legs up, feet off ground, arms around another\'s neck, looking at another, blush');
    if (s.how === 'piggyback') return out('full body', 'source#piggyback, carrying person, standing, leaning forward', 'target#piggyback, on another\'s back, arms around another\'s neck, smile', { ax: her ? 0.45 : 0.55, bx: her ? 0.55 : 0.45, ay: her ? 0.55 : 0.4, by: her ? 0.4 : 0.55 });
    if (s.how === 'lap') return out('cowboy shot', farmShotJoin_('source#sitting on lap, sitting on person', rear ? 'back to another, leaning back' : 'facing another, arms around another\'s neck'), farmShotJoin_('target#sitting on lap, sitting', rear ? 'arms around another\'s waist, behind another' : 'arms around another\'s waist, looking at another'), { ax: 0.5, bx: 0.5, ay: her ? 0.45 : 0.6, by: her ? 0.6 : 0.45 });
    if (s.how === 'straddle') return out('cowboy shot', 'source#straddling, sitting on person, sitting on another\'s lap, facing another, looking down at another, hands on another\'s shoulders', farmShotJoin_('target#straddling', lie ? 'lying on back, on bed, looking up at another' : 'sitting, leaning back, looking up at another'), { ax: 0.5, bx: 0.5, ay: her ? 0.42 : 0.68, by: her ? 0.68 : 0.42 });
    if (s.how === 'wall') return out('upper body, from side', 'source#kabedon, hand on wall, arm extended, leaning forward, looking at another, standing', 'target#kabedon, against wall, back against wall, looking at another, blush, standing');
    return out('upper body', farmShotJoin_('source#arm hug, holding another\'s arm, leaning on another, smile', base), farmShotJoin_('target#arm hug, looking at another', base));
  }
  if (s.shot === 'rest' && s.how === 'armpillow') return out('upper body', 'source#lying on another\'s arm, arm pillow, head on another\'s arm, lying, on side, on bed, closed eyes', 'target#arm pillow, lying, on back, on bed, arm extended, outstretched arm, looking at another');
  if (s.shot === 'rest') {   /* src＝靠上去的人 */
    const after = s.after ? 'sweat, messy hair' : '';
    if (s.part === 'lap') return out('', 'lying on back, head on lap, looking up at another', 'sitting, lap pillow, looking down at another', { ax: her ? 0.45 : 0.55, bx: her ? 0.55 : 0.45, ay: her ? 0.7 : 0.5, by: her ? 0.5 : 0.7 });
    if (s.part === 'chest' || s.part === 'belly') return out('upper body', farmShotJoin_('source#head on chest, head on another\'s chest, closed eyes', lie ? 'lying on side, on bed' : base, after), farmShotJoin_('target#head on chest', lie ? 'lying on back, on bed' : base, 'arm around another', after));
    if (s.part === 'back' || s.behind) return out('upper body', farmShotJoin_('source#leaning on back, head on another\'s back, closed eyes', base), farmShotJoin_('target#leaning on back, back to another', base));
    return out('upper body', farmShotJoin_('source#leaning on shoulder, head on another\'s shoulder, closed eyes', lying || base, after), farmShotJoin_('target#leaning on shoulder', lying || base, after));
  }
  if (s.shot === 'touch' && s.how !== 'none') {   /* 臉和手的小動作：src＝動手的人 */
    const pose = lying || base, m2 = function (t) { const x = farmShotJoin_(t, pose); return { eyes: 'upper body, from side', a: x, b: x, ax: 0.4, bx: 0.6, ay: 0.5, by: 0.5 }; };
    if (s.how === 'forehead') return m2('mutual#forehead-to-forehead, facing another, closed eyes, smile');
    if (s.how === 'nuzzle') return m2('mutual#cheek-to-cheek, closed eyes, smile');
    if (s.how === 'fingers') return m2('mutual#interlocked fingers, holding hands, facing another, looking at another');
    const C = {
      wash: [farmShotJoin_('source#washing another\'s ' + (s.part === 'hair' ? 'hair' : 'back'), 'holding washcloth, behind another, sitting'), farmShotJoin_('target#washing another\'s ' + (s.part === 'hair' ? 'hair, foam on hair, shampoo' : 'back'), 'back to another, sitting, wet, soap bubbles')],
      dry: ['source#drying another\'s hair, holding towel, standing', 'target#drying another\'s hair, towel on head, wet hair, sitting, closed eyes'],
      massage: lie ? ['source#massage, hands on another\'s back, kneeling, leaning forward', 'target#massage, lying on stomach, on bed, head on pillow, closed eyes, relaxed'] : ['source#massage, hands on another\'s shoulders, behind another, standing', 'target#massage, sitting, back to another, closed eyes, relaxed'],
      tuck: ['source#holding blanket, leaning forward, looking down at another, sitting', 'target#lying on back, on bed, under covers, blanket, sleepy, looking up at another'] }[s.how];
    if (C) return out(s.how === 'massage' && lie || s.how === 'tuck' ? 'cowboy shot' : 'upper body', C[0], C[1], s.how === 'massage' && lie || s.how === 'tuck' ? { ax: her ? 0.45 : 0.55, bx: her ? 0.55 : 0.45, ay: her ? 0.45 : 0.68, by: her ? 0.68 : 0.45 } : null);
    const P = { whisper: ['source#whispering, whispering in ear, hand to own mouth, leaning in', 'target#whispering, blush, looking away'],
      chin: ['source#hand on another\'s chin, looking at another', 'target#hand on another\'s chin, head tilted up, looking at another, blush'],
      cup: ['source#hands on another\'s cheeks, hands on another\'s face, looking at another', 'target#hands on another\'s cheeks, looking at another, blush'],
      feed: ['source#feeding, holding spoon, arm extended, looking at another', 'target#feeding, open mouth, leaning forward'],
      wipe: ['source#wiping another\'s face, holding handkerchief, arm extended, hand on another\'s face, looking at another', 'target#wiping another\'s face, one eye closed, blush, arms at sides'] }[s.how];
    return out('upper body, from side', farmShotJoin_(P[0], pose, 'facing another'), farmShotJoin_(P[1], pose, 'facing another'));
  }
  if (s.shot === 'touch') {
    const lick = s.by === 'tongue', oral = s.by === 'mouth' || lick;
    const verb = s.by === 'nose' ? 'sniffing' : lick ? (FARM_SHOT_PAIR_LICK_[s.part] || 'licking another\'s cheek') : s.by === 'mouth' ? (FARM_SHOT_PAIR_MOUTH_[s.part] || 'kissing cheek') : (FARM_SHOT_PAIR_HAND_[s.part] || 'hand on another\'s cheek');
    if (verb === 'holding hands') { const t = farmShotJoin_('mutual#holding hands, facing another, looking at another', lying || base); return { eyes: 'upper body', a: t, b: t, ax: 0.4, bx: 0.6, ay: 0.5, by: 0.5 }; }
    const rear = s.behind || s.part === 'nape' || s.part === 'back';
    const foot = s.part === 'leg' || s.part === 'foot', low = /^(belly|waist|thigh)$/.test(s.part);
    const src = farmShotJoin_('source#' + verb, lick ? 'tongue out' : '', oral || s.by === 'nose' ? 'closed eyes, leaning in' : 'looking at another', foot ? 'kneeling' : low ? 'leaning forward' : lying || base, rear ? 'behind another' : 'facing another');
    const dst = farmShotJoin_('target#' + verb, 'blush', s.part === 'armpit' ? 'arm up' : '', oral && /^(neck|nape|collarbone|shoulder)$/.test(s.part) ? 'head tilt, closed eyes' : rear ? 'back to another' : foot ? 'looking down at another' : 'looking at another', foot ? (lie ? 'on bed' : 'sitting') + (s.part === 'foot' ? ', barefoot' : '') : lying || base);
    if (s.by === 'mouth' && /^(neck|nape|collarbone)$/.test(s.part)) return stack(out('neck kiss, upper body', farmShotJoin_('source#kissing neck, face in another\'s neck, closed eyes', lying || base), farmShotJoin_('target#kissing neck, head tilted back, exposed neck, blush, closed eyes', lying || base), { uc: 'kissing lips, french kiss' }));   /* r1 金樣 t-neck */
    if (s.behind && s.by === 'hand' && /^(chest|belly|waist)$/.test(s.part)) {   /* 從背後抱住＋手摸胸口／肚子：站位照背後抱，動手的人在後上方 */
      const grab = s.part === 'chest' ? 'grabbing another\'s breast' : verb;
      return out(lie ? 'hug from behind, spooning' : 'hug from behind, upper body', farmShotJoin_('source#' + grab, 'behind another, arms around another', lying || base), farmShotJoin_('target#' + grab, 'back to another, blush', lying || base),
        { ax: her ? 0.55 : 0.45, bx: her ? 0.45 : 0.55, ay: her ? 0.45 : 0.55, by: her ? 0.55 : 0.45, uc: 'face to face, facing another' });
    }
    if (s.part === 'leg' || (s.part === 'thigh' && !top)) {   /* 小腿、大腿：她坐著往後撐、腿伸出來，玩家跪著握住（r3 金樣；不寫 arms behind back，會畫出繩子） */
      const place2 = s.part === 'leg' ? 'calf' : 'thigh';
      return out('full body', farmShotJoin_('source#' + verb, lick ? 'tongue out' : '', 'kneeling, holding another\'s leg', s.by === 'hand' ? 'hand on another\'s ' + place2 : 'leaning in', 'facing another'),
        farmShotJoin_('target#' + verb, 'blush, looking at another, sitting, leaning back, hands on bed, leg up, extended leg', s.part === 'leg' ? 'barefoot' : ''), oral ? { uc: 'kissing lips, french kiss' } : null);
    }
    if (s.part === 'armpit') return out('upper body', farmShotJoin_('source#' + verb, lick ? 'tongue out' : '', oral ? 'leaning in, face close to another' : 'looking at another', lying || base, 'facing another'),
      farmShotJoin_('target#' + verb, 'blush, arm up, arm behind head, armpits, looking at another', lie ? 'lying on back, on bed' : base), oral ? { uc: 'kissing lips, french kiss' } : null);   /* 腋下 NovelAI 畫不準：只求她舉手、對方靠近 */
    if (foot) return out('full body', src, dst, oral ? { uc: 'kissing lips, french kiss' } : null);
    return stack(out('upper body', src, dst, oral && s.part !== 'lips' ? { uc: 'kissing lips, french kiss' } : null));
  }
  return null;
}

/* ---------- 第三人稱模板：她、玩家（和最多一位旁邊的女生）都入鏡 ---------- */
function farmShotThird_(s, ctx, look) {
  const lead = s.people.filter(function (p) { return p.role === 'lead'; })[0], extras = s.people.filter(function (p) { return p.role !== 'lead'; }), extra = extras[0] || null, extra2 = extras[1] || null;
  const male = farmIsMale_(look), lk = look && typeof look === 'object' ? look : null;
  const pairW = s.partner === 'woman' && s.shot !== 'talk' && extra && extra.role === 'same';
  const pair = s.shot === 'talk' || s.shot === 'other' ? null : farmShotPair_(s, !pairW);
  const stage = farmShotStage_(s.stage, true);
  const herLine = function (p, act, face) { const g = FARM_CAST_[p.id]; return farmShotJoin_(g.look, farmShotWear_(p.wear, p.wear_tags, farmShotUsual_(s, p), false, s.stage), FARM_SHOT_MOOD_TAGS_[p.mood] || 'smile', act); };
  const playerWear = farmShotWear_(s.player_wear, s.player_wear_tags, lk ? farmTags_(lk.outfit, 160) : '', false, s.stage);
  const playerLine = function (act) { return farmShotJoin_(farmPlayerBody_(look), playerWear, act); };
  const chars = [];
  const beside = function (x) { return farmShotJoin_(x.role === 'far' ? 'in background, distant' : '', stage, FARM_SHOT_OWN_THIRD_[x.own] || '', x.pose, x.own === 'lick' || x.own === 'kiss' ? 'closed eyes' : x.role === 'far' || FARM_SHOT_OWN_THIRD_[x.own] ? 'looking at another' : 'looking at another, smile'); };
  const sideAt = function (x, near) { return x.role === 'far' ? { x: 0.85, y: 0.38 } : { x: near, y: 0.5 }; };   /* 被放遠的人：靠邊、往上（看起來在後面） */
  const shift = extra && !extra2 ? 0.12 : 0, wide = extra2 ? 0.03 : 0;   /* 多一位旁人：兩人往左讓位，玩家留在畫面中間 */
  if (pair && !pairW) {   /* 她 × 玩家 */
    chars.push({ prompt: 'girl, ' + herLine(lead, pair.a), look: FARM_CAST_[lead.id].look, center: { x: pair.ax - shift - wide, y: pair.ay } });
    chars.push({ prompt: (male ? 'boy, ' : 'girl, ') + playerLine(pair.b), look: male ? '' : farmPlayerBody_(look), male: male, center: { x: pair.bx - shift + wide, y: pair.by } });
    if (extra) chars.push({ prompt: 'girl, ' + herLine(extra, s.shot === 'kiss' && extra.role === 'same' ? farmShotJoin_('leaning in', s.tongue ? 'tongue out' : '', 'looking at another') : beside(extra)), look: FARM_CAST_[extra.id].look, center: sideAt(extra, extra2 ? 0.88 : 0.8) });
  } else if (pair && pairW) {   /* 兩位女生互相，玩家在旁邊看 */
    chars.push({ prompt: 'girl, ' + herLine(lead, pair.a), look: FARM_CAST_[lead.id].look, center: { x: pair.ax - (extra2 ? 0 : 0.1), y: pair.ay } });
    chars.push({ prompt: 'girl, ' + herLine(extra, pair.b), look: FARM_CAST_[extra.id].look, center: { x: pair.bx - (extra2 ? 0 : 0.1), y: pair.by } });
    chars.push({ prompt: (male ? 'boy, ' : 'girl, ') + playerLine(farmShotJoin_(stage, 'looking at another')), look: male ? '' : farmPlayerBody_(look), male: male, center: { x: extra2 ? 0.85 : 0.8, y: 0.5 } });
  } else {   /* 一般畫面：面對面說話，各做各的 */
    const ov = s.stage === 'lie' && s.over !== 'none', up = 'on top, leaning forward, looking down at another', down = 'lying on back, on bed, looking up at another';   /* 躺著一上一下只是對看：上面的人撐著、下面的人仰躺 */
    const soloT = !ov && FARM_SHOT_SOLO_TAGS_[s.how] ? FARM_SHOT_SOLO_TAGS_[s.how].replace(/from behind, /, '') : '';   /* 她自己的姿勢：玩家固定站／坐著看、離她遠一點，她的動作不帶對象（r17） */
    const hx = extra2 ? 0.38 : extra ? 0.25 : soloT ? (s.how === 'bathout' ? 0.25 : 0.3) : 0.35, px = extra2 ? 0.62 : extra ? 0.5 : soloT ? (s.how === 'bathout' ? 0.82 : 0.75) : 0.65;
    chars.push({ prompt: 'girl, ' + herLine(lead, ov ? farmShotJoin_(s.over === 'her' ? up : down, lead.pose) : soloT ? farmShotJoin_(soloT, lead.pose) : farmShotJoin_(stage, lead.pose, 'facing another, looking at another')), look: FARM_CAST_[lead.id].look, center: ov ? { x: s.over === 'her' ? 0.45 : 0.55, y: s.over === 'her' ? 0.5 : 0.7 } : { x: hx, y: 0.5 } });
    chars.push({ prompt: (male ? 'boy, ' : 'girl, ') + playerLine(ov ? (s.over === 'her' ? down : up) : soloT ? farmShotJoin_(/^(beckon|prone)$/.test(s.how) ? 'sitting' : 'standing', 'watching, looking at another, arms at sides') : farmShotJoin_(stage, 'facing another, looking at another')), look: male ? '' : farmPlayerBody_(look), male: male, center: ov ? { x: s.over === 'her' ? 0.55 : 0.45, y: s.over === 'her' ? 0.7 : 0.5 } : { x: px, y: 0.5 } });
    if (extra) chars.push({ prompt: 'girl, ' + herLine(extra, beside(extra)), look: FARM_CAST_[extra.id].look, center: sideAt(extra, extra2 ? 0.88 : 0.75) });
  }
  /* 第 4 個人（第二位旁人）：放在最左邊，兩人留在中間，另一位旁人在右邊 */
  if (extra2) chars.push({ prompt: 'girl, ' + herLine(extra2, s.shot === 'kiss' && !pairW && extra2.role === 'same' ? farmShotJoin_('leaning in', s.tongue ? 'tongue out' : '', 'looking at another') : beside(extra2)), look: FARM_CAST_[extra2.id].look, center: extra2.role === 'far' ? { x: 0.12, y: 0.38 } : { x: 0.12, y: 0.5 } });
  /* 旁人自己抱著／貼著玩家：位置緊貼玩家外側、略高（看起來在玩家身後），不要跑去貼主角 */
  if (!pairW) { let k = 0; [extra, extra2].forEach(function (x, i) {
    if (!x || !FARM_SHOT_OWN_THIRD_[x.own] || !chars[2 + i]) return;
    const pl = chars[1].center, dir = pl.x >= chars[0].center.x ? 1 : -1; k++;
    if (x.own === 'kiss') { const ld = chars[0].center; chars[2 + i].center = { x: Math.max(0.08, Math.min(0.92, ld.x - dir * 0.16)), y: Math.max(0.3, ld.y - 0.02) }; return; }   /* 親主角的人：貼在主角另一側、臉同高 */
    let nl = 0; if (x.own === 'lick') { nl = [extra, extra2].slice(0, i + 1).filter(function (y) { return y && y.own === 'lick'; }).length; }
    /* 舔玩家身體的人：頭在玩家胸口（玩家正下方），第一位偏外側、第二位偏內側，一左一右夾著；抱或貼的人在外側略高 */
    chars[2 + i].center = nl ? { x: Math.max(0.08, Math.min(0.92, pl.x + (nl === 1 ? dir * 0.11 : -dir * 0.11))), y: Math.min(0.8, pl.y + 0.2) }
      : { x: Math.max(0.08, Math.min(0.92, pl.x + dir * 0.15 * k)), y: Math.max(0.3, pl.y - 0.08) };
  }); }
  const girls = chars.length - (male ? 1 : 0), more = [];
  for (let k = girls + 1; k <= 5; k++) more.push(k + 'girls');
  chars.forEach(function (c) { c.uc = c.male ? '' : FARM_IMG_YOUNG_UC_; });
  farmHairApart_(chars);
  chars.forEach(function (c) { delete c.look; delete c.male; });
  const count = (male ? '1boy, ' : '') + farmGirlsTag_(girls), eyes = pair ? (chars.length > 3 ? pair.eyes.replace(/upper body/, 'cowboy shot') : pair.eyes) : s.frame === 'full' ? 'full body' : chars.length === 3 ? 'upper body' : 'cowboy shot';
  const lying = s.stage === 'lie' || (pair && /lying/.test(pair.a + pair.b));
  return { prompt: farmShotJoin_(count + ', ' + (male ? 'adult man, adult women' : 'adult women'), FARM_IMG_STYLE_, eyes, farmShotScene_(s, ctx)), chars: chars,
    uc: FARM_IMG_YOUNG_UC_ + ', ' + more.concat(['6+girls', 'crowd', 'background people']).join(', ') + (pair && pair.uc ? ', ' + pair.uc : ''), land: lying || chars.length > 2 };
}

/* 分鏡卡 → 提示詞。回傳 { prompt, chars, uc, land }；這個鏡頭沒有模板（shot other）回 null，呼叫端退回舊導演 */
function farmShotPrompt_(s, ctx, look) {
  if (!s || s.v !== 2 || s.shot === 'other') return null;
  const p = s.third ? farmShotThird_(s, ctx || {}, look) : farmShotPov_(s, ctx || {});
  if (p && s.people.some(function (x) { return x.wear === 'nude'; }) && !s.people.some(function (x) { return x.wear === 'towel'; })) p.uc += ', towel, swimsuit, bikini';   /* 全裸常被多畫一條毛巾或泳裝 */
  /* 不在床上（後山、海邊、河邊、桃林…）躺著：模板寫死的 on bed、pillow 拿掉，改寫躺在地上（實測 2026-12-01：海邊畫成室內床上、後山多一顆枕頭） */
  if (p && ctx && ctx.place && !/床|臥房|被窩|榻|寢|房裡|屋裡/.test(String(ctx.place))) {
    const ground = /海|沙/.test(ctx.place) ? 'on sand' : /水|河|溪|溫泉|泉|湖/.test(ctx.place) ? '' : 'on grass';
    const fix = function (t) { let had = false; const out = String(t || '').split(/\s*,\s*/).filter(function (x) { if (/^(on bed|pillow|head on pillow|bed sheet|bed|canopy bed)$/i.test(x)) { had = true; return false; } return x; }); if (had && ground && out.indexOf(ground) < 0) out.push(ground); return out.join(', '); };
    p.prompt = fix(p.prompt); if (p.chars) p.chars.forEach(function (c) { c.prompt = fix(c.prompt); });
    p.uc = (p.uc ? p.uc + ', ' : '') + 'bed, pillow, indoors';
  }
  return p;
}
/* 下一張的「上一張」：只記姿態與每人穿著（延續用），不記標籤。欄位名沿用舊版（前端只存 scene／outfit／action／who／player） */
function farmShotPrev_(s) {
  return { scene: s.bg || '', outfit: s.people.map(function (p) { return p.id + ':' + p.wear; }).join(', '), action: 'stage:' + s.stage, who: s.people.filter(function (p) { return p.role !== 'lead'; }).map(function (p) { return p.id; }), player: s.third ? 'wear:' + s.player_wear : '' };
}
/* 聊天圖走選擇題導演。回傳 farmChatImage 的結果；導演失敗或這個鏡頭沒有模板（other）回 null，呼叫端退回舊導演。
   🎲 重抽：c.direct 是上一張的分鏡卡（v:2），不再問導演 */
/* 口對口：餵口水（深吻把口水渡過去）、口對口餵藥、嚼碎了餵（成年角色的接吻變化，Alsea 2026-12-01） */
function farmFeedKind_(t) {
  t = String(t || '');
  if (/餵.{0,4}口水|口水.{0,4}餵|[吐渡].{0,3}口水|口水.{0,4}(流|滴|渡)進|交換.{0,2}口水/.test(t)) return 'saliva';
  if (/(口對口|嘴對嘴|含著|用嘴|以口).{0,6}(餵|渡).{0,3}(藥|湯藥|藥湯|水)|(藥|湯藥|藥湯).{0,6}(口對口|嘴對嘴|用嘴|渡進|渡給)/.test(t)) return 'medicine';
  if (/嚼.{0,4}(碎|爛|軟).{0,6}(餵|渡)|(口對口|嘴對嘴|用嘴).{0,4}(餵|渡)/.test(t)) return 'food';
  return '';
}
/* 第一人稱照玩家的話補鏡頭（Alsea 2026-12-01 實測：壓倒、坐腿上常畫成兩人對鏡頭擺姿勢）：
   壓倒／撲倒＝躺著、被壓的人在下面；她坐在玩家腿上親＝玩家低頭看她；躺在一起＝躺著。公主抱也維持第一人稱（Alsea：第一人稱就第一人稱） */
function farmShotPovMsg_(s, msg) {
  msg = String(msg || '');
  if (!s) return s;
  /* 第一人稱「我仔細看／觀察她的屁股、肚子…」：導演只會挑 talk（沒有部位），鏡頭改對準那個部位，她害羞反應（實測 2026-12-01）；她害羞說別看也照畫（看不是動作，她遮也是在那個部位） */
  const gz = msg.match(/(看|觀察|盯|打量|欣賞|端詳|凝視)[^，。！？]{0,6}?(屁股|臀|胸|乳|肚|小腹|腿|腰|背|鎖骨|臉)/);
  if (gz && s && !s.third && s.shot === 'talk' && (!Array.isArray(s.people) || s.people.length === 1)) s.gaze = { '屁股': 'butt', '臀': 'butt', '胸': 'chest', '乳': 'chest', '肚': 'belly', '小腹': 'belly', '腿': 'legs', '腰': 'waist', '背': 'back', '鎖骨': 'collarbone', '臉': 'face' }[gz[2]];
  if (s.refuse) return s;
  if (s.third) { if (s.shot === 'kiss' && /坐[在到上]?我的?(腿|大腿|懷)|跨坐[在到上]?我/.test(msg)) s.lap = true; return s; }   /* 第三人稱：只認坐腿上親（實測畫成躺著） */
  const pin = msg.match(/[^，。！？]*(壓倒|撲倒|推倒|壓在身下)[^，。！？]*/);
  if (pin && /^(kiss|hug|talk|rest|touch)$/.test(s.shot)) { s.stage = 'lie'; s.over = /[把將]我|(壓倒|撲倒|推倒)我|身下/.test(pin[0]) && !/^我|被我/.test(pin[0].replace(/^[讓叫]/, '')) ? 'her' : 'partner'; }
  if (s.shot === 'kiss' && /坐[在到上]?我的?(腿|大腿|懷)|跨坐[在到上]?我/.test(msg)) s.lap = true;
  if (/躺在一起|一起躺|躺[在進]我?懷裡|窩在一起/.test(msg) && /^(hug|rest|talk)$/.test(s.shot)) s.stage = 'lie';
  /* 玩家說「我枕在她大腿上」：導演常挑成她摸頭（站著伸手），改回膝枕（實測 2026-12-01） */
  if (/我[^，。！？]{0,4}(枕|躺)[在到上]?[^，。！？]{0,6}(大腿|腿上|膝)/.test(msg) && /^(touch|rest|talk|hug)$/.test(s.shot)) { s.shot = 'rest'; s.part = 'lap'; s.doer = 'partner'; s.by = 'none'; s.how = 'none'; s.stage = 'sit'; }
  /* 公主抱＋親：導演常只挑「親」，第一人稱就畫不出抱起來；玩家說了公主抱就以抱為主，親的表情留著 */
  const carry = msg.match(/[^，。！？]*(公主抱|打橫抱|橫抱)[^，。！？]*/);
  if (carry && /^(kiss|hug|talk|touch)$/.test(s.shot) && (!Array.isArray(s.people) || s.people.length === 1)) {
    s.carryKiss = s.shot === 'kiss'; s.shot = 'hold'; s.how = 'princess'; s.doer = /^我|被我/.test(carry[0]) || !/[把將]我|抱[著起]我/.test(carry[0]) ? 'partner' : 'her'; s.by = 'none'; s.part = 'none'; s.behind = false; s.over = 'none';
  }
  /* 多人「輪流／一起親我」：導演常把第二位判成旁觀（near，雙手抱胸站著），改成一起親（實測 2026-12-01 海邊） */
  if (Array.isArray(s.people) && s.people.length > 1 && s.shot === 'kiss' && /(輪流|一起|都)[^，。！？]{0,4}(親|吻|舌吻)/.test(msg)) s.people.forEach(function (p) { if (p.role === 'near') { p.role = 'same'; p.pose = ''; } });
  /* 多人：誰從背後抱我、誰坐我腿上，照玩家的話指定到那一位 */
  if (Array.isArray(s.people) && s.people.length > 1) s.people.forEach(function (p) {
    const n = (FARM_CAST_[p.id] || {}).name, cl = n ? msg.split(/[，。！？；]/).filter(function (x) { return x.indexOf(n) >= 0; }).join('，') : '';
    if (!cl || p.role === 'far' || p.role === 'out') return;
    if (/從(背後|身後|後面)(抱|摟|環)/.test(cl) && !/我從/.test(cl)) p.povAct = 'behind';
    else if (/坐[在到上]?我的?(腿|大腿|懷)|跨坐[在到上]?我/.test(cl)) p.povAct = 'lap';
  });
  return s;
}
function farmShotImage_(name, charId, c, adult) {
  const g = FARM_CAST_[charId], third = c.view === 'third';
  const ids = [charId].concat((Array.isArray(c.others) ? c.others : []).filter(function (id, i, a) { return FARM_CAST_[id] && id !== charId && a.indexOf(id) === i; })).slice(0, FARM_PARTY_MAX_);
  const s = c.direct && c.direct.v === 2 ? farmShotClean_(c.direct, charId, ids, third, adult) : (c.reply || c.msg) ? farmShot_(g, charId, c, adult) : null;
  /* 只看玩家打的字（地點不會自己觸發） */
  const feed = s && (s.shot === 'kiss' || (s.shot === 'touch' && s.part === 'lips')) ? farmFeedKind_(c.msg) : '';
  if (feed) { s.shot = 'kiss'; s.feed = feed; if (feed === 'saliva') s.tongue = true; }
  if (s) farmShotPovMsg_(s, c.msg);
  const p = farmShotPrompt_(s, c, c.look);
  if (!p) return s && s.moment ? { moment: s.moment } : null;   /* 清單外：把「這一刻」那句話交給舊導演當重點 */
  farmImgQuota_(farmCleanName_(name));
  const seed = Number(c.seed) > 0 && Number(c.seed) < 4294967296 ? Math.floor(Number(c.seed)) : 0;
  const img = generateNaiImage_({ model: FARM_NAI_, noStyle: true, autoQuality: false, prompt: p.prompt + ', ' + (FARM_IMG_TAIL_[FARM_STYLE_] || FARM_IMG_TAIL_.sweet), characters: p.chars, ucBase: FARM_IMG_UC_, uc: p.uc, adultMode: adult === true, seed: seed, width: p.land ? 1216 : 832, height: p.land ? 832 : 1216, scale: 7 });
  return { base64: img.base64, seed: img.seed, prompt: p.chars ? p.prompt + ' | ' + p.chars.map(function (x) { return x.prompt; }).join(' | ') : p.prompt, direct: s, shot: farmShotPrev_(s) };
}

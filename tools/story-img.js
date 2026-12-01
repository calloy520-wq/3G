// 開發用（不推 GAS）：照遊戲流程生圖＝聊天 AI（Gemini）寫回覆 → 導演 farmDirect_ → NovelAI。
// 直接呼叫遊戲的 farmChat／farmGroupChat 與 farmChatImage（同一份 FarmServer.js），參數照 Farm.html 送的寫法。
// 用法：node tools/story-img.js 輸出.png 角色代號[,代號…] '玩家說的話' [選項]
//   --mode one|couple|spa|bed|feast   聊天方式，預設 one（一對一）
//        one    一對一（farmChat）；--with 可帶同框的人
//        couple 和情侶兩人一起聊（farmGroupChat kind=couple，代號寫兩位）
//        spa    溫泉群聊／共浴（kind=spa，2 位以上）
//        bed    睡前悄悄話／共床（kind=bed，1 位以上）
//        feast  香凝閣家宴（kind=feast）
//   --adult            成人模式開啟（她明說才加）
//   --third            第三人稱導演（預設第一人稱導演）；跟遊戲一樣只看 ctx.view，兩套指示與輸出格式各自獨立
//   --place '地點'     不寫就用遊戲裡該模式的預設地點
//   --time '春天 晚上 8:00'
//   --aff 100          好感（預設 100）；--married 預設已成婚，--single 改成未婚
//   --summary '…'      前情（預設：已成婚一段時間，感情穩定、彼此熟悉）
//   --turns '<JSON>'   最近對話 [{"u":"…","a":"…"}]
//   --with id,id       一對一時同框的其他人
//   --look '<JSON>'    主角外形（第三人稱用），格式同 Farm.html avatarTags()
//   --name '玩家名'    聊天裡怎麼稱呼玩家（預設 阿禾）
//   --style sweet|anime
//   --model v45|v5     生圖模型，預設 v45（開發測試用 V4.5；遊戲線上預設 V5）
//   --dry              只跑聊天 AI，不導演、不出圖（檢查用）
// 一次＝聊天 1 次＋導演 1 次（OpenRouter）＋1 張圖（NovelAI V4.5 Full）。輸出旁的 .json 記下回覆、小卡、提示詞。
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), vm = require('vm');
const [, , out, idArg, msg, ...rest] = process.argv;
if (!out || !idArg || !msg) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 24).join('\n')); process.exit(1); }
const opt = { mode: 'one' };
for (let i = 0; i < rest.length; i++) {
  const k = rest[i].replace(/^--/, '');
  if (['adult', 'third', 'married', 'single', 'dry'].includes(k)) opt[k] = true; else opt[k] = rest[++i];
}
const ids = idArg.split(',').filter(Boolean), mode = opt.mode;
if (!['one', 'couple', 'spa', 'bed', 'feast'].includes(mode)) throw new Error('沒有這種 --mode：' + mode);
if (mode === 'couple' && ids.length !== 2) throw new Error('couple 要寫兩位，例如 a,b');
if ((mode === 'spa' || mode === 'feast') && ids.length < 2) throw new Error(mode + ' 至少兩位');
const PARTY_MAX = 5;   /* 同 Farm.html */
const J = s => { try { return JSON.parse(s); } catch (e) { return s; } };
const realAi = (fn, args) => execFileSync('node', [path.join(__dirname, 'real-ai.js'), out, fn, ...args.map(a => typeof a === 'string' ? a : JSON.stringify(a))],
  { env: Object.assign({}, process.env, { FULL: '1' }), maxBuffer: 64 << 20 }).toString();
const castName = (() => { const c = {}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'FarmServer.js'), 'utf8').match(/const FARM_CAST_ = \{[\s\S]*?\n\};/)[0].replace('const ', 'this.'), c); return id => (c.FARM_CAST_[id] || {}).name || id; })();

/* 主角外形：遊戲一定會送 avatarTags()；沒指定就用創角預設造型 a（Farm.html LOOK_TAGS.a） */
const DEFAULT_LOOK = { gender: 'f', base: 'a', body: 'short black hair, bob cut, blunt bangs, brown eyes', outfit: 'light blue hanfu, white sash', wear: '淡藍襦裙' };
const name = opt.name || '阿禾', married = !opt.single;
const mem = { summary: opt.summary != null ? opt.summary : '已成婚一段時間，感情穩定、彼此熟悉', turns: opt.turns ? J(opt.turns) : [], aff: Number(opt.aff || 100), joined: true, married };
const spouses = married ? ids.map((id, i) => ({ id, day: 1 + i })) : [];
/* 各模式的預設地點：照 Farm.html groupChat／chatPlace */
const placeChat = opt.place || { one: '', couple: '', spa: '玩家家的溫泉，全家一起泡湯', bed: '玩家家裡的臥房，夜裡同床', feast: '香凝閣，成親後的家宴（夜晚、一桌菜、燈籠、琵琶聲）' }[mode];
const placeImg = opt.place || { one: '', couple: '', spa: '玩家家的溫泉，全家一起泡湯', bed: '玩家家裡的臥房，夜裡大家擠在同一張床上，蓋著被子躺著說悄悄話', feast: '' }[mode];
const common = { adult: !!opt.adult, heat: 'std', gender: 'f', spouses, clock: opt.time || '' };

let lead, mood, scene, reply, card, others;
if (mode === 'one') {
  const r = JSON.parse(realAi('farmChat', [name, ids[0], msg, Object.assign({}, mem, common, { place: placeChat })]));
  lead = ids[0]; mood = r.mood; scene = r.scene || ''; reply = r.reply; card = r.card || null;
  others = (opt.with ? opt.with.split(',') : ids.slice(1)).filter(Boolean);
  console.log('回覆：', reply); console.log('小卡：', JSON.stringify(card));
} else {
  const ctxs = {}; ids.forEach(id => { ctxs[id] = mem; });
  const r = JSON.parse(realAi('farmGroupChat', [name, ids, msg, ctxs, Object.assign({ kind: mode, place: placeChat }, common)]));
  const lines = r.lines || [];
  if (!lines.length) throw new Error('群聊沒有回覆');
  lead = lines[0].id; mood = lines[0].mood; reply = lines.map(l => castName(l.id) + '：' + l.reply).join(' ');
  scene = r.scene || (mode === 'bed' ? 'bedroom, bed, night, candlelight' : mode === 'spa' ? 'hot spring, steam' : '');
  card = r.pos ? { pos: r.pos } : null; others = lines.slice(1, PARTY_MAX).map(l => l.id);
  console.log('回覆：', reply); if (r.pos) console.log('站位：', JSON.stringify(r.pos));
}
if (opt.dry) { console.log('（--dry：不出圖）同框：', JSON.stringify(others)); process.exit(0); }
const ctx = { style: opt.style || 'sweet', model: opt.model || 'v45',   /* 開發測試一律 V4.5（--model v5 才用 V5） */ heat: 'std', msg, reply, place: placeImg, time: opt.time || '', view: opt.third ? 'third' : 'pov',
  look: opt.look ? J(opt.look) : DEFAULT_LOOK, others, turns: mem.turns.slice(-2), summary: mem.summary, card };
const img = realAi('farmChatImage', [name, lead, mood || 'smile', scene, !!opt.adult, ctx]);
console.log(img.trim());
fs.writeFileSync(out.replace(/\.png$/i, '') + '.json', JSON.stringify({ ids, mode, msg, opt, reply, card, others, log: img }, null, 1));

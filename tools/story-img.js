// 開發用（不推 GAS）：照遊戲流程生圖＝聊天 AI（Gemini）寫回覆與場景小卡 → 導演 farmDirect_ → NovelAI。
// 用法：node tools/story-img.js 輸出.png 角色代號 '玩家說的話' [選項]
//   --adult            成人模式開啟（她明說才加）
//   --third            第三人稱（預設第一人稱）
//   --place '地點'     例：'玩家家的溫泉'（預設照角色平常的地點，由聊天 AI 自己判斷）
//   --time '春天 晚上 8:00'
//   --aff 60           好感（預設 60）；--married 已成親
//   --summary '…'      她記得的前情；--turns '<JSON>' 最近對話 [{"u":"…","a":"…"}]
//   --look '<JSON>'    主角外形（第三人稱用），格式同 Farm.html avatarTags()
//   --style sweet|anime
// 送出一次聊天（OpenRouter）＋一次導演（OpenRouter）＋一張圖（NovelAI V4.5 Full）。
// 結果：輸出.png，旁邊 輸出.json 記下回覆、小卡、導演結果、提示詞。
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const [, , out, id, msg, ...rest] = process.argv;
if (!out || !id || !msg) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 12).join('\n')); process.exit(1); }
const opt = {};
for (let i = 0; i < rest.length; i++) {
  const k = rest[i].replace(/^--/, '');
  if (['adult', 'third', 'married'].includes(k)) opt[k] = true; else opt[k] = rest[++i];
}
const J = s => { try { return JSON.parse(s); } catch (e) { return s; } };
const realAi = (fn, args) => execFileSync('node', [path.join(__dirname, 'real-ai.js'), out, fn, ...args.map(a => typeof a === 'string' ? a : JSON.stringify(a))],
  { env: Object.assign({}, process.env, { FULL: '1' }), maxBuffer: 64 << 20 }).toString();
const name = '測試';
const base = { summary: opt.summary || '', turns: opt.turns ? J(opt.turns) : [], aff: Number(opt.aff || 60), joined: true, married: !!opt.married,
  adult: !!opt.adult, heat: 'std', gender: 'f', place: opt.place || '', clock: opt.time || '' };

const chat = JSON.parse(realAi('farmChat', [name, id, msg, base]));
console.log('回覆：', chat.reply);
console.log('小卡：', JSON.stringify(chat.card));
const ctx = { style: opt.style || 'sweet', heat: 'std', msg, reply: chat.reply, place: opt.place || '', time: opt.time || '',
  view: opt.third ? 'third' : 'pov', look: opt.look ? J(opt.look) : undefined, others: [], turns: base.turns, summary: base.summary, card: chat.card || null };
const img = realAi('farmChatImage', [name, id, chat.mood || 'smile', chat.scene || '', !!opt.adult, ctx]);
console.log(img.trim());
fs.writeFileSync(out.replace(/\.png$/i, '') + '.json', JSON.stringify({ id, msg, opt, chat, log: img }, null, 1));

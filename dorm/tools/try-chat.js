// 開發用：用真 AI 試聊幾句（經本機 dev 伺服器）。node dorm/tools/try-chat.js baizhi 30 "訊息1" "訊息2"
import { newSave } from '../js/state.js';
import { CHAR } from '../js/content/index.js';
import { send } from '../js/chat.js';
globalThis.localStorage = { getItem() { return null; }, setItem() {} };
const [id, aff, ...msgs] = process.argv.slice(2);
const S = newSave(); S.settings.api = process.env.DORM_DEV || 'http://localhost:8787'; S.me.name = '小安';
const c = CHAR[id]; S.chars[id].aff = Number(aff || 0); S.me.at = c.room;
for (const m of msgs) {
  const { card, fx } = await send(c, S, m);
  console.log('我：' + m + '\n' + c.name + '：' + card.say + '\n  [' + card.expr + ' aff' + (card.aff >= 0 ? '+' : '') + card.aff + (card.move ? ' move:' + card.move : '') + (card.memo ? ' memo:' + card.memo : '') + '] 好感=' + S.chars[id].aff + (fx.stageUp ? ' 升級:' + fx.stageUp.name : '') + '\n');
}

/* 🏖 海邊小屋面板（規則在 core/beachhut.ts）：製冰、擺攤叫賣 */
import { hasIce, HUT_GUESTS, HUT_MULT, ICE_N, ICE_TIMES, guests, guestsLeft, hutGoods, hutPrice, hutSell, hutSellAll, iceLeft, makeIce } from '../core/beachhut';
import { moneyText } from '../core/calendar';
import { itemName } from '../data/items';
import { h, toast } from '../ui/ui';
import { btn, icon, live, qhead, type Host } from './places';

export function hutPanel(g: Host) {
  const S = g.S;
  live('🏖 海邊小屋', (body, redraw) => {
    body.append(h('p', { class: 'pr' }, '只有夏天開的小屋。屋簷下擺著冰桶和小攤，來玩水的人一直往這邊看。'));
    body.append(qhead('🧊 製冰', '硝石化進水裡會吸熱，泡在裡面的小罐就結冰。一次 1 體力換冰塊 ' + ICE_N + ' 塊，一天能做 ' + ICE_TIMES + ' 次。冰塊放進背簍不會化，回家灶台做剉冰、冰淇淋、冰豆花。'));
    if (!hasIce(S)) body.append(h('p', { class: 'pr' }, '冰桶是空的。要做冰，得先回家到研究台跟白芷研發「製冰法」（好感 10、2 貫）。沒冰也能先把章魚燒、大阪燒、椰子這些拿來叫賣。'));
    else body.append(h('div', { class: 'row2' }, btn('🧊 製冰（今天還能 ' + iceLeft(S) + ' 次）', () => { toast(makeIce(S)); g.updateHud(); g.save(); redraw(); }, iceLeft(S) <= 0)));
    const left = guestsLeft(S), all = guests(S);
    body.append(qhead('🍧 擺攤叫賣', '冰品、章魚燒、大阪燒、烤墨魚、椰子這類海邊吃的，賣給來玩水的人，價錢是收購價 ×' + HUT_MULT + '。晴天一天約 ' + HUT_GUESTS + ' 位客人，一位買一份；下雨天沒人來。'));
    body.append(h('p', {}, all ? '今天還有 ' + left + '／' + all + ' 位客人。' : '🌧 下雨了，沙灘上沒人，今天賣不了。'));
    const goods = hutGoods(S);
    if (!goods.length) { body.append(h('p', { class: 'pr' }, '背簍裡沒有小屋能賣的東西。回家灶台做些冰品、章魚燒、大阪燒再來。')); return; }
    if (left) body.append(h('div', { class: 'row2' }, btn('📣 一鍵叫賣（貴的先賣）', () => { const r = hutSellAll(S); toast(r.n ? '賣出 ' + r.n + ' 份，進帳 ' + moneyText(r.got) + '！' : '沒賣出去'); g.updateHud(); g.save(); redraw(); })));
    for (const k of goods.sort((a, b) => hutPrice(S, b) - hutPrice(S, a))) {
      const have = (S.bag[k] || 0) - (S.keep[k] || 0);
      body.append(h('div', { class: 'row3' }, h('span', {}, icon(k), ' ' + itemName(k) + ' ×' + have, h('br'), h('small', {}, '一份 ' + moneyText(hutPrice(S, k)))),
        h('span', { class: 'row2' }, btn('賣 1', () => { const got = hutSell(S, k, 1); toast(got ? '賣出 1 份，進帳 ' + moneyText(got) : '客人散了'); g.updateHud(); g.save(); redraw(); }, !left),
          btn('全賣', () => { const got = hutSell(S, k, Infinity); toast(got ? '進帳 ' + moneyText(got) + '！' : '客人散了'); g.updateHud(); g.save(); redraw(); }, !left))));
    }
  });
}

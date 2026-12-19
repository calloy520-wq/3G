/* 🏖 海邊小屋面板（規則在 core/beachhut.ts）：製冰、擺攤叫賣 */
import { hasIce, HUT_DISHES, hutLearnIce, HUT_GUESTS, HUT_MULT, ICE_N, ICE_TIMES, guests, guestsLeft, hutGoods, hutPrice, hutSell, hutSellAll, iceLeft, makeIce } from '../core/beachhut';
import { moneyText } from '../core/calendar';
import { itemName } from '../data/items';
import { HOME_DISHES, RESEARCH_SCENE, TECHS } from '../data/recipes';
import { canMake, cook } from '../core/craft';
import { banner, closeSheet } from '../ui/ui';
import type { TownHost } from './town';
import { h, toast } from '../ui/ui';
import { btn, icon, live, qhead, qtyPick, type Host } from './places';
import { timesCan } from '../core/workshop';

export function hutPanel(g: Host) {
  const S = g.S;
  live('🏖 海邊小屋', (body, redraw) => {
    body.append(h('p', { class: 'pr' }, '只有夏天開的小屋。屋簷下擺著冰桶和小攤，來玩水的人一直往這邊看。'));
    body.append(qhead('🧊 製冰', '硝石化進水裡會吸熱，泡在裡面的小罐就結冰。一次 1 體力換冰塊 ' + ICE_N + ' 塊，一天能做 ' + ICE_TIMES + ' 次。冰塊放進背簍不會化，在下面或家裡灶台做剉冰、冰淇淋、冰豆花。'));
    if (!hasIce(S)) {   /* 12-19 她：小屋裡就能直接研發 */
      const c = TECHS.ice.cost;
      body.append(h('p', { class: 'pr' }, '冰桶是空的。穿越前的記憶告訴妳：硝石化進水裡會吸熱……在這裡就能研發「製冰法」（' + moneyText(c) + '），學會以後家裡灶台四季也能製冰。'),
        h('div', { class: 'row2' }, btn('💡 研發製冰法（' + moneyText(c) + '）', () => {
          const e = hutLearnIce(S); if (e) { toast(e); return; }
          g.updateHud(); g.save(); closeSheet();
          const th = g as TownHost;
          if (th.playScene) th.playScene(RESEARCH_SCENE.ice || [], () => { banner('⚙️ 發明成功！製冰法'); hutPanel(g); });
          else { banner('⚙️ 發明成功！製冰法'); hutPanel(g); }
        }, S.money < c)));
    } else body.append(h('div', { class: 'row2' }, btn('🧊 製冰（今天還能 ' + iceLeft(S) + ' 次）', () => { toast(makeIce(S)); g.updateHud(); g.save(); redraw(); }, iceLeft(S) <= 0)));
    if (hasIce(S)) {   /* 12-19 她：小屋裡直接做冰品，不用跑回家 */
      body.append(qhead('🍧 做冰品', '在小屋裡直接把冰塊做成冰品，跟家裡灶台一樣。括號是背簍現有的數量。'));
      for (const k of HUT_DISHES) {
        const r = HOME_DISHES[k], ok = canMake(S, r.need);
        body.append(h('div', { class: 'row3' + (ok ? '' : ' dim') }, h('span', {}, icon('h_' + k), ' ' + r.name, h('br'), h('small', {}, Object.keys(r.need).map((n) => itemName(n) + r.need[n] + '（' + (S.bag[n] || 0) + '）').join('、'))),
          h('span', { class: 'row2' }, btn('做幾份…', () => qtyPick('🍧 ' + r.name, h('div', {}, icon('h_' + k), h('p', { class: 'pr' }, '一次要：' + Object.keys(r.need).map((n) => itemName(n) + ' ' + r.need[n] + '（有 ' + (S.bag[n] || 0) + '）').join('、'))),
            timesCan(S, r.need), (q) => { const n = cook(S, k, q); g.save(); return n ? '做好了 ' + n + ' 份' + r.name + '！' : '材料不夠'; }, () => hutPanel(g)), !ok))));
      }
    }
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

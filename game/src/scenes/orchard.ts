/* 12-18 果園的樹、酒窖、西域旅商的面板（規則在 core/orchard.ts） */
import { moneyText } from '../core/calendar';
import { brew, digTree, fertAll, fertTree, needFert, emptyKegs, harvestTree, kegCap, kegReady, orch, plantTree, takeWine, treeAt, treeGrown, treeText, westBuy, westGoods, westPrice, westSell, wineCan } from '../core/orchard';
import { FRUITS, FRUIT_IDS, WEST_GOODS, WEST_SAY, WINES, type FruitId } from '../data/orchard';
import { itemName } from '../data/items';
import { closeSheet, h, sheet, toast } from '../ui/ui';
import { btn, icon, live, priceNote, qhead, row, type Host } from './places';

/* 點果樹位：有果子就收；空位就挑樹苗種；有樹就看狀態（可以挖起來換位置） */
export function treeTap(g: Host, k: number, act?: (a: string) => void) {
  const S = g.S, t = treeAt(S, k);
  if (t && t.fruit) { const n = harvestTree(S, k); act?.('crouch'); toast((FRUITS[t.k].vine ? '🍇 剪下了 ' : '🧺 摘了 ') + n + ' 顆' + FRUITS[t.k].name); g.updateHud(); return; }
  if (t) {
    const fert = needFert(S, t, k) ? [
      { text: '🌿 施果樹肥（這一季每天多結一顆，有 ' + (S.bag.fert_tree || 0) + ' 包）', cls: 'main', onClick: () => { const e = fertTree(S, k); if (e) { toast(e); return; } act?.('crouch'); toast('🌿 施好肥了，這一季每天多結一顆'); g.updateHud(); g.save(); } },
      ...((S.bag.fert_tree || 0) > 1 ? [{ text: '🌿 整片果園需要的都施', onClick: () => { const n = fertAll(S); toast(n ? '🌿 施了 ' + n + ' 棵樹' : '沒有樹需要施肥'); g.updateHud(); g.save(); } }] : [])
    ] : [];
    sheet(FRUITS[t.k].tree, h('div', {}, h('p', {}, treeText(S, t, k) + '。' + (treeGrown(t) ? '' : '果樹不用澆水，時間到就長大。')),
      fert.length ? h('p', { class: 'pr how' }, '果樹肥（合成書用草料 5 做）：一包管一季，每天多結一顆，不當季也照常結。不當季想每天結還可以：到木匠鋪蓋溫室、在樹旁 4 格內擺蜂箱（當季還會每天多結一顆），或種田練到 9 級。') : ''), [
      ...fert,
      { text: '挖起來（樹苗收回背簍）', onClick: () => { setTimeout(() => sheet('真的要挖起來嗎？', '挖起來樹苗會回到背簍，重新種要再長 10 天。', [
        { text: '挖起來', cls: 'main', onClick: () => { digTree(S, k); toast('挖起來了，' + itemName('sap_' + t.k) + '放回背簍'); g.updateHud(); g.save(); g.rebuild(); } }, { text: '取消', cls: 'ghost' }]), 0); } },
      { text: '好', cls: 'ghost' }
    ]);
    return;
  }
  const have = FRUIT_IDS.filter((f) => (S.bag['sap_' + f] || 0) > 0);
  if (!have.length) { sheet('🌱 空的果樹位', '背簍裡沒有樹苗。五種樹苗都在青禾種子鋪買得到（葡萄藤、蘋果、櫻桃樹苗西域旅商也有賣）。'); return; }
  live('🌱 種果樹', (body) => {
    body.append(h('p', { class: 'pr' }, '果樹不用澆水，10 天長大；長大後四季都結果：當季每天一顆（旁邊 4 格內有蜂箱就兩顆），不當季兩天一顆（施果樹肥、蓋溫室、旁邊擺蜂箱或種田 9 級就照常每天一顆），最多掛 3 顆，點樹就收。'));
    for (const f of have) body.append(row(h('span', {}, icon('sap_' + f), itemName('sap_' + f) + ' ×' + S.bag['sap_' + f]), FRUITS[f].name + '・' + FRUITS[f].seasons.map((s) => '春夏秋冬'[s]).join('、') + '天結果',
      btn('種這裡', () => { const e = plantTree(S, k, f); if (e) { toast(e); return; } act?.('hoe'); toast('種下了' + FRUITS[f].tree + '！10 天後長大'); g.updateHud(); g.save(); closeSheet(); })));
  });
}

/* 酒窖：上面看每個酒桶，下面挑要釀什麼（一按裝好幾桶） */
export function cellarPanel(g: Host) {
  const S = g.S;
  live('🍷 酒窖', (body, redraw) => {
    const O = orch(S), ready = kegReady(S);
    body.append(qhead('酒桶 ' + O.kegs.filter(Boolean).length + '／' + kegCap(S), '把水果、稻米、蜂蜜放進酒桶，過幾天就釀成酒（不用顧）。釀好的酒能喝、能賣（酒館、自己的茶鋪、西域旅商收得最貴），紅葡萄酒還能做紅酒燉牛肉、熱紅酒。' + (S.builds.cellar3 ? '' : '到公輸木匠鋪' + (S.builds.cellar2 ? '「酒窖再擴建」變 20 桶。' : '「擴建酒窖」變 12 桶。'))));
    if (ready) body.append(btn('🍷 取出釀好的酒（' + ready + ' 桶）', () => { const got = takeWine(S); toast('取出了 ' + Object.entries(got).map(([k, n]) => itemName(k) + '×' + n).join('、')); g.updateHud(); g.save(); redraw(); }));
    const grid = h('div', { class: 'grid' });
    O.kegs.forEach((kg) => grid.append(h('div', { class: 'item' }, kg ? icon(kg.k) : h('span', { class: 'ic' }, '🛢'), h('br'),
      h('small', {}, kg ? itemName(kg.k) + (S.day >= kg.done ? '・好了！' : '・還要 ' + (kg.done - S.day) + ' 天') : '空桶'))));
    body.append(grid);
    body.append(h('h3', {}, '釀什麼（空桶 ' + emptyKegs(S) + '）'));
    for (const w of Object.keys(WINES)) {
      const W = WINES[w], can = Math.min(wineCan(S, w), emptyKegs(S));
      body.append(row(h('span', {}, icon(w), W.name), itemName(W.from) + ' ' + W.n + ' 個釀 ' + W.days + ' 天・有 ' + (S.bag[W.from] || 0),
        btn('裝 1 桶', () => { if (brew(S, w, 1)) toast('裝好一桶' + W.name + '，' + W.days + ' 天後好'); g.updateHud(); g.save(); redraw(); }, can < 1),
        btn('能裝的全裝', () => { const n = brew(S, w, 99); if (n) toast('裝了 ' + n + ' 桶' + W.name); g.updateHud(); g.save(); redraw(); }, can < 1)));
    }
  });
}

/* 廣場的西域旅商（每 5 天來、待兩天）：賣樹苗洋貨、高價收酒 */
export function westStall(g: Host) {
  const S = g.S;
  live('🐪 西域旅商', (body, redraw) => {
    body.append(h('p', {}, '捲鬍子、戴尖帽的胡商笑著拱手：「從西域一路走來，駱駝背上全是好東西！葡萄藤苗、蘋果樹苗、西域的美酒……姑娘要是會釀酒，我出高價收！」'),
      h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '。', h('span', { class: 'how' }, '他每 5 天來一次，在廣場待兩天。背簍裡設定「留著」的不會賣。')));
    body.append(h('h3', {}, '駱駝背上的貨'));
    for (const [k, p] of WEST_GOODS) body.append(row(h('span', {}, icon(k), itemName(k)), moneyText(p) + '・有 ' + (S.bag[k] || 0),
      btn('買 1', () => { const e = westBuy(S, k, 1); toast(e || '買到' + itemName(k)); g.updateHud(); g.save(); redraw(); }, S.money < p),
      btn('買 5', () => { const e = westBuy(S, k, 5); toast(e || '買到' + itemName(k) + '×5'); g.updateHud(); g.save(); redraw(); }, S.money < p * 5),
      btn('買 10', () => { const e = westBuy(S, k, 10); toast(e || '買到' + itemName(k) + '×10'); g.updateHud(); g.save(); redraw(); }, S.money < p * 10)));
    body.append(h('h3', {}, '他收酒（收購價 ×1.5）'));
    const list = westGoods(S);
    if (!list.length) body.append(h('p', { class: 'pr' }, '「沒帶酒？果園的酒窖能釀，葡萄、蘋果、稻米、蜂蜜都行。」'));
    for (const k of list) body.append(row(h('span', {}, icon(k), itemName(k) + ' ×' + S.bag[k]), priceNote(S, k, westPrice(S, k)),
      btn('賣 1', () => { const got = westSell(S, k, 1); toast(got ? '「' + WEST_SAY[Math.floor(Math.random() * WEST_SAY.length)] + '」+' + got + ' 文' : '都設定要留著'); g.updateHud(); g.save(); redraw(); }),
      btn('全賣', () => { const got = westSell(S, k); toast(got ? '成交！+' + got + ' 文' : '都設定要留著'); g.updateHud(); g.save(); redraw(); })));
  });
}
export type { FruitId };

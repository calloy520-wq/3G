/* 店鋪夥計面板：請夥計、研發菜單和產量、原料櫃（規則在 core/shophand.ts） */
import { GOODS } from '../data/goods';
import { itemName } from '../data/items';
import { LOTS, SHOP_TYPES } from '../data/town';
import { moneyText } from '../core/calendar';
import { shelfPrice, shopCap, stockShop } from '../core/business';
import { HAND_LV, MAKES, batchesLeft, fillPantry, handDaily, handLv, hireHand, learnMenu, menuCost, menuFor, PANTRY_EACH, pantryRoom, pantryTakes, putPantry, takePantry, toggleMenu, upHand } from '../core/shophand';
import { closeSheet, h, toast } from '../ui/ui';
import { btn, icon, live, row, shopTabs, type Host } from './places';

const needText = (need: Record<string, number>) => Object.keys(need).map((k) => itemName(k) + (need[k] > 1 ? '×' + need[k] : '')).join('＋');

export function handPanel(g: Host, id: string, back: () => void) {
  const S = g.S;
  live('🧑‍🍳 夥計・原料櫃（' + LOTS[id].name + '）', (body, redraw) => {
    const sh = S.shops[id], T = SHOP_TYPES[sh.type], hd = sh.hand;
    const ok = (e: string | null, w: string) => { toast(e || w); if (!e) { g.updateHud(); g.save(); } redraw(); };
    body.append(h('p', { class: 'pr how' }, '夥計每天早上用「原料櫃」裡的東西，照研發好的菜單做貨、直接擺上架。只用妳放進櫃子的原料，背簍和家裡的東西不會動。'));
    if (!hd) {
      body.append(h('p', {}, '還沒請夥計。請一位要 ' + moneyText(HAND_LV[1].cost) + '，一天做 ' + HAND_LV[1].daily + ' 份。手上有 ' + moneyText(S.money) + '。'),
        h('div', { class: 'row2' }, btn('請夥計', () => ok(hireHand(S, id), '夥計來上工了！先研發一道菜單，再把原料放進原料櫃。'), S.money < HAND_LV[1].cost)));
      return;
    }
    const can = menuFor(S, sh);
    if (!can.length) body.append(h('p', { class: 'pr' }, T.ic + T.name + '賣的東西不用做（直接上架就好），夥計在這家店沒事做。換成小吃攤、茶鋪、布莊或珍寶閣就能做貨。'));
    /* 產量 */
    const N = HAND_LV[handLv(sh) + 1];
    body.append(h('h3', {}, '產量：一天最多 ' + handDaily(sh) + ' 份'),
      h('div', { class: 'row2' }, N ? btn('研發產量 → ' + N.daily + ' 份（' + moneyText(N.cost) + '）', () => ok(upHand(S, id), '夥計手腳更快了！一天能做 ' + handDaily(sh) + ' 份。'), S.money < N.cost) : h('small', {}, '已經研發到最高了')));
    /* 菜單 */
    const known = hd.menu.filter((o) => can.includes(o)), todo = can.filter((o) => !hd.menu.includes(o));
    body.append(h('h3', {}, '菜單（' + known.length + '／' + can.length + '）'));
    if (!known.length && can.length) body.append(h('p', { class: 'pr' }, '還沒研發菜單，從下面挑一樣。'));
    for (const o of known) {
      const M = MAKES[o], off = !!hd.off?.[o], b = batchesLeft(sh, o);
      body.append(row(h('span', {}, icon(o), M.name + (off ? '（暫停）' : '')), needText(M.need) + (M.n > 1 ? ' → ' + M.n + ' 份' : '') + '・原料夠做 ' + b + ' 次・一個約 ' + shelfPrice(S, sh, o) + ' 文',
        btn(off ? '恢復' : '暫停', () => { toggleMenu(S, id, o); g.save(); redraw(); })));
    }
    /* 原料櫃 */
    body.append(h('h3', {}, '原料櫃（每種最多 ' + PANTRY_EACH + ' 個，只收菜單要用的原料）'));
    const inP = Object.keys(hd.pantry).filter((k) => hd.pantry[k] > 0);
    if (!inP.length) body.append(h('p', { class: 'pr' }, '櫃子空空的。'));
    for (const k of inP) body.append(row(h('span', {}, icon(k), itemName(k)), '櫃裡 ' + hd.pantry[k] + '／' + PANTRY_EACH,
      btn('取 1', () => { takePantry(S, id, k, 1); g.save(); redraw(); }), btn('全取', () => { takePantry(S, id, k, hd.pantry[k]); g.save(); redraw(); })));
    const want = pantryTakes(sh).filter((k) => (S.bag[k] || 0) > 0);
    if (known.length) body.append(h('h3', {}, '背簍裡可以放進櫃子的'), h('div', { class: 'row2' }, btn('📥 一鍵放原料', () => { const n = fillPantry(S, id); toast(n ? '放進原料櫃 ' + n + ' 個' : '背簍裡沒有菜單要用的原料（或都設定留著）'); g.save(); redraw(); }, !want.length)));
    if (known.length && !want.length) body.append(h('p', { class: 'pr' }, '背簍裡沒有菜單要用的原料。'));
    for (const k of want) {
      const n = S.bag[k] || 0, kp = Math.min(n, S.keep[k] || 0), full = !pantryRoom(sh, k);
      body.append(row(h('span', {}, icon(k), itemName(k)), '背簍有 ' + n + (kp ? '（設定留著 ' + kp + '）' : ''),
        btn('放 1', () => { const q = putPantry(S, id, k, 1); if (!q) toast('這種原料櫃子放滿了'); g.save(); redraw(); }, full),
        btn('放 10', () => { const q = putPantry(S, id, k, 10); if (!q) toast('這種原料櫃子放滿了'); g.save(); redraw(); }, full || n < 2),
        btn('全放', () => { const q = putPantry(S, id, k, n - kp); toast(q ? '放進 ' + q + ' 個' : '這種原料櫃子放滿了'); g.save(); redraw(); }, full || n - kp <= 0)));
    }
    /* 研發新菜單放最後（常用的原料櫃在上面）*/
    if (todo.length) {
      body.append(h('h3', {}, '研發新菜單'));
      for (const o of todo) {
        const M = MAKES[o], c = menuCost(o);
        body.append(row(h('span', {}, icon(o), M.name), needText(M.need) + '・賣 ' + (GOODS[o]?.sell || 0) + ' 文起',
          btn('研發 ' + moneyText(c), () => ok(learnMenu(S, id, o), M.name + '研發好了！記得把原料放進原料櫃。'), S.money < c)));
      }
    }
  }, [{ text: '← 回店裡', cls: 'ghost', onClick: () => { setTimeout(back, 0); } }]);
}

/* 家計簿（12-19 她：「在家裡做個家計簿的書桌，可以直接操控所有店鋪還有材料櫃」）：家裡的桌子點了打開，
   一次看到每間店的貨、昨天收入、夥計和原料櫃，按下去直接進那間店的面板（跟在店裡一樣），不用跑到鎮上 */
export function ledger(g: Host, openShop: (id: string) => void, bank?: () => void) {
  const S = g.S, ids = Object.keys(S.shops);
  const reopen = () => ledger(g, openShop, bank);
  live('📒 家計簿', (body, redraw) => {
    if (bank) body.append(h('div', { class: 'row2' }, btn('🏦 黃金樓錢莊' + (S.venture?.back != null ? '（她跑商回來了！）' : '（跑商・股票）'), () => { closeSheet(); setTimeout(bank, 0); })));
    if (!ids.length) { body.append(h('p', { class: 'pr' }, '還沒有自己的店。到鎮上找空鋪面買下來，開店之後就能在這裡一次管理。桌上有一壺熱茶。')); return; }
    const total = ids.reduce((a, id) => a + (S.shops[id].last?.income || 0), 0);
    body.append(h('p', { class: 'pr how' }, '昨天所有店一共進帳 ' + moneyText(total) + '。一家店一頁。'));
    /* 一家店一頁（她 12-19：怕擠）；只有一間時不用分頁 */
    const id = ids.length > 1 ? shopTabs('ledger', ids.map((k) => [k, SHOP_TYPES[S.shops[k].type].ic + LOTS[k].name.slice(0, 2)] as [string, string]), body, redraw) : ids[0];
    const sh = S.shops[id], T = SHOP_TYPES[sh.type], hd = sh.hand;
    const cnt = Object.values(sh.stock).reduce((a, b) => a + (b || 0), 0), pan = Object.values(hd?.pantry || {}).reduce((a, b) => a + (b || 0), 0);
    body.append(h('h3', {}, T.ic + ' ' + LOTS[id].name + T.name),
      h('p', {}, '架上 ' + cnt + '／' + shopCap(id, sh) + ' 件'), h('p', {}, '昨天' + (sh.last ? '賣 ' + sh.last.sold + ' 件、進帳 ' + moneyText(sh.last.income) : '還沒營業')),
      h('p', {}, hd ? '夥計一天做 ' + handDaily(sh) + ' 份・菜單 ' + hd.menu.length + ' 樣・原料櫃 ' + pan + ' 個' : '還沒請夥計'),
      h('div', { class: 'row2' }, btn('🏪 管理這間店', () => { closeSheet(); setTimeout(() => openShop(id), 0); }), btn('🧑‍🍳 夥計・原料櫃', () => { closeSheet(); setTimeout(() => handPanel(g, id, reopen), 0); })),
      ...(hd?.menu.length ? [h('div', { class: 'row2' }, btn('📥 一鍵放原料', () => { const n = fillPantry(S, id); toast(n ? '放進原料櫃 ' + n + ' 個' : '背簍裡沒有菜單要用的原料（或都設定留著）'); g.save(); redraw(); }), btn('📦 全部上架', () => { const n = stockShop(S, id); toast(n ? '上架了 ' + n + ' 件' : '沒有可以上架的'); g.save(); redraw(); }))] : [h('div', { class: 'row2' }, btn('📦 全部上架', () => { const n = stockShop(S, id); toast(n ? '上架了 ' + n + ' 件' : '沒有可以上架的'); g.save(); redraw(); }))]),
      h('p', { class: 'pr' }, '「管理這間店」跟走到店裡一樣：上架、取貨、改定價、換掌櫃、擴建。'));
  });
}

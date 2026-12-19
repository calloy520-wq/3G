/* 📒 家計簿（12-19 她：放在上方狀態列日期和時間中間；「保留遠距離上架就好」「要有上一頁」）：
   一家店一頁，看架上和昨天收入；「上架・取貨」打開那間店的面板（跟走到店裡一樣），那邊有「← 上一頁」回家計簿 */
import { LOTS, SHOP_TYPES } from '../data/town';
import { moneyText } from '../core/calendar';
import { shopCap, stockShop } from '../core/business';
import { closeSheet, h, toast } from '../ui/ui';
import { btn, live, type Host } from './places';

let ledgerAt = '';

export function ledger(g: Host, openShop: (id: string, back: () => void) => void, stocks?: (back: () => void) => void) {
  const S = g.S, ids = Object.keys(S.shops);
  const reopen = () => ledger(g, openShop, stocks);
  live('📒 家計簿', (body, redraw) => {
    /* 12-19 她：「股票那個也要留」→ 認識錢金鈴後最上面有股票入口（回來有上一頁） */
    if (stocks) body.append(h('div', { class: 'row2' }, btn('📈 股票', () => { closeSheet(); setTimeout(() => stocks(reopen), 0); })));
    if (!ids.length) { body.append(h('p', { class: 'pr' }, '還沒有自己的店。到鎮上找空鋪面買下來，開店之後就能在這裡遠遠上架。')); return; }
    const total = ids.reduce((a, id) => a + (S.shops[id].last?.income || 0), 0);
    body.append(h('p', { class: 'pr how' }, '昨天所有店一共進帳 ' + moneyText(total) + '。一家店一頁，不用跑去店裡也能上架。'));
    /* 一家店一頁；從店裡回來還停在同一家（ledgerAt 記著） */
    if (!ids.includes(ledgerAt)) ledgerAt = ids[0];
    if (ids.length > 1) body.append(h('div', { class: 'modes ' + (ids.length === 2 ? 'two' : 'three') }, ...ids.map((k) => { const b = btn(SHOP_TYPES[S.shops[k].type].ic + LOTS[k].name.slice(0, 2), () => { ledgerAt = k; redraw(); }); if (k === ledgerAt) b.className = 'main'; return b; })));
    const id = ledgerAt;
    const sh = S.shops[id], T = SHOP_TYPES[sh.type];
    const cnt = Object.values(sh.stock).reduce((a, b) => a + (b || 0), 0);
    body.append(h('h3', {}, T.ic + ' ' + LOTS[id].name + T.name),
      h('p', {}, '架上 ' + cnt + '／' + shopCap(id, sh) + ' 件'), h('p', {}, '昨天' + (sh.last ? '賣 ' + sh.last.sold + ' 件、進帳 ' + moneyText(sh.last.income) : '還沒營業')),
      h('div', { class: 'row2' }, btn('🏪 上架・取貨', () => { closeSheet(); setTimeout(() => openShop(id, reopen), 0); }),
        btn('📦 全部上架', () => { const n = stockShop(S, id); toast(n ? '上架了 ' + n + ' 件' : '背簍裡沒有這家店收的東西（或架子滿了）'); g.save(); redraw(); })));
  });
}

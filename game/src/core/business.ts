import { shopMult } from './wed';
/* 自己開店：買鋪面、選店種、定價、上架，早上自動結算；同伴可以當掌櫃 */
import { CROPS, isCrop } from '../data/crops';
import { GOODS } from '../data/goods';
import { catOf } from '../data/cats';
import { LOT_FIT, LOTS, SHOP_FAN, SHOP_PRICE, SHOP_TYPES, type PriceLine, type ShopType } from '../data/town';
import { seasonOf } from './calendar';
import { npc } from './people';
import { addStat, gainXp, skillLv } from './skills';
import type { GameState, PlayerShop } from './state';
import { hasTech, popRate } from './town';
import { firstShopOk, lotCredit, storyShopRate } from './story';
import { addItem } from './farm';

export const FRESH_RATE = 1.5;
/* 古物（她 12-18：自己的店也能賣，很貴但賣很慢）：只有珍寶閣收；不跟一般客人搶，每天另外來「識貨的客人」，
   平均一天 RELIC_PACE × 鋪面 × 定價客人倍率 × 掌櫃 位（公道價東街鋪面約 0.7 位），每位買一件，價錢是一般上架價再 ×RELIC_RATE */
export const RELIC_PACE = 0.35, RELIC_RATE = 1.4;
export const isRelic = (k: string) => GOODS[k]?.kind === 'relic';
export const relicBuyers = (id: string, sh: PlayerShop) => RELIC_PACE * lotRate(id, sh.type) * (SHOP_PRICE[sh.price] || SHOP_PRICE.fair).c * mgrBonus(sh) * extRate(sh);
/* 鋪面帶來的客人倍率：大小 × 地段 ×（開對店種 1.3） */
export const lotRate = (id: string, type: string) => { const L = LOTS[id]; return L.size * L.spot * (L.fit.includes(type) ? LOT_FIT : 1); };
/* 鋪面擴建（12-19 她：能蓋的都要能升級）：每擴建一次放貨 +50%（1 次 ×1.5、2 次 ×2） */
export const SHOP_EXT: { wood: number; stone: number; money: number; ore?: string; oreN?: number }[] = [
  { wood: 20, stone: 30, money: 10000 },
  { wood: 40, stone: 60, money: 25000, ore: 'ore_iron', oreN: 3 }
];
export const shopCap = (id: string, sh?: PlayerShop) => Math.round(100 * LOTS[id].size * (1 + 0.5 * (sh?.ext || 0)));
/* 擴建也讓客人多一點（她：不用真的很快，強一點點）：每次 +10% */
export const extRate = (sh: PlayerShop) => 1 + 0.1 * (sh.ext || 0);
export function extendShop(S: GameState, id: string): string | null {
  const sh = S.shops[id]; if (!sh) return '還沒買這間鋪面';
  const C = SHOP_EXT[sh.ext || 0]; if (!C) return '已經擴建到最大了';
  if ((S.bag.wood || 0) < C.wood || (S.bag.stone || 0) < C.stone) return '木料或石料不夠';
  if (C.ore && (S.bag[C.ore] || 0) < (C.oreN || 0)) return GOODS[C.ore].name + '不夠';
  if (S.money < C.money) return '錢不夠';
  addItem(S, 'wood', -C.wood); addItem(S, 'stone', -C.stone); if (C.ore) addItem(S, C.ore, -(C.oreN || 0)); S.money -= C.money;
  sh.ext = (sh.ext || 0) + 1; return null;
}
export const stockCount = (sh: PlayerShop) => Object.values(sh.stock).reduce((a, b) => a + (b || 0), 0);
export const canMgr = (S: GameState, id: string) => !!(npc(S, id).joined || npc(S, id).married);
export const isMgr = (S: GameState, id: string) => Object.values(S.shops).some((sh) => sh.mgr === id);
export function mgrBonus(sh: PlayerShop): number { return !sh.mgr ? 1 : (SHOP_FAN[sh.mgr] || []).includes(sh.type) ? 1.6 : 1.3; }
/* 當季鮮貨：自己種的這季作物放店裡賣 1.5 倍 */
export function freshRate(S: GameState, k: string): number { return isCrop(k) && (CROPS[k].seasons as number[]).includes(seasonOf(S.day)) ? FRESH_RATE : 1; }
export function shopTakes(type: ShopType, k: string): boolean {
  const T = SHOP_TYPES[type], g = GOODS[k];
  if (!g || T.not?.includes(k)) return false;
  return T.cats.includes(catOf(k)) || !!T.items?.includes(k);
}
export const fits = (sh: PlayerShop, k: string) => shopTakes(sh.type, k);

/* 還欠鎮長安家錢時牙人不賣鋪面（主線第二章會改成鎮長府賒帳） */
export function lotLocked(S: GameState, id = ''): string {
  if (firstShopOk(S, id)) return '';
  return S.debt > 0 ? '牙人：「姑娘還欠著鎮長府的帳（安家錢），先還清再來吧。」' : '';
}
export function buyLot(S: GameState, id: string): string | null {
  const L = LOTS[id]; if (!L || S.shops[id]) return '這間已經是妳的了';
  const lock = lotLocked(S, id); if (lock) return lock;
  if (lotCredit(S, id)) { S.debt += L.price; S.story.credit = L.price; }
  else if (S.money < L.price) return '錢不夠';
  else S.money -= L.price;
  S.shops[id] = { type: 'snack', price: 'fair', stock: {}, mgr: '', opened: S.day, last: null };
  gainXp(S, 'trade', 20);
  return null;
}
/* 改店種：不收的庫存退回背簍 */
export function setType(S: GameState, id: string, t: ShopType): number {
  const sh = S.shops[id]; if (!sh) return 0;
  sh.type = t; let n = 0;
  for (const k of Object.keys(sh.stock)) if (!fits(sh, k)) { S.bag[k] = (S.bag[k] || 0) + sh.stock[k]; n += sh.stock[k]; delete sh.stock[k]; }
  return n;
}
export function setPrice(S: GameState, id: string, p: PriceLine) { if (S.shops[id]) S.shops[id].price = p; }
/* 換掌櫃：在別間顧店的人直接調過來（原本那間變沒人顧） */
export function setMgr(S: GameState, id: string, who: string): boolean {
  const sh = S.shops[id]; if (!sh) return false;
  if (who && !canMgr(S, who)) return false;
  if (who) for (const o of Object.values(S.shops)) if (o.mgr === who) o.mgr = '';
  sh.mgr = who; return true;
}
export const mgrShop = (S: GameState, who: string) => Object.keys(S.shops).find((k) => S.shops[k].mgr === who) || '';
export const bagFor = (S: GameState, id: string) => Object.keys(S.bag).filter((k) => S.bag[k] > 0 && fits(S.shops[id], k)).reduce((a, k) => a + S.bag[k], 0);
/* 上架：背簍裡這家店收的全放上去（會留下「每樣留幾個」） */
export function stockShop(S: GameState, id: string): number {
  const sh = S.shops[id]; if (!sh) return 0;
  let room = shopCap(id, sh) - stockCount(sh), moved = 0;
  for (const k of Object.keys(S.bag)) {
    if (room <= 0 || !fits(sh, k)) continue;
    const q = Math.min((S.bag[k] || 0) - Math.min(S.bag[k] || 0, S.keep[k] || 0), room); if (q <= 0) continue;
    S.bag[k] -= q; if (!S.bag[k]) delete S.bag[k];
    sh.stock[k] = (sh.stock[k] || 0) + q; room -= q; moved += q;
  }
  return moved;
}
/* 背簍裡這樣東西可以上架幾個（扣掉設定「留著」的） */
export const canStock = (S: GameState, id: string, k: string) => S.shops[id] && fits(S.shops[id], k) ? Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0)) : 0;
/* 挑一樣上架 n 個（她 12-17：上架要可以選，不要一次全上） */
export function stockItem(S: GameState, id: string, k: string, n: number): number {
  const sh = S.shops[id]; if (!sh) return 0;
  const q = Math.min(n, canStock(S, id, k), shopCap(id, sh) - stockCount(sh)); if (q <= 0) return 0;
  S.bag[k] -= q; if (!S.bag[k]) delete S.bag[k];
  sh.stock[k] = (sh.stock[k] || 0) + q; return q;
}
/* 從店裡取回一樣 n 個 */
export function unstockItem(S: GameState, id: string, k: string, n: number): number {
  const sh = S.shops[id]; if (!sh) return 0;
  const q = Math.min(n, sh.stock[k] || 0); if (q <= 0) return 0;
  sh.stock[k] -= q; if (!sh.stock[k]) delete sh.stock[k];
  S.bag[k] = (S.bag[k] || 0) + q; return q;
}
export function unstockShop(S: GameState, id: string): number {
  const sh = S.shops[id]; if (!sh) return 0;
  let n = 0;
  for (const k of Object.keys(sh.stock)) { S.bag[k] = (S.bag[k] || 0) + sh.stock[k]; n += sh.stock[k]; }
  sh.stock = {}; return n;
}
/* 架上不該在這家店賣的東西退回背簍（她 12-19：不能賣的要擋掉）：舊存檔在店種改規則前擺上去的貨也會清掉，東西不會不見 */
export function clearMisfit(S: GameState, id: string): number {
  const sh = S.shops[id]; if (!sh) return 0;
  let n = 0;
  for (const k of Object.keys(sh.stock)) if (!fits(sh, k)) { const q = sh.stock[k] || 0; if (q > 0) { S.bag[k] = (S.bag[k] || 0) + q; n += q; } delete sh.stock[k]; }
  return n;
}
/* 架上一件大約賣多少（12-18 她要賣東西看得到售價）：跟早上結算同一套算法 */
export function shelfPrice(S: GameState, sh: PlayerShop, k: string): number {
  const P = SHOP_PRICE[sh.price] || SHOP_PRICE.fair, ab = hasTech(S, 'abacus') ? 1.1 : 1;
  return Math.round((GOODS[k]?.sell || 0) * (isRelic(k) ? RELIC_RATE : freshRate(S, k)) * P.m * ab * shopMult(S));
}
/* 早上結算：客人數 = 店種基本客人 × 鋪面大小 × 定價 × 聲望 × 經商等級 × 掌櫃 × 新奇貨 × 招牌 × 當天手氣 × 鎮上人口 */
export function shopsMorning(S: GameState, rand: () => number = Math.random): string[] {
  const notes: string[] = []; let total = 0;
  for (const id of Object.keys(S.shops)) {
    const sh = S.shops[id], T = SHOP_TYPES[sh.type], P = SHOP_PRICE[sh.price] || SHOP_PRICE.fair;
    if (sh.mgr && !canMgr(S, sh.mgr)) sh.mgr = '';
    const back = clearMisfit(S, id); if (back) notes.push(T.ic + ' ' + LOTS[id].name + T.name + '：有 ' + back + ' 件這家店不賣的東西，掌櫃幫妳退回背簍了');
    const novel = Object.keys(sh.stock).some((k) => k.startsWith('m_') && sh.stock[k] > 0) ? 1.3 : 1;
    let cust = Math.round(T.base * lotRate(id, sh.type) * P.c * (1 + (S.rep || 0) / 200) * (1 + 0.06 * (skillLv(S, 'trade') - 1)) * mgrBonus(sh) * extRate(sh) * novel * (hasTech(S, 'ad') ? 1.25 : 1) * (0.8 + rand() * 0.4) * popRate(S) * storyShopRate(S));
    let keys = Object.keys(sh.stock).filter((k) => sh.stock[k] > 0 && !isRelic(k)), sold = 0, income = 0, freshN = 0, relicN = 0;
    while (cust > 0 && keys.length) {
      const k = keys[Math.floor(rand() * keys.length)], fr = freshRate(S, k);
      sh.stock[k]--; sold++; cust--;
      income += Math.round(GOODS[k].sell * fr * P.m * (hasTech(S, 'abacus') ? 1.1 : 1) * shopMult(S));
      if (fr > 1) freshN++;
      if (!sh.stock[k]) { delete sh.stock[k]; keys = keys.filter((x) => x !== k); }
    }
    const q = relicBuyers(id, sh);
    let rb = Math.floor(q) + (rand() < q % 1 ? 1 : 0), rel = Object.keys(sh.stock).filter((k) => sh.stock[k] > 0 && isRelic(k));
    while (rb > 0 && rel.length) {
      const k = rel[Math.floor(rand() * rel.length)];
      sh.stock[k]--; sold++; relicN++; rb--;
      income += Math.round(GOODS[k].sell * P.m * RELIC_RATE * (hasTech(S, 'abacus') ? 1.1 : 1) * shopMult(S));
      if (!sh.stock[k]) { delete sh.stock[k]; rel = rel.filter((x) => x !== k); }
    }
    sh.last = { sold, income, day: S.day }; total += income;
    notes.push(T.ic + ' ' + LOTS[id].name + T.name + (sold ? '：賣出 ' + sold + ' 件，進帳 ' + income + ' 文' + (freshN ? '（當季鮮貨 ' + freshN + ' 件賣得好）' : '') + (relicN ? '（🏺 識貨的客人買走古物 ' + relicN + ' 件）' : '') : stockCount(sh) ? '：古物擺著，今天沒等到識貨的客人' : '：沒貨可賣，記得上架'));
  }
  if (total) { S.money += total; addStat(S, 'shopIncome', total); gainXp(S, 'trade', Math.max(1, Math.floor(total / 120))); }
  return notes;
}

/* 12-18 果園、酒窖、西域旅商的規則（資料在 data/orchard.ts）。
   存檔欄位 S.orchard 是選填：沒開墾過的舊存檔沒有也沒關係，第一次用到才建。 */
import { seasonOf } from './calendar';
import { addItem } from './farm';
import { addStat, gainXp } from './skills';
import { sellPrice } from './shop';
import { stowDecor, type GameState } from './state';
import { GOODS } from '../data/goods';
import { CELLAR, FRUITS, FRUIT_MAX, KEGS, KEGS2, ORCHARD_PATH_Y, TREE_DAYS, TREE_SPOTS, WEST_GOODS, WEST_RATE, WINES, inOrchard, westDay, type FruitId } from '../data/orchard';
import { idx } from '../world/farmMap';

export interface Tree { k: FruitId; age: number; fruit: number; }
export interface Keg { k: string; done: number; }   /* done：哪天早上釀好 */
export interface OrchardState { t: Record<number, Tree>; kegs: (Keg | null)[]; }

export const orchardOpen = (S: GameState) => !!S.builds.orchard;
export function orch(S: GameState): OrchardState {
  const O = (S.orchard ||= { t: {}, kegs: [] });
  O.t ||= {}; O.kegs ||= [];
  const cap = kegCap(S); while (O.kegs.length < cap) O.kegs.push(null);
  return O;
}
export const kegCap = (S: GameState) => (S.builds.cellar2 ? KEGS2 : S.builds.orchard ? KEGS : 0);
export const treeSpot = (k: number) => TREE_SPOTS.some(([x, y]) => idx(x, y) === k);
export const treeAt = (S: GameState, k: number): Tree | undefined => S.orchard?.t?.[k];
export const treeGrown = (t: Tree) => t.age >= TREE_DAYS;
export const inSeason = (t: Tree, day: number) => FRUITS[t.k].seasons.includes(seasonOf(day));

/* 開墾果園：那塊地上的擺設收回布置（樹、路、酒窖要用到的格子） */
export function openOrchard(S: GameState) {
  orch(S);
  const busy = (x: number, y: number) => y === ORCHARD_PATH_Y || TREE_SPOTS.some(([a, b]) => a === x && b === y) || (x >= CELLAR.x && x < CELLAR.x + CELLAR.w && y >= CELLAR.y && y <= CELLAR.y + CELLAR.h);
  S.decor = S.decor.filter((d) => { if (d.m !== 'farm' || !inOrchard(d.x, d.y) || !busy(d.x, d.y)) return true; stowDecor(S, d); return false; });
}

/* 種樹：背簍要有那種樹苗 */
export function plantTree(S: GameState, k: number, f: FruitId): string | null {
  if (!orchardOpen(S)) return '還沒開墾果園';
  if (!treeSpot(k)) return '這裡不能種樹';
  const O = orch(S); if (O.t[k]) return '這裡已經有樹了';
  if ((S.bag['sap_' + f] || 0) < 1) return '背簍裡沒有' + GOODS['sap_' + f].name;
  addItem(S, 'sap_' + f, -1); O.t[k] = { k: f, age: 0, fruit: 0 }; addStat(S, 'treesPlanted');
  gainXp(S, 'farm', 3);
  return null;
}
/* 挖起來換位置：樹苗還給妳（重新長），掛著的果子先收 */
export function digTree(S: GameState, k: number): string | null {
  const O = orch(S), t = O.t[k]; if (!t) return '這裡沒有樹';
  if (t.fruit) harvestTree(S, k);
  delete O.t[k]; addItem(S, 'sap_' + t.k, 1);
  return null;
}
/* 收果子：掛幾顆收幾顆 */
export function harvestTree(S: GameState, k: number): number {
  const t = treeAt(S, k); if (!t || !t.fruit) return 0;
  const n = t.fruit; t.fruit = 0;
  addItem(S, t.k, n); addStat(S, 'fruits', n); gainXp(S, 'farm', n);
  return n;
}
/* 樹的狀態給畫面和面板用 */
export function treeText(S: GameState, t: Tree): string {
  const F = FRUITS[t.k];
  if (!treeGrown(t)) return F.tree + '（還要 ' + (TREE_DAYS - t.age) + ' 天長大）';
  if (t.fruit) return F.tree + '：掛著 ' + t.fruit + ' 顆' + F.name;
  return F.tree + '：' + (inSeason(t, S.day) ? '明天會再結果' : '要到' + F.seasons.map((s) => '春夏秋冬'[s]).join('、') + '天才結果');
}

/* 換日：樹長大一天；長大的樹當季每天多結一顆（最多 3），換季沒收的掉光。酒桶到日子就釀好 */
export function orchardMorning(S: GameState): string[] {
  const out: string[] = [];
  if (orchardOpen(S)) {
    const O = orch(S); let ripe = 0, grew = 0;
    for (const t of Object.values(O.t)) {
      const was = treeGrown(t); t.age++;
      if (!was && treeGrown(t)) grew++;
      if (!treeGrown(t)) continue;
      if (inSeason(t, S.day)) { t.fruit = Math.min(FRUIT_MAX, t.fruit + 1); } else t.fruit = 0;
      if (t.fruit) ripe++;
    }
    if (grew) out.push('🌳 果園有 ' + grew + ' 棵樹長大了。');
    if (ripe) out.push('🍇 果園有 ' + ripe + ' 棵樹掛著果子，可以去收了。');
    const ready = O.kegs.filter((g) => g && g.done === S.day).length;
    if (ready) out.push('🍷 酒窖有 ' + ready + ' 桶酒釀好了。');
  }
  if (westDay(S.day) && !westDay(S.day - 1)) out.push('🐪 西域旅商今天到桃源鎮廣場了（待兩天）：賣葡萄藤苗、洋酒、胡椒，也高價收酒。');
  return out;
}

/* ---------- 酒窖 ---------- */
export const wineCan = (S: GameState, w: string) => Math.floor((S.bag[WINES[w].from] || 0) / WINES[w].n);
export const emptyKegs = (S: GameState) => orch(S).kegs.filter((g) => !g).length;
/* 裝桶：最多裝 n 桶（材料、空桶不夠就裝到能裝的），回傳裝了幾桶 */
export function brew(S: GameState, w: string, n: number): number {
  const W = WINES[w]; if (!W || !orchardOpen(S)) return 0;
  const O = orch(S); let done = 0;
  for (let i = 0; i < O.kegs.length && done < n; i++) {
    if (O.kegs[i] || (S.bag[W.from] || 0) < W.n) continue;
    addItem(S, W.from, -W.n); O.kegs[i] = { k: w, done: S.day + W.days }; done++;
  }
  if (done) gainXp(S, 'craft', 2 * done);
  return done;
}
/* 取出釀好的酒：回傳拿到的 {酒: 瓶數} */
export function takeWine(S: GameState): Record<string, number> {
  const O = orch(S), got: Record<string, number> = {};
  O.kegs.forEach((g, i) => { if (g && S.day >= g.done) { addItem(S, g.k, 1); got[g.k] = (got[g.k] || 0) + 1; O.kegs[i] = null; addStat(S, 'wine'); } });
  return got;
}
export const kegReady = (S: GameState) => (S.orchard?.kegs || []).filter((g) => g && S.day >= g.done).length;

/* ---------- 西域旅商 ---------- */
export const westHere = (S: GameState) => westDay(S.day) && S.minutes >= 420 && S.minutes < 1140;
export function westBuy(S: GameState, k: string, n = 1): string | null {
  const it = WEST_GOODS.find(([g]) => g === k); if (!it) return '他沒賣這個';
  if (S.money < it[1] * n) return '錢不夠';
  S.money -= it[1] * n; addItem(S, k, n);
  return null;
}
export const westTakes = (k: string) => GOODS[k]?.kind === 'drink' && (k.startsWith('wine_') || k.startsWith('m_'));
export const westGoods = (S: GameState) => Object.keys(S.bag).filter((k) => S.bag[k] > 0 && westTakes(k));
export const westPrice = (S: GameState, k: string) => Math.round(sellPrice(S, k) * WEST_RATE);
export function westSell(S: GameState, k: string, n = Infinity): number {
  const can = Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0)), m = Math.min(n, can); if (!m || !westTakes(k)) return 0;
  const got = m * westPrice(S, k);
  addItem(S, k, -m); S.money += got; addStat(S, 'shipped', got); gainXp(S, 'trade', Math.max(1, Math.floor(got / 150)));
  return got;
}
/* 種子鋪賣的樹苗（開墾果園後） */
export const seedSaplings = (S: GameState) => (orchardOpen(S) ? (Object.keys(FRUITS) as FruitId[]).filter((f) => FRUITS[f].shop === 'seed') : []);
export function buySapling(S: GameState, f: FruitId, n = 1): boolean {
  const p = FRUITS[f].sap * n; if (S.money < p) return false;
  S.money -= p; addItem(S, 'sap_' + f, n); return true;
}

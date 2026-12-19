/* 12-18 果園、酒窖、西域旅商的規則（資料在 data/orchard.ts）。
   存檔欄位 S.orchard 是選填：沒開墾過的舊存檔沒有也沒關係，第一次用到才建。 */
import { DAYS_PER_SEASON, seasonOf } from './calendar';
import { addItem } from './farm';
import { addStat, gainXp, skillLv } from './skills';
import { sellPrice } from './shop';
import { stowDecor, type GameState } from './state';
import { GOODS } from '../data/goods';
import { GREENHOUSE, CELLAR, FRUITS, FRUIT_MAX, FRUIT_MAX2, KEGS, KEGS2, KEGS3, ORCHARD_PATH_Y, TREE_DAYS, TREE_SPOTS, WEST_GOODS, WEST_RATE, WINES, inOrchard, westDay, ORCHARD_BRIDGES, BRIDGE_Y0, ORCHARD_SIGN, type FruitId } from '../data/orchard';
import { FW, idx } from '../world/farmMap';

export interface Tree { k: FruitId; age: number; fruit: number; fed?: number; }   /* fed：施果樹肥的那一季（季序號），那一季不當季也每天結 */
export interface Keg { k: string; done: number; }   /* done：哪天早上釀好 */
export interface OrchardState { t: Record<number, Tree>; kegs: (Keg | null)[]; }

export const orchardOpen = (S: GameState) => !!S.builds.orchard;
export function orch(S: GameState): OrchardState {
  const O = (S.orchard ||= { t: {}, kegs: [] });
  O.t ||= {}; O.kegs ||= [];
  const cap = kegCap(S); while (O.kegs.length < cap) O.kegs.push(null);
  return O;
}
export const kegCap = (S: GameState) => (S.builds.cellar3 ? KEGS3 : S.builds.cellar2 ? KEGS2 : S.builds.orchard ? KEGS : 0);
export const treeSpot = (k: number) => TREE_SPOTS.some(([x, y]) => idx(x, y) === k);
export const treeAt = (S: GameState, k: number): Tree | undefined => S.orchard?.t?.[k];
export const treeGrown = (t: Tree) => t.age >= TREE_DAYS;
export const inSeason = (t: Tree, day: number) => FRUITS[t.k].seasons.includes(seasonOf(day));
export const seasonNo = (day: number) => Math.floor((day - 1) / DAYS_PER_SEASON);
/* 不當季原本兩天一顆（減半）。她 12-18：「不一定要溫室，可以多種」——四種方法都能讓不當季照常每天結：
   溫室（整片果園）、果樹肥（一棵樹管一季）、蜂箱放果樹旁 4 格內（蜜蜂授粉）、種田 9 級（老農的手）。回傳哪一種生效，沒有就空字串 */
export const BEE_RANGE = 4;
/* 果樹 4 格內有擺蜂箱：不當季照常每天結；當季每天多結 1 顆（她 12-18 要的，變每天兩顆） */
export function beeNear(S: GameState, k: number): boolean {
  const x = k % FW, y = Math.floor(k / FW);
  return S.decor.some((d) => d.m === 'farm' && d.k === 'beehive' && Math.abs(d.x - x) <= BEE_RANGE && Math.abs(d.y - y) <= BEE_RANGE);
}
export function offBoost(S: GameState, t: Tree, k: number): string {
  if (S.builds.greenhouse) return '溫室';
  if (t.fed === seasonNo(S.day)) return '果樹肥';
  if (beeNear(S, k)) return '蜜蜂授粉';
  if (skillLv(S, 'farm') >= 9) return '種田 9 級';
  return '';
}
/* 施果樹肥（12-19 她嫌沒用 → 加強）：長大的樹都能施，一包管一季；那一季不當季也每天結，而且每天多結 1 顆（跟溫室、蜂箱、種田 9 級都能疊） */
export const fedNow = (S: GameState, t: Tree) => t.fed === seasonNo(S.day);
export function needFert(S: GameState, t: Tree, _k: number) { return treeGrown(t) && !fedNow(S, t); }
export function fertTree(S: GameState, k: number): string | null {
  const t = treeAt(S, k); if (!t) return '這裡沒有樹';
  if ((S.bag.fert_tree || 0) < 1) return '背簍裡沒有果樹肥（合成書用草料做）';
  if (!needFert(S, t, k)) return treeGrown(t) ? '這一季已經施過肥了' : '樹還沒長大，長大再施肥';
  addItem(S, 'fert_tree', -1); t.fed = seasonNo(S.day); return null;
}
/* 整片果園需要的樹一起施（肥料夠幾棵施幾棵） */
export function fertAll(S: GameState): number {
  let n = 0;
  for (const [k, t] of Object.entries(orch(S).t)) { if ((S.bag.fert_tree || 0) < 1) break; if (needFert(S, t, +k) && !fertTree(S, +k)) n++; }
  return n;
}

/* 開墾果園：那塊地上的擺設收回布置（樹、路、酒窖要用到的格子） */
export function openOrchard(S: GameState) {
  orch(S);
  S.decor = S.decor.filter((d) => { if (d.m !== 'farm' || !orchardBusy(d.x, d.y)) return true; stowDecor(S, d); return false; });
}
/* 開墾後被果樹、路、酒窖、新橋（含橋兩頭的路）佔掉的格子：擺設不能留在這 */
export function orchardBusy(x: number, y: number): boolean {
  if (ORCHARD_BRIDGES.some((bx) => (x === bx || x === bx + 1) && y >= BRIDGE_Y0 && y <= ORCHARD_PATH_Y)) return true;
  if (x === ORCHARD_SIGN.x && y === ORCHARD_SIGN.y) return true;   /* 立牌 12-19 搬到果園西邊一格 (22,31) */
  if (!inOrchard(x, y)) return false;
  return y === ORCHARD_PATH_Y || TREE_SPOTS.some(([a, b]) => a === x && b === y) || (x >= CELLAR.x && x < CELLAR.x + CELLAR.w && y >= CELLAR.y && y <= CELLAR.y + CELLAR.h) || (x >= GREENHOUSE.x && x < GREENHOUSE.x + GREENHOUSE.w && y >= GREENHOUSE.y && y <= GREENHOUSE.y + GREENHOUSE.h);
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
export const fruitMax = (S: GameState) => (S.builds.greenhouse2 ? FRUIT_MAX2 : FRUIT_MAX);
/* 收果子：掛幾顆收幾顆 */
export function harvestTree(S: GameState, k: number): number {
  const t = treeAt(S, k); if (!t || !t.fruit) return 0;
  const n = t.fruit; t.fruit = 0;
  addItem(S, t.k, n); addStat(S, 'fruits', n); gainXp(S, 'farm', n);
  return n;
}
/* 樹的狀態給畫面和面板用 */
export function treeText(S: GameState, t: Tree, k: number): string {
  const F = FRUITS[t.k];
  if (!treeGrown(t)) return F.tree + '（還要 ' + (TREE_DAYS - t.age) + ' 天長大）';
  if (t.fruit) return F.tree + '：掛著 ' + t.fruit + ' 顆' + F.name;
  const why = inSeason(t, S.day) ? '' : offBoost(S, t, k);
  return F.tree + '：' + (fedNow(S, t) ? '🌿 這一季施過肥，每天多結一顆。' : '') + (inSeason(t, S.day) ? (beeNear(S, k) ? '正當季，旁邊有蜂箱授粉，每天結兩顆' : '正當季，每天結一顆') : why ? '不是當季，靠' + why + '照樣每天結一顆' : '不是當季，兩天結一顆（' + F.seasons.map((s) => '春夏秋冬'[s]).join('、') + '天每天結）');
}

/* 地圖上果樹腳下的小牌（她 12-18：果樹旁邊要有提示）：沒果子時才顯示 */
const BOOST_TAG: Record<string, string> = { 溫室: '🏡溫室・每天', 果樹肥: '🌿施肥・每天', 蜜蜂授粉: '🐝授粉・每天', '種田 9 級': '🌾老農・每天' };
export function treeTag(S: GameState, t: Tree, k: number): { t: string; c: string } | null {
  if (t.fruit) return null;
  if (!treeGrown(t)) return { t: '🌱還要' + (TREE_DAYS - t.age) + '天', c: '#6b8e23' };
  if (inSeason(t, S.day)) return beeNear(S, k) ? { t: '🐝當季・每天兩顆', c: '#2e7d32' } : { t: '當季・每天一顆', c: '#2e7d32' };
  const b = offBoost(S, t, k); if (b) return { t: BOOST_TAG[b], c: '#1565c0' };
  return { t: '不當季・兩天一顆', c: '#a0522d' };
}

/* 換日：樹長大一天；長大的樹四季都結果（她 12-18：種了只能那季收不方便）：當季每天多一顆、其他季兩天一顆（減半；offBoost 任一種生效就照常每天一顆），最多掛 3 顆。酒桶到日子就釀好 */
export function orchardMorning(S: GameState): string[] {
  const out: string[] = [];
  if (orchardOpen(S)) {
    const O = orch(S); let ripe = 0, grew = 0;
    for (const [k, t] of Object.entries(O.t)) {
      const was = treeGrown(t); t.age++;
      if (!was && treeGrown(t)) grew++;
      if (!treeGrown(t)) continue;
      const on = inSeason(t, S.day);
      if (on || offBoost(S, t, +k) || S.day % 2 === 0) t.fruit = Math.min(fruitMax(S), t.fruit + (on && beeNear(S, +k) ? 2 : 1) + (fedNow(S, t) ? 1 : 0));
      if (t.fruit) ripe++;
    }
    if (grew) out.push('🌳 果園有 ' + grew + ' 棵樹長大了。');
    /* 收集箱加果園（collector2）：掛著的果子收進收集箱，跟手收一樣算經驗 */
    if (ripe && S.builds.collector && S.builds.collector2) {
      let n = 0;
      for (const t of Object.values(O.t)) if (t.fruit) { S.collect[t.k] = (S.collect[t.k] || 0) + t.fruit; addStat(S, 'fruits', t.fruit); gainXp(S, 'farm', t.fruit); n += t.fruit; t.fruit = 0; }
      out.push('📥 收集箱收了果園 ' + n + ' 顆果子，到牧場門口拿。'); ripe = 0;
    }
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
export const seedSaplings = (S: GameState) => (orchardOpen(S) ? (Object.keys(FRUITS) as FruitId[]) : []);   /* 12-18 她：春天要有果樹 → 種子鋪五種都賣（旅商也照賣他那三種） */
export function buySapling(S: GameState, f: FruitId, n = 1): boolean {
  const p = FRUITS[f].sap * n; if (S.money < p) return false;
  S.money -= p; addItem(S, 'sap_' + f, n); return true;
}

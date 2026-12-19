/* 店鋪夥計（12-19 她：「解鎖後一直在店裡賣，不用重複生產」「研發直接在店鋪研發擴充種類和數量」「怕吃光玩家原料」）
   - 自己在灶台、工作台做的東西拿來送人、自己吃；店鋪是「原料換成錢」的地方。
   - 每間店可以請一位夥計。夥計只用玩家主動放進這間店「原料櫃」的東西，絕不碰背簍。
   - 在店裡「研發」菜單（夥計會做哪些）和「產量」（一天最多做幾份）。
   - 每天早上（結算前）夥計照菜單輪流做，做好直接擺上架；價錢跟自己做的一樣。
   存檔：PlayerShop 的選填欄位 hand（舊店沒有＝還沒請夥計），不用遷移。 */
import { GOODS } from '../data/goods';
import { HANDCRAFTS, HOME_DISHES, MAT_CRAFTS, RECIPES } from '../data/recipes';
import { LOTS, SHOP_TYPES } from '../data/town';
import { fits, shopCap, stockCount } from './business';
import { addItem } from './farm';
import { addStat } from './skills';
import type { GameState, PlayerShop } from './state';

export interface Make { out: string; n: number; need: Record<string, number>; name: string; modern?: string; }
/* 全部做得出來的東西（灶台料理、現代料理／手工、工作台手工、布料）：成品代號 → 做法 */
export const MAKES: Record<string, Make> = {};
for (const k of Object.keys(HOME_DISHES)) MAKES['h_' + k] = { out: 'h_' + k, n: 1, need: HOME_DISHES[k].need, name: HOME_DISHES[k].name };
for (const k of Object.keys(RECIPES)) MAKES['m_' + k] = { out: 'm_' + k, n: RECIPES[k].out, need: RECIPES[k].need, name: RECIPES[k].name, modern: k };
for (const k of Object.keys(HANDCRAFTS)) MAKES['k_' + k] = { out: 'k_' + k, n: 1, need: HANDCRAFTS[k].need, name: HANDCRAFTS[k].name };
for (const k of Object.keys(MAT_CRAFTS)) { const M = MAT_CRAFTS[k]; if (!MAKES[M.out] && GOODS[M.out]) MAKES[M.out] = { out: M.out, n: 1, need: M.need, name: M.name.replace(/（.*）/, '') }; }

/* 夥計等級：1＝剛請來；研發產量升到 4 級。daily＝一天最多做幾份成品 */
export const HAND_LV: { daily: number; cost: number }[] = [
  { daily: 0, cost: 0 },
  { daily: 10, cost: 2000 },    /* 請夥計 2 貫 */
  { daily: 20, cost: 6000 },
  { daily: 35, cost: 15000 },
  { daily: 60, cost: 40000 }
];
export const HAND_MAX = HAND_LV.length - 1;
/* 研發一道菜單：成品賣價 × 4，最少 400 文（一次付清，之後這間店的夥計一直會做） */
export const menuCost = (out: string) => Math.max(400, Math.round((GOODS[out]?.sell || 0) * 4));

export const handLv = (sh: PlayerShop) => sh.hand?.lv || 0;
export const handDaily = (sh: PlayerShop) => HAND_LV[handLv(sh)]?.daily || 0;
/* 這種店的夥計能學哪些（成品這家店收；現代的要先在研究台學會） */
export function menuFor(S: GameState, sh: PlayerShop): string[] {
  return Object.keys(MAKES).filter((o) => GOODS[o] && fits(sh, o) && (!MAKES[o].modern || S.recipes.includes(MAKES[o].modern!)));
}
/* 原料櫃收什麼：這間店菜單上（已研發的）要用到的原料 */
export function pantryTakes(sh: PlayerShop): string[] {
  const s = new Set<string>();
  for (const o of sh.hand?.menu || []) for (const k of Object.keys(MAKES[o]?.need || {})) s.add(k);
  return [...s];
}
export function hireHand(S: GameState, id: string): string | null {
  const sh = S.shops[id]; if (!sh) return '還沒買這間鋪面';
  if (sh.hand) return '已經有夥計了';
  if (S.money < HAND_LV[1].cost) return '錢不夠';
  S.money -= HAND_LV[1].cost; sh.hand = { lv: 1, menu: [], pantry: {} }; return null;
}
export function upHand(S: GameState, id: string): string | null {
  const sh = S.shops[id]; if (!sh?.hand) return '還沒請夥計';
  const N = HAND_LV[sh.hand.lv + 1]; if (!N) return '產量已經研發到最高了';
  if (S.money < N.cost) return '錢不夠';
  S.money -= N.cost; sh.hand.lv++; return null;
}
export function learnMenu(S: GameState, id: string, out: string): string | null {
  const sh = S.shops[id]; if (!sh?.hand) return '還沒請夥計';
  if (sh.hand.menu.includes(out)) return '已經研發過了';
  if (!menuFor(S, sh).includes(out)) return '這家店不賣這個';
  const c = menuCost(out); if (S.money < c) return '錢不夠';
  S.money -= c; sh.hand.menu.push(out); return null;
}
/* 菜單可以暫停（不想讓夥計做某一樣時），研發過的不會不見 */
export function toggleMenu(S: GameState, id: string, out: string) {
  const h = S.shops[id]?.hand; if (!h || !h.menu.includes(out)) return;
  h.off ||= {}; if (h.off[out]) delete h.off[out]; else h.off[out] = 1;
}
/* 原料櫃上限（12-19 她定）：每種原料最多 999 個；只收這間店已研發菜單要用到的原料 */
export const PANTRY_EACH = 999;
export const pantryRoom = (sh: PlayerShop, k: string) => (pantryTakes(sh).includes(k) ? Math.max(0, PANTRY_EACH - (sh.hand?.pantry[k] || 0)) : 0);
/* 原料放進櫃子／拿回背簍：只動玩家指定的數量 */
export function putPantry(S: GameState, id: string, k: string, n: number): number {
  const h = S.shops[id]?.hand; if (!h) return 0;
  const q = Math.min(n, S.bag[k] || 0, pantryRoom(S.shops[id], k)); if (q <= 0) return 0;
  addItem(S, k, -q); h.pantry[k] = (h.pantry[k] || 0) + q; return q;
}
/* 一鍵放原料（她 12-19：「想和合成一樣偷懶放進去」）：背簍裡菜單要用的原料全放進去，扣掉設定「留著」的 */
export function fillPantry(S: GameState, id: string): number {
  const sh = S.shops[id]; if (!sh?.hand) return 0;
  let n = 0;
  for (const k of pantryTakes(sh)) n += putPantry(S, id, k, (S.bag[k] || 0) - Math.min(S.bag[k] || 0, S.keep[k] || 0));
  return n;
}
export function takePantry(S: GameState, id: string, k: string, n: number): number {
  const h = S.shops[id]?.hand; if (!h) return 0;
  const q = Math.min(n, h.pantry[k] || 0); if (q <= 0) return 0;
  h.pantry[k] -= q; if (!h.pantry[k]) delete h.pantry[k]; addItem(S, k, q); return q;
}
const canDo = (p: Record<string, number>, need: Record<string, number>) => Object.keys(need).every((k) => (p[k] || 0) >= need[k]);
/* 照現在原料櫃，每樣大概還能做幾次（面板顯示用） */
export const batchesLeft = (sh: PlayerShop, out: string) => { const need = MAKES[out]?.need || {}, p = sh.hand?.pantry || {}; return Math.min(...Object.keys(need).map((k) => Math.floor((p[k] || 0) / need[k]))); };

/* 早上：夥計照菜單一樣一樣輪流做（每輪每樣做一次），做到產量上限、原料不夠或架子滿為止 */
export function handMorning(S: GameState): string[] {
  const out: string[] = [];
  for (const id of Object.keys(S.shops)) {
    const sh = S.shops[id], h = sh.hand; if (!h) continue;
    const menu = h.menu.filter((o) => MAKES[o] && !h.off?.[o] && fits(sh, o));
    let left = handDaily(sh), room = shopCap(id, sh) - stockCount(sh), made = 0, go = true;
    const got: Record<string, number> = {};
    while (go && left > 0 && room > 0) {
      go = false;
      for (const o of menu) {
        const M = MAKES[o]; if (left <= 0 || room <= 0) break;
        if (!canDo(h.pantry, M.need)) continue;
        for (const k of Object.keys(M.need)) { h.pantry[k] -= M.need[k]; if (!h.pantry[k]) delete h.pantry[k]; }
        const q = Math.min(M.n, room);   /* 一次出好幾份的（例如蛋塔）架子只剩一點時放得下多少放多少 */
        sh.stock[o] = (sh.stock[o] || 0) + q; got[o] = (got[o] || 0) + q; made += q; left -= q; room -= q; go = true;
      }
    }
    if (made) { addStat(S, 'handMade', made); out.push('🧑‍🍳 ' + LOTS[id].name + SHOP_TYPES[sh.type].name + '：夥計用原料櫃做了 ' + Object.keys(got).map((o) => MAKES[o].name + ' ' + got[o]).join('、') + '，擺上架了。'); }
    else if (menu.length && room > 0) out.push('🧑‍🍳 ' + LOTS[id].name + SHOP_TYPES[sh.type].name + '：原料櫃不夠做菜單上的東西，記得補原料。');
  }
  return out;
}

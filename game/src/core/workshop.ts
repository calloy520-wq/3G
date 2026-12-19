/* 合成書（手工藝）、穿越者筆記（現代料理、發明）、布置與雅致度 */
import { DECOR } from '../data/nature';
import { HANDCRAFTS, HIVE_CRAFT, MAT_CRAFTS, RECIPES, TECHS, type Modern, type Tech } from '../data/recipes';
import { canMake } from './craft';
import { GOODS } from '../data/goods';
import { newAnimal, nextName } from './animals';
import { addAff, npc } from './people';
import { addStat, gainXp, skillLv } from './skills';
import { stowDecor, type GameState, type Placed } from './state';
import { hasTech, off } from './town';

function take(S: GameState, need: Record<string, number>) { for (const k of Object.keys(need)) { S.bag[k] -= need[k]; if (!S.bag[k]) delete S.bag[k]; } }
export function timesCan(S: GameState, need: Record<string, number>): number {
  return Math.min(...Object.keys(need).map((k) => Math.floor((S.bag[k] || 0) / need[k])));
}

/* ---------- 手工藝：家裡的工作台，材料夠就做 ---------- */
/* 自己做蜂箱：收進布置（bag），回農場自己擺 */
export function makeHive(S: GameState): number {
  if (!canMake(S, HIVE_CRAFT)) return 0;
  take(S, HIVE_CRAFT);
  const a = newAnimal('bee', nextName(S, 'bee')); a.bag = true; S.animals.push(a);
  addStat(S, 'crafted', 1); gainXp(S, 'craft', 5);
  return 1;
}
export function makeHand(S: GameState, k: string, all: boolean): number {
  const r = HANDCRAFTS[k]; if (!r) return 0;
  let n = 0;
  while (canMake(S, r.need) && (all || n < 1) && n < 50) { take(S, r.need); n++; }
  if (!n) return 0;
  S.bag['k_' + k] = (S.bag['k_' + k] || 0) + n; addStat(S, 'made_k_' + k, n); addStat(S, 'crafted', n); gainXp(S, 'craft', 2 * n);
  return n;
}

/* ---------- 合成材料：小麥磨麵粉、棉花或羊毛織布料 ---------- */
export function makeMat(S: GameState, k: string, all: boolean): number {
  const r = MAT_CRAFTS[k]; if (!r) return 0;
  let n = 0;
  while (canMake(S, r.need) && (all || n < 1) && n < 50) { take(S, r.need); n++; }
  if (!n) return 0;
  S.bag[r.out] = (S.bag[r.out] || 0) + n; addStat(S, 'crafted', n); gainXp(S, 'craft', n);
  return n;
}

/* 現代料理（能吃能喝的）在家裡灶台做；香皂、毛衣這類現代手工在工作台的合成書做（12-19 她：食物一律灶台） */
export const isModernFood = (k: string) => GOODS['m_' + k]?.kind === 'dish' || GOODS['m_' + k]?.kind === 'drink';

/* ---------- 穿越者筆記：要找懂行的熟人一起試（認識她、好感夠），成功她好感 +5 ---------- */
export function researchOk(S: GameState, r: Modern | Tech): boolean { const st = npc(S, r.by); return st.met && st.aff >= r.aff; }
export function researchNeed(S: GameState, r: Modern | Tech, name: string): string {
  const st = npc(S, r.by);
  return st.met ? '跟' + name + '一起試・好感 ' + st.aff + '／' + r.aff : '要找懂這個的人一起試（還沒認識）';
}
export function learnRecipe(S: GameState, k: string): boolean {
  const r = RECIPES[k];
  if (!r || S.recipes.includes(k) || !researchOk(S, r) || S.money < r.cost) return false;
  S.money -= r.cost; S.recipes.push(k); gainXp(S, 'craft', 15); addAff(S, r.by, 5);
  return true;
}
export function makeRecipe(S: GameState, k: string, all: boolean, rand: () => number = Math.random): number {
  const r = RECIPES[k]; if (!r || !S.recipes.includes(k)) return 0;
  let times = 0, bonus = 0;
  while (canMake(S, r.need) && (all || times < 1) && times < 50) { take(S, r.need); times++; if (skillLv(S, 'craft') >= 5 && rand() < 0.2) bonus++; }
  if (!times) return 0;
  const got = times * r.out + bonus;
  S.bag['m_' + k] = (S.bag['m_' + k] || 0) + got; addStat(S, 'crafted', got); gainXp(S, 'craft', 3 * times);
  return got;
}
export function inventTech(S: GameState, k: string): string | null {
  const t = TECHS[k];
  if (!t || hasTech(S, k)) return '已經做好了';
  if (!researchOk(S, t)) return '還要跟懂行的人更熟一點';
  if (S.money < t.cost) return '錢不夠';
  if (t.mat && !canMake(S, t.mat)) return '材料不夠';
  S.money -= t.cost; if (t.mat) take(S, t.mat);
  S.tech.push(k); gainXp(S, 'craft', 30); addAff(S, t.by, 5);
  return null;
}

/* ---------- 布置：家具在木匠鋪、花木在種子鋪買；擺在屋裡或院子 ---------- */
export function elegance(S: GameState): number { return S.decor.reduce((n, d) => n + (DECOR[d.k]?.elegance || 0), 0); }
/* 每 10 點雅致，每天早上多 5 體力（最多 +30，可以超過上限） */
export const eleganceBonus = (S: GameState) => Math.min(30, Math.floor(elegance(S) / 10) * 5);
export const decorPrice = (S: GameState, k: string) => off(S, DECOR[k].where, DECOR[k].price);
export function buyDecor(S: GameState, k: string): boolean {
  const D = DECOR[k]; if (!D) return false;
  const p = decorPrice(S, k); if (S.money < p) return false;
  S.money -= p; S.decorBag[k] = (S.decorBag[k] || 0) + 1; return true;
}
export const decorAt = (S: GameState, m: string, x: number, y: number) => S.decor.find((d) => d.m === m && d.x === x && d.y === y);
export function canPlaceKind(k: string, m: 'house' | 'farm'): boolean { const p = DECOR[k]?.place; return p === 'any' || p === (m === 'house' ? 'in' : 'out'); }
/* 收著幾件：蜂箱數收著還沒擺的蜜蜂，其他看 decorBag */
export const bagBees = (S: GameState) => S.animals.filter((a) => a.kind === 'bee' && a.bag);
export const decorHave = (S: GameState, k: string) => (k === 'beehive' ? bagBees(S).length : S.decorBag[k] || 0);
export const decorKeys = (S: GameState) => [...Object.keys(S.decorBag).filter((k) => S.decorBag[k] > 0 && DECOR[k]), ...(bagBees(S).length ? ['beehive'] : [])];
export function placeDecor(S: GameState, m: 'house' | 'farm', x: number, y: number, k: string): boolean {
  if (!(decorHave(S, k) > 0) || !canPlaceKind(k, m) || decorAt(S, m, x, y)) return false;
  if (k === 'beehive') { const a = bagBees(S)[0]; a.bag = false; S.decor.push({ m, x, y, k, id: a.id }); return true; }
  const p: Placed = { m, x, y, k }; S.decor.push(p);
  S.decorBag[k]--; if (!S.decorBag[k]) delete S.decorBag[k];
  return true;
}
export function pickDecor(S: GameState, m: string, x: number, y: number): string | null {
  const d = decorAt(S, m, x, y); if (!d) return null;
  S.decor = S.decor.filter((o) => o !== d); stowDecor(S, d);
  return d.k;
}

/* 溫室種花（12-19）：花盆照順序編號，存在 S.blooms[i]（選填；舊存檔沒有＝全空）。加蓋後盆數變多，原本的盆照編號留著。
   不用澆水，每天早上長一天，四季都開；開了點任一盆就把開好的全部收起來（她：方便、不累）。 */
import { FLOWERS, FLOWER_IDS, FLOWER_YIELD, POTS, isFlower, type FlowerId } from '../data/flowers';
import { seasonOf } from './calendar';
import { addItem } from './farm';
import { addStat, gainXp } from './skills';
import type { GameState } from './state';

export interface Bloom { k: FlowerId; d: number; }
export const potCount = (S: GameState) => (S.builds.greenhouse ? POTS[S.builds.greenhouse2 ? 2 : 1] : 0);
const pots = (S: GameState) => { const B = (S.blooms ||= []); while (B.length < potCount(S)) B.push(null); return B; };
export const bloomAt = (S: GameState, i: number) => S.blooms?.[i] || null;
export const bloomRipe = (b: Bloom | null) => !!b && b.d >= FLOWERS[b.k].days;
export const seedsHave = (S: GameState) => FLOWER_IDS.filter((f) => (S.bag['fseed_' + f] || 0) > 0);
/* 種子鋪這季賣哪些花種：這季的花＋蘭花 */
export const flowerStock = (S: GameState) => FLOWER_IDS.filter((f) => FLOWERS[f].season < 0 || FLOWERS[f].season === seasonOf(S.day));
export function buyFlowerSeed(S: GameState, f: FlowerId, n: number): boolean {
  const p = FLOWERS[f].seed * n; if (S.money < p) return false;
  S.money -= p; addItem(S, 'fseed_' + f, n); return true;
}
/* 種一盆；all＝這包種子把所有空盆種滿（種子夠的話） */
export function plantBloom(S: GameState, i: number, f: FlowerId, all = false): string {
  if (!isFlower(f) || !S.builds.greenhouse) return '';
  const B = pots(S), idx = all ? B.map((b, j) => (b ? -1 : j)).filter((j) => j >= 0) : B[i] ? [] : [i];
  let n = 0;
  for (const j of idx) { if ((S.bag['fseed_' + f] || 0) < 1) break; addItem(S, 'fseed_' + f, -1); B[j] = { k: f, d: 0 }; n++; }
  if (!n) return (S.bag['fseed_' + f] || 0) < 1 ? '背簍裡沒有' + FLOWERS[f].name + '花種' : '這盆已經種了';
  gainXp(S, 'farm', n);
  return '種下 ' + n + ' 盆' + FLOWERS[f].name + '，不用澆水，' + FLOWERS[f].days + ' 天後開花';
}
/* 收：把開好的全部收起來 */
export function pickBlooms(S: GameState): { got: Record<string, number>; n: number; banner: string | null } {
  const got: Record<string, number> = {}; let n = 0;
  (S.blooms || []).forEach((b, j) => {
    if (!b || !bloomRipe(b)) return;
    got[b.k] = (got[b.k] || 0) + FLOWER_YIELD; addItem(S, 'fl_' + b.k, FLOWER_YIELD); S.blooms![j] = null; n++;
  });
  if (n) addStat(S, 'flowers', n);
  return { got, n, banner: n ? gainXp(S, 'farm', 2 * n) : null };
}
export const pickText = (r: { got: Record<string, number> }) => Object.entries(r.got).map(([k, v]) => FLOWERS[k as FlowerId].ic + FLOWERS[k as FlowerId].name + '×' + v).join('、');
/* 每天早上：花長一天；有開的提醒一句 */
export function bloomMorning(S: GameState): string[] {
  if (!S.blooms?.length || !S.builds.greenhouse) return [];
  let fresh = 0;
  for (const b of S.blooms) if (b && !bloomRipe(b)) { b.d++; if (bloomRipe(b)) fresh++; }
  return fresh ? ['🌸 溫室裡有 ' + fresh + ' 盆花開了。'] : [];
}

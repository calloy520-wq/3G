import { CROPS, CROP_IDS, isCrop, type CropId } from '../data/crops';
import { MATERIALS } from '../data/items';
import { seasonOf } from './calendar';
import type { GameState } from './state';

/* 種子鋪：只賣這季種得活的種子；收購作物和材料 */
export function seedStock(S: GameState): CropId[] {
  const s = seasonOf(S.day);
  return CROP_IDS.filter((c) => (CROPS[c].seasons as number[]).includes(s));
}
export function buySeed(S: GameState, c: CropId, n: number): boolean {
  const cost = CROPS[c].seed * n;
  if (S.money < cost) return false;
  S.money -= cost; S.bag['seed_' + c] = (S.bag['seed_' + c] || 0) + n; return true;
}
export function sellPrice(k: string): number { return isCrop(k) ? CROPS[k].sell : MATERIALS[k]?.sell ?? 0; }
export function sellables(S: GameState): string[] { return Object.keys(S.bag).filter((k) => S.bag[k] > 0 && sellPrice(k) > 0); }
export function sell(S: GameState, k: string, n: number): number {
  const m = Math.min(n, S.bag[k] || 0), got = m * sellPrice(k);
  if (!m) return 0;
  S.bag[k] -= m; if (!S.bag[k]) delete S.bag[k];
  S.money += got; S.stats.shipped += m; return got;
}
/* 還安家錢：最多還到手上有的錢 */
export function payDebt(S: GameState, n: number): number {
  const p = Math.max(0, Math.min(n, S.money, S.debt));
  S.money -= p; S.debt -= p; return p;
}

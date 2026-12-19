import { animalSellMult, seedMult, sellBonus } from './wed';
import { CROPS, CROP_IDS, type CropId } from '../data/crops';
import { GOODS, type Kind } from '../data/goods';
import { ANTIQUE_RATE } from '../data/town';
import { seasonOf } from './calendar';
import { addStat, gainXp, tradeRate } from './skills';
import type { GameState } from './state';

/* 種子鋪：只賣這季種得活的種子 */
export function seedStock(S: GameState): CropId[] {
  const s = seasonOf(S.day);
  return CROP_IDS.filter((c) => (S.tech.includes('greenhouse') || (CROPS[c].seasons as number[]).includes(s)) && c !== 'melon');
}
export const seedPrice = (S: GameState, c: CropId, shop = 'seed') => { const d = S.deals[shop]; return Math.round(CROPS[c].seed * seedMult(S) * (1 - (d && d.day === S.day ? d.rate : 0))); };
export function buySeed(S: GameState, c: CropId, n: number, shop = 'seed'): boolean {
  const cost = seedPrice(S, c, shop) * n;
  if (S.money < cost) return false;
  S.money -= cost; S.bag['seed_' + c] = (S.bag['seed_' + c] || 0) + n; return true;
}
/* 鎮上店家收購：青禾收作物草藥、牧歌收蛋奶毛手工品、酒館收料理飲品魚、鐵匠收礦石；當場付錢 */
export const BUYERS: Record<string, Kind[]> = { seed: ['crop', 'herb'], ranch: ['animal', 'craft'], tavern: ['dish', 'drink', 'fish'], smith: ['ore'] };
export const KIND_NAME: Record<string, string> = { herb: '草藥', crop: '作物', animal: '蛋奶毛', fish: '魚', ore: '礦石', bug: '蟲', forage: '山海採集', craft: '手工品', dish: '料理', drink: '飲品', mat: '材料', relic: '古物' };
export function sellPrice(S: GameState, k: string): number { return Math.round((GOODS[k]?.sell ?? 0) * tradeRate(S) * (S.tech.includes('abacus') ? 1.05 : 1) * sellBonus(S) * (GOODS[k]?.kind === 'animal' ? animalSellMult(S) : 1)); }
export function buyerGoods(S: GameState, shop: string): string[] {
  const kinds = BUYERS[shop] || [];
  return Object.keys(S.bag).filter((k) => S.bag[k] > 0 && GOODS[k] && kinds.includes(GOODS[k].kind));
}
/* 賣幾個（會先留下「每樣留幾個」設定的數量） */
export function sell(S: GameState, k: string, n: number): number {
  const can = Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0)), m = Math.min(n, can), got = m * sellPrice(S, k);
  if (!m) return 0;
  S.bag[k] -= m; if (!S.bag[k]) delete S.bag[k];
  S.money += got; addStat(S, 'shipped', got); gainXp(S, 'trade', Math.max(1, Math.floor(got / 150)));
  return got;
}
export function sellAll(S: GameState, shop: string): { n: number; got: number } {
  let n = 0, got = 0;
  for (const k of buyerGoods(S, shop)) { const q = Math.max(0, S.bag[k] - (S.keep[k] || 0)); if (q) { got += sell(S, k, q); n += q; } }
  return { n, got };
}
/* 廣場古董攤（12-18）：收礦坑古物，當場付錢，價錢是收購價 ×ANTIQUE_RATE */
export const antiqueGoods = (S: GameState) => Object.keys(S.bag).filter((k) => S.bag[k] > 0 && GOODS[k]?.kind === 'relic');
export const antiquePrice = (S: GameState, k: string) => Math.round(sellPrice(S, k) * ANTIQUE_RATE);
export function antiqueSell(S: GameState, k: string, n = Infinity): number {
  const can = Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0)), m = Math.min(n, can), got = m * antiquePrice(S, k);
  if (!m) return 0;
  S.bag[k] -= m; if (!S.bag[k]) delete S.bag[k];
  S.money += got; addStat(S, 'shipped', got); gainXp(S, 'trade', Math.max(1, Math.floor(got / 150)));
  return got;
}
/* 還安家錢：最多還到手上有的錢 */
export function payDebt(S: GameState, n: number): number {
  const p = Math.max(0, Math.min(n, S.money, S.debt));
  S.money -= p; S.debt -= p; return p;
}

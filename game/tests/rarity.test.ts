/* 12-17 她說「稀有度高的要確實比較難拿」：用大量抽樣確認稀有物品的機率真的低 */
import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { pickFish } from '../src/core/craft';
import { mineVein } from '../src/core/wild';
import { buildHill } from '../src/world/wildMaps';
import { DAYS_PER_SEASON } from '../src/core/calendar';

const N = 20000;
describe('稀有物品確實難拿', () => {
  it('釣魚滿級、玉竿、手動：龍鬚鯉約 1%、錦鯉、河豚、龍蝦都在幾 % 以內，越貴越少', () => {
    const S = newGame('a', 'player', 1); S.day = 1 + DAYS_PER_SEASON; S.skills.fish = 1e9; S.tools.rod = 4;   /* 夏天 */
    const c: Record<string, number> = {}, sea: Record<string, number> = {};
    for (let i = 0; i < N; i++) { const k = pickFish(S, false, true).k; c[k] = (c[k] || 0) + 1; const s = pickFish(S, true, true).k; sea[s] = (sea[s] || 0) + 1; }
    const p = (o: Record<string, number>, k: string) => (o[k] || 0) / N;
    expect(p(c, 'fish_dragon')).toBeLessThan(0.015);
    expect(p(c, 'fish_koi')).toBeLessThan(0.045);
    expect(p(c, 'fish_puffer')).toBeLessThan(0.08);
    expect(p(c, 'fish_dragon')).toBeLessThan(p(c, 'fish_koi'));
    expect(p(c, 'fish_koi')).toBeLessThan(p(c, 'fish_puffer'));
    expect(p(sea, 'lobster')).toBeLessThan(0.045);
  });
  it('後山礦脈玉鎬挖玉石不超過 5%', () => {
    const S = newGame('a', 'player', 1); S.day = 10; S.tools.pick = 4; S.energy = 1e9;
    const M = buildHill(), vein = M.tiles.indexOf('I');
    for (let i = 0; i < 4000; i++) { S.day++; mineVein(S, M, vein); }
    expect((S.bag.ore_jade || 0) / 4000).toBeLessThan(0.05);
  });
});

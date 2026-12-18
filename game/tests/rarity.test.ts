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
    /* 固定亂數種子：機率很接近門檻（例如錦鯉），用真亂數偶爾會抽超過而失敗 */
    let seed = 12345; const real = Math.random;
    Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { fishOdds(); } finally { Math.random = real; }
  });
  const fishOdds = () => {
    const S = newGame('a', 'player', 1); S.day = 1 + DAYS_PER_SEASON; S.skills.fish = 1e9; S.tools.rod = 4;   /* 夏天 */
    const c: Record<string, number> = {}, lake: Record<string, number> = {}, sea: Record<string, number> = {};
    for (let i = 0; i < N; i++) { const k = pickFish(S, 'river', true).k; c[k] = (c[k] || 0) + 1; const l = pickFish(S, 'lake', true).k; lake[l] = (lake[l] || 0) + 1; const s = pickFish(S, 'sea', true).k; sea[s] = (sea[s] || 0) + 1; }
    const p = (o: Record<string, number>, k: string) => (o[k] || 0) / N;
    expect(p(lake, 'fish_dragon')).toBeLessThan(0.02);
    expect(p(lake, 'fish_koi')).toBeLessThan(0.055);
    expect(p(c, 'fish_puffer')).toBeLessThan(0.08);
    expect(p(lake, 'fish_dragon')).toBeLessThan(p(lake, 'fish_koi'));
    expect(p(lake, 'fish_koi')).toBeLessThan(p(c, 'fish_puffer'));
    expect(p(c, 'fish_dragon') + p(c, 'fish_koi') + p(lake, 'fish_puffer') + p(lake, 'fish_eel')).toBe(0);   /* 各水域分開 */
    expect(p(sea, 'lobster')).toBeLessThan(0.045);
  };
  it('後山礦脈玉鎬挖玉石不超過 5%', () => {
    const S = newGame('a', 'player', 1); S.day = 10; S.tools.pick = 4; S.energy = 1e9;
    const M = buildHill(), vein = M.tiles.indexOf('I');
    for (let i = 0; i < 4000; i++) { S.day++; mineVein(S, M, vein); }
    expect((S.bag.ore_jade || 0) / 4000).toBeLessThan(0.05);
  });
});

describe('三個水域各有各的魚（她 12-17）', () => {
  it('河有鰻魚沒錦鯉、潭有金鯉沒鰻魚、海只有海魚', () => {
    const S = newGame('a', 'player', 1); S.day = 1 + DAYS_PER_SEASON * 2; S.skills.fish = 1e9; S.tools.rod = 4;   /* 秋天 */
    const got = (w: 'river' | 'lake' | 'sea') => { const o = new Set<string>(); for (let i = 0; i < 4000; i++) o.add(pickFish(S, w, true).k); return o; };
    const r = got('river'), l = got('lake'), s = got('sea');
    expect(r.has('fish_eel')).toBe(true); expect(r.has('fish_koi') || r.has('fish_gold') || r.has('fish_mandarin')).toBe(false);
    expect(l.has('fish_gold')).toBe(true); expect(l.has('fish_eel') || l.has('fish_puffer') || l.has('duck_fat')).toBe(false);
    expect([...s].every((k) => ['fish_croaker', 'fish_hairtail', 'fish_bream', 'squid', 'shrimp', 'lobster'].includes(k))).toBe(true);
  });
  it('鰻魚要釣魚 2 級', () => {
    const S = newGame('a', 'player', 1); S.day = 1 + DAYS_PER_SEASON;
    for (let i = 0; i < 2000; i++) expect(pickFish(S, 'river', true).k).not.toBe('fish_eel');
  });
});

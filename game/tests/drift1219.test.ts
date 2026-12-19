import { describe, expect, it } from 'vitest';
import { DRIFT_COIN, DRIFT_EPIC_COIN, DRIFT_GAP, driftPop, driftReady, driftStart, epicSpec, pickTier, rareSpec } from '../src/core/drift';
import { newGame } from '../src/core/state';
import { catOf } from '../src/data/cats';
import { SPECIMENS } from '../src/data/nature';
import { buildHill, DRIFT_SIGN } from '../src/world/wildMaps';

/* 12-19 她：後山點泡泡小遊戲，倒數、有稀有度，隔幾天能玩一次、不玩也沒差 */
describe('後山四季飄飄', () => {
  it('玩過要等 DRIFT_GAP 天；第一次隨時能玩、不花體力', () => {
    const S = newGame('a', 'player', 3); S.day = 10; const e = S.energy;
    expect(driftReady(S)).toBe(true);
    expect(driftStart(S)).toBe(true); expect(S.energy).toBe(e);
    expect(driftStart(S)).toBe(false);
    S.day += DRIFT_GAP - 1; expect(driftReady(S)).toBe(false);
    S.day += 1; expect(driftReady(S)).toBe(true);
    expect(DRIFT_GAP).toBeGreaterThanOrEqual(3);
  });
  it('稀有度：普通給錢、稀有給當季標本、珍稀給最少見的標本＋賞錢', () => {
    const S = newGame('a', 'player', 3);
    for (const s of [0, 1, 2, 3]) {
      S.day = s * 30 + 5; const m = S.money;
      driftPop(S, 'common'); expect(S.money).toBe(m + DRIFT_COIN);
      const ks = SPECIMENS[s].map((x) => x.k);
      for (let i = 0; i < 20; i++) expect(ks).toContain(rareSpec(s, i / 20));
      expect(rareSpec(s, 0.99)).not.toBe(epicSpec(s));
      const ep = epicSpec(s), n = S.bag[ep] || 0, m2 = S.money;
      driftPop(S, 'epic'); expect(S.bag[ep]).toBe(n + 1); expect(S.money).toBe(m2 + DRIFT_EPIC_COIN);
      expect(catOf(ep)).toBe(catOf(ks[0]));
    }
    expect(epicSpec(0)).toBe('spec_clover');
    const c = { common: 0, rare: 0, epic: 0 }; for (let i = 0; i < 1000; i++) c[pickTier(i / 1000)]++;
    expect(c.common).toBeGreaterThan(c.rare); expect(c.rare).toBeGreaterThan(c.epic); expect(c.epic).toBeGreaterThan(0);
  });
  it('後山入口旁有牌子，不在路上、不擋路', () => {
    const M = buildHill(), k = DRIFT_SIGN.y * M.w + DRIFT_SIGN.x;
    expect(M.tiles[k]).toBe('n'); expect(M.signs[k]).toBe('@drift');
    expect(M.tiles[12 * M.w + DRIFT_SIGN.x]).toBe('p'); expect(M.tiles[13 * M.w + DRIFT_SIGN.x]).toBe('p');
  });
});

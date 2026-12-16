import { describe, expect, it } from 'vitest';
import { MINE_MAX, buildMine, canDescend, enterFloor, lifts, mineRock, openChest } from '../src/core/mine';
import { newGame } from '../src/core/state';

const G = () => { const S = newGame('a', 'player', 1); S.day = 10; S.energy = 999; S.tools.pick = 1; return S; };
describe('後山礦坑', () => {
  it('每層有石頭、梯子藏在某顆石頭下、有寶箱；同一天同一層長一樣', () => {
    const S = G(), M = buildMine(3, 10); enterFloor(S, 3, M);
    const m = S.mine!; expect(Object.keys(m.deb).length).toBeGreaterThan(10); expect(m.deb[m.ladder]).toBeTruthy(); expect(m.chest).toBeGreaterThan(0);
    const T = G(); enterFloor(T, 3, buildMine(3, 10)); expect(T.mine!.ladder).toBe(m.ladder);
  });
  it('敲到梯子那顆才能往下；敲石頭扣體力、拿到東西', () => {
    const S = G(); enterFloor(S, 1, buildMine(1, 10)); const m = S.mine!;
    expect(canDescend(S)).toContain('梯子');
    const e0 = S.energy; const r = mineRock(S, m.ladder); expect(r.ok).toBe(true); expect(r.msg).toContain('梯子'); expect(S.energy).toBeLessThan(e0);
    expect(canDescend(S)).toBe('');
  });
  it('大石頭要十字鎬', () => {
    const S = G(); S.tools.pick = 0; enterFloor(S, 20, buildMine(20, 10));
    const k = Object.keys(S.mine!.deb).map(Number).find((k) => S.mine!.deb[k] === 'rock')!;
    expect(mineRock(S, k).msg).toContain('十字鎬');
  });
  it('寶箱只能開一次；升降籃每 5 層；最深 30 層', () => {
    const S = G(); enterFloor(S, 10, buildMine(10, 10)); const m0 = S.money;
    expect(openChest(S)).toContain('寶箱'); expect(S.money).toBeGreaterThan(m0); expect(openChest(S)).toBe('');
    expect(lifts(S)).toEqual([1, 5, 10]);
    enterFloor(S, MINE_MAX, buildMine(MINE_MAX, 10)); S.mine!.open = true; expect(canDescend(S)).toContain('最深');
  });
});

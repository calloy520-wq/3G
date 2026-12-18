import { describe, expect, it } from 'vitest';
import { MINE_MAX, buildMine, deep, canDescend, digDirt, enterFloor, lifts, mineRock, openChest } from '../src/core/mine';
import { migrate, newGame } from '../src/core/state';

const G = () => { const S = newGame('a', 'player', 1); S.day = 10; S.energy = 999; S.tools.pick = 1; return S; };
describe('後山礦坑', () => {
  it('每層有石頭、梯子藏在某顆石頭下、有寶箱；同一天同一層長一樣', () => {
    const S = G(), M = buildMine(3, 10); enterFloor(S, 3, M);
    const m = S.mine!; expect(Object.keys(m.deb).length).toBeGreaterThan(10); expect(m.deb[m.ladder] || m.dirt?.[m.ladder]).toBeTruthy(); expect(m.chest).toBeGreaterThan(0);
    const T = G(); enterFloor(T, 3, buildMine(3, 10)); expect(T.mine!.ladder).toBe(m.ladder);
  });
  it('敲到梯子那顆才能往下；敲石頭扣體力、拿到東西', () => {
    const S = G(); enterFloor(S, 1, buildMine(1, 10)); const m = S.mine!;
    expect(canDescend(S)).toContain('梯子');
    const e0 = S.energy; if (m.dirt?.[m.ladder]) { delete m.dirt[m.ladder]; m.deb[m.ladder] = 'stone'; } const r = mineRock(S, m.ladder); expect(r.ok).toBe(true); expect(r.msg).toContain('梯子'); expect(S.energy).toBeLessThan(e0);
    expect(canDescend(S)).toBe('');
  });
  it('大石頭要十字鎬', () => {
    const S = G(); S.tools.pick = 0; enterFloor(S, MINE_MAX, buildMine(MINE_MAX, 10));
    const k = Object.keys(S.mine!.deb).map(Number).find((k) => S.mine!.deb[k] === 'rock')!;
    expect(mineRock(S, k).msg).toContain('十字鎬');
  });
  it('寶箱只能開一次；升降籃在第 5 層；最深 5 層', () => {
    const S = G(); enterFloor(S, 5, buildMine(5, 10)); const m0 = S.money;
    expect(openChest(S)).toContain('寶箱'); expect(S.money).toBeGreaterThan(m0); expect(openChest(S)).toBe('');
    expect(MINE_MAX).toBe(5); expect(lifts(S)).toEqual([1, 5]);
    enterFloor(S, MINE_MAX, buildMine(MINE_MAX, 10)); S.mine!.open = true; expect(canDescend(S)).toContain('最深');
  });
  it('鬆土用鋤頭挖：拿到東西；梯子可能埋在土裡；銅鋤以上有機會挖穿', () => {
    const S = G(); enterFloor(S, 4, buildMine(4, 10)); const m = S.mine!;
    const ks = Object.keys(m.dirt || {}).map(Number); expect(ks.length).toBeGreaterThan(0);
    const k = ks.find((x) => x !== m.ladder)!; const e0 = S.energy, m0 = S.money;
    const r = digDirt(S, k, 0.2, 0.99); expect(r.ok).toBe(true); expect(S.energy).toBe(e0 - 2); expect(S.money).toBeGreaterThan(m0); expect(m.dirt![k]).toBeUndefined();
    m.dirt![m.ladder] = 1; m.open = false; delete m.deb[m.ladder]; expect(digDirt(S, m.ladder, 0.9, 0.99).msg).toContain('梯子'); expect(m.open).toBe(true);
    const T = G(); T.tools.hoe = 3; enterFloor(T, 4, buildMine(4, 10)); const n = T.mine!; n.open = false;
    const k2 = Object.keys(n.dirt!).map(Number).find((x) => x !== n.ladder)!; const e1 = T.energy;
    const r2 = digDirt(T, k2, 0.9, 0); expect(r2.fell).toBe(true); expect(n.open).toBe(true); expect(n.ladder).toBe(k2); expect(T.energy).toBe(e1 - 1);
  });
  it('挖到過的梯子永久保留：隔天再來梯子在同一格、直接露出來；石頭寶箱照舊重生', () => {
    const S = G(); enterFloor(S, 3, buildMine(3, 10)); const m = S.mine!, k = m.ladder;
    expect(m.open).toBe(false);
    if (m.dirt?.[k]) { delete m.dirt[k]; m.deb[k] = 'stone'; }
    mineRock(S, k); expect(S.mine!.stairs![3]).toBe(k);
    for (const d of [11, 12, 40]) {
      S.day = d; const M = buildMine(3, d); enterFloor(S, 3, M); const n = S.mine!;
      expect(n.ladder).toBe(k); expect(n.open).toBe(true); expect(canDescend(S)).toBe('');
      expect(n.deb[k]).toBeUndefined(); expect(n.dirt?.[k]).toBeUndefined(); expect(M.tiles[k]).toBe('m'); expect(n.chest).not.toBe(k);
      expect(Object.keys(n.deb).length).toBeGreaterThan(5);
    }
    enterFloor(S, 4, buildMine(4, 40)); expect(S.mine!.open).toBe(false); expect(S.mine!.stairs![3]).toBe(k);
  });
  it('挖穿的洞也算；舊存檔（沒有 stairs）照常能玩，當下已開的梯子會記起來', () => {
    const T = G(); T.tools.hoe = 3; enterFloor(T, 4, buildMine(4, 10)); const n = T.mine!; n.open = false;
    const k2 = Object.keys(n.dirt!).map(Number).find((x) => x !== n.ladder)!;
    digDirt(T, k2, 0.9, 0); expect(T.mine!.stairs![4]).toBe(k2);
    const O = G(); enterFloor(O, 2, buildMine(2, 10)); const o = O.mine!; delete o.stairs; o.open = true;
    enterFloor(O, 3, buildMine(3, 10)); expect(O.mine!.stairs![2]).toBe(o.ladder);
  });
  it('5 層：最深處掉落和寶箱有原本深層的好東西；舊存檔到過 15 層算到底、人在深層送回洞口', () => {
    expect(deep(1)).toBe(1); expect(deep(MINE_MAX)).toBe(30);
    const S = G(); enterFloor(S, MINE_MAX, buildMine(MINE_MAX, 10)); const m0 = S.money; openChest(S); expect(S.money - m0).toBeGreaterThanOrEqual(1800);
    const O = G(); O.mine = { floor: 12, best: 15, day: 10, deb: { 50: 'rock' }, ladder: 50, open: true, chest: 60, got: true }; O.map = 'mine';
    const R = migrate(JSON.parse(JSON.stringify(O)));
    expect(R.mine!.best).toBe(5); expect(R.mine!.floor).toBe(5); expect(R.map).toBe('hill'); expect(R.mine!.open).toBe(false); expect(Object.keys(R.mine!.deb)).toEqual([]);
    enterFloor(R, 5, buildMine(5, 10)); expect(R.mine!.stairs?.[5]).toBeUndefined();
  });
  it('第 5 層是底：不藏往下的梯子，挖光也挖不穿；舊存檔第 5 層的梯子拿掉', () => {
    const S = G(); S.tools.hoe = 5; enterFloor(S, MINE_MAX, buildMine(MINE_MAX, 10)); const m = S.mine!;
    expect(m.ladder).toBe(-1); expect(m.open).toBe(false);
    for (const k of Object.keys(m.deb).map(Number)) mineRock(S, k);
    for (const k of Object.keys(m.dirt || {}).map(Number)) expect(digDirt(S, k, 0.9, 0).fell).toBeFalsy();
    expect(m.open).toBe(false); expect(m.stairs?.[MINE_MAX]).toBeUndefined(); expect(canDescend(S)).not.toBe('');
    const O = G(); enterFloor(O, MINE_MAX, buildMine(MINE_MAX, 10)); O.mine!.ladder = 30; O.mine!.open = true; O.mine!.stairs = { 4: 40, 5: 30 }; O.map = 'mine';
    const R = migrate(JSON.parse(JSON.stringify(O)));
    expect(R.mine!.ladder).toBe(-1); expect(R.mine!.open).toBe(false); expect(R.mine!.stairs).toEqual({ 4: 40 });
    enterFloor(R, MINE_MAX, buildMine(MINE_MAX, 11)); expect(R.mine!.ladder).toBe(-1);
  });
});

import { describe, expect, it } from 'vitest';
import { buildMine, enterFloor, openChest } from '../src/core/mine';
import { newGame } from '../src/core/state';
import { animalsMorning, nestMax, prodOf } from '../src/core/animals';
import { collectMorning } from '../src/core/idle';

/* 12-18 再找問題：抓到的幾個 bug */
describe('12-18 修正', () => {
  it('礦坑寶箱：出去再進來同一層、同一天不能再開；隔天又有', () => {
    const S = newGame('a', 'player', 1); S.day = 10;
    enterFloor(S, 10, buildMine(10, 10)); const m0 = S.money;
    expect(openChest(S)).toContain('寶箱'); const m1 = S.money; expect(m1).toBeGreaterThan(m0);
    enterFloor(S, 11, buildMine(11, 10)); enterFloor(S, 10, buildMine(10, 10));
    expect(S.mine!.got).toBe(true); expect(openChest(S)).toBe(''); expect(S.money).toBe(m1);
    enterFloor(S, 10, buildMine(10, 10)); expect(openChest(S)).toBe('');
    S.day = 11; enterFloor(S, 10, buildMine(10, 11)); expect(S.mine!.got).toBe(false); expect(openChest(S)).toContain('寶箱');
  });
  it('雞窩跟著雞舍擴建變大：16 隻雞每天收不會少蛋', () => {
    const S = newGame('a', 'player', 1); S.builds = { coop2: 1, coop3: 1 };
    expect(nestMax(S)).toBe(20);
    for (let i = 0; i < 16; i++) S.animals.push({ id: 'h' + i, kind: 'chicken', name: '雞', love: 0, fed: true, petted: false, ready: false, days: 0, baby: 0 });
    animalsMorning(S); expect(S.nest).toBe(16);
    const T = newGame('a', 'player', 1); expect(nestMax(T)).toBe(12);
  });
  it('收集箱收豬的產物也會有松露', () => {
    expect(prodOf({ kind: 'pig' } as never, 0.01)).toBe('truffle');
    expect(prodOf({ kind: 'pig' } as never, 0.5)).not.toBe('truffle');
    const S = newGame('a', 'player', 1); S.builds = { collector: 1 };
    S.animals.push({ id: 'c', kind: 'cow', name: '牛', love: 0, fed: false, petted: false, ready: true, days: 0, baby: 0 });
    collectMorning(S); expect(Object.values(S.collect).reduce((a, b) => a + b, 0)).toBe(1);
  });
});

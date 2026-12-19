import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from '../src/core/state';
import { npc } from '../src/core/people';
import { crewPts, wedMorning } from '../src/core/bonds';
import { seedPrice, sellPrice } from '../src/core/shop';
import { addRep, blackPrice, hagChance, rollDice } from '../src/core/town';
import { houseCost, toolCost } from '../src/core/craft';
import { clearDebris, maxEnergy } from '../src/core/farm';
import { shelfPrice } from '../src/core/business';
import { nextDay } from '../src/core/day';
import { freeMeal, questMult } from '../src/core/wed';
import { CAST } from '../src/data/cast';
import { HAGGLE_MOVES } from '../src/data/recipes';

/* 12-19 她：逐一確認 20 位成親的好處真的有生效、而且後期也有感（玩家嫌「體力 150」沒用） */
const wedTo = (S: GameState, id: string) => { npc(S, id).married = true; };
const late = () => { const S = newGame('a', 'player', 1); S.houseLv = 5; S.vigor = 3; S.tonic = ['a', 'b', 'c', 'd']; S.festUp = { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1 }; return S; };
const morningEnergy = (S: GameState) => { S.ship = {}; nextDay(S, false); return S.energy; };

/* 每位：[量的東西, 成親後要比較大(1)還是比較小(-1)] */
const CHECK: Record<string, [(S: GameState) => number, 1 | -1]> = {
  hongling: [(S) => crewPts(S, 'hongling'), 1],
  scar: [(S) => crewPts(S, 'scar'), 1],
  xue: [(S) => questMult(S), 1],
  mayor: [(S) => { S.rep = 0; addRep(S, 1); return S.rep + questMult(S); }, 1],
  cuiwei: [(S) => { wedMorning(S, false, () => 0.99); return S.bag.grass || 0; }, 1],
  ranch: [(S) => sellPrice(S, 'milk') + (wedMorning(S, false, () => 0.99), S.bag.grass || 0), 1],
  seed: [(S) => seedPrice(S, 'cabbage'), -1],
  carpenter: [(S) => { S.houseLv = 2; return houseCost(S)!.money; }, -1],
  tavern: [(S) => sellPrice(S, 'egg') * 10 + (freeMeal(S) ? 1 : 0), 1],
  meier: [(S) => sellPrice(S, 'wool'), 1],
  qiandau: [(S) => sellPrice(S, 'wool') + hagChance(S, HAGGLE_MOVES[0], 'seed'), 1],
  qianmom: [(S) => shelfPrice(S, { price: 'fair' } as never, 'wool'), 1],
  casino: [(S) => { S.money = 1000; const seq = [0.99, 0.99, 0.5]; const r = rollDice(S, 'big', 100, () => seq.shift()!)!; return r.pay + (wedMorning(S, false, () => 0.99), S.money); }, 1],
  black: [(S) => blackPrice(S, 'wool'), 1],
  smith: [(S) => toolCost(S, 'hoe')!.money + toolCost(S, 'hoe')!.n * 1000 - (wedMorning(S, false, () => 0.99), (S.bag.ore_copper || 0) + (S.bag.ore_iron || 0)), -1],
  lengyue: [(S) => { S.debris = { 5: 'rock' } as never; S.energy = 100; clearDebris(S, S.debris, 5, false); return S.energy; }, 1],
  doctor: [(S) => maxEnergy(S), 1],
  xiangning: [(S) => morningEnergy(S), 1],
  xiaotao: [(S) => morningEnergy(S), 1],
  madam: [(S) => morningEnergy(S), 1]
};

describe('成親好處 20 位逐一生效（後期存檔也有感）', () => {
  it('表涵蓋所有角色', () => { expect(Object.keys(CHECK).sort()).toEqual(CAST.map((c) => c.id).sort()); });
  for (const [id, [f, dir]] of Object.entries(CHECK)) {
    it(id, () => {
      const rnd = Math.random; Math.random = () => 0.99;   /* 早上隨機事件（早餐等）固定不出 */
      try {
        const a = late(), b = late(); wedTo(b, id);
        const x = f(a), y = f(b);
        if (dir > 0) expect(y, id).toBeGreaterThan(x); else expect(y, id).toBeLessThan(x);
      } finally { Math.random = rnd; }
    });
  }
  it('體力類加成在後期上限（200 以上）還是有感', () => {
    const base = late(); expect(maxEnergy(base)).toBeGreaterThanOrEqual(200);
    const e0 = morningEnergy(late());
    const xs = late(); wedTo(xs, 'xiangning'); expect(morningEnergy(xs) - e0).toBeGreaterThanOrEqual(50);
    const xt = late(); wedTo(xt, 'xiaotao'); expect(morningEnergy(xt) - e0).toBeGreaterThanOrEqual(25);
    const dc = late(); wedTo(dc, 'doctor'); expect(maxEnergy(dc) - maxEnergy(base)).toBe(50);
  });
});

import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { npc, isOut, peopleHere } from '../src/core/people';
import { goldSealed, storyCheck, STEPS } from '../src/core/story';
import { STOCKS, buyStock, sellStock, stockMorning, stockOf } from '../src/core/stock';
import { nextDay } from '../src/core/day';
import { rng } from '../src/core/rng';

/* 12-19 黃金樓：錢金鈴開局就在、第五章查封、酒館支線後 3 天重新開張；股票有漲有跌 */
describe('黃金樓與錢莊', () => {
  it('錢金鈴開局就在鎮上，第五章後查封，重新開張後回到平常位置', () => {
    const S = newGame('a', 'player', 1);
    expect(isOut(S, 'qianmom')).toBe(true); expect(goldSealed(S)).toBe(false);
    S.story.step = STEPS.indexOf('c6_deeds'); S.story.c6at = S.day;
    expect(isOut(S, 'qianmom')).toBe(false); expect(goldSealed(S)).toBe(true);
    storyCheck(S, 'npc:tavern')!.done(); expect(S.story.qianFell).toBe(1);
    S.minutes = 13 * 60; S.map = 'village';
    expect(peopleHere(S).find((p) => p.id === 'qianmom')).toMatchObject({ x: 2, y: 22 });   // 先在酒館
    expect(storyCheck(S, 'morning')).toBeNull();
    S.day += 3; const e = storyCheck(S, 'morning')!; expect(e.key).toBe('qianHome'); e.done();
    expect(goldSealed(S)).toBe(false); expect(storyCheck(S, 'morning')).toBeNull();
    expect(peopleHere(S).find((p) => p.id === 'qianmom')).toMatchObject({ x: 33, y: 13 });
  });
  it('舊存檔看過酒館支線（沒有 qianAt）下次早上就重新開張', () => {
    const S = newGame('a', 'player', 1); S.story.step = STEPS.indexOf('c6_deeds'); S.story.qianFell = 1;
    expect(storyCheck(S, 'morning')?.key).toBe('qianHome');
  });
  it('股票：會漲也會跌、買賣算得對、不碰就不建立', () => {
    const S = newGame('a', 'player', 1); npc(S, 'qianmom').met = true;
    expect(stockMorning(S)).toEqual([]); expect(S.stock).toBeUndefined();   // 沒打開過錢莊：早報不講股市
    const T = stockOf(S); S.money = 100000;
    expect(buyStock(S, 'tavern', 10)).toBe(true); expect(S.money).toBe(100000 - 1200); expect(T.own.tavern).toEqual({ n: 10, cost: 1200 });
    const r = rng(7); let up = 0, down = 0;
    for (let d = 0; d < 200; d++) {
      S.day++; const before = { ...T.p }; stockMorning(S, r);
      for (const k of STOCKS) { if (T.p[k.id] > before[k.id]) up++; if (T.p[k.id] < before[k.id]) down++; expect(T.p[k.id]).toBeGreaterThanOrEqual(Math.round(k.base * 0.1)); expect(T.p[k.id]).toBeLessThanOrEqual(k.base * 10); }
    }
    expect(up).toBeGreaterThan(100); expect(down).toBeGreaterThan(100); expect(T.h.tavern.length).toBe(14);
    const got = sellStock(S, 'tavern', 99); expect(got).toBe(10 * T.p.tavern); expect(T.own.tavern).toBeUndefined();
    expect(sellStock(S, 'tavern', 1)).toBe(0);
  });
  it('有持股時換日早報會講漲跌', () => {
    const S = newGame('a', 'player', 1); npc(S, 'qianmom').met = true; stockOf(S); S.money = 10000; buyStock(S, 'casino', 5);
    const rep = nextDay(S, false); expect(rep.lines.some((l) => l.includes('📊 股票今天'))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { DRAMA } from '../src/data/drama';
import { RECIPES, TECHS } from '../src/data/recipes';
import { CAST } from '../src/data/cast';

describe('發明短劇', () => {
  it('12 個發明都有短劇、說話的人都存在、有打賭獎勵', () => {
    const keys = [...Object.keys(RECIPES), ...Object.keys(TECHS)];
    expect(keys.length).toBe(12);
    const ok = new Set([...CAST.map((c) => c.id), 'me', 'narr', 'crowd', 'rival']);
    for (const k of keys) {
      const d = DRAMA[k]; expect(d, k).toBeTruthy();
      expect(d.lines.length, k).toBeGreaterThanOrEqual(8);
      for (const l of d.lines) expect(ok.has(l.who), k + ':' + l.who).toBe(true);
      expect(d.lines.some((l) => l.who === 'rival') && d.lines.some((l) => l.who === 'crowd'), k).toBe(true);
      expect(d.bet.money).toBeGreaterThan(0); expect(d.bet.rep).toBeGreaterThan(0);
      expect(d.lines.find((l) => l.who === RECIPES[k]?.by || l.who === TECHS[k]?.by), k + ' 懂行的人要出場').toBeTruthy();
    }
  });
});

import { dramaLines, rivalPhase, RIVAL_NAME } from '../src/data/drama';
describe('帳房身分跟著主線', () => {
  it('第四章前不提縣令和錢莊、錢莊查封後也不再喊縣令', () => {
    for (const step of [0, 11, 12]) {
      const all = Object.keys(DRAMA).flatMap((k) => dramaLines(k, step)).map((l) => l.t).join('\n');
      expect(all).not.toContain('縣令'); expect(all).not.toContain('錢夫人'); expect(all).not.toContain('商行倒了');
      if (step === 0) expect(all).not.toContain('錢莊');
    }
    expect(dramaLines('ad', 12).map((l) => l.t).join('')).toContain('錢莊倒了還有商行');
    const mid = dramaLines('ad', 9).map((l) => l.t).join('');
    expect(mid).toContain('縣令大人'); expect(RIVAL_NAME[rivalPhase(9)]).toBe('萬利錢莊帳房');
    expect(RIVAL_NAME[rivalPhase(0)]).toBe('縣城商行帳房');
  });
});

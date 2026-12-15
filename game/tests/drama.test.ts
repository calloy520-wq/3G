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

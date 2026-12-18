import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { actOn, fieldMorning } from '../src/core/farm';
import { weatherOf } from '../src/core/calendar';
import { fieldCells, idx } from '../src/world/farmMap';

/* 12-18 她：水車、下雨要整片田都濕，不管有沒有種 */
describe('水車／下雨弄濕整片田', () => {
  const dayWith = (w: string) => { for (let d = 2; d < 200; d++) if (weatherOf(d) === w) return d; throw new Error(w); };
  const cells = () => fieldCells(false).slice(0, 3).map(([x, y]) => idx(x, y));
  it('水車：沒種的翻土地早上也濕，種下去當天不用再澆', () => {
    const S = newGame('a', 'player', 1); S.day = dayWith('sun'); S.tech.push('waterwheel');
    const [a, b] = cells(); S.plots[a].till = true; S.plots[b].till = true; S.plots[b].crop = 'cabbage';
    fieldMorning(S, false);
    expect(S.plots[a].wet).toBe(true); expect(S.plots[b].wet).toBe(true);
  });
  it('下雨：沒種的地也濕；當天才翻的土也是濕的', () => {
    const S = newGame('a', 'player', 1); S.day = dayWith('rain');
    const [a, b] = cells(); S.plots[a].till = true; delete S.debris[b]; S.plots[b].till = false;
    fieldMorning(S, true); expect(S.plots[a].wet).toBe(true);
    S.energy = 999; const r = actOn(S, fieldCells(false)[1][0], fieldCells(false)[1][1]);
    expect(r.ok).toBe(true); expect(S.plots[b].till).toBe(true); expect(S.plots[b].wet).toBe(true);
  });
  it('晴天沒水車：沒種的地不會自己濕', () => {
    const S = newGame('a', 'player', 1); S.day = dayWith('sun');
    const [a] = cells(); S.plots[a].till = true;
    fieldMorning(S, false); expect(S.plots[a].wet).toBe(false);
  });
});

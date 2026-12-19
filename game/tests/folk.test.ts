import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { folk, folkAt, folkCount, folkLine, holdFolk, stepFolk, talkFolk } from '../src/scenes/folk';
import { FOLK_PROJECT, FOLK_SNOW } from '../src/data/talk/folk';
import { PROJECTS } from '../src/core/spend';
import { weatherOf } from '../src/core/calendar';
import { buildVillage } from '../src/world/villageMap';
import { buildBeach, buildHill } from '../src/world/wildMaps';
import { at, SOLID } from '../src/world/types';
import { existsSync } from 'node:fs';

/* 12-19 路人街坊：不能互動、不存檔；鎮上建設越多人越多，每張圖最多 10 個 */
const sunny = (from: number) => { let d = from; while (weatherOf(d) !== 'sun') d++; return d; };
describe('路人街坊', () => {
  it('人數：鎮上 3 起跳、每 3 項建設 +1、最多 5；海邊後山也有；農場沒有', () => {
    const S = newGame('小禾', 'player', 1); S.day = sunny(5); S.minutes = 10 * 60;
    expect(folkCount(S, 'village')).toBe(3);
    for (const p of PROJECTS.slice(0, 3)) S.story['pj_' + p.k] = 1;
    expect(folkCount(S, 'village')).toBe(4);
    for (const p of PROJECTS) S.story['pj_' + p.k] = 1;
    expect(folkCount(S, 'village')).toBe(5);
    expect(folkCount(S, 'hill')).toBe(3);
    expect(folkCount(S, 'beach')).toBeGreaterThanOrEqual(3);
    expect(folkCount(S, 'farm')).toBe(0);
    expect(folkCount(S, 'house')).toBe(0);
    S.minutes = 23 * 60;
    expect(folkCount(S, 'village')).toBe(2);
    expect(folkCount(S, 'hill')).toBe(0);
  });
  it('走一陣子都待在路上／沙灘，不跑進牆、水裡，也不寫進存檔', () => {
    for (const [M, floor] of [[buildVillage(), 'pqb'], [buildBeach(), 'ap'], [buildHill(), 'pg']] as const) {
      const S = newGame('小禾', 'player', 1); S.day = sunny(40); S.minutes = 11 * 60; S.map = M.id as typeof S.map;
      const before = JSON.stringify(S);
      const ok = (x: number, y: number) => !SOLID.has(at(M, x, y));
      for (let i = 0; i < 600; i++) {
        stepFolk(S, M, 0.1, ok);
        for (const f of folk(M.id)) for (const [x, y] of [[Math.floor(f.x), Math.floor(f.y)], [Math.ceil(f.x), Math.ceil(f.y)]]) expect(floor.includes(at(M, x, y)), M.id + ' ' + x + ',' + y).toBe(true);
      }
      expect(folk(M.id).length).toBe(folkCount(S, M.id));
      expect(JSON.stringify(S)).toBe(before);
      for (const f of folk(M.id)) expect(existsSync('../assets/' + f.img), f.img).toBe(true);
    }
  });
  it('點路人：停下來、講一句，會照建設、天氣變', () => {
    const M = buildVillage(), S = newGame('小禾', 'player', 1); S.day = sunny(5); S.minutes = 10 * 60; S.map = 'village';
    const ok = (x: number, y: number) => !SOLID.has(at(M, x, y));
    stepFolk(S, M, 0.1, ok);
    const f = folk('village')[0];
    expect(folkAt('village', Math.round(f.x), Math.round(f.y))).toBe(f);
    holdFolk(f); const x0 = f.x, y0 = f.y;
    for (let i = 0; i < 20; i++) stepFolk(S, M, 0.1, ok);
    expect([f.x, f.y]).toEqual([x0, y0]);
    talkFolk(S, 'village', f, 0);
    expect(f.say && f.say.length).toBeGreaterThan(3);
    for (let i = 0; i < 60; i++) stepFolk(S, M, 0.1, ok);
    expect(f.say).toBeUndefined();
    S.story.pj_well = 1;
    const seen = new Set<string>(); for (let i = 0; i < 300; i++) seen.add(folkLine(S, 'basket', 'village'));
    expect(seen.has(FOLK_PROJECT.well)).toBe(true);
    expect(seen.has(FOLK_PROJECT.gate)).toBe(false);
    let snow = 1; while (weatherOf(snow) !== 'snow') snow++;
    S.day = snow; const w = new Set<string>(); for (let i = 0; i < 300; i++) w.add(folkLine(S, 'wood', 'hill'));
    expect(FOLK_SNOW.some((t) => w.has(t))).toBe(true);
  });
});

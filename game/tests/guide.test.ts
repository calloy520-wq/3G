import { describe, expect, it } from 'vitest';
import { newGame, migrate } from '../src/core/state';
import { GUIDES, guideDone, guideToday } from '../src/core/guide';
import { buildFacility } from '../src/core/idle';
import { buildFarm, idx } from '../src/world/farmMap';
import { buildVillage, PLAZA_SIGN } from '../src/world/villageMap';
import { ORCHARD_SIGN, westDay } from '../src/data/orchard';
import { orchardBusy } from '../src/core/orchard';

/* 12-18 她：新功能用劇情帶，角色上門講兩句，詳細的放立牌 */
const meet = (S: ReturnType<typeof newGame>, ...ids: string[]) => { for (const id of ids) { S.npc[id] = S.npc[id] || ({ aff: 0 } as never); S.npc[id].met = true; } };

describe('新功能引導', () => {
  it('一天一段、每段只來一次；條件不到不來', () => {
    const S = newGame('a', 'player', 3);
    meet(S, 'mayor'); S.day = 1; expect(guideToday(S)).toBeNull();
    S.day = 2; const g = guideToday(S); expect(g?.g.key).toBe('mail'); expect(g?.who).toBe('mayor');
    guideDone(S, 'mail'); expect(guideToday(S)).toBeNull();
    meet(S, 'hongling'); S.day = 4; expect(guideToday(S)?.g.key).toBe('travel'); guideDone(S, 'travel');
    let d = 5; while (!westDay(d)) d++; S.day = d; meet(S, 'tavern'); expect(guideToday(S)?.g.key).toBe('west');
  });
  it('已經用過的功能默默記成看過，不打擾', () => {
    const S = newGame('a', 'player', 3); S.day = 11; S.money = 99999; S.bag.wood = 99; S.bag.stone = 99;
    for (const g of GUIDES) if (g.key !== 'orchard') S.story['gd_' + g.key] = 1;
    meet(S, 'carpenter'); expect(guideToday(S)?.g.key).toBe('orchard');
    expect(buildFacility(S, 'orchard')).toBeNull();
    expect(guideToday(S)).toBeNull(); expect(S.story.gd_orchard).toBe(11);
  });
  it('還沒認識的人不會上門', () => {
    const S = newGame('a', 'player', 3); S.day = 30;
    for (const g of GUIDES) if (g.key !== 'venture') S.story['gd_' + g.key] = 1;
    expect(guideToday(S)).toBeNull(); meet(S, 'qianmom'); expect(guideToday(S)?.g.key).toBe('venture');
  });
  it('每段台詞兩三句、不長', () => {
    for (const g of GUIDES) { const L = g.lines('mayor'); expect(L.length).toBeLessThanOrEqual(3); for (const [, t] of L) expect(t.length).toBeLessThanOrEqual(60); }
  });
  it('立牌：廣場東邊一塊、果園開了才有一塊，擺設不會壓在上面', () => {
    const V = buildVillage(), pk = PLAZA_SIGN.y * V.w + PLAZA_SIGN.x; expect(V.signs[pk]).toBe('@plaza'); expect(V.tiles[pk]).toBe('n'); expect(V.posts?.[pk]?.length).toBeGreaterThan(0); expect(V.tiles[11 * V.w + 35]).not.toBe('n');
    expect(buildFarm(1, {}).signs[idx(ORCHARD_SIGN.x, ORCHARD_SIGN.y)]).toBeUndefined();
    const F = buildFarm(1, { orchard: 1 }); expect(F.signs[idx(ORCHARD_SIGN.x, ORCHARD_SIGN.y)]).toBe('@orchard');
    expect(orchardBusy(ORCHARD_SIGN.x, ORCHARD_SIGN.y)).toBe(true);
    const S = newGame('a', 'player', 3); S.builds.orchard = 1; S.decor.push({ k: 'bench', m: 'farm', x: ORCHARD_SIGN.x, y: ORCHARD_SIGN.y } as never);
    const T = migrate(JSON.parse(JSON.stringify(S))); expect(T.decor.some((d) => d.x === ORCHARD_SIGN.x && d.y === ORCHARD_SIGN.y && d.m === 'farm')).toBe(false);
  });
});

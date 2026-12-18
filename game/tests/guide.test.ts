import { describe, expect, it } from 'vitest';
import { newGame, migrate } from '../src/core/state';
import { GUIDES, guideDone, guideToday } from '../src/core/guide';
import { buildFacility } from '../src/core/idle';
import { buildFarm, FARM_POSTS, idx, reservedLot } from '../src/world/farmMap';
import { buildVillage, PLAZA_SIGN } from '../src/world/villageMap';
import { ORCHARD_SIGN, westDay } from '../src/data/orchard';
import { orchardBusy } from '../src/core/orchard';
import { buildBeach, buildHill } from '../src/world/wildMaps';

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
  it('後山、海邊入口的說明牌：分類面板、牌子一直顯示字', () => {
    const H = buildHill(), B = buildBeach();
    expect(H.signs[11 * H.w + 3]).toBe('@hill'); expect(H.posts?.[11 * H.w + 3]?.[0]).toContain('後山說明');
    expect(B.signs[10 * B.w + 3]).toBe('@beach'); expect(B.posts?.[10 * B.w + 3]?.[0]).toContain('海邊說明');
  });
  it('農場指路牌：家門口路旁、往後山岔路口都有，一直顯示字；擺設雜物不壓在上面；路還走得通', () => {
    const F = buildFarm(1, {});
    for (const P of Object.values(FARM_POSTS)) { const k = idx(P.x, P.y); expect(F.tiles[k]).toBe('n'); expect(F.posts?.[k]?.join('')).toContain('後山'); expect(reservedLot(P.x, P.y)).toBe(true); }
    const S = newGame('a', 'player', 3); const k = idx(FARM_POSTS.home.x, FARM_POSTS.home.y); S.debris[k] = 'branch'; S.decor.push({ k: 'bench', m: 'farm', x: FARM_POSTS.east.x, y: FARM_POSTS.east.y } as never);
    const T = migrate(JSON.parse(JSON.stringify(S))); expect(T.debris[k]).toBeUndefined(); expect(T.decor.some((d) => d.m === 'farm' && d.x === FARM_POSTS.east.x && d.y === FARM_POSTS.east.y)).toBe(false);
    expect(buildFarm(1, { orchard: 1 }).posts?.[k]?.join('')).toContain('果園');
  });
});

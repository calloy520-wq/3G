/* 12-18 魚蟲擴充：新魚各在自己的水域、傳說神獸只在條件對的時候出現且每年一次、稀有的真的難拿 */
import { describe, expect, it } from 'vitest';
import { newGame, migrate } from '../src/core/state';
import { bossHere, landFish, legendOmen, pickFish, autoCatch } from '../src/core/craft';
import { DAYS_PER_SEASON, weatherOf, seasonOf } from '../src/core/calendar';
import { BUGS, BUGS_BY_SEASON, FISH, SEA_FISH } from '../src/data/nature';
import { GOODS } from '../src/data/goods';
import { buildMine, MINE_MAX, RIVER_Y, MW } from '../src/core/mine';

const findDay = (season: number, wx: string, from = 1) => { for (let d = from; d < from + 400; d++) if (seasonOf(d) === season && weatherOf(d) === wx) return d; throw new Error('no day'); };
const maxed = () => { const S = newGame('a', 'player', 1); S.skills.fish = 1e9; S.tools.rod = 4; S.hill = { day: 0 } as never; S.beach = { day: 0 } as never; return S; };

describe('魚蟲資料', () => {
  it('每條魚、每隻蟲、每個掉落都有名字和賣價', () => {
    for (const f of [...FISH, ...SEA_FISH]) { if (f.boss) expect(GOODS[f.boss.drop]?.sell).toBeGreaterThan(5000); else expect(GOODS[f.k]?.name, f.k).toBeTruthy(); }
    for (const b of BUGS) { if (b.legend) expect(GOODS[b.legend.drop]?.sell).toBeGreaterThan(2000); else expect(GOODS[b.k]?.kind, b.k).toBe('bug'); }
  });
  it('委託／同伴用的一般蟲每季都有（12-19 起冬天有越冬瓢蟲）', () => {
    expect(BUGS_BY_SEASON[0]).toContain('bug_butterfly'); expect(BUGS_BY_SEASON[2]).toContain('bug_cricket'); expect(BUGS_BY_SEASON[3]).toEqual(['bug_winterlady']);
  });
});

describe('傳說神獸', () => {
  it('青龍：夏天雨夜、10 級玉竿、釣過龍鬚鯉才有；晴天、白天、沒釣過都不會', () => {
    const S = maxed(); S.day = findDay(1, 'rain'); S.minutes = 20 * 60;
    expect(bossHere(S, 'lake')).toBeNull();          /* 還沒釣過龍鬚鯉 */
    S.dex = { fish_dragon: 1 };
    expect(bossHere(S, 'lake')?.k).toBe('leg_dragon');
    S.minutes = 12 * 60; expect(bossHere(S, 'lake')).toBeNull();
    S.minutes = 20 * 60; S.day = findDay(1, 'sun'); expect(bossHere(S, 'lake')).toBeNull();
    S.day = findDay(1, 'rain'); S.tools.rod = 3; expect(bossHere(S, 'lake')).toBeNull();
  });
  it('拉上來給龍鱗、今年不再出現，明年又會', () => {
    const S = maxed(); S.dex = { fish_dragon: 1 }; S.day = findDay(1, 'rain'); S.minutes = 20 * 60;
    const f = bossHere(S, 'lake')!;
    const r = landFish(S, f, false);
    expect(S.bag.dragon_scale).toBe(1); expect(r.big).toBe(true);
    expect(bossHere(S, 'lake')).toBeNull();
    S.day = findDay(1, 'rain', S.day + 100); expect(bossHere(S, 'lake')?.k).toBe('leg_dragon');
  });
  it('自動釣拉不上神獸（會切手動）', () => {
    const S = maxed(); S.day = findDay(3, 'sun'); S.minutes = 7 * 60;
    const w = bossHere(S, 'sea')!; expect(w.k).toBe('leg_whale');
    for (let i = 0; i < 50; i++) expect(autoCatch(S, w)).toBe(false);
  });
  it('條件對的時候也只有少數幾次上鉤是神獸', () => {
    const S = maxed(); S.day = findDay(3, 'sun'); S.minutes = 7 * 60; let n = 0;
    for (let i = 0; i < 5000; i++) if (pickFish(S, 'sea', true).boss) n++;
    expect(n / 5000).toBeLessThan(0.1); expect(n).toBeGreaterThan(0);
  });
  it('早上有預兆', () => {
    const S = maxed(); S.day = findDay(3, 'sun');
    expect(legendOmen(S).join()).toContain('水柱');
  });
});

describe('新魚稀有度', () => {
  it('鯊魚、黑鮪魚、腔棘古魚滿級也很少', () => {
    const S = maxed(), N = 20000;
    S.day = 1 + DAYS_PER_SEASON; let shark = 0; for (let i = 0; i < N; i++) if (pickFish(S, 'sea', true).k === 'fish_shark') shark++;
    S.day = 1 + DAYS_PER_SEASON * 3; let tuna = 0; for (let i = 0; i < N; i++) if (pickFish(S, 'sea', true).k === 'fish_tuna') tuna++;
    let anc = 0; for (let i = 0; i < N; i++) if (pickFish(S, 'cave', true).k === 'fish_ancient') anc++;
    expect(shark / N).toBeLessThan(0.05); expect(tuna / N).toBeLessThan(0.07); expect(anc / N).toBeLessThan(0.04);
    expect(shark).toBeGreaterThan(0); expect(anc).toBeGreaterThan(0);
  });
  it('暗河只有暗河魚；娃娃魚只在晚上', () => {
    const S = maxed(); S.day = 1 + DAYS_PER_SEASON;
    const cave = new Set<string>(); for (let i = 0; i < 3000; i++) cave.add(pickFish(S, 'cave', true).k);
    expect([...cave].every((k) => ['fish_blind', 'fish_whitecrab', 'fish_glow', 'fish_ancient'].includes(k))).toBe(true);
    S.minutes = 10 * 60; for (let i = 0; i < 3000; i++) expect(pickFish(S, 'lake', true).k).not.toBe('fish_salamander');
  });
  it('第 5 層有暗河，舊存檔站在水上會被移回洞口', () => {
    const M = buildMine(MINE_MAX, 10); expect(M.tiles[RIVER_Y * MW + 5]).toBe('w');
    expect(buildMine(1, 10).tiles.includes('w')).toBe(false);
    const S = newGame('a', 'player', 1); S.map = 'mine'; S.x = 5; S.y = RIVER_Y + 1;
    S.mine = { floor: MINE_MAX, best: MINE_MAX, day: 1, deb: { [(RIVER_Y) * MW + 3]: 'stone' }, ladder: 0, open: false, chest: RIVER_Y * MW + 4, got: false };
    const T = migrate(JSON.parse(JSON.stringify(S)));
    expect(T.y).toBe(2); expect(T.mine!.chest).toBe(-1); expect(Object.keys(T.mine!.deb)).toEqual([]);
  });
});

describe('釣魚告示牌（12-18）', () => {
  it('河、潭、海、暗河都有告示牌，傳說都有傳聞', async () => {
    const { buildHill, buildBeach, LAKE_SIGN, SEA_SIGN } = await import('../src/world/wildMaps');
    const { buildFarm } = await import('../src/world/farmMap');
    const H = buildHill(), B = buildBeach();
    expect(H.signs[LAKE_SIGN.y * H.w + LAKE_SIGN.x]).toBe('@lake'); expect(B.signs[SEA_SIGN.y * B.w + SEA_SIGN.x]).toBe('@sea');
    expect(Object.values(buildFarm(1, {}, 0).signs)).toContain('@river');
    expect(Object.values(buildMine(MINE_MAX, 3).signs)).toContain('@cave');
    for (const f of [...FISH, ...SEA_FISH]) if (f.boss) expect(f.boss.rumor.length).toBeGreaterThan(20);
    for (const b of BUGS) if (b.legend) expect(b.legend.rumor.length).toBeGreaterThan(20);
  });
});

describe('玉釣竿（她 12-18：跑走太多、要能一次兩條）', () => {
  it('玉竿自動釣：難魚也至少九成；鐵竿以下照舊', async () => {
    const { autoCatchOdds } = await import('../src/core/craft');
    const S = newGame('a', 'player', 1); const hard = { k: 'lobster', seasons: [0], w: 1, diff: 2.2 };
    S.tools.rod = 4; expect(autoCatchOdds(S, hard)).toBeGreaterThanOrEqual(0.9);
    S.tools.rod = 1; expect(autoCatchOdds(S, hard)).toBeLessThan(0.6);
  });
  it('玉竿一竿兩條：普通魚 ×2，傳說不會', async () => {
    const S = newGame('a', 'player', 1); S.tools.rod = 4;
    const f = { k: 'fish_crucian', seasons: [0], w: 1, diff: 0.55 };
    const r = landFish(S, f, true, () => 0); expect(S.bag.fish_crucian).toBe(2); expect(r.msg).toContain('一竿兩條');
    landFish(S, f, true, () => 0.9); expect(S.bag.fish_crucian).toBe(3);
    landFish(S, { k: 'fish_dragon', seasons: [0], w: 1, diff: 2.2, legend: true }, true, () => 0); expect(S.bag.fish_dragon).toBe(1);
    S.tools.rod = 3; landFish(S, f, true, () => 0); expect(S.bag.fish_crucian).toBe(4);
  });
});

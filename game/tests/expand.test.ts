import { describe, expect, it } from 'vitest';
import { newGame, migrate, SAVE_VERSION } from '../src/core/state';
import { buyAnimal, feedHome } from '../src/core/animals';
import { buildFacility } from '../src/core/idle';
import { nextDay } from '../src/core/day';
import { buildFarm, FIELD2, FW, START, idx, isField, EAST_BLD } from '../src/world/farmMap';
import { buildPen } from '../src/world/interiors';
import { buildHill } from '../src/world/wildMaps';
import { findPath } from '../src/world/path';
import { SOLID, type MapData } from '../src/world/types';

const walk = (M: MapData) => (x: number, y: number) => x >= 0 && y >= 0 && x < M.w && y < M.h && !SOLID.has(M.tiles[y * M.w + x]) && M.tiles[y * M.w + x] !== 'D';
const goal = (x: number, y: number) => (a: number, b: number) => Math.abs(a - x) + Math.abs(b - y) <= 1;
const ALL = { fold: 1, sty: 1, silkroom: 1, field2: 1 } as Record<string, 1>;

describe('農場擴建（12-17）', () => {
  it('蓋好以後：三棟門口、南田、東牧區、後山出口都從起點走得到', () => {
    const M = buildFarm(1, ALL), ok = walk(M);
    for (const E of EAST_BLD) expect(findPath(M.w, M.h, ok, START.x, START.y, goal(E.B.door.x, E.B.door.y + 1)), E.id).not.toBeNull();
    for (let y = FIELD2.y0; y <= FIELD2.y1; y++) for (let x = FIELD2.x0; x <= FIELD2.x1; x++) if (isField(x, y)) expect(findPath(M.w, M.h, ok, START.x, START.y, goal(x, y)), x + ',' + y).not.toBeNull();
    expect(findPath(M.w, M.h, ok, START.x, START.y, goal(FW - 1, 21))).not.toBeNull();
    expect(findPath(M.w, M.h, ok, START.x, START.y, goal(49, 14))).not.toBeNull();   /* 東牧區裡面 */
    for (const E of EAST_BLD) { const w = M.warps[idx(E.B.door.x, E.B.door.y)]; expect(w?.to).toBe(E.id); const P = buildPen(E.id); expect(ok(w.x, w.y) || walk(P)(P.entry!.x, P.entry!.y)).toBe(true); }
    const H = buildHill(); for (const w of Object.values(H.warps)) if (w.to === 'farm') expect(ok(w.x, w.y)).toBe(true);
  });
  it('還沒蓋：沒有門、南田是荒地', () => {
    const M = buildFarm(1);
    for (const E of EAST_BLD) expect(M.warps[idx(E.B.door.x, E.B.door.y)]).toBeUndefined();
    expect(M.tiles.slice(idx(0, FIELD2.y0)).includes('s')).toBe(false);
  });
  it('羊豬蠶要先蓋圈；蓋好才買得到、餵得到', () => {
    const S = newGame('a', 'player', 3); S.money = 99999; S.bag.wood = 500; S.bag.stone = 500;
    expect(buyAnimal(S, 'sheep')).toContain('羊圈'); expect(buyAnimal(S, 'pig')).toContain('豬圈'); expect(buyAnimal(S, 'silkworm')).toContain('蠶房');
    expect(buyAnimal(S, 'cow')).toBeNull();
    expect(buildFacility(S, 'fold')).toBeNull(); expect(buyAnimal(S, 'sheep')).toBeNull();
    S.bag.grass = 9; expect(feedHome(S, 'fold')).toContain('大家都吃到了'); expect(feedHome(S, 'barn')).toContain('大家都吃到了');
  });
  it('開墾南田：多 12 塊田，可以翻土', () => {
    const S = newGame('a', 'player', 3); S.money = 99999; S.bag.wood = 500; S.bag.stone = 500;
    expect(buildFacility(S, 'field2')).toBeNull();
    let n = 0; for (let y = FIELD2.y0; y <= FIELD2.y1; y++) for (let x = FIELD2.x0; x <= FIELD2.x1; x++) if (isField(x, y)) { expect(S.plots[idx(x, y)]).toBeTruthy(); n++; }
    expect(n).toBe(12 * 9);
    nextDay(S, false);
  });
  it('舊存檔（40 寬）：田和雜物換到同一個位置，已經養的羊豬蠶直接有圈', () => {
    const S = newGame('a', 'player', 5) as unknown as Record<string, unknown>;
    const old = 10 * 40 + 4, plots = { [old]: { till: true, wet: false, grown: 2, crop: 'cabbage' } }, debris = { [10 * 40 + 5]: 'weed' };
    Object.assign(S, { farmW: undefined, plots, debris, v: SAVE_VERSION, animals: [{ id: 'x1', kind: 'sheep', name: '羊1', love: 10, fed: false, petted: false, ready: false, days: 0, baby: 0 }] });
    const M = migrate(JSON.parse(JSON.stringify(S)));
    expect(M.farmW).toBe(FW); expect(M.plots[idx(4, 10)]?.crop).toBe('cabbage'); expect(M.debris[idx(5, 10)]).toBe('weed');
    expect(M.builds.fold).toBe(1); expect(M.builds.sty).toBeUndefined();
    const again = migrate(JSON.parse(JSON.stringify(M)));
    expect(again.plots[idx(4, 10)]?.crop).toBe('cabbage');   /* 不會換算第二次 */
  });
});
import { handHelp } from '../src/core/bonds';
describe('牽手幫忙（12-17）', () => {
  it('妳做一格，牽著的人把旁邊 2 格內的一件事做掉；太遠的不做', () => {
    const S = newGame('a', 'player', 3);
    for (const k of Object.keys(S.debris)) delete S.debris[Number(k)];
    const a = idx(4, 10), b = idx(5, 10), far = idx(16, 18);
    for (const k of [a, b, far]) Object.assign(S.plots[k], { till: true, wet: false, crop: 'cabbage', grown: 0 });
    const r = handHelp(S, ['hongling'], 4, 10);
    expect(r.length).toBe(1); expect(S.plots[b].wet).toBe(true); expect(S.plots[a].wet).toBe(false);
    S.plots[b].wet = true; expect(handHelp(S, ['hongling'], 4, 10).length).toBe(0); expect(S.plots[far].wet).toBe(false);
  });
});
import { handFish } from '../src/core/craft';
describe('牽手一起釣（12-17）', () => {
  it('骰到才多一條，而且不是傳說魚或胖鴨', () => {
    const S = newGame('a', 'player', 3), before = Object.keys(S.bag).filter((k) => k.startsWith('fish_') || k === 'duck_fat').length;
    expect(handFish(S, ['紅綾'], 'river', () => 0.9)).toBe('');
    const m = handFish(S, ['紅綾', '青禾'], 'river', () => 0.1);
    expect(m).toContain('紅綾也釣到'); expect(m).toContain('青禾也釣到');
    expect(S.bag.fish_dragon || 0).toBe(0); expect(S.bag.duck_fat || 0).toBe(0); expect(before).toBe(0);
  });
});
import { outingHaul, crewMorning } from '../src/core/bonds';
describe('夥伴去釣魚、抓蟲（12-17）', () => {
  const mk = () => { const S = newGame('a', 'player', 3); S.npc.hongling = { ...(S.npc.hongling || {}), met: true, aff: 60, joined: true, seen: [], talkDay: 0, giftDay: 0 } as never; return S; };
  it('派去釣魚：早上有文字和魚，沒有傳說魚和胖鴨，值錢的最多 1 條', () => {
    const S = mk(); S.npc.hongling.work = 'fish';
    const cnt = () => Object.values(S.bag).reduce((a, v) => a + (v as number), 0), before = cnt();
    const lines = crewMorning(S);
    expect(lines.join()).toContain('釣魚');
    expect(cnt() - before).toBeGreaterThanOrEqual(3);   /* 海邊也會釣到不是 fish_ 開頭的（蝦蟹之類），所以算背簍總數 */
    expect(S.bag.fish_dragon || 0).toBe(0); expect(S.bag.duck_fat || 0).toBe(0);
    for (let i = 0; i < 50; i++) { const r = outingHaul(S, 'hongling', Math.random)!; expect(Object.keys(r.got).filter((k) => ['fish_gold', 'fish_mandarin', 'fish_koi'].includes(k)).reduce((a, k) => a + r.got[k], 0)).toBeLessThanOrEqual(1); }
  });
  it('派去抓蟲：冬天沒蟲就照常下田', () => {
    const S = mk(); S.npc.hongling.work = 'bug';
    expect(outingHaul(S, 'hongling')?.kind).toBe('bug');
    S.day = 1 + 30 * 3; expect(outingHaul(S, 'hongling')).toBeNull();
  });
});

/* 12-17 全面測試後她選全做的 8 條 */
import { marketBuy, marketGoods, marketSoldOut, MARKET_SEEDS } from '../src/core/daily';
import { clinic, ginsengSold } from '../src/core/town';
import { eventWait, npc } from '../src/core/people';
import { setWork, away } from '../src/core/bonds';
import { cropYield } from '../src/core/farm';
import { SIDE_Q } from '../src/data/side';
import { TALK } from '../src/core/people';
describe('全面測試後的平衡修正', () => {
  it('市集稀有貨每次每樣只賣 1 個，隔次市集又能買；金瓜種子一次 2 包', () => {
    const S = newGame('a', 'player', 1); S.money = 1e7;
    let day = 1; while (!marketGoods(day).some(([k]) => k === 'ore_jade') || !marketGoods(day).some(([k]) => k === 'seed_melon')) day++;
    S.day = day; const i = marketGoods(day).findIndex(([k]) => k === 'ore_jade'), j = marketGoods(day).findIndex(([k]) => k === 'seed_melon');
    expect(marketBuy(S, i)).toBe(''); expect(marketSoldOut(S, 'ore_jade')).toBe(true); expect(marketBuy(S, i)).toContain('賣完'); expect(S.bag.ore_jade).toBe(1);
    const m0 = S.bag.seed_melon || 0; marketBuy(S, j); marketBuy(S, j); expect((S.bag.seed_melon || 0) - m0).toBe(MARKET_SEEDS * 2);
    S.day = day + 7; expect(marketSoldOut(S, 'ore_jade')).toBe(false);
  });
  it('醫館人參一天一根', () => {
    const S = newGame('a', 'player', 1); S.money = 1e6;
    clinic(S, 'ginseng'); expect(ginsengSold(S)).toBe(true); expect(clinic(S, 'ginseng')).toContain('明天'); expect(S.bag.ginseng).toBe(1);
    S.day++; clinic(S, 'ginseng'); expect(S.bag.ginseng).toBe(2);
  });
  it('一株收 2 個、金瓜 1 個；夥伴釣魚抓蟲不算進自己的次數', () => {
    expect(cropYield('cabbage')).toBe(2); expect(cropYield('melon')).toBe(1);
    const S = newGame('a', 'player', 1); const N = npc(S, 'hongling'); N.met = true; N.joined = true; setWork(S, 'hongling', 'fish');
    crewMorning(S); expect(S.stats.fish || 0).toBe(0); expect(Object.keys(S.bag).some((k) => k.startsWith('fish_'))).toBe(true);
  });
  it('去釣魚的同伴白天不在鎮上，傍晚回來', () => {
    const S = newGame('a', 'player', 1); const N = npc(S, 'hongling'); N.met = true; N.joined = true; setWork(S, 'hongling', 'fish');
    S.minutes = 10 * 60; expect(away(S, 'hongling')).toBe(true); S.minutes = 18 * 60; expect(away(S, 'hongling')).toBe(false);
  });
  it('任務簿提示：夜裡的心事白天會說「傍晚以後去找」，到了晚上就不提示', () => {
    const S = newGame('a', 'player', 1); S.day = 30; const N = npc(S, 'tavern'); N.met = true; N.aff = 35; S.minutes = 10 * 60;
    expect(eventWait(S, 'tavern')).toContain('傍晚'); S.minutes = 19 * 60; expect(eventWait(S, 'tavern')).toBe('');
  });
  it('心願和心事件不同名', () => {
    for (const k of Object.keys(SIDE_Q)) { const id = k.split('_')[0]; expect(TALK[id].events.map((e) => e.title), k).not.toContain(SIDE_Q[k].name); }
  });
});

/* 人物位置與牽手台詞（12-18 她：人物地點再確認一次、牽手時台詞不對、當掌櫃找不到人） */
import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { SIDE_Q, type HandSpot } from '../src/data/side';
import { STALLS } from '../src/data/town';
import { festDay, MGR_SPOT, SCHEDULE, TALK, npc, peopleHere, spotOf, talk, type TalkWhere } from '../src/core/people';
import { newGame, type GameState } from '../src/core/state';
import { buildFarm } from '../src/world/farmMap';
import { buildVillage } from '../src/world/villageMap';
import { buildBeach, buildHill } from '../src/world/wildMaps';
import { buildHouse } from '../src/world/interiors';
import { handSpot } from '../src/scenes/hand';
import { SOLID, at, type MapData } from '../src/world/types';

const V = buildVillage();
const walk = (M: MapData, x: number, y: number) => !SOLID.has(at(M, x, y)) && at(M, x, y) !== 'D' && !M.bldAt[y * M.w + x];

describe('人物位置', () => {
  it('同一時段沒有兩個人站同一格（含節慶、錢家搬去酒館）', () => {
    for (const fest of [false, true]) for (const fell of [false, true]) for (const slot of ['morning', 'day', 'evening'] as const) {
      const S = newGame('a', 'player', 1); S.story.qianFell = fell ? 1 : 0; S.day = 2; if (fest) S.day = Array.from({ length: 112 }, (_, i) => i + 1).find((d) => festDay(d))!;
      const seen: Record<string, string> = {};
      for (const c of CAST) {
        const sp = spotOf(S, c.id, slot); if (!sp) continue;
        const k = sp.map + ':' + sp.x + ',' + sp.y;
        expect(seen[k], slot + ' ' + c.id + ' 跟 ' + seen[k] + ' 站同一格').toBeUndefined();
        seen[k] = c.id;
      }
    }
  });
  it('掌櫃站的格子走得到、不在店門口那格、不擋攤子、不跟別人重疊', () => {
    const fronts = V.buildings.map((b) => b.front.x + ',' + b.front.y), stalls = STALLS.map((s) => s.x + ',' + s.y);
    for (const [lot, sp] of Object.entries(MGR_SPOT)) {
      expect(walk(V, sp.x, sp.y), lot).toBe(true);
      expect(fronts).not.toContain(sp.x + ',' + sp.y);
      expect(stalls).not.toContain(sp.x + ',' + sp.y);
      const b = V.buildings.find((b) => b.id === lot)!;
      expect(Math.hypot(b.front.x - sp.x, b.front.y - sp.y), lot).toBeLessThanOrEqual(1);
      for (const [id, sch] of Object.entries(SCHEDULE)) for (const s of Object.values(sch)) expect(s!.x + ',' + s!.y, lot + ' 撞到 ' + id).not.toBe(sp.x + ',' + sp.y);
    }
  });
  it('同伴當掌櫃：早上白天站在妳的鋪子旁邊，傍晚照常；自己有店的老闆還是顧自己的店', () => {
    const S: GameState = newGame('a', 'player', 1); S.day = 30; S.map = 'village';
    npc(S, 'xiangning').joined = true; npc(S, 'seed').joined = true;
    S.shops.lotC = { type: 'curio', price: 'fair', stock: {}, mgr: 'xiangning', opened: 1, last: null };
    S.shops.lotA = { type: 'tea', price: 'fair', stock: {}, mgr: 'seed', opened: 1, last: null };
    S.minutes = 8 * 60; expect(peopleHere(S).find((p) => p.id === 'xiangning')).toMatchObject({ x: MGR_SPOT.lotC.x, y: MGR_SPOT.lotC.y });   /* 清弦平常早上不出門，顧店就看得到 */
    S.minutes = 14 * 60; expect(peopleHere(S).find((p) => p.id === 'xiangning')).toMatchObject({ x: MGR_SPOT.lotC.x, y: MGR_SPOT.lotC.y });
    S.minutes = 19 * 60; expect(peopleHere(S).find((p) => p.id === 'xiangning')).toMatchObject({ x: SCHEDULE.xiangning.evening!.x, y: SCHEDULE.xiangning.evening!.y });
    S.minutes = 14 * 60; expect(peopleHere(S).find((p) => p.id === 'seed')).toMatchObject({ x: SCHEDULE.seed.day!.x, y: SCHEDULE.seed.day!.y });
  });
});

describe('牽手、不在店裡時的台詞', () => {
  it('牽著手、在田裡幫忙、在別處時，不講只有在店裡才對的話', () => {
    for (const id of Object.keys(TALK)) {
      const T = TALK[id], homeOnly = new Set([...T.daily.filter((l) => l.home).map((l) => l.t), ...(T.againHome || [])]);
      for (const where of ['hand', 'away'] as TalkWhere[]) for (let d = 1; d < 120; d++) for (const aff of [10, 40, 60, 90]) {
        const S = newGame('a', 'player', d); S.day = d; S.minutes = (7 + (d % 14)) * 60;
        const N = npc(S, id); N.met = true; N.aff = aff; N.seen = [...T.choices.map((c) => c.id), ...T.events.map((e) => e.id)];
        const r = talk(S, id, where), r2 = talk(S, id, where);
        for (const x of [r, r2]) if (x.kind === 'lines') for (const l of x.lines) expect(homeOnly.has(l.t), id + ' ' + where + '：' + l.t).toBe(false);
      }
    }
  });
  it('牽著手時會講牽手的話；在店裡時店裡的話照講', () => {
    const got = { hand: 0, home: 0 };
    for (let d = 1; d < 60; d++) {
      const S = newGame('a', 'player', d); S.day = d; S.minutes = 12 * 60;
      const N = npc(S, 'tavern'); N.met = true; N.aff = 60; N.seen = [...TALK.tavern.choices.map((c) => c.id), ...TALK.tavern.events.map((e) => e.id)];
      const r = talk(S, 'tavern', 'hand'); if (r.kind === 'lines' && TALK.tavern.hand!.includes(r.lines[0].t)) got.hand++;
      N.talkDay = 0; const r2 = talk(S, 'tavern', 'home'); if (r2.kind === 'lines' && TALK.tavern.daily.some((l) => l.home && l.t === r2.lines[0].t)) got.home++;
    }
    expect(got.hand).toBeGreaterThan(10); expect(got.home).toBeGreaterThan(3);
  });
  it('每位都有牽手的話', () => {
    for (const c of CAST) expect(TALK[c.id].hand?.length, c.id).toBeGreaterThanOrEqual(2);
  });
});

describe('心願「牽著手走到某處」', () => {
  const maps: MapData[] = [V, buildFarm(1, {}, 1), buildHill(), buildBeach(), buildHouse(1)];
  it('每個要去的地方都真的有格子算得到', () => {
    const want = new Set(Object.values(SIDE_Q).map((q) => q.hand).filter(Boolean) as HandSpot[]);
    for (const s of want) {
      const ok = maps.some((M) => { for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (walk(M, x, y) && handSpot(M, x, y) === s) return true; return false; });
      expect(ok, s).toBe(true);
    }
  });
});

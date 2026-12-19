import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { npc, peopleHere, SCHEDULE, isOut } from '../src/core/people';
import { afterDeed, c1Feed, c4Fight, caseWin, deedWait, feast, shopOpened, stepOf, storyCheck, storyGoal } from '../src/core/story';
import { buyLot } from '../src/core/business';
import { buyDeed } from '../src/core/town';
import { DEEDS } from '../src/data/town';
import { STORY, C4_STYLE } from '../src/data/story';
import { CAST } from '../src/data/cast';
import { buildVillage } from '../src/world/villageMap';
import { SOLID } from '../src/world/types';
import { STALLS } from '../src/data/town';

const run = (e: { done: () => void } | null) => { expect(e).toBeTruthy(); e!.done(); };

describe('主線從第一章走到結局', () => {
  it('一路走完', () => {
    const S = newGame('a', 'player', 3);
    expect(storyCheck(S, 'morning')).toBeNull();            // 第 6 天前沒事
    S.day = 6; run(storyCheck(S, 'village')); expect(stepOf(S)).toBe('c1_find');
    expect(isOut(S, 'scar')).toBe(false); expect(isOut(S, 'qianmom')).toBe(false);
    run(storyCheck(S, 'npc:tavern')); expect(stepOf(S)).toBe('c1_food');
    expect(c1Feed(S)).toBeNull(); S.bag.fish_carp = 3; S.bag.cabbage = 2;
    run(c1Feed(S)); expect(stepOf(S)).toBe('c2_debt'); expect(S.rep).toBe(10); expect(S.bag.fish_carp).toBeUndefined(); expect(isOut(S, 'scar')).toBe(true);
    expect(storyCheck(S, 'debt')).toBeNull(); S.debt = 7000;
    run(storyCheck(S, 'debt')); expect(stepOf(S)).toBe('c2_shop');
    S.money = 100; expect(buyLot(S, 'lotD')).toBeTruthy();   // 大鋪不給賒
    expect(buyLot(S, 'lotA')).toBeNull(); expect(S.debt).toBe(27000); expect(S.money).toBe(100);
    run(shopOpened(S)); expect(stepOf(S)).toBe('c3_wait'); expect(isOut(S, 'qiandau')).toBe(false);
    S.day = 8; expect(isOut(S, 'qianmom')).toBe(true);   // 第 8 天鎮長說她常在街上巡鋪子
    S.day += 2; run(storyCheck(S, 'morning')); expect(stepOf(S)).toBe('c3_tasting'); expect(storyGoal(S)).toContain('試吃會');
    S.bag.m_popcorn = 5; run(feast(S)); expect(stepOf(S)).toBe('c4_wait'); expect(isOut(S, 'qiandau')).toBe(true);
    S.day += 4; const e4 = storyCheck(S, 'morning')!; expect(e4.next).toBe('c4choose'); e4.done(); expect(stepOf(S)).toBe('c4_fight');
    const f = c4Fight(S, 'hongling')!; expect(f.lines.some((l) => l.t === C4_STYLE.hongling[0])).toBe(true); f.done();
    expect(npc(S, 'scar').aff).toBeGreaterThanOrEqual(25); expect(stepOf(S)).toBe('c5_wait');
    S.day += 3; run(storyCheck(S, 'morning')); expect(stepOf(S)).toBe('c5_case');
    S.money = 6000; expect(caseWin(S)).toBeNull(); npc(S, 'mayor').aff = 40;
    run(caseWin(S)); expect(S.money).toBe(6000); expect(stepOf(S)).toBe('c6_deeds'); expect(isOut(S, 'qianmom')).toBe(false);
    S.money = 10 ** 7; const ids = Object.keys(DEEDS);
    for (const k of ids.slice(0, -1)) { expect(buyDeed(S, k)).toBe(true); afterDeed(S)?.done(); }
    expect(deedWait(S)).toBe(true);
    S.day += 2; run(storyCheck(S, 'npc:tavern')); expect(S.story.qianFell).toBe(1); expect(isOut(S, 'qianmom')).toBe(true);
    expect(buyDeed(S, ids[ids.length - 1])).toBe(true); const end = afterDeed(S)!; expect(end.key).toBe('ending'); end.done();
    expect(stepOf(S)).toBe('end'); expect(S.story.lord).toBe(1);
  });
  it('每段劇情都有台詞，說話的人都在名單上', () => {
    const ok = new Set(['me', 'narr', 'crowd', 'yamen', 'spouse', ...CAST.map((c) => c.id)]);
    for (const [k, L] of Object.entries(STORY)) { expect(L.length, k).toBeGreaterThan(0); for (const l of L) { if (l.who) expect(ok.has(l.who), k + ' ' + l.who).toBe(true); expect(l.t).not.toContain('⁠'); } }
  });
});

describe('第二批角色', () => {
  const V = buildVillage(), bad = (x: number, y: number) => SOLID.has(V.tiles[y * V.w + x]) || V.tiles[y * V.w + x] === 'o' || STALLS.some((s) => s.y === y && x >= s.x && x < s.x + 2);
  it('排的位置都站得到，同一時段不重疊', () => {
    for (const slot of ['morning', 'day', 'evening'] as const) {
      const seen = new Set<string>();
      for (const [id, sch] of Object.entries(SCHEDULE)) {
        const sp = sch[slot]; if (!sp || sp.map !== 'village') continue;
        expect(bad(sp.x, sp.y), id + ' ' + slot).toBe(false);
        const key = sp.x + ',' + sp.y; expect(seen.has(key), id + ' ' + slot + ' 撞位').toBe(false); seen.add(key);
      }
    }
  });
  it('照天數一個一個出場', () => {
    const S = newGame('a', 'player', 3); S.minutes = 18 * 60; S.map = 'village';
    S.day = 9; expect(peopleHere(S).some((p) => p.id === 'casino')).toBe(false);
    S.day = 10; expect(peopleHere(S).some((p) => p.id === 'casino')).toBe(true);
    S.day = 30; expect(peopleHere(S).some((p) => p.id === 'madam')).toBe(false);   // 老闆娘是隱藏角色
    S.hall = { madam: 30 }; expect(peopleHere(S).some((p) => p.id === 'madam')).toBe(true);
  });
});

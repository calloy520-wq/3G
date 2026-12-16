import { describe, expect, it } from 'vitest';
import { nextDay } from '../src/core/day';
import { npc } from '../src/core/people';
import { newGame } from '../src/core/state';
import { storyCheck, storyGoal } from '../src/core/story';
import { CHAPS, p2, p2Deliver, p2Ok } from '../src/core/story2';
import { STORY2 } from '../src/data/story2';

const run = (e: { done: () => void } | null) => { expect(e).toBeTruthy(); e!.done(); };
const G = () => { const S = newGame('a', 'player', 1); S.day = 100; S.story.step = 12; S.story.lord = 1; S.debt = 0; return S; };

describe('第二部：桃源縣', () => {
  it('每章都有開頭和交差台詞', () => { for (const c of CHAPS) { expect(STORY2[c.key]?.length).toBeGreaterThan(3); expect(STORY2[c.key + '_win']?.length).toBeGreaterThan(3); } });
  it('鎮主 3 天後開始第七章，交東西過關，四章走完', () => {
    const S = G();
    expect(storyCheck(S, 'morning')).toBeNull(); expect(storyGoal(S)).toContain('州府來信');
    S.day = 103; run(storyCheck(S, 'morning')); expect(p2(S)).toBe(1); expect(storyGoal(S)).toContain('玉石');
    expect(p2Ok(S)).toBe(false);
    S.bag.ore_jade = 2; S.bag.melon = 3; S.bag.h_lobtonic = 1; expect(p2Ok(S)).toBe(true);
    const m = S.money; run(p2Deliver(S)); expect(S.money).toBe(m + 10000); expect(S.bag.ore_jade).toBeUndefined(); expect(p2(S)).toBe(2);
    S.day += 4; run(storyCheck(S, 'morning')); expect(p2(S)).toBe(3);
    S.bag.ore_iron = 10; S.bag.coal = 5; run(p2Deliver(S)); expect(p2(S)).toBe(4);
    S.day += 4; run(storyCheck(S, 'morning'));
    S.money = 30000; S.mine = { floor: 15, best: 15, day: 1, deb: {}, ladder: 0, open: true, chest: -1, got: true }; run(p2Deliver(S)); expect(S.story.canal).toBe(1);
    S.day += 5; run(storyCheck(S, 'morning')); expect(p2(S)).toBe(7);
    expect(p2Ok(S)).toBe(false); S.rep = (S.story.p2rep || 0) + 30; npc(S, 'mayor').aff = 80; run(p2Deliver(S));
    expect(S.story.county).toBe(1); expect(p2(S)).toBe(8); expect(storyGoal(S)).toBe(''); S.day += 30; expect(storyCheck(S, 'morning')).toBeNull();
  });
  it('水渠：每天早上澆一半的田', () => {
    const S = G(); S.story.canal = 1; for (let i = 0; i < 4; i++) S.plots[400 + i] = { till: true, wet: false, crop: 'cabbage', grown: 0 };
    expect(nextDay(S, false).lines.join()).toContain('水渠'); expect(Object.values(S.plots).filter((p) => p.wet).length).toBeGreaterThanOrEqual(2);
  });
});

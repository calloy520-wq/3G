/* 試玩（12-15 第二輪）找到的問題 */
import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { npc } from '../src/core/people';
import { nextDay } from '../src/core/day';
import { festMorning } from '../src/core/fest';
import { loveDaily } from '../src/core/bonds';
import { bedWith } from '../src/core/side';
import { storyGoal, STEPS } from '../src/core/story';
import { DEEDS } from '../src/data/town';

const G = () => newGame('a', 'player', 1);
const wed = (S: ReturnType<typeof G>, id: string) => { const N = npc(S, id); N.met = true; N.aff = 100; N.married = true; N.wedDay = 1; };

describe('第二輪試玩', () => {
  it('換季前三天提醒哪些作物會枯', () => {
    const S = G(); S.day = 27; S.plots[9 * 40 + 3] = { till: true, wet: true, grown: 0, crop: 'cabbage' };
    expect(nextDay(S, false).lines.join()).toContain('再 3 天就是夏天');
  });
  it('住在一起的妻子錯過節慶不寄信，是留字條', () => {
    const S = G(); wed(S, 'hongling'); S.day = 16;   /* 春 15 元宵沒去 */
    const t = festMorning(S).join();
    expect(t).not.toContain('燕紅綾寄來一封信'); expect(t).toContain('燕紅綾在桌上留了張字條');
  });
  it('同一句早餐不會連兩天出現；睡前聊過隔天不算冷落', () => {
    const S = G(); wed(S, 'hongling'); npc(S, 'hongling').talkDay = 10;
    S.day = 10; const a = loveDaily(S, () => 0.1); S.day = 11; const b = loveDaily(S, () => 0.1);
    expect(a.join()).toContain('早'); expect(b.join()).not.toBe(a.join());
    bedWith(S, ['hongling']); expect(npc(S, 'hongling').talkDay).toBe(11);
  });
  it('地契買到剩最後一張，上方條說要等錢家母女的事', () => {
    const S = G(); S.story.step = STEPS.indexOf('c6_deeds'); S.story.c6at = 5; S.day = 3;
    S.deeds = {}; Object.keys(DEEDS).slice(0, -1).forEach((k) => { S.deeds[k] = 1 as never; });
    expect(storyGoal(S)).toContain('最後一張先等錢家母女的事');
  });
});

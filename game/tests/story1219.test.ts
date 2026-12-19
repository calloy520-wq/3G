/* 12-19 全面試玩找到的劇情卡關 */
import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { DAY1_HI, STEPS, stepOf, storyCheck, storyGoal } from '../src/core/story';
import { talk } from '../src/core/people';
import { legendOmen } from '../src/core/craft';
import { STORY } from '../src/data/story';
import { buyLot } from '../src/core/business';

describe('12-19 試玩：劇情卡關', () => {
  it('買了鋪面卻把「要開什麼店」關掉，隔天早上主線照樣接到第三章', () => {
    const S = newGame('a', 'player', 1); S.story.step = STEPS.indexOf('c2_shop'); S.day = 9;
    expect(buyLot(S, 'lotB')).toBeNull();
    expect(stepOf(S)).toBe('c2_shop');
    const e = storyCheck(S, 'morning');
    expect(e?.key).toBe('c2done');
    expect(stepOf(S)).toBe('c3_wait');
  });
  it('第一天：上方條帶玩家跟鎮長、青禾、錢夫人打招呼，打完叫玩家回家睡覺', () => {
    const S = newGame('a', 'player', 1);
    expect(storyGoal(S)).toContain('打招呼（0／3');
    talk(S, 'seed'); talk(S, 'qianmom');
    expect(storyGoal(S)).toContain('還有程硯之');
    for (const id of DAY1_HI) talk(S, id);
    expect(storyGoal(S)).toContain('回家，點屋裡的床睡覺');
    S.day = 2; expect(storyGoal(S)).not.toContain('打招呼');
  });
  it('第二部章節開著時，就算還欠鎮長府的帳，上方條也寫章節目標（而且不會兩個📜）', () => {
    const S = newGame('a', 'player', 1); S.story.step = STEPS.indexOf('end'); S.story.lord = 1; S.story.p2 = 1; S.debt = 19000;
    const g = storyGoal(S);
    expect(g).toContain('物產會'); expect(g.startsWith('📜')).toBe(false);
    S.story.p2 = 2; S.story.p2at = S.day + 3;
    expect(storyGoal(S)).toContain('還清鎮長府的帳');
  });
  it('傳說預兆不會整季天天跳：不挑天氣的只在第 1、15 天說', () => {
    const S = newGame('a', 'player', 1);
    S.day = 2; expect(legendOmen(S)).toEqual([]);
    S.day = 15; expect(legendOmen(S).length).toBe(1);
  });
  it('第一部終章最後預告州府還有事', () => {
    expect(STORY.ending[STORY.ending.length - 1].t).toContain('州府');
  });
});

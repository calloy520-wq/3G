import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { npc } from '../src/core/people';
import { dexHas, dexScan, duoDone, duoToday } from '../src/core/memo';
import { nextDay } from '../src/core/day';
import { DUO } from '../src/data/duo';
import { CAST } from '../src/data/cast';

describe('日記、圖鑑、小劇情', () => {
  it('睡覺寫日記', () => {
    const S = newGame('a', 'player', 1); S.stats.harvest = 3; npc(S, 'seed').talkDay = 1;
    nextDay(S, false); expect(S.diary.at(-1)!.text).toContain('收成 3 株'); expect(S.diary.at(-1)!.text).toContain('蘇青禾');
    nextDay(S, false); expect(S.diary.at(-1)!.text).toBe('平平靜靜的一天。');
  });
  it('圖鑑記下拿過的東西', () => { const S = newGame('a', 'player', 1); S.bag.fish_carp = 1; dexScan(S); delete S.bag.fish_carp; expect(dexHas(S, 'fish_carp')).toBe(true); });
  it('小劇情：兩位都熟才會碰到、一天一段', () => {
    const ids = CAST.map((c) => c.id); for (const d of DUO) for (const [w] of d.lines) expect(['narr', 'me', ...ids]).toContain(w);
    const S = newGame('a', 'player', 1); let day = 20; S.day = day;
    for (const id of ['hongling', 'tavern']) { npc(S, id).met = true; npc(S, id).aff = 30; }
    let d = null; while (!d && day < 40) { S.day = ++day; d = duoToday(S); }
    expect(d!.key).toBe('tab'); duoDone(S, d!); expect(duoToday(S)).toBeNull();
  });
});

import { memoNote as mn, diaryWrite as dw } from '../src/core/memo';
import { newGame as ng3 } from '../src/core/state';
describe('日記記劇情', () => {
  it('有劇情那天不寫平平靜靜', () => {
    const S = ng3('a', 'player', 2); mn(S, '燕長纓來找我'); dw(S, false);
    expect(S.diary[S.diary.length - 1].text).toContain('燕長纓來找我'); expect(S.diary[S.diary.length - 1].text).not.toContain('平平靜靜');
    dw(S, false); expect(S.diary[S.diary.length - 1].text).toContain('平平靜靜');
  });
});

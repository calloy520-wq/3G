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

import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { GOODS } from '../src/data/goods';
import { LATER } from '../src/data/talk/later';
import { TALK } from '../src/core/people';
import type { Line, Slot, Stage } from '../src/data/talk/types';

const STAGES: Stage[] = ['new', 'friend', 'close', 'lover'];
const SLOTS: Slot[] = ['morning', 'day', 'evening'];
const WHO = new Set(['me', 'narr', ...CAST.map((c) => c.id)]);
const MAIN5 = ['hongling', 'seed', 'cuiwei', 'doctor', 'xue'];

describe('全部 20 位角色台詞', () => {
  it('剛好是名單上 tier=later 的那 10 位', () => {
    expect(Object.keys(LATER).sort()).toEqual(CAST.filter((c) => c.tier === 'later').map((c) => c.id).sort());
  });
  for (const [id, T] of Object.entries({ ...TALK, ...LATER })) {
    describe(id, () => {
      const all: Line[] = [...T.intro, ...T.daily, ...T.choices.flatMap((c) => [...c.q, ...c.opts.flatMap((o) => o.reply)]), ...T.events.flatMap((e) => e.lines)];
      it('每個好感階段、每個時段，平常日（不靠天氣季節）都有話可說', () => {
        for (const st of STAGES) for (const sl of SLOTS) {
          const n = T.daily.filter((l) => !l.season && !l.weather && (!l.stage || l.stage.includes(st)) && (!l.slot || l.slot.includes(sl))).length;
          expect(n, st + ' ' + sl).toBeGreaterThanOrEqual(2);
        }
      });
      it('有雨天、雪天、季節的話', () => {
        expect(T.daily.some((l) => l.weather?.includes('rain'))).toBe(true);
        expect(T.daily.some((l) => l.weather?.includes('snow'))).toBe(true);
        expect(T.daily.filter((l) => l.season).length).toBeGreaterThanOrEqual(2);
      });
      it('選項題 3 題各 3 個選項、心事件（主要角色 6 段、其他 2 段），代號不重複', () => {
        expect(T.choices.length).toBe(3); for (const c of T.choices) expect(c.opts.length).toBe(3);
        expect(T.events.filter((e) => e.id !== 'root').map((e) => e.aff)).toEqual(MAIN5.includes(id) ? [15, 30, 45, 60, 80, 95] : [30, 45, 60, 85]);   /* 主要 5 位 12-16 加到 6 段 */
        const ids = [...T.choices.map((c) => c.id), ...T.events.map((e) => e.id)];
        expect(new Set(ids).size).toBe(ids.length);
        expect(T.again.length + (T.againHome?.length || 0)).toBeGreaterThanOrEqual(3); expect(T.again.length).toBeGreaterThanOrEqual(1);   /* againHome 只在店裡講 */
      });
      it('禮物都是遊戲裡有的東西、不重複分類', () => {
        const g = [...T.gifts.love, ...T.gifts.like, ...T.gifts.hate];
        for (const k of g) expect(GOODS[k], k).toBeTruthy();
        expect(new Set(g).size).toBe(g.length);
        expect(T.gifts.love.length).toBeGreaterThanOrEqual(2);
      });
      it('說話的人都在名單上、沒有空白台詞、只用 {名}{稱} 兩種代換', () => {
        for (const l of all) {
          if (l.who) expect(WHO.has(l.who), l.who).toBe(true);
          expect(l.t.trim().length).toBeGreaterThan(0);
          expect(l.t.replace(/\{名\}|\{稱\}/g, '')).not.toMatch(/[{}]/);
        }
        for (const s of [...T.again, ...(T.againHome || []), ...(T.hand || []), ...Object.values(T.giftLines), ...Object.values(T.call)]) expect(s.replace(/\{名\}|\{稱\}/g, '')).not.toMatch(/[{}]/);
      });
    });
  }
});

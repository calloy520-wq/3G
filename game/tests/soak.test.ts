import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { answer, canGift, give, giftables, npc, talk, TALK } from '../src/core/people';
import { buyRing, canJoin, canWed, join, propose } from '../src/core/bonds';
import { actOn, autoFarm } from '../src/core/farm';
import { nextDay } from '../src/core/day';
import { exportText, importText } from '../src/core/save';
import { sideScan } from '../src/core/side';
import { diaryWrite, dexScan } from '../src/core/memo';

/* 兩年長跑：每天聊天、送禮、種田、睡覺、存讀檔，不能壞、不能出現 NaN */
const bad = (o: unknown, path = ''): string | null => {
  if (typeof o === 'number') return Number.isFinite(o) ? null : path;
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { const r = bad(v, path + '.' + k); if (r) return r; }
  return null;
};

describe('兩年長跑', () => {
  it('224 天沒有錯誤、存檔來回一樣', () => {
    let S = newGame('阿禾', 'player', 7);
    S.story.step = 4; S.debt = 0;
    let married = 0;
    for (let d = 0; d < 224; d++) {
      S.minutes = 8 * 60; S.money += 400;
      for (let x = 3; x <= 8; x++) for (let y = 9; y <= 11; y++) actOn(S, x, y);
      autoFarm(S);
      for (const id of Object.keys(TALK)) {
        const N = npc(S, id); N.met = true;
        const r = talk(S, id);
        if (r.kind === 'choice') answer(S, id, r.choice, d % 2);
        const g = giftables(S); if (canGift(S, id) && g.length) give(S, id, g[0]);
        N.aff = Math.min(100, N.aff + 2);
        if (canJoin(S, id).ok) join(S, id);
        if (canWed(S, id).ok) { if (!S.ring) buyRing(S); if (propose(S, id)) married++; }
      }
      sideScan(S);
      dexScan(S);
      nextDay(S, d % 17 === 0);
      const b = bad(S); expect(b, '第 ' + S.day + ' 天出現壞數字：' + b).toBeNull();
      if (d % 28 === 0) { const back = importText(exportText(S)); expect(JSON.stringify(back)).toBe(JSON.stringify(S)); S = back; }
    }
    expect(S.day).toBeGreaterThan(224);
    expect(S.diary.length).toBeGreaterThan(0);
    void diaryWrite; void married;
    expect(Object.values(S.npc).filter((n) => n.joined).length).toBeGreaterThan(5);
    expect(Object.keys(S.side || {}).length).toBeGreaterThan(5);
  });
});

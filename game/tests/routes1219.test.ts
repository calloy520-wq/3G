import { describe, expect, it } from 'vitest';
import { AFTER, afterKind, afterList } from '../src/core/after';
import { TALK, npc } from '../src/core/people';
import { newGame } from '../src/core/state';
import { CAST } from '../src/data/cast';
import { STORY } from '../src/data/story';
import { ROOTS } from '../src/data/talk/roots';

/* 12-19 她：每個角色為什麼在這、玩家做的事怎麼影響他後來（輕量） */
describe('角色路線', () => {
  it('來歷：補的幾位都排進心事，照好感排序，代號不撞', () => {
    for (const id of Object.keys(ROOTS)) {
      const ev = TALK[id].events; expect(ev.filter((e) => e.id === 'root').length, id).toBe(1);
      expect(ev.map((e) => e.aff)).toEqual([...ev.map((e) => e.aff)].sort((a, b) => a - b));
      expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
    }
  });
  it('主線：20 位在第一部主線都至少露面一次', () => {
    const who = new Set(Object.values(STORY).flat().map((l) => l.who)), text = Object.values(STORY).flat().map((l) => l.t).join('');
    for (const c of CAST) expect(who.has(c.id) || text.includes(c.id === 'madam' ? '閣主' : c.name.slice(-2)), c.name).toBe(true);   /* 溫晚舟是隱藏角色，主線只叫閣主 */
  });
  it('後來：20 位各三種，當上鎮主後才看得到，跟著關係變', () => {
    for (const c of CAST) { expect(AFTER[c.id]?.length, c.name).toBe(3); for (const t of AFTER[c.id]) expect(t.length).toBeGreaterThan(10); }
    const S = newGame('a', 'player', 1); const N = npc(S, 'seed'); N.met = true; N.aff = 20;
    expect(afterList(S)).toEqual([]);
    S.story.lord = 1; expect(afterList(S).find((a) => a.id === 'seed')?.kind).toBe('town');
    N.aff = 60; expect(afterKind(S, 'seed')).toBe('close'); N.married = true; expect(afterList(S).find((a) => a.id === 'seed')?.text).toBe(AFTER.seed[0]);
    expect(afterList(S).some((a) => a.id === 'black')).toBe(false);   /* 沒認識的不列 */
  });
});

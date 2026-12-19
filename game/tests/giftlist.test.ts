import { describe, it, expect } from 'vitest';
import { newGame } from '../src/core/state';
import { TALK, giftTag, npc, give } from '../src/core/people';

/* 她 12-19：送禮清單預設先列角色喜歡的；最愛送過才標「最愛」 */
describe('送禮清單標記', () => {
  it('喜歡的標 like、最愛送過才標 love、其他空白', () => {
    const S = newGame('a', 'player', 3), id = 'scar', g = TALK[id].gifts;
    expect(giftTag(S, id, g.like[0])).toBe('like');
    expect(giftTag(S, id, g.love[0])).toBe('like');
    expect(giftTag(S, id, g.hate[0])).toBe('');
    S.npc[id] = { ...(S.npc[id] || {}), met: true, aff: 0, seen: [], talkDay: 0, giftDay: 0 } as never;
    S.bag[g.love[0]] = 1; give(S, id, g.love[0]);
    expect(npc(S, id).know).toContain(g.love[0]);
    expect(giftTag(S, id, g.love[0])).toBe('love');
  });
});

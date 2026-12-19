import { describe, it, expect } from 'vitest';
import { newGame } from '../src/core/state';
import { TALK, giftTag, npc, give } from '../src/core/people';
import { GOODS } from '../src/data/goods';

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

describe('聊天透露最愛線索', () => {
  it('天天聊會陸續聽到線索，聽過的送禮面板標 hint，送過變 love', async () => {
    const { talk } = await import('../src/core/people');
    const S = newGame('a', 'player', 3), id = 'scar', g = TALK[id].gifts;
    S.npc[id] = { ...(S.npc[id] || {}), met: true, aff: 0, seen: [...TALK[id].choices.map((c) => c.id), ...TALK[id].events.map((e) => e.id)], talkDay: 0, giftDay: 0 } as never;
    let heard = 0;
    for (let d = 2; d < 120; d++) { S.day = d; const r = talk(S, id); if (r.kind === 'lines' && r.lines.some((l) => g.love.some((k) => l.t.includes(GOODS[k].name)))) heard++; }
    expect(heard).toBe(g.love.length);
    expect(npc(S, id).hint).toEqual(g.love);
    expect(giftTag(S, id, g.love[0])).toBe('hint');
    S.bag[g.love[0]] = 1; S.day = 200; give(S, id, g.love[0]);
    expect(giftTag(S, id, g.love[0])).toBe('love');
  });
});

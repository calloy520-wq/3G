import { describe, expect, it } from 'vitest';
import { canMatch, canWed, livePairs, matchUp, mateOf, propose } from '../src/core/bonds';
import { npc } from '../src/core/people';
import { coupleScene } from '../src/core/side';
import { migrate, newGame, SAVE_VERSION } from '../src/core/state';

/* 12-19 她定：預設沒有 CP、想湊合的玩家自己牽紅線；舊存檔那三對照舊 */
const set = (S: ReturnType<typeof newGame>, id: string, aff: number) => { const N = npc(S, id); N.met = true; N.aff = aff; };
describe('牽紅線', () => {
  it('新遊戲大家單身：可以單獨娶，沒有戀人劇情', () => {
    const S = newGame('a', 'player', 1); S.ring = 1; S.story.guards = 1;
    set(S, 'scar', 100); set(S, 'smith', 70);
    expect(livePairs(S)).toEqual([]); expect(mateOf(S, 'scar')).toBe(''); expect(coupleScene(S, 'smith')).toBeNull();
    const c = canWed(S, 'scar'); expect(c.couple).toBe(false); expect(c.ok).toBe(true);
    const r = propose(S, 'scar')!; expect(r.lines.some((l) => l.title === '成親')).toBe(true); expect(r.lines.some((l) => l.title === '雙喜臨門')).toBe(false); expect(npc(S, 'scar').married).toBe(true); expect(npc(S, 'smith').married).toBeFalsy();
    expect(canMatch(S, 'smith').show).toBe(false);   /* 一位已經成親就不能再牽 */
  });
  it('兩人好感 40 才能牽；牽了變一對、要一起娶、戀人劇情回來', () => {
    const S = newGame('a', 'player', 1);
    set(S, 'casino', 60); expect(canMatch(S, 'casino')).toMatchObject({ show: true, ok: false });
    set(S, 'ranch', 30); expect(canMatch(S, 'casino').ok).toBe(false); expect(matchUp(S, 'casino')).toBeNull();
    set(S, 'ranch', 40); expect(canMatch(S, 'ranch').ok).toBe(true);
    const L = matchUp(S, 'ranch')!; expect(L.length).toBe(3); expect(L[0].title).toContain('牽紅線');
    expect(mateOf(S, 'casino')).toBe('ranch'); expect(livePairs(S).length).toBe(1); expect(canMatch(S, 'casino').show).toBe(false);
    expect(canWed(S, 'casino').couple).toBe(true); expect(coupleScene(S, 'casino')?.title).toContain('另一半');
  });
  it('舊存檔原本的每一對都照舊；新開的檔不會被補', () => {
    const S = newGame('a', 'player', 1) as unknown as Record<string, unknown>; S.v = 6;
    const N = migrate(JSON.parse(JSON.stringify(S)));
    expect(N.v).toBe(SAVE_VERSION); expect(livePairs(N).length).toBe(3); expect(N.story['cp_doctor+cuiwei']).toBeTruthy();
    expect(livePairs(migrate(JSON.parse(JSON.stringify(newGame('b', 'player', 1)))))).toEqual([]);
  });
});

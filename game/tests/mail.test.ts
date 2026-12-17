import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { claimMail, unread } from '../src/core/mail';

describe('信箱', () => {
  it('舊存檔讀進來補發一次 5 貫補償信，領一次；新遊戲不會收到', () => {
    const old = JSON.parse(JSON.stringify(newGame('a', 'player', 1))); delete old.mail; delete old.mailSent;
    const S = migrate(old); expect(S.mail!.length).toBe(1); expect(unread(S)).toBe(1);
    const m0 = S.money; expect(claimMail(S, 'comp1217')).toContain('10'); expect(S.money).toBe(m0 + 10000);
    expect(claimMail(S, 'comp1217')).toBe(''); expect(S.money).toBe(m0 + 10000); expect(unread(S)).toBe(0);
    const again = migrate(JSON.parse(JSON.stringify(S))); expect(again.mail!.length).toBe(1);
    const N = newGame('b', 'player', 2); expect(N.mail).toEqual([]); expect(migrate(JSON.parse(JSON.stringify(N))).mail).toEqual([]);
  });
});

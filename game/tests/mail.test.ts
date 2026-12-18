import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { claimMail, deleteDoneMail, deleteMail, unread } from '../src/core/mail';

describe('信箱', () => {
  it('舊存檔讀進來補發一次補償信，領一次；新遊戲不會收到補償信', () => {
    const old = JSON.parse(JSON.stringify(newGame('a', 'player', 1))); delete old.mail; delete old.mailSent;
    const S = migrate(old); expect(S.mail!.map((m) => m.id)).toEqual(['comp1217', 'gift1218', 'legend1218']); expect(unread(S)).toBe(3);
    const m0 = S.money; expect(claimMail(S, 'comp1217')).toContain('10'); expect(S.money).toBe(m0 + 10000);
    expect(claimMail(S, 'comp1217')).toBe(''); expect(S.money).toBe(m0 + 10000); expect(unread(S)).toBe(2);
    const again = migrate(JSON.parse(JSON.stringify(S))); expect(again.mail!.length).toBe(3);
    const N = newGame('b', 'player', 2); expect(N.mail!.map((m) => m.id)).toEqual(['gift1218', 'legend1218']); expect(migrate(JSON.parse(JSON.stringify(N))).mail!.length).toBe(2);
  });
  it('12-18 建材禮物：新舊存檔都收到一次，木料 300、石料 100，領過不再發', () => {
    const N = newGame('b', 'player', 2); const w = N.bag.wood || 0, s = N.bag.stone || 0;
    expect(claimMail(N, 'gift1218')).toContain('300'); expect(N.bag.wood).toBe(w + 300); expect(N.bag.stone).toBe(s + 100);
    expect(claimMail(N, 'gift1218')).toBe(''); expect(N.bag.wood).toBe(w + 300);
    const again = migrate(JSON.parse(JSON.stringify(N))); expect(again.mail!.filter((m) => m.id === 'gift1218').length).toBe(1); expect((again.mail![0] as { all?: boolean }).all).toBeUndefined();
    const mid = JSON.parse(JSON.stringify(newGame('c', 'player', 3))); mid.mail = []; mid.mailSent = ['comp1217'];   /* 已領過賠禮的舊存檔 */
    expect(migrate(mid).mail!.map((m) => m.id)).toEqual(['gift1218', 'legend1218']);
  });
  it('12-18 領完的信可以刪；沒領的不能刪；刪了系統信不會再寄', () => {
    const old = JSON.parse(JSON.stringify(newGame('a', 'player', 1))); delete old.mail; delete old.mailSent;
    const S = migrate(old);
    expect(deleteMail(S, 'comp1217')).toBe(false); expect(S.mail!.length).toBe(3);   /* 還沒領 */
    claimMail(S, 'comp1217'); expect(deleteMail(S, 'comp1217')).toBe(true); expect(S.mail!.map((m) => m.id)).toEqual(['gift1218', 'legend1218']);
    S.mail!.push({ id: 'x', day: 1, title: '沒附件', body: '' });
    expect(deleteDoneMail(S)).toBe(2); expect(S.mail!.map((m) => m.id)).toEqual(['gift1218']);
    claimMail(S, 'gift1218'); expect(deleteDoneMail(S)).toBe(1); expect(S.mail!.length).toBe(0);
    expect(migrate(JSON.parse(JSON.stringify(S))).mail!.length).toBe(0);
  });
});

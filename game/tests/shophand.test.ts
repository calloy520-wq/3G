/* 12-19 店鋪夥計拿掉：舊存檔請過夥計的，讀檔時退費、原料櫃退回（寄信領），而且只退一次 */
import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { buyLot } from '../src/core/business';
import { claimMail } from '../src/core/mail';

describe('夥計退款', () => {
  it('夥計費＋研發費全退、原料櫃退回背簍', () => {
    const S = newGame('測試', 'player', 1); S.debt = 0; S.money = 100000; buyLot(S, 'lotD');
    S.shops.lotD.hand = { lv: 2, menu: ['h_greens'], pantry: { cabbage: 40 } };   /* 請夥計 2000＋產量 6000＋清炒青菜 120×4=480 */
    const T = migrate(JSON.parse(JSON.stringify(S)));
    expect(T.shops.lotD.hand).toBeUndefined();
    const m = T.mail!.find((x) => x.id === 'hand1219_lotD')!;
    expect(m.money).toBe(8480); expect(m.items).toEqual({ cabbage: 40 });
    const money = T.money; claimMail(T, m.id);
    expect(T.money).toBe(money + 8480); expect(T.bag.cabbage).toBe(40);
    const U = migrate(JSON.parse(JSON.stringify(T)));
    expect(U.mail!.filter((x) => x.id === 'hand1219_lotD').length).toBe(1);
  });
  it('沒請夥計的店不寄信', () => {
    const S = newGame('測試', 'player', 1); S.debt = 0; S.money = 100000; buyLot(S, 'lotD');
    const T = migrate(JSON.parse(JSON.stringify(S)));
    expect((T.mail || []).some((x) => x.id.startsWith('hand1219'))).toBe(false);
  });
});

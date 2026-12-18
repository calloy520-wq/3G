import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { npc } from '../src/core/people';
import { isMgr, mgrShop, setMgr } from '../src/core/business';
import { isCrew } from '../src/core/bonds';

/* 掌櫃可以隨時換：調去別間、換回下田 */
describe('掌櫃調動', () => {
  it('在別間顧店的人可以直接調過來，原本那間變沒人顧；拿掉後回農場幫忙', () => {
    const S = newGame('小禾', 'look_b');
    for (const id of ['smith', 'ranch']) { npc(S, id).joined = true; npc(S, id).aff = 80; }
    S.shops.lotA = { type: 'tea', price: 'fair', stock: {}, mgr: '', opened: 1, last: null };
    S.shops.lotB = { type: 'snack', price: 'fair', stock: {}, mgr: '', opened: 1, last: null };
    expect(setMgr(S, 'lotA', 'smith')).toBe(true);
    expect(isCrew(S, 'smith')).toBe(false);
    expect(setMgr(S, 'lotB', 'smith')).toBe(true);
    expect(S.shops.lotA.mgr).toBe('');
    expect(mgrShop(S, 'smith')).toBe('lotB');
    setMgr(S, 'lotB', '');
    expect(isMgr(S, 'smith')).toBe(false);
    expect(isCrew(S, 'smith')).toBe(true);
  });
});

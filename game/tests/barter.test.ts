import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { BARTER_TIMES, barterLeft, barterOffers, doBarter } from '../src/core/barter';
import { GOODS } from '../src/data/goods';
import { itemName } from '../src/data/items';

describe('以物易物', () => {
  it('每天三張單、同一天一樣、隔天會變、東西都存在', () => {
    const S = newGame('測試', 'a' as never, 1);
    const seen = new Set<string>();
    for (let d = 1; d <= 120; d++) {
      S.day = d;
      const o = barterOffers(S);
      expect(o).toHaveLength(3);
      expect(barterOffers(S)).toEqual(o);
      for (const b of o) { expect(GOODS[b.give]).toBeTruthy(); expect(itemName(b.get)).not.toBe(b.get); expect(b.n).toBeGreaterThan(0); }
      seen.add(JSON.stringify(o));
    }
    expect(seen.size).toBeGreaterThan(100);
  });
  it('換的時候扣東西、給東西，一天最多 3 次，留著的不拿', () => {
    const S = newGame('測試', 'a' as never, 1);
    const o = barterOffers(S)[0];
    expect(doBarter(S, 0)).toMatch(/不夠/);
    S.bag[o.give] = o.n * 5; S.keep[o.give] = o.n * 2;
    for (let i = 0; i < BARTER_TIMES; i++) expect(doBarter(S, 0)).toBeNull();
    expect(S.bag[o.give]).toBe(o.n * 2);
    expect(S.bag[o.get]).toBe(o.m * BARTER_TIMES + (o.get.startsWith('seed_cabbage') ? 9 : 0));
    expect(barterLeft(S, 0)).toBe(0);
    expect(doBarter(S, 0)).toMatch(/換完/);
    S.day++; expect(barterLeft(S, 0)).toBe(BARTER_TIMES);
  });
  it('舊存檔沒有 barter 欄位也能讀', () => {
    const S = JSON.parse(JSON.stringify(newGame('舊', 'a' as never, 2)));
    delete S.barter; const M = migrate(S);
    expect(barterLeft(M, 1)).toBe(BARTER_TIMES);
  });
});

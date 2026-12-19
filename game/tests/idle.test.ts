import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { nextDay } from '../src/core/day';
import { buyAnimal } from '../src/core/animals';
import { buyLot, setType } from '../src/core/business';
import { buildFacility, collectTake, shipPut, shipTake, siloPut } from '../src/core/idle';
import { sellPrice } from '../src/core/shop';

const G = () => { const S = newGame('a', 'player', 7); S.money = 200000; S.debt = 0; S.day = 20; return S; };

describe('後期放置', () => {
  it('出貨箱：放進去隔天早上照收購價換錢，取回會回背簍', () => {
    const S = G(); S.bag.radish = 5; S.bag.egg = 2;
    expect(shipPut(S, 'radish', 3)).toBe(3); expect(S.bag.radish).toBe(2);
    shipPut(S, 'egg', 2); expect(shipTake(S, 'egg')).toBe(2); expect(S.bag.egg).toBe(2);
    const want = sellPrice(S, 'radish') * 3, m0 = S.money;
    nextDay(S, false);
    expect(S.money - m0).toBeGreaterThanOrEqual(want); expect(S.ship).toEqual({});
  });
  it('掌櫃只搬標了「給掌櫃賣」的貨，扣掉留著的數量', () => {
    const S = G(); buyLot(S, 'lotA'); setType(S, 'lotA', 'snack');
    S.npc.seed = { ...(S.npc.seed || {}), met: true, aff: 100, joined: true } as never; S.shops.lotA.mgr = 'seed';
    S.bag.h_greens = 10; S.bag.h_fegg = 10; S.forSale.h_greens = 1; S.keep.h_greens = 4;
    nextDay(S, false);
    expect(S.bag.h_fegg).toBe(10);            /* 沒標的不動 */
    expect(S.bag.h_greens).toBe(4);              /* 留 4 */
    expect(S.stats.shopIncome || 0).toBeGreaterThan(0);
  });
  it('飼料槽要先蓋；蓋好後每晚從草料倉餵，收集箱自動收產物和蛋', () => {
    const S = G(); buyAnimal(S, 'cow'); buyAnimal(S, 'chicken'); S.bag.wood = 100; S.bag.stone = 100; S.bag.grass = 20;
    expect(siloPut(S, 5)).toBe(5);
    expect(buildFacility(S, 'feeder')).toBeNull(); expect(buildFacility(S, 'collector')).toBeNull();
    expect(buildFacility(S, 'feeder')).toBe('已經蓋好了');
    nextDay(S, false);                          /* 晚上自動餵 → 早上出產物 → 收集箱收走 */
    expect(S.silo).toBe(3);
    expect(S.animals.every((a) => !a.ready)).toBe(true);
    expect((S.collect.milk || 0) + (S.collect.egg || 0)).toBeGreaterThan(0);
    const n = collectTake(S); expect(n).toBeGreaterThan(0); expect(S.collect).toEqual({});
  });
  it('沒蓋的不會自動餵；舊存檔補上新欄位', () => {
    const S = G(); buyAnimal(S, 'cow'); S.silo = 10;
    nextDay(S, false); expect(S.silo).toBe(10);
    const old = JSON.parse(JSON.stringify(G())); delete old.ship; delete old.forSale; delete old.builds; delete old.silo; delete old.collect;
    const M = migrate(old); expect(M.ship).toEqual({}); expect(M.silo).toBe(0); expect(M.builds).toEqual({});
  });
});

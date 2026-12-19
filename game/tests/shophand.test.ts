/* 12-19 她：店鋪請夥計用原料櫃自動做貨、店內研發菜單和產量；雞舍分欄加大 */
import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { buyLot, shopCap } from '../src/core/business';
import { HAND_LV, fillPantry, handMorning, hireHand, learnMenu, menuFor, putPantry, takePantry, toggleMenu, upHand } from '../src/core/shophand';
import { buyAnimal, kindCap, kindCount, homeCount, nestMax, releaseDuck } from '../src/core/animals';
import { buildFacility } from '../src/core/idle';
import { nextDay } from '../src/core/day';

const shop = () => { const S = newGame('測試', 'player', 1); S.debt = 0; S.money = 1_000_000; buyLot(S, 'lotD'); return S; };
const id = 'lotD';

describe('店鋪夥計', () => {
  it('請夥計、研發菜單、原料櫃只動放進去的東西', () => {
    const S = shop(), sh = S.shops[id];
    expect(menuFor(S, sh)).toContain('h_greens');
    expect(learnMenu(S, id, 'h_greens')).toMatch(/夥計/);
    expect(hireHand(S, id)).toBeNull();
    expect(learnMenu(S, id, 'h_greens')).toBeNull();
    expect(learnMenu(S, id, 'm_popcorn')).toMatch(/不賣/);   /* 現代料理要先在研究台學會 */
    S.bag.cabbage = 30;
    expect(putPantry(S, id, 'cabbage', 6)).toBe(6);
    expect(S.bag.cabbage).toBe(24);
    const n = handMorning(S);
    expect(n[0]).toContain('清炒青菜 3');
    expect(sh.stock.h_greens).toBe(3);
    expect(S.bag.cabbage).toBe(24);   /* 背簍沒被動 */
    expect(sh.hand!.pantry.cabbage).toBeUndefined();
    expect(handMorning(S)[0]).toContain('補原料');
  });
  it('產量上限、輪流做、暫停、架子滿就停', () => {
    const S = shop(), sh = S.shops[id];
    hireHand(S, id); learnMenu(S, id, 'h_greens'); learnMenu(S, id, 'h_fegg');
    S.bag.cabbage = 100; S.bag.egg = 100;
    putPantry(S, id, 'cabbage', 100); putPantry(S, id, 'egg', 100);
    handMorning(S);
    expect(sh.stock.h_greens).toBe(5); expect(sh.stock.h_fegg).toBe(5);   /* 一天 10 份，兩樣輪流 */
    expect(upHand(S, id)).toBeNull(); toggleMenu(S, id, 'h_fegg');
    handMorning(S);
    expect(sh.stock.h_greens).toBe(5 + 20); expect(sh.stock.h_fegg).toBe(5);
    sh.stock = { h_fegg: shopCap(id, sh) - 2 }; toggleMenu(S, id, 'h_fegg');
    handMorning(S);
    expect(Object.values(sh.stock).reduce((a, b) => a + b, 0)).toBe(shopCap(id, sh));
  });
  it('原料櫃每種 999、只收菜單要用的，取回會回背簍', () => {
    const S = shop();
    hireHand(S, id); learnMenu(S, id, 'h_greens');
    S.bag.cabbage = 9999; S.bag.egg = 5;
    expect(putPantry(S, id, 'egg', 5)).toBe(0);
    expect(putPantry(S, id, 'cabbage', 9999)).toBe(999);
    expect(takePantry(S, id, 'cabbage', 5)).toBe(5);
    expect(S.bag.cabbage).toBe(9999 - 999 + 5);
  });
  it('研發產量到最高；早上換日會跑夥計', () => {
    const S = shop();
    hireHand(S, id); for (let i = 1; i < HAND_LV.length - 1; i++) expect(upHand(S, id)).toBeNull();
    expect(upHand(S, id)).toMatch(/最高/);
    learnMenu(S, id, 'h_greens'); S.bag.cabbage = 4; putPantry(S, id, 'cabbage', 4);
    nextDay(S, false);
    expect(S.shops[id].hand!.pantry.cabbage).toBeUndefined();
  });
  it('一鍵放原料：只放菜單要的、扣掉留著的', () => {
    const S = shop(); hireHand(S, id); learnMenu(S, id, 'h_eggrice');
    S.bag.egg = 10; S.bag.rice = 5; S.bag.cabbage = 7; S.keep.egg = 2;
    expect(fillPantry(S, id)).toBe(13);
    expect(S.bag.egg).toBe(2); expect(S.bag.rice).toBeUndefined(); expect(S.bag.cabbage).toBe(7);
  });
  it('舊店沒有夥計照常', () => { const S = shop(); expect(handMorning(S)).toEqual([]); });
});

describe('雞舍分欄', () => {
  it('雞、鴨各自 8／12／16，雞窩跟著變大', () => {
    const S = newGame('測試', 'player', 1); S.money = 10_000_000; Object.assign(S.bag, { wood: 999, stone: 999, ore_iron: 9 });
    for (let i = 0; i < 12; i++) { buyAnimal(S, 'chicken'); buyAnimal(S, 'duck'); }
    expect(kindCount(S, 'chicken')).toBe(8); expect(kindCount(S, 'duck')).toBe(8); expect(homeCount(S, 'coop')).toBe(16);
    expect(buyAnimal(S, 'duck')).toMatch(/鴨欄最多 8/);
    buildFacility(S, 'coop2'); buildFacility(S, 'coop3');
    expect(kindCap(S, 'goose')).toBe(16); expect(nestMax(S)).toBe(36);
    S.bag.duck_fat = 20; releaseDuck(S);
    expect(kindCount(S, 'duck')).toBe(16); expect(S.bag.duck_fat).toBe(12);
  });
});

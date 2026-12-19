/* 12-19 整體經濟平衡：加工不倒賠、每樣賣得掉的東西都有店收、布料好做、農耕熟手多收、鋪面放得下 */
import { describe, expect, it } from 'vitest';
import { GOODS } from '../src/data/goods';
import { HANDCRAFTS, HOME_DISHES, MAT_CRAFTS, RECIPES } from '../src/data/recipes';
import { catOf } from '../src/data/cats';
import { SHOP_TYPES, type ShopType } from '../src/data/town';
import { clearMisfit, shopCap, shopTakes, shopsMorning } from '../src/core/business';
import { newGame } from '../src/core/state';
import { farmSure } from '../src/core/farm';

const cost = (need: Record<string, number>) => Object.keys(need).reduce((a, k) => a + GOODS[k].sell * need[k], 0);
describe('12-19 整體平衡', () => {
  it('料理、手工的賣價至少是材料的 1.3 倍，而且背簍價和配方價一致', () => {
    for (const [k, d] of Object.entries(HOME_DISHES)) { expect(GOODS['h_' + k].sell, k).toBe(d.sell); expect(d.sell, d.name).toBeGreaterThanOrEqual(cost(d.need) * 1.3 - 0.01); }
    for (const [k, d] of Object.entries(HANDCRAFTS)) { expect(GOODS['k_' + k].sell, k).toBe(d.sell); expect(d.sell, d.name).toBeGreaterThanOrEqual(cost(d.need) * 1.3 - 0.01); }
    for (const d of Object.values(RECIPES)) expect(d.sell * d.out, d.name).toBeGreaterThanOrEqual(cost(d.need) * 1.3);
  });
  it('織布、磨麵粉不會倒賠', () => {
    for (const d of Object.values(MAT_CRAFTS)) expect(GOODS[d.out].sell, d.name).toBeGreaterThanOrEqual(cost(d.need));
    expect(MAT_CRAFTS.cloth_cotton.need).toEqual({ cotton: 2 }); expect(MAT_CRAFTS.cloth_wool.need).toEqual({ wool: 1 });
  });
  it('分類正本：材料以外每樣東西剛好歸一種店，材料沒有店收（她 12-19：該賣什麼就只能賣什麼）', () => {
    const types = Object.keys(SHOP_TYPES) as ShopType[];
    for (const k of Object.keys(GOODS)) expect(types.filter((t) => shopTakes(t, k)).length, k + ' ' + catOf(k)).toBe(catOf(k) === 'mat' ? 0 : 1);
    expect(shopTakes('snack', 'pepper')).toBe(true); expect(shopTakes('snack', 'soy')).toBe(true);
    expect(shopTakes('tea', 'h_soymilk')).toBe(true); expect(shopTakes('snack', 'h_soymilk')).toBe(false);
    expect([catOf('honey'), catOf('mushroom'), catOf('flour'), catOf('silk'), catOf('pear'), catOf('h_htea'), catOf('coral'), catOf('flower')]).toEqual(['food', 'food', 'food', 'cloth', 'fruit', 'drink', 'treasure', 'mat']);
  });
  it('鋪面放得下 100×大小；農耕 4 級多收 1、8 級多收 2', () => {
    expect(shopCap('lotB')).toBe(80); expect(shopCap('lotD')).toBe(180);
    expect([1, 3, 4, 7, 8, 10].map(farmSure)).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it('架上不該在這家店賣的東西會退回背簍，不會被賣掉', () => {
    const S = newGame('測試', 'player');
    S.shops.lotA = { type: 'cloth', price: 'fair', stock: { bamboo: 5, h_greens: 3, silk: 2 }, mgr: '', opened: 1, last: null };
    const notes = shopsMorning(S, () => 0.5);
    expect(S.bag.bamboo).toBe(5); expect(S.bag.h_greens).toBe(3); expect(S.shops.lotA.stock.bamboo).toBeUndefined();
    expect(notes.join('')).toContain('退回背簍');
    expect(clearMisfit(S, 'lotA')).toBe(0);
  });
});

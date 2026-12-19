import { describe, expect, it } from 'vitest';
import { catOf } from '../src/data/cats';
import { shopTakes } from '../src/core/business';
import { GOODS } from '../src/data/goods';
import { SHOP_TYPES, type ShopType } from '../src/data/town';
import { BUYERS } from '../src/core/shop';

/* 她 12-18：「布莊怎麼都可以賣？」→ 各店只收對應的貨 */
describe('自己開的店只收對應的貨', () => {
  it('布莊只收布料衣物', () => {
    for (const k of ['wool', 'cotton', 'silk', 'cloth', 'm_sweater', 'k_hanky', 'k_quilt']) expect(shopTakes('cloth', k), k).toBe(true);
    for (const k of ['egg', 'milk', 'meat_pork', 'flour', 'k_jade', 'k_bowl', 'k_candle', 'fish_carp', 'h_takoyaki']) expect(shopTakes('cloth', k), k).toBe(false);
  });
  it('珍寶閣不收布料、麵粉、吃的', () => {
    for (const k of ['k_jade', 'k_hairpin', 'k_teapot', 'coral', 'ore_copper', 'k_chime']) expect(shopTakes('curio', k), k).toBe(true);
    for (const k of ['wool', 'cloth', 'k_quilt', 'flour', 'egg', 'cabbage']) expect(shopTakes('curio', k), k).toBe(false);
  });
  it('料理和材料分開（12-19 她選）：小吃攤只賣料理、茶鋪只賣飲品，生食材自己的店都不收', () => {
    const types = Object.keys(SHOP_TYPES) as ShopType[];
    for (const k of ['m_milktea', 'h_htea', 'h_springtea', 'h_mulled', 'wine_red']) expect(shopTakes('tea', k), k).toBe(true);
    for (const k of ['h_greens', 'h_fegg', 'm_popcorn']) expect(shopTakes('snack', k), k).toBe(true);
    for (const k of ['egg', 'meat_pork', 'cabbage', 'flour', 'truffle', 'chestnut', 'salt', 'pepper', 'tea', 'honey', 'milk', 'spring_water', 'pear', 'bamboo', 'wood']) expect(types.some((t) => shopTakes(t, k)), k).toBe(false);
    expect(shopTakes('snack', 'h_htea')).toBe(false); expect(shopTakes('curio', 'dragon_scale')).toBe(true);
  });
  it('手工藝品、布料都有自己的店收，蠶絲有地方放', () => {
    const types = Object.keys(SHOP_TYPES) as ShopType[];
    for (const k of Object.keys(GOODS)) if (['craft', 'cloth'].includes(catOf(k))) expect(types.some((t) => shopTakes(t, k)), k).toBe(true);
    expect(shopTakes('cloth', 'silk')).toBe(true);
  });
  it('成品和山野收穫都還有地方賣', () => {
    const types = Object.keys(SHOP_TYPES) as ShopType[];
    for (const k of Object.keys(GOODS)) if (['fish', 'ore', 'bug', 'herb', 'dish', 'drink'].includes(catOf(k))) expect(types.some((t) => shopTakes(t, k)), k).toBe(true);
    expect(BUYERS.ranch).toContain('craft');
  });
});

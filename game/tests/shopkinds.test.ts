import { describe, expect, it } from 'vitest';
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
  it('茶鋪只賣茶飲、酒和泡茶的材料；食材歸小吃攤（12-19 她定）', () => {
    for (const k of ['m_milktea', 'h_htea', 'h_springtea', 'h_mulled', 'wine_red', 'tea', 'honey', 'milk', 'spring_water', 'flower']) expect(shopTakes('tea', k), k).toBe(true);
    for (const k of ['egg', 'meat_pork', 'cabbage', 'flour', 'truffle', 'chestnut', 'salt', 'h_greens', 'wool', 'cotton', 'k_jade', 'bamboo', 'wood']) expect(shopTakes('tea', k), k).toBe(false);
    for (const k of ['egg', 'meat_pork', 'cabbage', 'flour', 'truffle', 'chestnut', 'salt', 'pepper', 'h_greens']) expect(shopTakes('snack', k), k).toBe(true);
    for (const k of ['wool', 'cotton', 'tea', 'milk', 'bamboo', 'h_htea', 'h_mulled']) expect(shopTakes('snack', k), k).toBe(false);
    expect(shopTakes('curio', 'dragon_scale')).toBe(true);
  });
  it('每樣手工品都至少有一家自己的店收，蠶絲有地方放', () => {
    const types = Object.keys(SHOP_TYPES) as ShopType[];
    for (const k of Object.keys(GOODS)) if (GOODS[k].kind === 'craft') expect(types.some((t) => shopTakes(t, k)), k).toBe(true);
    expect(shopTakes('cloth', 'silk')).toBe(true);
  });
  it('原本能在自己店賣的種類都還有地方賣（除了被移走的布莊雜貨，茶鋪或珍寶閣接手）', () => {
    const types = Object.keys(SHOP_TYPES) as ShopType[];
    for (const k of Object.keys(GOODS)) if (['crop', 'animal', 'fish', 'ore', 'bug', 'herb', 'craft', 'dish', 'drink'].includes(GOODS[k].kind)) expect(types.some((t) => shopTakes(t, k)), k).toBe(true);
    expect(BUYERS.ranch).toContain('craft');
  });
});

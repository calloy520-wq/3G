/* 12-19 她：「主角能蓋的都要可以升級擴充」＋「店鋪也要能擴充：庫存上限＋賣快一點點」 */
import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from '../src/core/state';
import { nextDay } from '../src/core/day';
import { buildFacility, leafMax, leafPut, siloMax, siloPut } from '../src/core/idle';
import { fruitMax, kegCap, orch, plantTree } from '../src/core/orchard';
import { extendShop, extRate, shopCap, stockItem } from '../src/core/business';
import { TREE_SPOTS } from '../src/data/orchard';
import { LOTS } from '../src/data/town';
import { idx } from '../src/world/farmMap';

const rich = (S: GameState) => { S.money = 10_000_000; Object.assign(S.bag, { wood: 9999, stone: 9999, ore_iron: 99, grass: 999, mulberry_leaf: 999 }); };
const fresh = () => { const S = newGame('測試', 'player', 1); rich(S); return S; };

describe('農場設施再升級', () => {
  it('酒窖 6→12→20 桶，要照順序', () => {
    const S = fresh(); buildFacility(S, 'orchard');
    expect(buildFacility(S, 'cellar3')).toMatch(/先蓋好/);
    buildFacility(S, 'cellar2'); expect(buildFacility(S, 'cellar3')).toBeNull();
    expect(kegCap(S)).toBe(20); expect(orch(S).kegs.length).toBe(20);
  });
  it('草料倉 200/100 → 400/200', () => {
    const S = fresh();
    expect(buildFacility(S, 'feeder2')).toMatch(/先蓋好/);
    buildFacility(S, 'feeder'); expect(siloPut(S, 999)).toBe(200); expect(leafPut(S, 999)).toBe(100);
    buildFacility(S, 'feeder2'); expect(siloMax(S)).toBe(400); expect(leafMax(S)).toBe(200);
    expect(siloPut(S, 999)).toBe(200); expect(S.silo).toBe(400);
  });
  it('溫室加蓋：果樹最多掛 5 顆；收集箱加果園：早上果子收進箱子', () => {
    const S = fresh(); buildFacility(S, 'orchard'); buildFacility(S, 'greenhouse');
    expect(fruitMax(S)).toBe(3); buildFacility(S, 'greenhouse2'); expect(fruitMax(S)).toBe(5);
    const k = idx(TREE_SPOTS[0][0], TREE_SPOTS[0][1]); S.bag.sap_peach = 1; expect(plantTree(S, k, 'peach')).toBeNull();
    for (let i = 0; i < 20; i++) nextDay(S, false);
    expect(orch(S).t[k].fruit).toBe(5);
    buildFacility(S, 'collector'); expect(buildFacility(S, 'collector2')).toBeNull();
    nextDay(S, false);
    expect(orch(S).t[k].fruit).toBe(0); expect(S.collect.peach).toBeGreaterThanOrEqual(5);
  });
});

describe('鋪面擴建', () => {
  it('放貨 ×1.5 → ×2、客人 +10% → +20%，最多兩次；舊店沒 ext 照舊', () => {
    const S = fresh(); const id = Object.keys(LOTS)[0];
    S.shops[id] = { type: 'snack', price: 'fair', stock: {}, mgr: '', opened: 1, last: null };
    const base = shopCap(id, S.shops[id]); expect(base).toBe(Math.round(100 * LOTS[id].size)); expect(extRate(S.shops[id])).toBe(1);
    expect(extendShop(S, id)).toBeNull(); expect(shopCap(id, S.shops[id])).toBe(Math.round(base * 1.5)); expect(extRate(S.shops[id])).toBeCloseTo(1.1);
    expect(extendShop(S, id)).toBeNull(); expect(shopCap(id, S.shops[id])).toBe(base * 2); expect(extRate(S.shops[id])).toBeCloseTo(1.2);
    expect(extendShop(S, id)).toMatch(/最大/);
    S.bag.cabbage = 9999; expect(stockItem(S, id, 'cabbage', 9999)).toBe(base * 2);
  });
  it('材料不夠不能擴建、不扣東西', () => {
    const S = newGame('測試', 'player', 1); const id = Object.keys(LOTS)[0];
    S.shops[id] = { type: 'snack', price: 'fair', stock: {}, mgr: '', opened: 1, last: null }; S.money = 999999;
    expect(extendShop(S, id)).toMatch(/不夠/); expect(S.shops[id].ext).toBeUndefined(); expect(S.money).toBe(999999);
  });
});

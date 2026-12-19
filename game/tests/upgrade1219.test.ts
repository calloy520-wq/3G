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
  it('草料倉 600/100 → 1500/200（12-19 加大）', () => {
    const S = fresh(); S.bag.grass = 3000;
    expect(buildFacility(S, 'feeder2')).toMatch(/先蓋好/);
    buildFacility(S, 'feeder'); expect(siloPut(S, 999)).toBe(600); expect(leafPut(S, 999)).toBe(100);
    buildFacility(S, 'feeder2'); expect(siloMax(S)).toBe(1500); expect(leafMax(S)).toBe(200);
    expect(siloPut(S, 999)).toBe(900); expect(S.silo).toBe(1500);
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
    S.bag.h_greens = 9999; expect(stockItem(S, id, 'h_greens', 9999)).toBe(base * 2);
  });
  it('材料不夠不能擴建、不扣東西', () => {
    const S = newGame('測試', 'player', 1); const id = Object.keys(LOTS)[0];
    S.shops[id] = { type: 'snack', price: 'fair', stock: {}, mgr: '', opened: 1, last: null }; S.money = 999999;
    expect(extendShop(S, id)).toMatch(/不夠/); expect(S.shops[id].ext).toBeUndefined(); expect(S.money).toBe(999999);
  });
});

/* 12-19 她：農場上的房子升級要有佔地變化 */
import { buildFarm, cellarRect, greenRect, silkRect, reservedLot, START } from '../src/world/farmMap';
import { SOLID } from '../src/world/types';
import { findPath } from '../src/world/path';
import { existsSync } from 'node:fs';
describe('蠶房、酒窖、溫室升級外觀變大', () => {
  const all = { silkroom: 1, silkroom2: 1, silkroom3: 1, orchard: 1, cellar2: 1, cellar3: 1, greenhouse: 1, greenhouse2: 1 } as Record<string, 1>;
  it('每一級的房子都在預留地裡、門口走得到、圖都在', () => {
    for (const [lv, B] of [[1, silkRect(1)], [2, silkRect(2)], [3, silkRect(3)], [1, cellarRect(1)], [2, cellarRect(2)], [3, cellarRect(3)], [1, greenRect(1)], [2, greenRect(2)]] as const)
      for (let y = B.y; y < B.y + B.h; y++) for (let x = B.x; x < B.x + B.w; x++) expect(reservedLot(x, y), lv + ' ' + x + ',' + y).toBe(true);
    for (const b of [{}, all, { silkroom: 1, silkroom2: 1, orchard: 1, cellar2: 1, greenhouse: 1 }] as Record<string, 1>[]) {
      const M = buildFarm(1, b), W = M.w;
      const walk = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < M.h && !SOLID.has(M.tiles[y * W + x]) && !M.bldAt[y * W + x];
      for (const B of M.buildings.filter((x) => ['silkroom', 'cellar', 'greenhouse'].includes(x.id))) {
        expect(findPath(W, M.h, walk, START.x, START.y, (u, v) => u === B.front.x && v === B.front.y), B.id + JSON.stringify(b)).toBeTruthy();
        expect(existsSync('../assets/' + B.img), B.img).toBe(true);
      }
    }
    const M = buildFarm(1, all);
    expect(M.buildings.find((b) => b.id === 'silkroom')).toMatchObject({ x: 17, y: 1, w: 5, h: 4, img: 'bld/silkroom3.webp' });
    expect(M.buildings.find((b) => b.id === 'cellar')).toMatchObject({ w: 5, img: 'bld/cellar3.webp' });
    expect(M.buildings.find((b) => b.id === 'greenhouse')).toMatchObject({ w: 5, img: 'bld/greenhouse2.webp' });
  });
});

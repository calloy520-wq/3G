import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { buildFacility } from '../src/core/idle';
import { nextDay } from '../src/core/day';
import { cook, eat } from '../src/core/craft';
import { brew, digTree, fertAll, fertTree, harvestTree, kegCap, offBoost, orch, treeTag, plantTree, seedSaplings, takeWine, treeAt, westBuy, westPrice, westSell } from '../src/core/orchard';
import { CELLAR, FRUITS, GREENHOUSE, ORCHARD_BRIDGES, TREE_SPOTS, WINES, westDay, WEST_AT, WEST_GOODS } from '../src/data/orchard';
import { GOODS } from '../src/data/goods';
import { HOME_DISHES, MAT_CRAFTS } from '../src/data/recipes';
import { makeMat } from '../src/core/workshop';
import { sellPrice } from '../src/core/shop';
import { buildFarm, idx } from '../src/world/farmMap';
import { buildVillage } from '../src/world/villageMap';
import { SOLID } from '../src/world/types';
import { findPath } from '../src/world/path';
import { orchardImg, ORCHARD_IMGS } from '../src/render/orchardArt';
import { itemIcon } from '../src/data/items';
import { existsSync } from 'node:fs';
import { readFileSync, readdirSync } from 'node:fs';

/* 12-18 她要：外國旅商賣酒、自己釀酒、新開的果園種水果（葡萄）、紅酒燉牛肉 */
const rich = () => { const S = newGame('a', 'player', 3); S.money = 999999; S.bag.wood = 500; S.bag.stone = 500; S.energy = 999; return S; };
describe('果園', () => {
  it('木匠鋪開墾果園：地圖多出 24 個果樹位和酒窖，每個都走得到', () => {
    const S = rich();
    expect(buildFacility(S, 'cellar2')).toBeTruthy();   /* 要先開墾果園 */
    expect(buildFacility(S, 'orchard')).toBeNull();
    const M = buildFarm(S.houseLv, S.builds), W = M.w;
    expect(TREE_SPOTS.every(([x, y]) => M.tiles[y * W + x] === 'X')).toBe(true);
    expect(M.buildings.some((b) => b.id === 'cellar')).toBe(true);
    const walk = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < M.h && !SOLID.has(M.tiles[y * W + x]) && !M.bldAt[y * W + x];
    for (const [x, y] of [...TREE_SPOTS, [CELLAR.front.x, CELLAR.front.y - 1]]) {
      const p = findPath(W, M.h, walk, 3, 5, (u, v) => Math.abs(u - x) + Math.abs(v - y) === 1);
      expect(p, x + ',' + y).toBeTruthy();
    }
    expect(walk(CELLAR.front.x, CELLAR.front.y)).toBe(true);
    const M0 = buildFarm(1, {}); expect(M0.tiles.includes('X')).toBe(false);   /* 沒開墾的舊存檔地圖不變 */
  });
  it('種葡萄：10 天長大，夏秋每天結一顆、最多 3 顆，點樹收；冬天兩天一顆；挖起來樹苗還回來', () => {
    const S = rich(); buildFacility(S, 'orchard');
    const k = idx(TREE_SPOTS[0][0], TREE_SPOTS[0][1]);
    expect(plantTree(S, k, 'grape')).toBeTruthy();   /* 沒樹苗 */
    S.bag.sap_grape = 2; S.day = 25;
    expect(plantTree(S, k, 'grape')).toBeNull(); expect(plantTree(S, k, 'grape')).toBeTruthy();
    expect(plantTree(S, idx(3, 5), 'grape')).toBeTruthy();   /* 不是果樹位 */
    for (let i = 0; i < 10; i++) nextDay(S, false);
    expect(S.day).toBe(35); const t = treeAt(S, k)!;
    expect(t.age).toBe(10); expect(t.fruit).toBe(1);
    nextDay(S, false); nextDay(S, false); nextDay(S, false); expect(t.fruit).toBe(3);
    expect(harvestTree(S, k)).toBe(3); expect(S.bag.grape).toBe(3);
    S.day = 90; for (let i = 0; i < 4; i++) nextDay(S, false);   /* 冬天 91～94：不當季兩天一顆 */
    expect(t.fruit).toBe(2); expect(harvestTree(S, k)).toBe(2); expect(orchardImg(t, S.day)).toBe('o_vine_bare');
    expect(digTree(S, k)).toBeNull(); expect(S.bag.sap_grape).toBe(2); expect(treeAt(S, k)).toBeUndefined();
  });
  it('不當季照常每天結的四種方法：果樹肥、溫室、蜂箱 4 格內、種田 9 級', () => {
    const S = rich(); buildFacility(S, 'orchard');
    const [x, y] = TREE_SPOTS[5], k = idx(x, y);
    S.bag.sap_apple = 1; plantTree(S, k, 'apple'); const t = treeAt(S, k)!; t.age = 10; S.day = 95;   /* 冬天，蘋果不當季 */
    const grow = (n: number) => { t.fruit = 0; let got = 0; for (let i = 0; i < n; i++) { nextDay(S, false); got += harvestTree(S, k); } return got; };
    expect(offBoost(S, t, k)).toBe(''); expect(grow(4)).toBe(2);
    /* 果樹肥：合成書草料 5 做一包，施了這一季每天結、每天多一顆，換季就沒了 */
    expect(MAT_CRAFTS.fert_tree.need).toEqual({ grass: 5 });
    S.bag.grass = 10; expect(makeMat(S, 'fert_tree', true)).toBe(2); expect(S.bag.fert_tree).toBe(2);
    expect(fertTree(S, k)).toBeNull(); expect(S.bag.fert_tree).toBe(1); expect(offBoost(S, t, k)).toBe('果樹肥');
    expect(fertTree(S, k)).toBeTruthy();   /* 已經施過，不浪費 */
    expect(grow(4)).toBe(8);   /* 12-19 加強：施肥的樹每天多結一顆 */
    S.day = 120; nextDay(S, false); expect(offBoost(S, t, k)).toBe('');   /* 春天 121：上一季的肥沒了 */
    S.day = 155; expect(fertAll(S)).toBe(1); expect(S.bag.fert_tree || 0).toBe(0);
    t.fed = undefined;
    /* 蜂箱擺在 4 格內 */
    S.decor.push({ m: 'farm', x: x + 4, y: y + 1, k: 'beehive', id: 'b1' }); expect(offBoost(S, t, k)).toBe('蜜蜂授粉');
    S.decor[S.decor.length - 1].x = x + 5; expect(offBoost(S, t, k)).toBe('');
    /* 種田 9 級 */
    S.skills.farm = 1e7; expect(offBoost(S, t, k)).toBe('種田 9 級'); S.skills.farm = 0;
    /* 溫室：要先開墾果園，蓋了整片都每天結，地圖多一棟 */
    expect(buildFacility(S, 'greenhouse')).toBeNull(); expect(offBoost(S, t, k)).toBe('溫室'); expect(grow(4)).toBe(4);
    const M = buildFarm(S.houseLv, S.builds); expect(M.buildings.some((b) => b.id === 'greenhouse')).toBe(true);
    expect(M.bldAt[GREENHOUSE.front.y * M.w + GREENHOUSE.front.x]).toBeFalsy();
    const S0 = rich(); expect(buildFacility(S0, 'greenhouse')).toBeTruthy();
    /* 樹腳下的小牌 */
    expect(treeTag(S, t, k)!.t).toBe('🏡溫室・每天'); delete S.builds.greenhouse; t.fed = undefined; expect(treeTag(S, t, k)!.t).toBe('不當季・兩天一顆');
    t.fruit = 1; expect(treeTag(S, t, k)).toBeNull();
    /* 當季有蜂箱：每天兩顆 */
    S.day = 61; S.decor[S.decor.findIndex((d) => d.k === 'beehive')].x = x + 1; t.fruit = 0;
    expect(treeTag(S, t, k)!.t).toBe('🐝當季・每天兩顆'); expect(grow(3)).toBe(6);
  });
  it('新橋從田區直通果園；種子鋪六種樹苗都賣（12-19 加柿子）', () => {
    const S = rich(); expect(seedSaplings(S)).toEqual([]); buildFacility(S, 'orchard');
    expect(seedSaplings(S).length).toBe(6);
    const M = buildFarm(S.houseLv, S.builds), W = M.w;
    const walk = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < M.h && !SOLID.has(M.tiles[y * W + x]) && !M.bldAt[y * W + x];
    for (const bx of ORCHARD_BRIDGES) for (let yy = 23; yy <= 30; yy++) expect(walk(bx, yy), bx + ',' + yy).toBe(true);
    S.decor.push({ m: 'farm', x: ORCHARD_BRIDGES[0], y: 25, k: 'bonsai' });
    const T = migrate(JSON.parse(JSON.stringify(S))); expect(T.decor.some((d) => d.x === ORCHARD_BRIDGES[0] && d.y === 25)).toBe(false); expect(T.decorBag.bonsai).toBe(1);
  });
  it('柑橘冬天結果、櫻桃春天', () => {
    expect(FRUITS.orange.seasons).toEqual([3]); expect(FRUITS.cherry.seasons).toEqual([0]);
  });
  it('開墾時擋路的擺設收回布置', () => {
    const S = rich(); S.decor.push({ m: 'farm', x: TREE_SPOTS[3][0], y: TREE_SPOTS[3][1], k: 'bonsai' }, { m: 'farm', x: 30, y: 33, k: 'bonsai' });
    buildFacility(S, 'orchard');
    expect(S.decor.length).toBe(1); expect(S.decorBag.bonsai).toBe(1);
  });
});
describe('酒窖', () => {
  it('6 桶，擴建 12 桶；葡萄 5 個釀 6 天變紅葡萄酒', () => {
    const S = rich(); buildFacility(S, 'orchard'); expect(kegCap(S)).toBe(6);
    S.bag.grape = 23;
    expect(brew(S, 'wine_red', 99)).toBe(4); expect(S.bag.grape).toBe(3);
    S.bag.rice = 40; expect(brew(S, 'wine_rice', 99)).toBe(2);   /* 只剩 2 個空桶 */
    expect(brew(S, 'wine_rice', 1)).toBe(0);
    for (let i = 0; i < 3; i++) nextDay(S, false);
    expect(takeWine(S)).toEqual({ wine_rice: 2 });
    for (let i = 0; i < 3; i++) nextDay(S, false);
    expect(takeWine(S)).toEqual({ wine_red: 4 });
    buildFacility(S, 'cellar2'); expect(kegCap(S)).toBe(12); expect(orch(S).kegs.length).toBe(12);
  });
  it('每種酒都比材料值錢、能喝', () => {
    for (const [w, W] of Object.entries(WINES)) { expect(GOODS[w].sell, w).toBeGreaterThan(GOODS[W.from].sell * W.n); expect(GOODS[w].kind).toBe('drink'); }
    const S = rich(); S.energy = 10; S.bag.wine_red = 1; expect(eat(S, 'wine_red')).toBeTruthy();
  });
});
describe('西域旅商與新菜', () => {
  it('每 5 天來、待兩天（第 8 天起），站在廣場空地上', () => {
    const days = Array.from({ length: 30 }, (_, i) => i + 1).filter(westDay);
    expect(days).toEqual([8, 9, 13, 14, 18, 19, 23, 24, 28, 29]);
    const V = buildVillage(); for (const dx of [0, 1]) { const k = WEST_AT.y * V.w + WEST_AT.x + dx; expect(V.tiles[k]).toBe('q'); expect(V.bldAt[k]).toBeUndefined(); }
    const S = rich(); S.day = 8; const lines = nextDay({ ...S, day: 7 } as typeof S, false); expect(lines.lines.some((l) => l.includes('西域旅商'))).toBe(true);
  });
  it('賣樹苗洋貨、收酒 ×1.5', () => {
    const S = rich(); const m = S.money;
    expect(westBuy(S, 'sap_grape', 2)).toBeNull(); expect(S.bag.sap_grape).toBe(2); expect(S.money).toBe(m - 3000);
    S.bag.wine_red = 3; S.keep.wine_red = 1;
    const got = westSell(S, 'wine_red'); expect(got).toBe(2 * Math.round(sellPrice(S, 'wine_red') * 1.5)); expect(S.bag.wine_red).toBe(1);
    expect(westPrice(S, 'wine_red')).toBeGreaterThan(sellPrice(S, 'wine_red'));
    S.bag.grape = 5; expect(westSell(S, 'grape')).toBe(0);
    for (const [k] of WEST_GOODS) expect(GOODS[k], k).toBeTruthy();
    for (const k of Object.keys(GOODS).filter((x) => /^(wine_|h_redbeef|h_mulled|h_pepsteak|h_applepie|h_cherrycake|h_peachsoup|h_orangeduck|h_fruitplate|cherry|peach|grape|apple|orange|pepper|cheese|sap_)/.test(x))) expect(itemIcon(k), k).toBeTruthy();
  });
  it('紅酒燉牛肉等 8 道新菜都做得出來', () => {
    const S = rich();
    Object.assign(S.bag, { wine_red: 2, meat_beef: 2, radish: 1, orange: 3, honey: 2, pepper: 1, salt: 1, apple: 3, flour: 2, egg: 2, cherry: 2, cheese: 1, peach: 3, meat_duck: 1, grape: 2 });
    for (const k of ['redbeef', 'mulled', 'pepsteak', 'applepie', 'cherrycake', 'peachsoup', 'orangeduck', 'fruitplate']) { expect(cook(S, k, false), k).toBe(1); expect(GOODS['h_' + k].sell).toBe(HOME_DISHES[k].sell); }
  });
});
describe('舊存檔', () => {
  it('每份舊存檔讀得進來，果園照常可以開', () => {
    const dir = new URL('./saves/', import.meta.url);
    for (const f of readdirSync(dir)) {
      const S = migrate(JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
      expect(S.orchard).toBeUndefined();
      S.money = 99999; S.bag.wood = 99; S.bag.stone = 99;
      expect(buildFacility(S, 'orchard'), f).toBeNull();
      nextDay(S, false);
      expect(buildFarm(S.houseLv, S.builds).tiles.filter((t) => t === 'X').length).toBe(24);
    }
  });
});
describe('圖', () => {
  it('果園、酒窖、旅商攤的圖都在 assets', () => {
    for (const f of [...ORCHARD_IMGS.map((n) => 'props/' + n), 'bld/cellar', 'props/t_west']) expect(existsSync(new URL('../../assets/' + f + '.webp', import.meta.url)), f).toBe(true);
  });
});

import { weatherOf } from '../src/core/calendar';
import { buildMine } from '../src/core/mine';
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { SAVE_VERSION, newGame, migrate } from '../src/core/state';
import { nextDay } from '../src/core/day';
import { buyAnimal, feedHome, hatchEgg, takeEggs, touchAnimal, homeCount, kindCount, releaseDuck, takeDucks } from '../src/core/animals';
import { cook, eat, orderHouse, orderTool, pickFish, smithOpen, smithTurnIn, landFish } from '../src/core/craft';
import { clearDebris, maxEnergy } from '../src/core/farm';
import { doGather, mineVein, pickHerb, saltPan, wildDay } from '../src/core/wild';
import { sell, sellAll, buyerGoods } from '../src/core/shop';
import { skillLv, gainXp } from '../src/core/skills';
import { GOODS } from '../src/data/goods';
import { itemIcon } from '../src/data/items';
import { GATHER, HILL_SPOTS, SEA_FISH } from '../src/data/nature';
import { buildFarm } from '../src/world/farmMap';
import { buildVillage } from '../src/world/villageMap';
import { buildBeach, buildHill } from '../src/world/wildMaps';
import { buildBarn, buildCoop, buildHouse } from '../src/world/interiors';
import { findPath } from '../src/world/path';
import { SOLID, type MapData } from '../src/world/types';

const G = () => { const S = newGame('a', 'player', 7); S.money = 100000; return S; };
const walk = (M: MapData) => (x: number, y: number) => x >= 0 && y >= 0 && x < M.w && y < M.h && !SOLID.has(M.tiles[y * M.w + x]) && M.tiles[y * M.w + x] !== 'o' && M.tiles[y * M.w + x] !== 'D';
const near = (M: MapData, x: number, y: number) => (a: number, b: number) => Math.abs(a - x) + Math.abs(b - y) === 1;

describe('第三段：地圖', () => {
  const all: MapData[] = [buildFarm(1), buildFarm(5), buildVillage(), buildHill(), buildBeach(), buildHouse(1), buildHouse(5), buildCoop(), buildBarn()];
  it('每張地圖的出口都通到另一張地圖走得到的格子', () => {
    const by: Record<string, MapData> = { farm: buildFarm(1), village: buildVillage(), hill: buildHill(), beach: buildBeach(), house: buildHouse(1), coop: buildCoop(), barn: buildBarn(), mine: buildMine(1, 1) };
    for (const M of [...all, by.mine]) for (const w of Object.values(M.warps)) {
      const T = by[w.to]; expect(T, M.id + '→' + w.to).toBeTruthy();
      const at = w.x || w.y ? { x: w.x, y: w.y } : T.entry!;
      expect(walk(T)(at.x, at.y), M.id + '→' + w.to + ' ' + JSON.stringify(at)).toBe(true);
    }
  });
  it('屋內從入口走得到床、灶台、出口；雞舍走得到雞窩和飼料槽', () => {
    for (const M of [buildHouse(1), buildHouse(3), buildHouse(5), buildCoop(), buildBarn()]) {
      const e = M.entry!;
      for (const c of M.id === 'house' ? ['B', 'k'] : M.id === 'coop' ? ['N', 'R'] : ['R']) {
        const i = M.tiles.indexOf(c), x = i % M.w, y = Math.floor(i / M.w);
        const blk = (a: number, b: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => M.tiles[(b + dy) * M.w + a + dx] === c);
        expect(findPath(M.w, M.h, walk(M), e.x, e.y, blk), M.id + ' ' + c + ' ' + x + ',' + y).not.toBeNull();
      }
    }
  });
  it('後山的採集點、礦脈都走得到旁邊', () => {
    const M = buildHill(), e = M.entry!;
    for (const [, x, y] of HILL_SPOTS) expect(findPath(M.w, M.h, walk(M), e.x, e.y, near(M, x, y)), x + ',' + y).not.toBeNull();
    for (let i = 0; i < M.tiles.length; i++) if (M.tiles[i] === 'I') expect(findPath(M.w, M.h, walk(M), e.x, e.y, near(M, i % M.w, Math.floor(i / M.w)))).not.toBeNull();
  });
  it('房子每一級的圖都在', () => { for (let lv = 1; lv <= 5; lv++) expect(existsSync('../assets/' + buildFarm(lv).buildings[0].img)).toBe(true); });
  it('有圖示的物品圖檔都在', () => { for (const k of Object.keys(GOODS)) { const p = itemIcon(k); if (p) expect(existsSync('../assets/' + p), p).toBe(true); } });
});

describe('第三段：工具與鐵匠', () => {
  it('工具開局就給齊（12-18 她要），第 7 天送母雞', () => {
    const S = G();
    for (const k of ['hoe', 'can', 'axe', 'pick', 'rod', 'net'] as const) expect(S.tools[k]).toBe(1);
    nextDay(S, false); nextDay(S, false); nextDay(S, false); expect(S.tools.rod).toBe(1);
    while (S.day < 7) nextDay(S, false);
    expect(S.animals.some((a) => a.name === '小花')).toBe(true);
  });
  it('三個委託讓爐子開火，之後升級工具隔天送到', () => {
    const S = G(); S.bag.stone = 10; S.bag.wood = 15; S.bag.ore_copper = 8;
    expect(smithTurnIn(S).ok).toBe(true); expect(smithTurnIn(S).ok).toBe(true);
    const r = smithTurnIn(S); expect(r.done).toBe(true); expect(smithOpen(S)).toBe(true); expect(S.tools.pick).toBe(1);
    expect(orderTool(S, 'hoe')).toBeNull(); expect(S.bag.ore_copper || 0).toBe(0);
    expect(orderTool(S, 'can')).toContain('一次一把');
    nextDay(S, false); expect(S.tools.hoe).toBe(2);
  });
  it('擴建房子當場蓋好，體力上限跟著加；舊存檔施工中的隔天照樣蓋好', () => {
    const S = G(); S.houseLv = 2; S.bag.wood = 100; S.bag.stone = 100;
    expect(orderHouse(S)).toBeNull(); expect(S.houseLv).toBe(3); expect(S.upgradeDay).toBe(0); expect(maxEnergy(S)).toBe(110);
    const O = G(); O.houseLv = 2; O.upgradeDay = O.day + 1; expect(orderHouse(O)).toContain('在蓋');
    const r = nextDay(O, false); expect(O.houseLv).toBe(3); expect(r.houseChanged).toBe(true);
  });
  it('釣竿捕蟲網找公輸妍當場升好，鐵匠那邊有一把在弄也不影響', () => {
    const S = G(); S.tools.rod = 1; S.tools.net = 1; S.toolSend = { k: 'hoe', lv: 2, day: S.day }; S.money = 1e7; S.bag.ore_copper = 50;
    expect(orderTool(S, 'rod')).toBeNull(); expect(S.tools.rod).toBe(2);
    expect(orderTool(S, 'net')).toBeNull(); expect(S.tools.net).toBe(2);
    expect(S.toolSend?.k).toBe('hoe');
  });
  it('徒手只能拔草；後山的大石有機會掉礦', () => {
    const S = G(); S.tools.axe = 0; S.tools.pick = 0; const store: Record<number, 'rock' | 'weed'> = { 1: 'rock', 2: 'weed' };
    expect(clearDebris(S, store, 1, true).ok).toBe(false);
    expect(clearDebris(S, store, 2, true).ok).toBe(true); expect(S.bag.grass).toBe(1);
    S.tools.pick = 1; expect(clearDebris(S, store, 1, true).ok).toBe(true); expect(S.bag.stone).toBe(4);
  });
});

describe('第三段：牧場', () => {
  it('鴨吃飽隔天下鴨蛋到雞窩，跟雞蛋一起收；沒餵不下', () => {
    const S = G(); S.money = 99999;
    expect(buyAnimal(S, 'duck')).toBeNull(); expect(buyAnimal(S, 'chicken')).toBeNull();
    S.bag.grass = 5; feedHome(S, 'coop');
    const lines = nextDay(S, false);
    expect(S.duckNest).toBe(1); expect(S.nest).toBe(1); expect(S.animals.some((a) => a.ready)).toBe(false);
    expect(JSON.stringify(lines)).toContain('鴨蛋 1 顆');
    expect(takeEggs(S)).toBe(2); expect(S.bag.duck_egg).toBe(1); expect(S.bag.egg).toBe(1); expect(S.duckNest).toBe(0);
    nextDay(S, false); expect(S.duckNest || 0).toBe(0);
  });
  it('買雞、餵草料、隔天下蛋到雞窩、收蛋、孵蛋', () => {
    const S = G();
    expect(buyAnimal(S, 'chicken')).toBeNull(); expect(buyAnimal(S, 'chicken')).toBeNull();
    expect(feedHome(S, 'coop')).toContain('草料不夠');
    S.bag.grass = 5; expect(feedHome(S, 'coop')).toContain('大家都吃到了');
    nextDay(S, false); expect(S.nest).toBe(2);
    expect(takeEggs(S)).toBe(2); expect(S.bag.egg).toBe(2);
    expect(hatchEgg(S)).toBeNull(); expect(S.hatch.length).toBe(1);
    for (let i = 0; i < 3; i++) nextDay(S, false);
    expect(S.animals.some((a) => a.baby > 0)).toBe(true); expect(homeCount(S, 'coop')).toBe(3);
  });
  it('牛吃飽隔天有牛奶，摸一下收走', () => {
    const S = G(); buyAnimal(S, 'cow'); S.bag.grass = 1; feedHome(S, 'barn'); nextDay(S, false);
    const cow = S.animals[0]; expect(cow.ready).toBe(true);
    expect(touchAnimal(S, cow)).toContain('牛奶'); expect(S.bag.milk).toBe(1);
  });
  it('雞舍住滿就不能再買', () => { const S = G(); for (let i = 0; i < 8; i++) buyAnimal(S, 'chicken'); expect(buyAnimal(S, 'chicken')).toContain('住不下'); });
});

describe('第三段：野外、釣魚、灶台、賣東西', () => {
  it('後山採藥草一天一次、礦脈一天三下', () => {
    const S = G(), M = buildHill(); S.tools.pick = 1; S.energy = 999;
    const vein = M.tiles.indexOf('I'), herb = M.tiles.indexOf('Y');
    for (let i = 0; i < 3; i++) expect(mineVein(S, M, vein).ok).toBe(true);
    expect(mineVein(S, M, vein).ok).toBe(false);
    expect(pickHerb(S, M, herb).ok).toBe(true); expect(pickHerb(S, M, herb).ok).toBe(false);
    S.day++; expect(mineVein(S, M, vein).ok).toBe(true);
  });
  it('採集點看季節和工具', () => {
    const S = G(), M = buildHill(); S.energy = 999; S.tools.axe = 0; S.tools.pick = 0;
    const bamboo = Object.keys(M.spots!).map(Number).find((k) => M.spots![k] === 'bamboo')!;
    expect(doGather(S, M, bamboo).ok).toBe(false); S.tools.axe = 1;
    expect(doGather(S, M, bamboo).ok).toBe(true); expect(S.bag.bamboo).toBeGreaterThanOrEqual(2);
    const chest = Object.keys(M.spots!).map(Number).find((k) => M.spots![k] === 'chestnut')!;
    expect(doGather(S, M, chest).msg).toContain('秋');
    expect(GATHER.chestnut.seasons).toEqual([2]);
  });
  it('海邊：沙灘每天有東西、曬鹽隔天收', () => {
    const S = G(), M = buildBeach();
    expect(Object.keys(wildDay(S, M).finds).length).toBeGreaterThan(3);
    while (weatherOf(S.day) === 'rain' || weatherOf(S.day + 1) === 'rain') S.day++;
    expect(saltPan(S, 5)).toContain('研究台'); expect(S.saltpans[5]).toBeUndefined();   /* 12-19：沒研發曬鹽法就沒有鹽池 */
    S.tech.push('salt');
    expect(saltPan(S, 5)).toContain('倒好海水'); expect(saltPan(S, 5)).toContain('正在曬');
    S.day++; expect(saltPan(S, 5)).toContain('收到鹽'); expect(S.bag.salt).toBeGreaterThanOrEqual(2);
  });
  it('釣魚：冬天河裡沒有草魚、海裡釣得到海魚、釣到加經驗', () => {
    const S = G(); S.day = 100;
    for (let i = 0; i < 50; i++) expect(pickFish(S, 'river', false).k).not.toBe('fish_grass');
    const sea = pickFish(S, 'sea', false); expect(SEA_FISH.filter((f) => f.seasons.includes(3)).map((f) => f.k)).toContain(sea.k);   /* 12-18 海魚變多：改成「冬天的海魚」都算 */
    landFish(S, sea, true); expect(S.bag[sea.k]).toBe(1); expect(S.skills.fish).toBeGreaterThan(0);
  });
  it('灶台做菜、吃東西回體力、補品第一次吃加上限', () => {
    const S = G(); S.bag.egg = 3; S.energy = 10;
    expect(cook(S, 'fegg', true)).toBe(3); expect(S.bag.h_fegg).toBe(3);
    expect(eat(S, 'h_fegg')).toContain('體力 +20'); expect(S.energy).toBe(30);
    S.bag.lobster = 1; S.bag.herb = 2; cook(S, 'lobtonic', false); eat(S, 'h_lobtonic');
    expect(S.tonic).toContain('h_lobtonic'); expect(maxEnergy(S)).toBe(105);
  });
  it('只用魚、菜的家常菜：剛開小吃攤也有東西做', () => {
    const S = G(); S.bag.cabbage = 4; S.bag.fish_crucian = 1; S.bag.fish_carp = 1; S.bag.radish = 1;
    expect(cook(S, 'greens', true)).toBe(2); expect(cook(S, 'bfish', true)).toBe(1); expect(cook(S, 'fishrad', true)).toBe(1);
    expect(S.bag.h_greens).toBe(2); expect(S.bag.h_bfish).toBe(1); expect(S.bag.h_fishrad).toBe(1);
  });
  it('店家只收自己收的東西，「留幾個」不會被賣掉', () => {
    const S = G(); S.bag.cabbage = 5; S.bag.fish_carp = 2; S.bag.ore_iron = 1; S.keep.cabbage = 2;
    expect(buyerGoods(S, 'seed')).toEqual(['cabbage']); expect(buyerGoods(S, 'tavern')).toEqual(['fish_carp']);
    const r = sellAll(S, 'seed'); expect(r.n).toBe(3); expect(S.bag.cabbage).toBe(2);
    expect(sell(S, 'cabbage', 5)).toBe(0);
  });
  it('技能升級會回傳橫幅文字', () => { const S = G(); expect(gainXp(S, 'farm', 29)).toBeNull(); expect(gainXp(S, 'farm', 1)).toContain('2 級'); expect(skillLv(S, 'farm')).toBe(2); });
  it('第 2 段的舊存檔升級後補上工具', () => {
    const S = newGame('a', 'player', 1) as unknown as Record<string, unknown>;
    for (const k of ['tools', 'animals', 'skills', 'houseLv', 'keep', 'tonic', 'water']) delete S[k];
    S.v = 2; S.day = 5;
    const m = migrate(S); expect(m.tools.axe).toBe(1); expect(m.tools.rod).toBe(1); expect(m.houseLv).toBe(1); expect(m.v).toBe(SAVE_VERSION); expect(m.rep).toBe(0); expect(m.shops).toEqual({});
  });
});

describe('胖鴨', () => {
  it('放進雞舍：背簍裡的一次全放，放不下的留在背簍', () => {
    const S = G(); S.bag.duck_fat = 3;
    const before = homeCount(S, 'coop');
    expect(releaseDuck(S)).toContain('3 隻胖鴨');
    expect(S.bag.duck_fat).toBeUndefined(); expect(homeCount(S, 'coop')).toBe(before + 3);
    S.bag.duck_fat = 10; const r = releaseDuck(S);
    expect(r).toContain('背簍還剩'); expect(kindCount(S, 'duck')).toBe(8); expect(S.bag.duck_fat).toBe(10 - (8 - 3));   /* 12-19 雞舍分欄：鴨欄自己 8 隻 */
    expect(releaseDuck(S)).toContain('鴨欄滿了');
    const left = S.bag.duck_fat; expect(takeDucks(S)).toContain('收回背簍'); expect(S.bag.duck_fat).toBe(13);
    expect(S.animals.some((a) => a.name.startsWith('胖鴨'))).toBe(false); expect(left).toBeGreaterThan(0);
  });
});

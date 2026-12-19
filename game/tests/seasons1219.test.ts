import { describe, expect, it } from 'vitest';
import { seasonOf, weatherOf } from '../src/core/calendar';
import { canPlantNow } from '../src/core/farm';
import { chongyang, festMissed, festToday, solstice } from '../src/core/fest';
import { DEX_KINDS, dexOf } from '../src/core/memo';
import { buildSnowman, lakeFrozen, seasonMorning, snowCover, snowPiles, SPEC_ALL, specOf } from '../src/core/seasons';
import { seedStock } from '../src/core/shop';
import { migrate, newGame } from '../src/core/state';
import { doGather, genHillFinds, pickFind, wildDay } from '../src/core/wild';
import { CROPS } from '../src/data/crops';
import { GOODS } from '../src/data/goods';
import { FISH, GATHER, HILL_LATE_SPOTS, SPECIMENS } from '../src/data/nature';
import { HOME_DISHES, TECHS } from '../src/data/recipes';
import { SHOP_TYPES } from '../src/data/town';
import { buildFarm } from '../src/world/farmMap';
import { buildHill } from '../src/world/wildMaps';

/* 12-19 她：「全做吧，目前就是加強四季變化」——秋冬作物、採集、標本、積雪雪人、冰釣、重陽冬至、暖房育苗法 */
const dayOf = (si: number, d: number) => si * 30 + d;
const snowDay = (from: number) => { let d = from; while (weatherOf(d) !== 'snow') d++; return d; };
const sunWinter = () => { for (let d = 91; d <= 120; d++) if (!snowCover(d)) return d; return 0; };

describe('秋冬作物與暖房育苗法', () => {
  it('番薯花生是秋天、白菜是冬天；冬天種子鋪有白菜', () => {
    const S = newGame('a', 'player', 1);
    expect(CROPS.sweetpotato.seasons).toEqual([2]); expect(CROPS.peanut.seasons).toEqual([2]); expect(CROPS.napa.seasons).toEqual([3]);
    S.day = dayOf(3, 5); expect(seedStock(S)).toContain('napa'); expect(seedStock(S)).not.toContain('eggplant');
    expect(canPlantNow(S, 'eggplant')).toBe(false);
  });
  it('學會暖房育苗法：所有作物四季都能種，種子鋪四季都賣', () => {
    const S = newGame('a', 'player', 1); S.day = dayOf(3, 5); S.tech.push('greenhouse');
    expect(canPlantNow(S, 'eggplant')).toBe(true); expect(seedStock(S)).toContain('eggplant'); expect(seedStock(S)).toContain('sweetpotato');
    expect(TECHS.greenhouse.by).toBe('seed');
  });
  it('秋冬料理都有物品、賣價至少材料 1.3 倍', () => {
    for (const k of ['roastsp', 'peanutsoup', 'driedpers', 'osmcake', 'chrystea', 'napaball', 'shootpork']) {
      const d = HOME_DISHES[k]; expect(GOODS['h_' + k], k).toBeTruthy();
      const cost = Object.entries(d.need).reduce((a, [m, n]) => a + GOODS[m].sell * n, 0);
      expect(d.sell, k).toBeGreaterThanOrEqual(Math.round(cost * 1.3) - 1);
    }
  });
});

describe('秋冬採集', () => {
  it('野花秋天給野菊、冬天竹叢順手挖到冬筍；桂花樹、梅樹在後山', () => {
    const M = buildHill(), find = (kind: string) => Number(Object.keys(M.spots!).find((x) => M.spots![+x] === kind));
    const S = newGame('a', 'player', 1); S.day = dayOf(2, 4); S.energy = 999;
    doGather(S, M, find('wildflower')); expect(S.bag.chrysanth).toBeGreaterThan(0); expect(S.bag.flower).toBeUndefined();
    doGather(S, M, find('osmanthus')); expect(S.bag.osmanthus).toBeGreaterThan(0);
    S.day = dayOf(3, 4); S.hill = null;
    const r = doGather(S, M, find('bamboo')); expect(r.ok).toBe(true); expect(S.bag.winter_shoot).toBeGreaterThan(0);
    doGather(S, M, find('plum')); expect(S.bag.plum).toBeGreaterThan(0);
    for (const [, x, y] of HILL_LATE_SPOTS) expect(M.tiles[y * M.w + x]).toBe('Z');
  });
  it('新採集點放在隨機樹之後：原本的樹一棵都沒動', () => {
    const M = buildHill();
    expect(M.tiles.filter((t) => t === 't' || t === 'y').length).toBeGreaterThan(60);
    for (const k of ['osmanthus', 'plum']) expect(GATHER[k]).toBeTruthy();
  });
});

describe('四季標本', () => {
  it('圖鑑多一類「四季標本」，四季各三樣，雪晶只有下雪天', () => {
    expect(DEX_KINDS.some(([k]) => k === 'specimen')).toBe(true);
    expect(dexOf('specimen').length).toBe(12); expect(SPEC_ALL.length).toBe(12);
    for (const s of [0, 1, 2, 3]) expect(specOf(s).length).toBe(3);
    expect(SPECIMENS[3].find((x) => x.k === 'spec_snow')?.snow).toBe(true);
    const M = buildHill();
    for (let d = 91; d <= 120; d++) { const f = Object.values(genHillFinds(d, M, {})); expect(f.length).toBe(3); if (weatherOf(d) !== 'snow') expect(f).not.toContain('spec_snow'); }
  });
  it('後山每天 3 樣、撿了進背簍；珍寶閣收標本', () => {
    const S = newGame('a', 'player', 1); S.day = dayOf(2, 3); const M = buildHill(), W = wildDay(S, M);
    const ks = Object.keys(W.finds).map(Number); expect(ks.length).toBe(3);
    for (const k of ks) { expect(M.tiles[k]).toBe('g'); expect(seasonOf(S.day)).toBe(2); expect(specOf(2)).toContain(W.finds[k]); }
    const got = W.finds[ks[0]]; expect(pickFind(S, M, ks[0])).toContain('標本'); expect(S.bag[got]).toBe(1);
    expect(SHOP_TYPES.curio.kinds).toContain('specimen');
  });
  it('集滿一季給 2 貫＋聲望；四季全齊送標本框；只給一次', () => {
    const S = newGame('a', 'player', 1); S.dex = {};
    for (const k of specOf(2)) S.dex[k] = 1;
    const m = S.money; expect(seasonMorning(S).join()).toContain('秋天的標本集齊'); expect(S.money).toBe(m + 2000);
    expect(seasonMorning(S).join()).not.toContain('集齊');
    for (const k of SPEC_ALL) S.dex[k] = 1;
    seasonMorning(S); expect(S.decorBag.specframe).toBe(1); seasonMorning(S); expect(S.decorBag.specframe).toBe(1);
  });
});

describe('積雪、雪人、冰釣', () => {
  it('只有冬天下雪那天和之後兩天積雪', () => {
    const d = snowDay(91); expect(snowCover(d)).toBe(true); expect(snowCover(d + 1) || weatherOf(d + 1) === 'snow').toBe(true);
    for (let x = 1; x <= 90; x++) expect(snowCover(x)).toBe(false);
  });
  it('積雪時家門口有雪堆，點了堆雪人；春天化掉', () => {
    const S = newGame('a', 'player', 1), M = buildFarm(S.houseLv, S.builds);
    S.day = snowDay(91);
    const piles = snowPiles(S, M, { x0: 1, x1: 20, y0: 1, y1: 15 }, () => false); expect(piles.length).toBe(3);
    expect(buildSnowman(S, piles[0])).toContain('雪人'); expect(S.snowmen!.length).toBe(1);
    expect(snowPiles(S, M, { x0: 1, x1: 20, y0: 1, y1: 15 }, () => false).length).toBe(2);
    S.day = 121; expect(seasonMorning(S).join()).toContain('雪人'); expect(S.snowmen).toEqual([]);
    const d = sunWinter(); if (d) { S.day = d; expect(snowPiles(S, M, { x0: 1, x1: 20, y0: 1, y1: 15 }, () => false)).toEqual([]); }
  });
  it('冬天後山潭結冰（瀑布底下不結），有冰釣才有的魚', () => {
    expect(lakeFrozen(100, 9)).toBe(true); expect(lakeFrozen(100, 6)).toBe(false); expect(lakeFrozen(70, 9)).toBe(false);
    for (const k of ['fish_bighead', 'fish_icewhite']) { const f = FISH.find((x) => x.k === k)!; expect(f.seasons).toEqual([3]); expect(f.at).toEqual(['lake']); }
  });
});

describe('重陽、冬至', () => {
  it('秋 9 日重陽：登高給菊花酒、約人加好感；冬 22 日冬至搓湯圓', () => {
    const S = newGame('a', 'player', 1); S.day = dayOf(2, 9); expect(festToday(S)?.key).toBe('chongyang');
    const r = chongyang(S); expect(r).not.toBeNull(); expect(S.bag.f_juhuajiu).toBe(2); expect(chongyang(S)).toBeNull();
    S.day = dayOf(3, 22); expect(festToday(S)?.key).toBe('solstice');
    const t = S.bag.f_tangyuan || 0; expect(solstice(S)).not.toBeNull(); expect(S.bag.f_tangyuan).toBe(t + 4);
  });
  it('錯過重陽、冬至會收到信', () => {
    const S = newGame('a', 'player', 1); S.day = dayOf(2, 10); expect(festMissed(S)).toContain('重陽'); expect(S.bag.f_juhuajiu).toBe(1);
    S.day = dayOf(3, 23); expect(festMissed(S)).toContain('冬至'); expect(S.bag.f_tangyuan).toBe(3);
  });
});

describe('存檔兼容', () => {
  it('舊存檔（沒有雪人、標本）照常讀', () => {
    const S = newGame('a', 'player', 1); const raw = JSON.parse(JSON.stringify(S)); delete raw.snowmen;
    const T = migrate(raw); expect(T.snowmen).toBeUndefined(); T.day = 100; expect(() => seasonMorning(T)).not.toThrow();
  });
});

/* 升級與自動功能總檢查（12-18 她要專門看「升級、自動」）：每種升級做完，容量、數值、畫面資料要跟上；自動的東西每天早上照規則跑 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { migrate, newGame, type GameState } from '../src/core/state';
import { nextDay } from '../src/core/day';
import { buildFacility, collectMorning, feederNight, restockMorning, shipMorning } from '../src/core/idle';
import { buyAnimal, coopCap, hasFeed, homeCount, kindCap, nestMax } from '../src/core/animals';
import { buildCoop, buildPen } from '../src/world/interiors';
import { orderHouse, orderTool } from '../src/core/craft';
import { autoFarm, canMax, maxEnergy } from '../src/core/farm';
import { buildSpring, spaCap, SPRING_COST } from '../src/core/side';
import { buildFarm, idx, springRect, springWater } from '../src/world/farmMap';
import { canalMorning } from '../src/core/story2';
import { gainXp, takeUps } from '../src/core/skills';

const rich = (S: GameState) => { S.money = 10_000_000; Object.assign(S.bag, { wood: 9999, stone: 9999, ore_iron: 99, ore_copper: 99, ore_jade: 99, clay: 999, bamboo: 999, grass: 999, mulberry_leaf: 999 }); S.tools.pick = 4; };
const fresh = () => { const S = newGame('測試', 'player', 1); rich(S); return S; };

describe('雞舍、大穀倉升級', () => {
  it('雞舍 1→2→3 級：住得下、雞窩、屋裡都跟著變大', () => {
    const S = fresh();
    expect(coopCap(S)).toBe(10); expect(nestMax(S)).toBe(22);
    expect(buildFacility(S, 'coop3')).toMatch(/先蓋好/);
    expect(buildFacility(S, 'coop2')).toBeNull(); expect(coopCap(S)).toBe(16); expect(nestMax(S)).toBe(34);
    expect(buildFacility(S, 'coop3')).toBeNull(); expect(coopCap(S)).toBe(24); expect(nestMax(S)).toBe(50);
    for (let i = 0; i < 30; i++) buyAnimal(S, 'chicken');
    expect(homeCount(S, 'coop')).toBe(24);
    const M = buildCoop(3); expect(M.tiles.filter((t) => t === 'N').length).toBe(5); expect(M.tiles.filter((t) => t === 'R').length).toBe(3);
  });
  it('大穀倉每一欄 4→6→8', () => {
    const S = fresh();
    expect(kindCap(S, 'cow')).toBe(4);
    buildFacility(S, 'barn2'); expect(kindCap(S, 'cow')).toBe(6);
    buildFacility(S, 'barn3'); expect(kindCap(S, 'pig')).toBe(8);
  });
  it('蠶房 3→6→10（12-19 她：蠶太少了），要先蓋蠶房', () => {
    const S = fresh();
    expect(buildFacility(S, 'silkroom2')).toMatch(/先蓋好/);
    buildFacility(S, 'silkroom'); expect(kindCap(S, 'silkworm')).toBe(3);
    for (let i = 0; i < 5; i++) buyAnimal(S, 'silkworm');
    expect(homeCount(S, 'silk')).toBe(3);
    expect(buildFacility(S, 'silkroom3')).toMatch(/先蓋好/);
    expect(buildFacility(S, 'silkroom2')).toBeNull(); expect(kindCap(S, 'silkworm')).toBe(6);
    expect(buildFacility(S, 'silkroom3')).toBeNull(); expect(kindCap(S, 'silkworm')).toBe(10);
    for (let i = 0; i < 12; i++) buyAnimal(S, 'silkworm');
    expect(homeCount(S, 'silk')).toBe(10);
  });
  it('蠶房擴建後屋裡變大、蠶箱位 3／6／10，出口都走得到', () => {
    for (const [lv, n, w] of [[1, 3, 6], [2, 6, 7], [3, 10, 8]] as const) {
      const M = buildPen(lv); expect(M.w).toBe(8); expect(M.h).toBe(w); expect(M.slots!.length).toBe(n);
      expect(new Set(M.slots!.map(([x, y]) => x + ',' + y)).size).toBe(n);
      for (const [x, y] of M.slots!) expect(M.tiles[y * M.w + x]).toBe('F');
      expect(Object.values(M.warps).some((v) => v.to === 'farm')).toBe(true);
    }
    expect(buildPen(1).slots).toEqual([[1, 4], [1, 3], [1, 2]]);   /* 舊存檔前 3 隻位置不變 */
    expect(buildPen(3).slots!.every(([x]) => x <= 2)).toBe(true);
  });
});

describe('自動飼料槽、收集箱', () => {
  it('草料倉有料：白天不算餓、晚上自動餵、早上收集箱收產物和蛋', () => {
    const S = fresh(); buildFacility(S, 'feeder'); buildFacility(S, 'collector');
    buyAnimal(S, 'chicken'); buyAnimal(S, 'cow'); S.silo = 50;
    expect(S.animals.every((a) => hasFeed(S, a))).toBe(true);
    feederNight(S); expect(S.animals.every((a) => a.fed)).toBe(true); expect(S.silo).toBe(48);
    S.animals.forEach((a) => { a.fed = false; });
    nextDay(S, false);
    expect((S.collect.milk || 0) + (S.collect.egg || 0)).toBeGreaterThan(0);
    expect(S.nest).toBe(0);
  });
  it('草料倉空了就會餓', () => {
    const S = fresh(); buildFacility(S, 'feeder'); buyAnimal(S, 'cow'); S.silo = 0;
    expect(hasFeed(S, S.animals[0])).toBe(false);
  });
  it('草料只夠一隻：第二隻還是會餓（跟晚上自動餵的順序一樣）', () => {
    const S = fresh(); buildFacility(S, 'feeder'); buyAnimal(S, 'cow'); buyAnimal(S, 'cow'); S.silo = 1;
    expect(S.animals.map((a) => hasFeed(S, a))).toEqual([true, false]);
    feederNight(S); expect(S.animals.map((a) => a.fed)).toEqual([true, false]);
  });
});

describe('房子、工具升級', () => {
  it('房子 1→5 級：當場蓋好、體力上限和聲望跟上', () => {
    const S = fresh();
    for (let lv = 2; lv <= 5; lv++) { expect(orderHouse(S)).toBeNull(); expect(S.houseLv).toBe(lv); expect(S.upgradeDay).toBe(0); }
    expect(S.maxEnergy).toBe(maxEnergy(S)); expect(S.maxEnergy).toBe(130); expect(S.rep).toBeGreaterThanOrEqual(15);
    expect(orderHouse(S)).toMatch(/最大/);
  });
  it('水壺升級隔天送到，容量變大', () => {
    const S = fresh();
    expect(orderTool(S, 'can')).toBeNull(); expect(orderTool(S, 'hoe')).toMatch(/一次一把/);
    nextDay(S, false); expect(S.tools.can).toBe(2); expect(canMax(S)).toBe(45);
  });
});

describe('溫泉 5 級', () => {
  it('每級水面都比上一級大、水面在池子裡、不壓到路和告示牌', () => {
    const base = buildFarm(1, {}, 0);
    let prev = 0;
    for (let lv = 1; lv <= 5; lv++) {
      const R = springRect(lv), W = springWater(lv);
      expect(W.w * W.h).toBeGreaterThan(prev); prev = W.w * W.h;
      expect(W.x0 >= R.x0 && W.x1 <= R.x1 && W.y0 >= R.y0 && W.y1 <= R.y1).toBe(true);
      for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) expect('gtA'.includes(base.tiles[idx(x, y)]), lv + ':' + x + ',' + y + '=' + base.tiles[idx(x, y)]).toBe(true);
    }
  });
  it('一路蓋到溫泉山莊：材料扣對、能坐人數 6/10/14/17/20', () => {
    const S = fresh(); S.minutes = 8 * 60;
    for (let lv = 1; lv <= 5; lv++) { const st = S.bag.stone; expect(buildSpring(S)).toBeNull(); expect(st - S.bag.stone).toBe(SPRING_COST[lv].stone); expect(S.spring).toBe(lv); expect(spaCap(S)).toBe([0, 6, 10, 14, 17, 20][lv]); S.minutes = 8 * 60; }
    expect(buildSpring(S)).toMatch(/已經是/);
  });
});

describe('自動澆水、一鍵農事', () => {
  it('第九章水渠只澆還沒熟的田', () => {
    const S = fresh(); S.story.canal = 1;
    const ks = Object.keys(S.plots).map(Number).filter((k) => !S.debris[k]).slice(0, 4);
    ks.forEach((k, i) => { Object.assign(S.plots[k], { till: true, crop: 'cabbage', grown: i < 2 ? 99 : 0, wet: false }); });
    const out = canalMorning(S);
    expect(S.plots[ks[2]].wet || S.plots[ks[3]].wet).toBe(true);
    expect(out[0]).toMatch(/1 格/);
  });
  it('一鍵農事（核心）收成和澆水', () => {
    const S = fresh(); S.water = 30;
    const ks = Object.keys(S.plots).map(Number).filter((k) => !S.debris[k]).slice(0, 3);
    ks.forEach((k, i) => { Object.assign(S.plots[k], { till: true, crop: 'cabbage', grown: i ? 0 : 99, wet: false }); });
    const r = autoFarm(S); expect(r.harvested).toBeGreaterThan(0); expect(r.watered).toBe(2);
  });
});

describe('技能升級橫幅', () => {
  it('經商、巧藝升級也會排進橫幅（不只農耕釣魚）', () => {
    const S = fresh(); takeUps();
    gainXp(S, 'trade', 40); gainXp(S, 'craft', 40);
    const ups = takeUps(); expect(ups.length).toBe(2); expect(ups[0]).toMatch(/經商/);
  });
});

describe('舊存檔一路升級', () => {
  const dir = new URL('./saves/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).slice(-3)) it(f, () => {
    const S = migrate(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))); rich(S);
    const n = S.animals.length;
    for (const k of ['coop2', 'coop3', 'barn2', 'barn3']) expect(buildFacility(S, k)).toBeNull();
    for (let lv = (S.spring || 0) + 1; lv <= 5; lv++) { S.minutes = 8 * 60; expect(buildSpring(S)).toBeNull(); }
    orderHouse(S); orderTool(S, 'can');
    for (let i = 0; i < 5; i++) { feederNight(S); nextDay(S, false); restockMorning(S); collectMorning(S); }
    expect(S.animals.length).toBeGreaterThanOrEqual(n); expect(S.houseLv).toBe(2); expect(S.tools.can).toBe(2);
    expect(S.nest + (S.duckNest || 0)).toBeLessThanOrEqual(nestMax(S));
  });
});

describe('出貨箱加經商經驗', () => {
  it('跟店裡賣一樣：每 150 文 1 點', () => {
    const S = fresh(); S.ship = { cabbage: 10 }; const before = S.skills.trade || 0;
    shipMorning(S); expect((S.skills.trade || 0) - before).toBeGreaterThan(0);
  });
});

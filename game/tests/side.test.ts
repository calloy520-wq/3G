import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { npc, isOut } from '../src/core/people';
import { bedMorning, bedWith, buildSpring, coupleScene, hallPlay, hallScene, sideNeed, sidePlay, sideReadyOf, sideScan, soakClock, soakOnce, soakTrickle, soakWith, spaCap, spaInvitable, SPRING } from '../src/core/side';
import { springRect, springWater } from '../src/world/farmMap';
import { SIDE_Q, COUPLE_HEART, COUPLE_SIDE } from '../src/data/side';
import { GOODS } from '../src/data/goods';
import { CAST } from '../src/data/cast';
import { addStat } from '../src/core/skills';
import { buildFarm } from '../src/world/farmMap';
import { buildVillage } from '../src/world/villageMap';
import { handSpot } from '../src/scenes/hand';

const met = (S: ReturnType<typeof newGame>, id: string, aff: number) => { const N = npc(S, id); N.met = true; N.aff = aff; };
const none = { ids: [] as string[], spot: '' as const };

describe('心願資料', () => {
  it('每位兩個、物品都存在、說話的人都認得', () => {
    const ids = CAST.map((c) => c.id);
    for (const id of ids) { expect(SIDE_Q[id], id).toBeTruthy(); expect(SIDE_Q[id + '_2'], id).toBeTruthy(); }
    for (const q of Object.values(SIDE_Q)) {
      for (const k of Object.keys(q.give || {})) expect(GOODS[k], k).toBeTruthy();
      if (q.gift) expect(GOODS[q.gift[0]]).toBeTruthy();
      for (const [who] of q.lines) expect(['narr', 'me', ...ids]).toContain(who);
    }
    for (const k of Object.keys(COUPLE_HEART)) { expect(COUPLE_HEART[k][60].length).toBeGreaterThan(2); expect(COUPLE_SIDE[k]).toBeTruthy(); }
  });
});

describe('心願流程', () => {
  it('送東西的心願：好感 40 出現、帶齊就能看、第二個要 70', () => {
    const S = newGame('a', 'player', 1);
    met(S, 'seed', 39); expect(sideScan(S)).not.toContain('seed');
    met(S, 'seed', 40); expect(sideScan(S)).toContain('seed');
    expect(sideReadyOf(S, 'seed', none)).toBe(''); expect(sideNeed(S, 'seed', none)).toContain('鐵礦 0／2');
    S.bag.ore_iron = 2; expect(sideReadyOf(S, 'seed', none)).toBe('seed');
    const r = sidePlay(S, 'seed', none)!; expect(r.lines[0].title).toContain('秤壞了呀'); expect(S.bag.ore_iron).toBeUndefined(); expect(S.bag.flower).toBe(3); expect(npc(S, 'seed').aff).toBe(45);
    expect(sideScan(S)).not.toContain('seed_2'); met(S, 'seed', 70); expect(sideScan(S)).toContain('seed_2');
  });
  it('統計的心願：出現後再多 n', () => {
    const S = newGame('a', 'player', 1); S.day = 12; met(S, 'casino', 45); addStat(S, 'diceWins', 9);
    sideScan(S); expect(sideReadyOf(S, 'casino', none)).toBe('');
    addStat(S, 'diceWins', 3); expect(sideReadyOf(S, 'casino', none)).toBe('casino');
  });
  it('牽手的心願：牽著她、走到那裡、晚上', () => {
    const S = newGame('a', 'player', 1); S.day = 5; met(S, 'hongling', 50); sideScan(S);
    expect(sideReadyOf(S, 'hongling', { ids: ['hongling'], spot: 'field' })).toBe('');   // 白天
    S.minutes = 20 * 60; expect(sideReadyOf(S, 'hongling', { ids: ['hongling'], spot: 'field' })).toBe('hongling');
    expect(sideReadyOf(S, 'hongling', { ids: [], spot: 'field' })).toBe('');
  });
});

describe('地點判斷', () => {
  it('田邊、梨樹、溫泉、桃樹、酒館門口', () => {
    const F = buildFarm(1), V = buildVillage();
    expect(handSpot(F, 10, 12)).toBe('field'); expect(handSpot(F, 34, 16)).toBe('spa'); expect(handSpot(F, 10, 4)).toBe('pear');
    expect(handSpot(V, 27, 8)).toBe('peach'); expect(handSpot(V, 4, 21)).toBe('tavern');
  });
});

describe('戀人劇情、香凝閣', () => {
  it('另一半 → 一起 → 支線', () => {
    const S = newGame('a', 'player', 1); met(S, 'smith', 60); S.story['cp_smith+scar'] = 1; expect(coupleScene(S, 'smith')).toBeNull();   // 還沒認識狄三郎
    met(S, 'scar', 10); const a = coupleScene(S, 'smith')!; expect(a.title).toContain('另一半'); a.done();
    met(S, 'smith', 80); met(S, 'scar', 80); const b = coupleScene(S, 'smith')!; expect(b.title).toContain('一起'); b.done();
    const c = coupleScene(S, 'smith')!; expect(c.title).toContain('戀人劇情'); c.done(); expect(coupleScene(S, 'smith')).toBeNull();
  });
  it('三位台柱都娶了才見到老闆娘', () => {
    const S = newGame('a', 'player', 1); expect(isOut(S, 'madam')).toBe(false);
    npc(S, 'xiangning').married = true; expect(hallScene(S)).toBe('x'); hallPlay(S, 'x')!.done();
    npc(S, 'lengyue').married = true; npc(S, 'meier').married = true; expect(hallScene(S)).toBe('last'); hallPlay(S, 'last')!.done();
    expect(hallScene(S)).toBe('madam'); hallPlay(S, 'madam')!.done(); expect(isOut(S, 'madam')).toBe(true); expect(npc(S, 'madam').met).toBe(true);
  });
});

describe('溫泉、睡前時光', () => {
  it('挖溫泉、泡一次回 60 體力（一天一次）', () => {
    const S = newGame('a', 'player', 1); S.debris[SPRING.y0 * 60 + SPRING.x0] = 'weed';
    expect(buildSpring(S)).toBe('材料還不夠'); S.bag.stone = 15; S.bag.wood = 10; S.tools.pick = 1;
    expect(buildSpring(S)).toBeNull(); expect(S.spring).toBe(1); expect(S.debris[SPRING.y0 * 60 + SPRING.x0]).toBeUndefined();
    S.energy = S.maxEnergy; expect(soakOnce(S)).toBe(0);
    S.energy = 10; expect(soakOnce(S)).toBe(Math.min(100, S.maxEnergy - 10)); expect(S.energy).toBe(Math.min(S.maxEnergy, 110));
    S.energy = 10; expect(soakOnce(S)).toBe(-1); expect(S.energy).toBe(10);
    S.day++; S.energy = S.maxEnergy - 5; expect(soakOnce(S)).toBe(5); expect(S.energy).toBe(S.maxEnergy);
    { S.energy = 0; const t0 = soakClock(S); S.minutes += 9; let [g, at] = soakTrickle(S, t0); expect(g).toBe(0); expect(at).toBe(t0);
      S.minutes += 26; [g, at] = soakTrickle(S, at); expect(g).toBe(60); expect(at).toBe(t0 + 30);
      for (let i = 0; i < 20; i++) { S.minutes += 10; [g, at] = soakTrickle(S, at); } expect(S.energy).toBe(S.maxEnergy); }
    const a0 = npc(S, 'xue').aff; expect(soakWith(S, ['xue'])).toEqual(['xue']); expect(soakWith(S, ['xue'])).toEqual([]); expect(npc(S, 'xue').aff).toBe(a0 + 4);
  });
  it('溫泉 5 級：人數 6/10/14/17/20、池子坐得下、第 5 級全員；朋友好感 40 也能叫', () => {
    const S = newGame('a', 'player', 1);
    expect([1, 2, 3, 4, 5].map((lv) => { S.spring = lv; return spaCap(S); })).toEqual([6, 10, 14, 17, 20]);
    expect(spaCap(S)).toBe(CAST.length);
    for (const lv of [1, 2, 3, 4, 5]) { const R = springWater(lv); S.spring = lv; expect(R.w * R.h - 1).toBeGreaterThanOrEqual(spaCap(S)); }
    expect([0, 1, 2, 3].map((lv) => springRect(lv).x0)).toEqual([34, 31, 27, 24]);   /* 12-18 1～3 級放大，右下角照舊對齊預留地 */
    S.day = 30; const ids = CAST.map((c) => c.id); expect(soakWith(S, ids).length).toBe(20);
    npc(S, 'seed').met = true; npc(S, 'seed').aff = 40; expect(spaInvitable(S)).toContain('seed');
  });
  it('12-18 舊存檔 1～3 級池子變大：蓋到的擺設收回背包、雜物清掉，其他地方的擺設不動', () => {
    const S = newGame('a', 'player', 1); S.spring = 3;
    S.decor = [{ k: 'lantern', m: 'farm', x: 25, y: 16 } as never, { k: 'lantern', m: 'farm', x: 10, y: 24 } as never];
    S.debris[16 * 60 + 26] = 'stone' as never;
    const T = migrate(JSON.parse(JSON.stringify(S)));
    expect(T.decor.length).toBe(1); expect(T.decor[0].x).toBe(10); expect(T.decorBag.lantern).toBe(1);
    expect(T.debris[16 * 60 + 26]).toBeUndefined();
    const U = migrate(JSON.parse(JSON.stringify(T))); expect(U.decor.length).toBe(1); expect(U.decorBag.lantern).toBe(1);   /* 再讀一次不會重複收 */
  });
  it('擴建到第 4 級要錢，蓋到的院子擺設收回背包', () => {
    const S = newGame('a', 'player', 1); S.spring = 3; S.tools.pick = 3; S.bag.stone = 999; S.bag.wood = 999; S.bag.clay = 99; S.bag.bamboo = 99; S.money = 0;
    S.decor = [{ k: 'lantern', m: 'farm', x: 28, y: 15 } as never];
    expect(buildSpring(S)).toBe('錢還不夠'); S.money = 10000;
    expect(buildSpring(S)).toBeNull(); expect(S.spring).toBe(4); expect(S.money).toBe(0);
    expect(S.decor.length).toBe(0); expect(S.decorBag.lantern).toBe(1);
  });
  it('一起睡：好感 +3、早上體力 +20', () => {
    const S = newGame('a', 'player', 1); npc(S, 'xue').married = true; npc(S, 'xue').aff = 90;
    bedWith(S, ['xue', 'hongling']); expect(S.bedWith).toEqual(['xue']); expect(npc(S, 'xue').aff).toBe(93);
    S.energy = 100; expect(bedMorning(S, false)[0]).toContain('司徒霽'); expect(S.energy).toBe(120);
  });
});

import { debutDone, debutToday } from '../src/core/side';
describe('新手上門', () => {
  it('第 2 天燕長纓、蘇青禾上門，翻好 6 塊田；太晚就不補', () => {
    const S = newGame('a', 'player', 1); expect(debutToday(S)).toBeNull();
    S.day = 2; const d = debutToday(S)!; expect(d.key).toBe('seed'); debutDone(S, d);
    expect(Object.values(S.plots).filter((p) => p.till).length).toBeGreaterThanOrEqual(6); expect(npc(S, 'hongling').met).toBe(true);
    expect(debutToday(S)).toBeNull(); S.day = 20; expect(debutToday(S)).toBeNull();
  });
  it('第一天自己種好的格子不算：長纓另外翻 6 塊新田，青禾給 6 包青菜種子', () => {
    const S = newGame('a', 'player', 1);
    for (let y = 9; y <= 11; y++) for (let x = 3; x <= 5; x++) Object.assign(S.plots[y * 60 + x], { till: true, crop: 'cabbage', wet: true });
    const before = Object.values(S.plots).filter((p) => p.till).length, seeds = S.bag.seed_cabbage || 0;
    S.day = 2; debutDone(S, debutToday(S)!);
    expect(Object.values(S.plots).filter((p) => p.till).length).toBe(before + 6);
    expect(S.bag.seed_cabbage).toBe(seeds + 6);
  });
});

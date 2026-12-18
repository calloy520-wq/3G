import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { cook } from '../src/core/craft';
import { doGather, wildDay } from '../src/core/wild';
import { pickFish } from '../src/core/craft';
import { SOLID } from '../src/world/types';
import { buildHill, FALL } from '../src/world/wildMaps';
import { GOODS } from '../src/data/goods';
import { ICONS } from '../src/data/icons';
import { findPath } from '../src/world/path';

/* 12-18 她要：後山瀑布貼邊、做得壯觀、加特殊產品 */
describe('後山大瀑布', () => {
  const M = buildHill(), W = M.w, at = (x: number, y: number) => M.tiles[y * W + x];
  it('瀑布岩壁貼著地圖北邊和東邊，下面是大潭', () => {
    expect(FALL.y0).toBe(1); expect(FALL.x1).toBe(W - 2);
    for (let x = FALL.x0; x <= FALL.x1; x++) expect(at(x, FALL.y1)).toBe('c');
    expect(M.tiles.filter((t) => t === 'w').length).toBeGreaterThan(55);
    for (let x = 22; x <= 30; x++) expect(at(x, FALL.y1 + 1)).toBe('w');   /* 瀑布正下方就是水 */
  });
  it('每個採集點、礦脈都走得到', () => {
    const solid = SOLID;
    const walk = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < M.h && !solid.has(at(x, y));
    for (let k = 0; k < M.tiles.length; k++) {
      if (!'IYZ'.includes(at(k % W, Math.floor(k / W)))) continue;
      const x = k % W, y = Math.floor(k / W);
      const p = findPath(W, M.h, walk, 1, 12, (u, v) => Math.abs(u - x) + Math.abs(v - y) === 1);
      expect(p, at(x, y) + '@' + x + ',' + y).toBeTruthy();
    }
  });
  it('山泉石盆每天一次（偶爾水晶）、石耳夏秋才有，三道新菜做得出來', () => {
    const S = newGame('a', 'player', 7); S.energy = 999;
    const spot = (kind: string) => Number(Object.keys(M.spots!).find((k) => M.spots![+k] === kind));
    const r = doGather(S, M, spot('spring')); expect(r.ok).toBe(true); expect(S.bag.spring_water).toBeGreaterThanOrEqual(2);
    expect(doGather(S, M, spot('spring')).ok).toBe(false);
    expect(doGather(S, M, spot('stoneear')).ok).toBe(false);   /* 春天沒有 */
    S.day = 31; S.hill = null; expect(doGather(S, M, spot('stoneear')).ok).toBe(true); expect(S.bag.stone_ear).toBeGreaterThanOrEqual(1);
    let crystal = 0; for (let d = 40; d < 400; d++) { S.day = d; S.hill = null; S.bag.crystal = 0; doGather(S, M, spot('spring')); crystal += S.bag.crystal || 0; }
    expect(crystal).toBeGreaterThan(5); expect(crystal).toBeLessThan(80);
    S.bag.tea = 1; S.bag.spring_water = 5; S.bag.meat_chicken = 1; S.bag.stone_ear = 1; S.bag.fish_ayu = 1; S.bag.salt = 1;
    expect(cook(S, 'springtea', false)).toBe(1); expect(cook(S, 'earchick', false)).toBe(1); expect(cook(S, 'ayusalt', false)).toBe(1);
    for (const k of ['spring_water', 'stone_ear', 'crystal', 'fish_ayu', 'h_springtea', 'h_earchick', 'h_ayusalt']) { expect(GOODS[k]).toBeTruthy(); expect(ICONS.has(k), k).toBe(true); }
  });
  it('瀑布潭釣得到香魚（冬天沒有），河裡釣不到', () => {
    const S = newGame('a', 'player', 7); let lake = 0, river = 0;
    for (let i = 0; i < 3000; i++) { if (pickFish(S, 'lake', true).k === 'fish_ayu') lake++; if (pickFish(S, 'river', true).k === 'fish_ayu') river++; }
    expect(lake).toBeGreaterThan(150); expect(river).toBe(0);
    S.day = 95; for (let i = 0; i < 2000; i++) expect(pickFish(S, 'lake', true).k).not.toBe('fish_ayu');
  });
  it('舊存檔當天的雜物落在新潭上的會拿掉', () => {
    const S = newGame('a', 'player', 7); const D = wildDay(S, M); const k = 8 * W + 25; D.deb[k] = 'branch';
    expect(wildDay(S, M).deb[k]).toBeUndefined();
  });
});

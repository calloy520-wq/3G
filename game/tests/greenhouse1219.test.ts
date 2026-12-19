/* 12-19 溫室種花：進得去、花盆數對、種→長→收、小動物給花種、舊存檔沒有 blooms 也能讀 */
import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { nextDay } from '../src/core/day';
import { bloomAt, pickBlooms, plantBloom, potCount, flowerStock } from '../src/core/flowers';
import { seedDrop } from '../src/core/wildlife';
import { FLOWERS, POTS } from '../src/data/flowers';
import { buildGreenhouse, potIndex } from '../src/world/interiors';
import { greenRect } from '../src/world/farmMap';
import { findPath } from '../src/world/path';
import { SOLID } from '../src/world/types';
import { giftables } from '../src/core/people';

const gs = () => { const S = newGame('測', 'girl' as never, 1); S.builds.orchard = 1; S.builds.greenhouse = 1; return S; };
describe('溫室種花', () => {
  it('花盆數跟 POTS 一樣，每盆都走得到旁邊，出口回到溫室門口', () => {
    for (const lv of [1, 2]) {
      const M = buildGreenhouse(lv), ks = M.tiles.map((t, k) => (t === 'v' ? k : -1)).filter((k) => k >= 0);
      expect(ks.length).toBe(POTS[lv]);
      expect(ks.map((k) => potIndex(M, k))).toEqual(ks.map((_, i) => i));
      const walk = (x: number, y: number) => x >= 0 && y >= 0 && x < M.w && y < M.h && !SOLID.has(M.tiles[y * M.w + x]);
      for (const k of ks) { const x = k % M.w, y = Math.floor(k / M.w); expect(findPath(M.w, M.h, walk, M.entry!.x, M.entry!.y, (a, b) => Math.abs(a - x) + Math.abs(b - y) === 1), '盆 ' + k).toBeTruthy(); }
      const w = Object.values(M.warps)[0]; expect(w).toMatchObject({ to: 'farm', x: greenRect(lv).door.x, y: greenRect(lv).door.y });
    }
  });
  it('種、每天長、開了一次收全部；加蓋後盆變多、原本的照留', () => {
    const S = gs(); S.bag.fseed_jasmine = 5;
    expect(potCount(S)).toBe(12);
    expect(plantBloom(S, 0, 'jasmine')).toContain('種下 1 盆');
    expect(plantBloom(S, 0, 'jasmine')).toBe('這盆已經種了');
    expect(plantBloom(S, 3, 'jasmine', true)).toContain('種下 4 盆');
    expect(S.bag.fseed_jasmine).toBeUndefined();
    for (let i = 0; i < FLOWERS.jasmine.days; i++) nextDay(S, false);
    const r = pickBlooms(S); expect(r.n).toBe(5); expect(S.bag.fl_jasmine).toBe(10); expect(bloomAt(S, 0)).toBeNull();
    S.builds.greenhouse2 = 1; S.bag.fseed_orchid = 40;
    expect(plantBloom(S, 0, 'orchid', true)).toContain('種下 30 盆');
  });
  it('小動物給這季的花種；燕子餵了一定給；花種不能送人', () => {
    const S = gs(); S.day = 1;
    expect(seedDrop(S, 'hare', false, () => 0.99)).toBe('');
    expect(seedDrop(S, 'swallow', true, () => 0.5)).toContain('牡丹花種');
    expect(S.bag.fseed_peony).toBe(1);
    expect(seedDrop(S, 'hare', true, () => 0.05)).toContain('蘭花');
    expect(giftables(S).some((k) => k.startsWith('fseed_'))).toBe(false);
    expect(flowerStock(S)).toEqual(['peony', 'orchid']);
  });
  it('舊存檔（沒有 blooms、站在農場）照常讀', () => {
    const S = gs(); delete S.blooms; const T = migrate(JSON.parse(JSON.stringify(S)));
    expect(T.blooms).toBeUndefined(); expect(potCount(T)).toBe(12); expect(bloomAt(T, 3)).toBeNull();
  });
});

/* 12-18 她嫌蠶房太遠：搬到家和雞舍中間；舊存檔蓋過的跟著搬，人和擺設不卡住 */
import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { COLLECT_AT, SHIP_AT } from '../src/core/idle';
import { TECH_PROPS } from '../src/data/recipes';
import { SILKROOM, barnRect, buildFarm, coopRect, houseRect, idx, reservedLot, START } from '../src/world/farmMap';
import { buildPen } from '../src/world/interiors';
import { findPath } from '../src/world/path';
import { SOLID, type MapData } from '../src/world/types';

const walk = (M: MapData) => (x: number, y: number) => x >= 0 && y >= 0 && x < M.w && y < M.h && !SOLID.has(M.tiles[y * M.w + x]) && M.tiles[y * M.w + x] !== 'D';
const R = SILKROOM, inR = (x: number, y: number) => x >= R.x && x < R.x + R.w && y >= R.y && y <= R.y + R.h;

describe('蠶房搬到家和雞舍中間', () => {
  it('比以前近很多，蓋好走得到、進得去出得來，不壓到房子、雞舍穀倉、箱子、告示牌', () => {
    expect(Math.abs(R.door.x - houseRect(5).door.x)).toBeLessThan(20);
    for (const lv of [1, 5]) {
      const F = buildFarm(lv, { silkroom: 1, coop3: 1, barn3: 1 } as Record<string, 1>);
      expect(F.warps[idx(R.door.x, R.door.y)]?.to).toBe('silkroom');
      expect(findPath(F.w, F.h, walk(F), START.x, START.y, (a, b) => a === R.door.x && b === R.door.y + 1)).not.toBeNull();
      for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) { expect(reservedLot(x, y)).toBe(true); expect(['K', 'D']).toContain(F.tiles[idx(x, y)]); }
      for (const k of Object.keys(F.signs)) expect(inR(+k % F.w, Math.floor(+k / F.w))).toBe(false);
      const H = houseRect(lv);
      for (const B of [H, coopRect(3), barnRect(3)]) for (let y = B.y; y < B.y + B.h; y++) for (let x = B.x; x < B.x + B.w; x++) expect(inR(x, y)).toBe(false);
    }
    expect(inR(SHIP_AT.x, SHIP_AT.y) || inR(COLLECT_AT.x, COLLECT_AT.y)).toBe(false);
    for (const p of Object.values(TECH_PROPS)) if (p.map === 'farm') expect(inR(p.x, p.y)).toBe(false);
    const out = Object.values(buildPen().warps).find((w) => w.to === 'farm')!;
    expect([out.x, out.y]).toEqual([R.door.x, R.door.y + 1]);
  });
  it('還沒蓋：預定地告示牌在新位置', () => {
    const F = buildFarm(1, {});
    expect(F.signs[idx(R.door.x, R.door.y)]).toContain('蠶房');
  });
  it('舊存檔：人站在新蠶房底下移到門口、那塊地的院子擺設收回背簍，蠶照舊', () => {
    const S = newGame('a', 'player', 30); S.builds = { silkroom: 1 } as Record<string, 1>; S.map = 'farm'; S.x = R.x; S.y = R.y + 1;
    S.animals = [{ id: 'w1', kind: 'silkworm', name: 'w', love: 3, fed: true, petted: false, ready: true, days: 4, baby: 0 }] as never;
    S.decor = [{ k: 'stonelamp', m: 'farm', x: R.x + 1, y: R.y }, { k: 'stonelamp', m: 'farm', x: 12, y: 3 }] as never;
    const M = migrate(JSON.parse(JSON.stringify(S)));
    expect([M.x, M.y]).toEqual([R.door.x, R.door.y + 1]);
    expect(M.decor.length).toBe(1); expect(M.decorBag.stonelamp).toBe(1);
    expect(M.animals[0].kind).toBe('silkworm'); expect(M.builds.silkroom).toBe(1);
  });
});

describe('所有擴建的最大範圍都不能放擺設（12-18 她問）', () => {
  it('房子 5 級、雞舍 3 級、大穀倉 3 級、溫泉 5 級、蠶房：整塊加門口那排都是預留地', async () => {
    const { springRect, SPRING_MAX } = await import('../src/world/farmMap');
    const rects = [houseRect(5), coopRect(3), barnRect(3), SILKROOM].map((B) => ({ x0: B.x, y0: B.y, x1: B.x + B.w - 1, y1: B.y + B.h }));
    for (let lv = 0; lv <= SPRING_MAX; lv++) rects.push(springRect(lv));
    for (const R of rects) for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) expect(reservedLot(x, y), x + ',' + y).toBe(true);
  });
});

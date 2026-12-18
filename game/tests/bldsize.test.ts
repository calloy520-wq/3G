/* 12-18 她要雞舍、大穀倉升級時外觀佔地也變大（像住宅） */
import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { COLLECT_AT, SHIP_AT } from '../src/core/idle';
import { TECH_PROPS } from '../src/data/recipes';
import { barnRect, buildFarm, coopRect, idx, reservedLot, START } from '../src/world/farmMap';
import { buildBarn, buildCoop } from '../src/world/interiors';
import { findPath } from '../src/world/path';
import { animalSprites, stepAnimals } from '../src/scenes/critters';
import { SOLID, type MapData } from '../src/world/types';

const walk = (M: MapData) => (x: number, y: number) => x >= 0 && y >= 0 && x < M.w && y < M.h && !SOLID.has(M.tiles[y * M.w + x]) && M.tiles[y * M.w + x] !== 'D';
const goal = (x: number, y: number) => (a: number, b: number) => Math.abs(a - x) + Math.abs(b - y) <= 1;
const builds = (c: number, b: number) => ({ silkroom: 1, field2: 1, fold: 1, sty: 1, ...(c >= 2 ? { coop2: 1 } : {}), ...(c >= 3 ? { coop3: 1 } : {}), ...(b >= 2 ? { barn2: 1 } : {}), ...(b >= 3 ? { barn3: 1 } : {}) }) as Record<string, 1>;

describe('雞舍、大穀倉外觀跟等級變大', () => {
  it('每級佔地變大、用自己的圖，門口走得到、進得去出得來', () => {
    let prevC = 0, prevB = 0;
    for (const lv of [1, 2, 3]) {
      const F = buildFarm(5, builds(lv, lv)), ok = walk(F), C = coopRect(lv), B = barnRect(lv);
      expect(C.w * C.h).toBeGreaterThan(prevC); expect(B.w * B.h).toBeGreaterThan(prevB); prevC = C.w * C.h; prevB = B.w * B.h;
      const bc = F.buildings.find((b) => b.id === 'coop')!, bb = F.buildings.find((b) => b.id === 'barn')!;
      expect([bc.x, bc.y, bc.w, bc.h]).toEqual([C.x, C.y, C.w, C.h]); expect([bb.x, bb.y, bb.w, bb.h]).toEqual([B.x, B.y, B.w, B.h]);
      expect(bc.img).toBe(lv === 1 ? 'bld/coop.webp' : 'bld/coop' + lv + '.webp'); expect(bb.img).toBe(lv === 1 ? 'bld/barn.webp' : 'bld/barn' + lv + '.webp');
      for (const [R, to] of [[C, 'coop'], [B, 'barn']] as const) {
        expect(F.warps[idx(R.door.x, R.door.y)]?.to).toBe(to);
        expect(findPath(F.w, F.h, ok, START.x, START.y, goal(R.door.x, R.door.y + 1)), to + lv).not.toBeNull();
        for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) { expect(reservedLot(x, y)).toBe(true); expect(['K', 'D']).toContain(F.tiles[idx(x, y)]); }
      }
      const out = (M: MapData) => Object.values(M.warps).find((w) => w.to === 'farm')!;
      expect([out(buildCoop(lv)).x, out(buildCoop(lv)).y]).toEqual([C.door.x, C.door.y + 1]); expect([out(buildBarn(lv)).x, out(buildBarn(lv)).y]).toEqual([B.door.x, B.door.y + 1]);
      /* 兩棟不重疊、不壓到出貨箱、收集箱、告示牌和其他擺設 */
      for (let y = C.y; y < C.y + C.h; y++) for (let x = C.x; x < C.x + C.w; x++) expect(x >= B.x && x < B.x + B.w && y >= B.y && y < B.y + B.h).toBe(false);
      for (const R of [C, B]) {
        const hit = (x: number, y: number) => x >= R.x && x < R.x + R.w && y >= R.y && y <= R.y + R.h;
        expect(hit(SHIP_AT.x, SHIP_AT.y) || hit(COLLECT_AT.x, COLLECT_AT.y)).toBe(false);
        for (const p of Object.values(TECH_PROPS)) if (p.map === 'farm') expect(hit(p.x, p.y)).toBe(false);
        for (const k of Object.keys(F.signs)) expect(hit(+k % F.w, Math.floor(+k / F.w))).toBe(false);
      }
    }
  });
  it('舊存檔已經擴建過：照等級換外觀；人站在變大的房子底下會移到門口、院子擺設收回背包', () => {
    const S = newGame('a', 'player', 30); S.builds = builds(3, 3); S.map = 'farm'; S.x = 26; S.y = 2;
    S.decor = [{ k: 'stonelamp', m: 'farm', x: 38, y: 2 }] as never;
    const M = migrate(JSON.parse(JSON.stringify(S)));
    const C = coopRect(3); expect([M.x, M.y]).toEqual([C.door.x, C.door.y + 1]);
    expect(M.decor.length).toBe(0); expect(M.decorBag.stonelamp).toBe(1);
  });
  it('擴建當下剛好站在新房子底下的動物，會重新找草地，不卡在牆裡', () => {
    const S = newGame('a', 'player', 3); S.minutes = 10 * 60;
    S.animals = [{ id: 'h1', kind: 'chicken', name: 'h', love: 0, fed: false, petted: false, ready: false, days: 0, baby: 0 }] as never;
    let F = buildFarm(1, builds(1, 1));
    stepAnimals(S, F, 0.1);
    const sp = animalSprites(S, F)[0]; expect(sp).toBeTruthy();
    /* 把牠放到 3 級雞舍會蓋到的地方，再蓋起來 */
    S.builds = builds(3, 1); F = buildFarm(1, S.builds);
    for (let t = 0; t < 20; t++) stepAnimals(S, F, 0.25);
    for (const a of animalSprites(S, F)) expect(['G'], a.x + ',' + a.y).toContain(F.tiles[idx(Math.round(a.x), Math.round(a.y))]);
  });
});

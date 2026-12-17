import { rng } from '../core/rng';

/* 自家農場 40×30：北邊是家和往鎮上的路，中間是田，東北是牧場，東南是樹林，南邊是河。
   格子代號：g 草地、p 路、s 田、f 籬笆、G 牧草、t 松樹、y 柳樹、P 老梨樹、w 水、b 橋、
   H 房子、K 雞舍牛棚、D 門、E 出口、n 告示牌、L 水井 */
export const FW = 40, FH = 30;
export const FIELD = { x0: 3, y0: 9, x1: 18, y1: 20 };
export const PASTURE = { x0: 24, y0: 1, x1: 38, y1: 12 };
export const FOREST = { x0: 24, y0: 15, x1: 38, y1: 25 };
export const HOUSE = { x: 2, y: 2, w: 3, h: 3, door: { x: 3, y: 4 } };
/* 房子五個等級佔地不同：每級寬一格（3～7），門永遠在 y=4，往右、往上長。
   HOME_LOT 是府邸的大小，一開始就留空（她 12-17）：不長樹、不能放擺設 */
export const HOME_LOT = { x0: 2, y0: 1, x1: 8, y1: 5 };
export const inHomeLot = (x: number, y: number) => x >= HOME_LOT.x0 && x <= HOME_LOT.x1 && y >= HOME_LOT.y0 && y <= HOME_LOT.y1;
export function houseRect(lv: number) {
  const H = HOUSES[Math.max(1, Math.min(5, lv || 1))], y = H.h >= 4 ? 1 : 2;
  return { x: 2, y, w: H.w, h: 5 - y, door: { x: H.door, y: 4 } };
}
export const COOP = { x: 27, y: 2, w: 3, h: 3, door: { x: 28, y: 4 } };
export const BARN = { x: 32, y: 2, w: 4, h: 3, door: { x: 33, y: 4 } };
export const START = { x: 3, y: 5 };

import { withBldAt, type MapData, type Warp } from './types';
import { HOUSES } from '../data/nature';
export { SOLID } from './types';
export const idx = (x: number, y: number) => y * FW + x;

export function buildFarm(houseLv = 1): MapData {
  const HO = houseRect(houseLv);
  const t: string[] = new Array(FW * FH).fill('g');
  const signs: Record<number, string> = {}, warps: Record<number, Warp> = {};
  const set = (x: number, y: number, v: string) => { t[idx(x, y)] = v; };
  const get = (x: number, y: number) => t[idx(x, y)];
  let x: number, y: number;
  for (x = 0; x < FW; x++) { set(x, 0, 't'); set(x, FH - 1, 't'); set(x, FH - 3, 'w'); set(x, FH - 2, 'w'); }
  for (y = 0; y < FH - 3; y++) { set(0, y, 't'); set(FW - 1, y, 't'); }
  set(21, FH - 3, 'b'); set(22, FH - 3, 'b'); set(21, FH - 2, 'b'); set(22, FH - 2, 'b');
  for (y = HO.y; y < HO.y + HO.h; y++) for (x = HO.x; x < HO.x + HO.w; x++) set(x, y, 'H');
  set(HO.door.x, HO.door.y, 'D'); warps[idx(HO.door.x, HO.door.y)] = { to: 'house', x: 0, y: 0, name: '家' };
  const pearX = HOME_LOT.x1 + 2; set(pearX, 3, 'P');
  for (x = 2; x <= 23; x++) set(x, 6, 'p');
  for (y = 1; y <= 5; y++) { set(14, y, 'p'); set(15, y, 'p'); }
  set(HO.door.x, 5, 'p');
  set(14, 0, 'E'); set(15, 0, 'E');
  warps[idx(14, 0)] = { to: 'village', x: 28, y: 28, name: '桃源鎮' }; warps[idx(15, 0)] = { to: 'village', x: 29, y: 28, name: '桃源鎮' };
  for (y = 7; y <= 8; y++) { set(8, y, 'p'); set(9, y, 'p'); }
  for (y = 7; y <= FH - 4; y++) set(21, y, 'p');
  for (x = 2; x <= 19; x++) { set(x, 8, 'f'); set(x, 21, 'f'); }
  for (y = 8; y <= 21; y++) { set(2, y, 'f'); set(19, y, 'f'); }
  set(8, 8, 'p'); set(9, 8, 'p');
  for (y = FIELD.y0; y <= FIELD.y1; y++) for (x = FIELD.x0; x <= FIELD.x1; x++) set(x, y, isField(x, y) ? 's' : 'p');
  set(5, 7, 'L');
  for (y = PASTURE.y0; y <= PASTURE.y1; y++) for (x = PASTURE.x0; x <= PASTURE.x1; x++) {
    const edge = x === PASTURE.x0 || x === PASTURE.x1 || y === PASTURE.y0 || y === PASTURE.y1;
    set(x, y, edge ? 'f' : 'G');
  }
  set(PASTURE.x0, 6, 'p'); set(PASTURE.x0, 7, 'p'); set(23, 7, 'p');
  for (const B of [COOP, BARN]) {
    for (y = B.y; y < B.y + B.h; y++) for (x = B.x; x < B.x + B.w; x++) set(x, y, 'K');
    set(B.door.x, B.door.y, 'D');
  }
  warps[idx(COOP.door.x, COOP.door.y)] = { to: 'coop', x: 0, y: 0, name: '雞舍' };
  warps[idx(BARN.door.x, BARN.door.y)] = { to: 'barn', x: 0, y: 0, name: '牛棚' };
  set(7, 7, 'n'); signs[idx(7, 7)] = '田地：清掉雜草、石頭、樹枝，翻土、播種、澆水。下雨天會自動澆好。';
  set(13, 1, 'n'); signs[idx(13, 1)] = '往桃源鎮';
  set(20, 25, 'n'); signs[idx(20, 25)] = '河邊';
  set(23, 14, 'n'); signs[idx(23, 14)] = '樹林：撿樹枝、敲石頭';
  set(23, 5, 'n'); signs[idx(23, 5)] = '牧場';
  set(37, 20, 'n'); signs[idx(37, 20)] = '往後山：礦脈、藥草、山中小潭';
  for (const [px, py] of [[6, 1], [11, 1], [17, 2], [20, 3], [3, 7], [22, 1], [12, 5]]) if (get(px, py) === 'g' && !inHomeLot(px, py) && !(Math.abs(px - pearX) <= 1 && py <= 4)) set(px, py, 't');
  for (const px of [4, 9, 14, 17, 26, 31, 36]) set(px, 24, 'y');
  const r = rng(77);
  for (y = FOREST.y0; y <= FOREST.y1; y++) for (x = FOREST.x0; x <= FOREST.x1; x++) if (get(x, y) === 'g' && r() < 0.16) set(x, y, 't');
  for (y = 15; y <= 21; y++) for (x = 31; x <= 37; x++) if (get(x, y) === 't') set(x, y, 'g');
  for (y = 17; y <= 19; y++) for (x = 33; x <= 35; x++) set(x, y, 'A');   /* 溫泉（還沒挖是冒熱氣的石縫） */
  for (x = 36; x <= 38; x++) { set(x, 21, 'p'); set(x, 22, 'p'); }
  set(39, 21, 'E'); set(39, 22, 'E');
  warps[idx(39, 21)] = { to: 'hill', x: 1, y: 12, name: '後山' }; warps[idx(39, 22)] = { to: 'hill', x: 1, y: 13, name: '後山' };
  const buildings = [
    { id: 'home', ...HO, label: '家', img: 'bld/home' + Math.max(1, Math.min(5, houseLv)) + '.webp', front: { x: HO.door.x, y: HO.door.y + 1 } },
    { id: 'coop', ...COOP, label: '雞舍', img: 'bld/coop.webp', front: { x: COOP.door.x, y: COOP.door.y + 1 } },
    { id: 'barn', ...BARN, label: '牛棚', img: 'bld/barn.webp', front: { x: BARN.door.x, y: BARN.door.y + 1 } }
  ].map(({ door: _d, ...b }) => b);
  return withBldAt({ id: 'farm', name: '自家農場', w: FW, h: FH, tiles: t, signs, warps, buildings, homes: [], bldAt: {}, outdoor: true });
}

/* 田分成 12 塊固定的 3×3（她 12-15），塊和塊中間是走道，不能翻土 */
export const inFieldRect = (x: number, y: number) => x >= FIELD.x0 && x <= FIELD.x1 && y >= FIELD.y0 && y <= FIELD.y1;
export const isFieldPath = (x: number, y: number) => inFieldRect(x, y) && ((x - FIELD.x0) % 4 === 3 || (y - FIELD.y0) % 4 === 3);
export const isField = (x: number, y: number) => inFieldRect(x, y) && !isFieldPath(x, y);

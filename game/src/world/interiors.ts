import type { MapData, Warp } from './types';
import { BARN, COOP, houseRect } from './farmMap';

/* 屋內：W 牆、U 匾額（擴建）、M 窗、F 地板、B 床、k 灶台、T 桌、C 儲物箱、O 出口、N 雞窩、R 飼料槽、Z 乾草 */
const HOUSE_ROWS: Record<number, string[]> = {
  1: ['WWUWMWWW', 'WBBFFkFW', 'WBBFTFFW', 'WFFFFFFW', 'WFFFFFFW', 'WWWOWWWW'],
  2: ['WWUWMWMWWW', 'WBBFFFCFkW', 'WBBFFFFFFW', 'WFFFTTFFFW', 'WFFFFFFFFW', 'WFFFFFFFFW', 'WWWWWOWWWW'],
  3: ['WWWUWWMWWMWW', 'WBBFFFFFCFkW', 'WBBFFFFFFFFW', 'WFFFFTTFFFFW', 'WFFFFTTFFFFW', 'WFFFFFFFFFFW', 'WFFFFFFFFFFW', 'WWWWWOWWWWWW'],
  4: ['WWWMWWUWWWMWWW', 'WBBFFFFFFFCCkW', 'WBBFFFFFFFFFFW', 'WFFFFFTTFFFFFW', 'WFFFFFTTFFFFFW', 'WFFFFFFFFFFFFW', 'WFFFFFFFFFFFFW', 'WFFFFFFFFFFFFW', 'WWWWWWOWWWWWWW'],
  5: ['WWWMWWWUWWWWMWWW', 'WBBFFFFFFFFFCCkW', 'WBBFFFFFFFFFFFFW', 'WFFFFFFTTTFFFFFW', 'WFFFFFFTTTFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WWWWWWWOWWWWWWWW']
};
function interior(id: string, name: string, rows: string[], exitTo: { x: number; y: number }): MapData {
  const h = rows.length, w = rows[0].length, t: string[] = [], warps: Record<number, Warp> = {};
  let entry = { x: 1, y: 1 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x]; t[y * w + x] = c;
    if (c === 'O') { warps[y * w + x] = { to: 'farm', x: exitTo.x, y: exitTo.y, name: '農場' }; entry = { x, y: y - 1 }; }
  }
  return { id, name, w, h, tiles: t, signs: {}, warps, buildings: [], homes: [], bldAt: {}, outdoor: false, entry };
}
export function buildHouse(lv: number): MapData {
  const H = houseRect(lv), names = ['', '茅草屋', '瓦房', '三合院', '四合院', '府邸'];
  return interior('house', names[Math.max(1, Math.min(5, lv))], HOUSE_ROWS[Math.max(1, Math.min(5, lv))], { x: H.door.x, y: H.door.y + 1 });
}
export const buildCoop = () => interior('coop', '雞舍', ['WWMWWMWW', 'WNNFFRRW', 'WFFFFFFW', 'WFFFFFFW', 'WFFFFFFW', 'WWWWOWWW'], { x: COOP.door.x, y: COOP.door.y + 1 });
export const buildBarn = () => interior('barn', '牛棚', ['WWMWWWWMWW', 'WZZFFFFRRW', 'WFFFFFFFFW', 'WFFFFFFFFW', 'WFFFFFFFFW', 'WFFFFFFFFW', 'WWWWWOWWWW'], { x: BARN.door.x, y: BARN.door.y + 1 });

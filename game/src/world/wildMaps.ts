import { rng } from '../core/rng';
import { BEACH_DECO, BEACH_SPOTS, HILL_SPOTS } from '../data/nature';
import type { MapData, Warp } from './types';

/* 後山 34×24（從農場樹林東邊出去）：北邊石壁有礦脈 I、林子裡有藥草 Y、採集點 Z、東南有瀑布小潭（瀑布在潭北邊 x22-28,y11-13，一張大圖）。
   格子代號另有：c 石壁、I 礦脈、Y 藥草、Z 採集點 */
export function buildHill(): MapData {
  const W = 34, H = 24, t: string[] = [], signs: Record<number, string> = {}, warps: Record<number, Warp> = {}, r = rng(4242);
  const set = (x: number, y: number, v: string) => { t[y * W + x] = v; }, get = (x: number, y: number) => t[y * W + x];
  let x: number, y: number;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) set(x, y, (x === 0 || y === 0 || x === W - 1 || y === H - 1) ? 't' : 'g');
  for (x = 1; x < W - 1; x++) set(x, 1, 'c');
  for (y = 11; y <= 13; y++) for (x = 22; x <= 28; x++) set(x, y, 'c');   /* 瀑布岩壁（走不過去，畫在 draw.ts 的 waterfall） */
  set(31, 2, 'c'); set(32, 2, 'c'); set(32, 3, 'c');
  const POND = [[22, 28], [21, 29], [21, 29], [21, 29], [21, 28], [23, 27]];   /* y14-19 每排的左右邊，圓一點的潭 */
  POND.forEach(([a, b], i) => { for (x = a; x <= b; x++) set(x, 14 + i, 'w'); });
  for (x = 1; x <= 17; x++) { set(x, 12, 'p'); set(x, 13, 'p'); }
  for (y = 4; y <= 12; y++) set(16, y, 'p');
  for (x = 17; x <= 20; x++) set(x, 16, 'p');
  for (y = 13; y <= 16; y++) set(17, y, 'p');
  for (x = 8; x <= 25; x++) set(x, 4, 'p');
  set(0, 12, 'E'); set(0, 13, 'E');
  warps[12 * W] = { to: 'farm', x: 58, y: 21, name: '自家農場' }; warps[13 * W] = { to: 'farm', x: 58, y: 22, name: '自家農場' };
  for (const [px, py] of [[6, 2], [10, 2], [14, 2], [19, 2], [24, 2], [28, 3], [31, 6]]) set(px, py, 'I');
  for (const [px, py] of [[4, 8], [9, 7], [12, 16], [5, 18], [9, 20], [20, 9], [26, 8], [31, 12], [14, 21], [24, 21]]) set(px, py, 'Y');
  set(3, 11, 'n'); signs[11 * W + 3] = '後山：西北角石壁上有礦坑洞口（一層層往下挖，越深礦越好；鬆土用鋤頭挖）；北邊石壁有礦脈（十字鎬）、陶土坑；林子裡有藥草、竹叢（斧頭）、蜂巢（捕蟲網）、桑樹、野莓、栗子樹、野花；小潭邊有蘆葦、可以釣魚。樹枝石頭每天會重新長。\n大石：銅礦 34%、煤炭 25%、鐵礦 20%、玉石 6%；小石頭：銅礦 20%、煤炭 15%、鐵礦 5%';
  const spots: Record<number, string> = {};
  for (const [k, sx, sy] of HILL_SPOTS) { set(sx, sy, 'Z'); spots[sy * W + sx] = k; }
  for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) if (get(x, y) === 'g' && r() < 0.17 && !(x < 4 && y > 9 && y < 16) && !(x >= 19 && x <= 31 && y >= 10 && y <= 21) && !(x >= 22 && x <= 29 && y >= 8)) set(x, y, r() < 0.2 ? 'y' : 't');
  set(2, 2, 'g'); set(2, 3, 'g'); set(2, 1, 'E'); warps[1 * W + 2] = { to: 'mine', x: 0, y: 0, name: '礦坑' };   /* 西北角石壁的礦坑洞口（12-16），洞口前清空 */
  return { id: 'hill', name: '後山', w: W, h: H, tiles: t, signs, warps, buildings: [], homes: [], bldAt: {}, spots, outdoor: true, entry: { x: 1, y: 12 } };
}

/* 海邊 36×24（從鎮上東邊出去）：上面草地、中間沙灘 a、下面大海 w；曬鹽池、潮池是採集點 Z */
export function buildBeach(): MapData {
  const W = 36, H = 24, t: string[] = [], signs: Record<number, string> = {}, warps: Record<number, Warp> = {}, r = rng(5151);
  const set = (x: number, y: number, v: string) => { t[y * W + x] = v; };
  let x: number, y: number;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) set(x, y, y <= 6 ? 'g' : y <= 16 ? 'a' : 'w');
  for (x = 0; x < W; x++) set(x, 0, 't');
  for (y = 0; y <= 16; y++) { set(0, y, 't'); set(W - 1, y, 't'); }
  for (x = 1; x <= 8; x++) set(x, 11, 'p');
  set(0, 11, 'E'); warps[11 * W] = { to: 'village', x: 56, y: 12, name: '桃源鎮' };
  for (x = 2; x < W - 1; x++) if (r() < 0.12) set(x, 1 + Math.floor(r() * 3), 't');
  set(3, 10, 'n'); signs[10 * W + 3] = '海邊：曬鹽池倒海水、隔天收鹽；沙灘每天會沖上貝殼、海帶、海星，偶爾有珊瑚；潮池用捕蟲網撈螃蟹蝦子；有釣竿就能海釣';
  const spots: Record<number, string> = {};
  for (const [k, sx, sy] of BEACH_SPOTS) { set(sx, sy, 'Z'); spots[sy * W + sx] = k; }
  const deco: Record<number, number> = {}, decoList = BEACH_DECO.slice();
  decoList.forEach((d, i) => { deco[d.y * W + d.x] = i; set(d.x, d.y, 'o'); });
  return { id: 'beach', name: '海邊', w: W, h: H, tiles: t, signs, warps, buildings: [], homes: [], bldAt: {}, spots, deco, decoList, outdoor: true, entry: { x: 1, y: 11 } };
}

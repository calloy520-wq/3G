import { rng } from '../core/rng';
import { BEACH_DECO, BEACH_REEFS, BEACH_SPOTS, HILL_LATE_SPOTS, HILL_SPOTS } from '../data/nature';
import type { MapData, Warp } from './types';

/* 後山 34×24（從農場樹林東邊出去）：北邊石壁有礦脈 I、林子裡有藥草 Y、採集點 Z。
   東北角是貼著地圖邊的大瀑布（12-18 她要「貼邊邊、做得夠厲害」）：岩壁 x20-32,y1-5 走不過去（圖畫在 draw.ts 的 waterfall），
   瀑布潭 y6-11；潭左岸「山泉石盆」、右岸「濕岩石耳」是瀑布特產採集點。
   格子代號另有：c 石壁、I 礦脈、Y 藥草、Z 採集點 */
/* 12-18 釣魚告示牌位置（舊存檔當天落在這格的雜物、沙灘撿拾物在 migrate 拿掉） */
export const LAKE_SIGN = { x: 25, y: 12 }, SEA_SIGN = { x: 15, y: 16 };
export const DRIFT_SIGN = { x: 4, y: 14 };   /* 後山入口旁「四季飄飄」牌子 */
export const FALL = { x0: 20, x1: 32, y0: 1, y1: 5 };   /* 瀑布岩壁 */
export function buildHill(): MapData {
  const W = 34, H = 24, t: string[] = [], signs: Record<number, string> = {}, posts: Record<number, string[]> = {}, warps: Record<number, Warp> = {}, r = rng(4242);
  const set = (x: number, y: number, v: string) => { t[y * W + x] = v; }, get = (x: number, y: number) => t[y * W + x];
  let x: number, y: number;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) set(x, y, (x === 0 || y === 0 || x === W - 1 || y === H - 1) ? 't' : 'g');
  for (x = 1; x < W - 1; x++) set(x, 1, 'c');
  for (y = FALL.y0; y <= FALL.y1; y++) for (x = FALL.x0; x <= FALL.x1; x++) set(x, y, 'c');
  const POND = [[21, 31], [20, 31], [19, 31], [19, 31], [20, 30], [22, 28]];   /* y6-11 每排的左右邊，圓一點的大潭 */
  POND.forEach(([a, b], i) => { for (x = a; x <= b; x++) set(x, 6 + i, 'w'); });
  for (x = 1; x <= 17; x++) { set(x, 12, 'p'); set(x, 13, 'p'); }
  for (y = 4; y <= 12; y++) set(16, y, 'p');
  for (x = 18; x <= 24; x++) set(x, 12, 'p');   /* 往潭南岸 */
  for (x = 8; x <= 18; x++) set(x, 4, 'p');
  for (y = 5; y <= 6; y++) set(18, y, 'p'); set(19, 6, 'p');   /* 往山泉石盆 */
  set(0, 12, 'E'); set(0, 13, 'E');
  warps[12 * W] = { to: 'farm', x: 58, y: 21, name: '自家農場' }; warps[13 * W] = { to: 'farm', x: 58, y: 22, name: '自家農場' };
  for (const [px, py] of [[4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2], [17, 2]]) set(px, py, 'I');
  for (const [px, py] of [[4, 8], [9, 7], [12, 16], [5, 18], [9, 20], [14, 10], [27, 16], [31, 12], [14, 21], [24, 21]]) set(px, py, 'Y');
  set(3, 11, 'n'); signs[11 * W + 3] = '@hill'; posts[11 * W + 3] = ['📋 後山說明（點我）'];   /* 12-18 她：說明不夠明白→分類面板（scenes/guidesign.ts），牌子一直顯示字 */
  set(LAKE_SIGN.x, LAKE_SIGN.y, 'n'); signs[LAKE_SIGN.y * W + LAKE_SIGN.x] = '@lake'; posts[LAKE_SIGN.y * W + LAKE_SIGN.x] = ['🎣 這裡釣什麼（點我）'];   /* 12-18 潭邊告示牌 */
  const spots: Record<number, string> = {};
  for (const [k, sx, sy] of HILL_SPOTS) { set(sx, sy, 'Z'); spots[sy * W + sx] = k; }
  for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) if (get(x, y) === 'g' && r() < 0.17 && !(x < 4 && y > 9 && y < 16) && !(x >= 17 && y <= 14)) set(x, y, r() < 0.2 ? 'y' : 't');
  for (const [k, sx, sy] of HILL_LATE_SPOTS) { set(sx, sy, 'Z'); spots[sy * W + sx] = k; }
  set(DRIFT_SIGN.x, DRIFT_SIGN.y, 'n'); signs[DRIFT_SIGN.y * W + DRIFT_SIGN.x] = '@drift'; posts[DRIFT_SIGN.y * W + DRIFT_SIGN.x] = ['🍃 四季飄飄（點我）'];   /* 點泡泡小遊戲（scenes/drift.ts）；放在隨機樹之後，原本的樹不會跑位 */
  set(2, 2, 'g'); set(2, 3, 'g'); set(2, 1, 'E'); warps[1 * W + 2] = { to: 'mine', x: 0, y: 0, name: '礦坑' };   /* 西北角石壁的礦坑洞口（12-16），洞口前清空 */
  return { id: 'hill', name: '後山', w: W, h: H, tiles: t, signs, posts, warps, buildings: [], homes: [], bldAt: {}, spots, outdoor: true, entry: { x: 1, y: 12 } };
}

/* 海邊 36×24（從鎮上東邊出去）：上面草地、中間沙灘 a、下面大海 w；曬鹽池、潮池是採集點 Z */
export function buildBeach(): MapData {
  const W = 36, H = 24, t: string[] = [], signs: Record<number, string> = {}, posts: Record<number, string[]> = {}, warps: Record<number, Warp> = {}, r = rng(5151);
  const set = (x: number, y: number, v: string) => { t[y * W + x] = v; };
  let x: number, y: number;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) set(x, y, y <= 6 ? 'g' : y <= 16 ? 'a' : 'w');
  for (x = 0; x < W; x++) set(x, 0, 't');
  for (y = 0; y <= 16; y++) { set(0, y, 't'); set(W - 1, y, 't'); }
  for (x = 1; x <= 8; x++) set(x, 11, 'p');
  set(0, 11, 'E'); warps[11 * W] = { to: 'village', x: 56, y: 12, name: '桃源鎮' };
  for (x = 2; x < W - 1; x++) if (r() < 0.12) set(x, 1 + Math.floor(r() * 3), 't');
  set(3, 10, 'n'); signs[10 * W + 3] = '@beach'; posts[10 * W + 3] = ['📋 海邊說明（點我）'];
  set(SEA_SIGN.x, SEA_SIGN.y, 'n'); signs[SEA_SIGN.y * W + SEA_SIGN.x] = '@sea'; posts[SEA_SIGN.y * W + SEA_SIGN.x] = ['🎣 這裡釣什麼（點我）'];   /* 12-18 海邊釣魚告示牌 */
  const spots: Record<number, string> = {};
  for (const [k, sx, sy] of [ ...BEACH_SPOTS, ...BEACH_REEFS ]) { set(sx, sy, 'Z'); spots[sy * W + sx] = k; }
  const deco: Record<number, number> = {}, decoList = BEACH_DECO.slice();
  decoList.forEach((d, i) => { deco[d.y * W + d.x] = i; set(d.x, d.y, 'o'); });
  return { id: 'beach', name: '海邊', w: W, h: H, tiles: t, signs, posts, warps, buildings: [], homes: [], bldAt: {}, spots, deco, decoList, outdoor: true, entry: { x: 1, y: 11 } };
}

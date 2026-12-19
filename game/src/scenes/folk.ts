import { seasonOf, weatherOf } from '../core/calendar';
import { projectsDone } from '../core/spend';
import type { GameState } from '../core/state';
import { at, type MapData } from '../world/types';

/* 路人街坊（12-19 她：「增加更多的路人居民？沒臉也可以」「海邊後山也要一些」）
   不能互動、不存檔、沒有臉，只在路上走來走去讓街上熱鬧。鎮上建設蓋越多人越多。
   每張地圖最多 10 個，只在鎮上、海邊、後山出現。外觀是 assets/npc/folk/ 的圖（render/draw.ts drawFolk），圖沒載到才用程式畫。 */
export type FolkHat = 'straw' | 'scarf' | 'cap' | 'bun' | 'none';
export type FolkItem = 'basket' | 'pole' | 'wood' | 'rod' | 'herb' | 'fan' | 'none';
export interface FolkLook { img?: string; hat: FolkHat; item: FolkItem; robe: string; sash: string; hair: string; skin: string; }
export interface Folk extends FolkLook { x: number; y: number; flip: boolean; moving: boolean; umbrella: boolean; }
interface Walker extends Folk { tx: number; ty: number; dx: number; dy: number; wait: number; }

const ROBES = ['#6d8fb3', '#a2b86c', '#c98a6b', '#8f7bb0', '#d0b27a', '#7aa69c', '#b8746f', '#9a9a86', '#c7a2b4', '#5f7f6a'];
const SASH = ['#f0e4c8', '#7a5a3a', '#d6c06a', '#e9b8b0', '#3f5a74'];
const HAIR = ['#2b2220', '#3a2a22', '#4a3a30', '#5a4a40', '#6b5a50'];
const SKIN = ['#f6dcc4', '#efcfb2', '#e6c09f'];

/* 每張地圖會出現哪些打扮：鎮上是街坊小販，海邊是漁夫拾貝的，後山是樵夫採藥的 */
/* 第三欄＝Gemini 畫的圖 assets/npc/folk/<名>.webp（12-19，沒臉 Q 版、朝右走）；圖還沒載到時用前兩欄程式畫 */
const LOOKS: Record<string, [FolkHat, FolkItem, string][]> = {
  village: [['straw', 'pole', 'pole'], ['scarf', 'basket', 'basket'], ['cap', 'fan', 'scholar'], ['bun', 'basket', 'flower'], ['none', 'none', 'elder']],
  beach: [['straw', 'rod', 'fisher'], ['scarf', 'basket', 'shell'], ['none', 'none', 'traveler'], ['straw', 'pole', 'pole']],
  hill: [['straw', 'wood', 'wood'], ['scarf', 'herb', 'herb'], ['none', 'none', 'traveler'], ['none', 'none', 'elder']]
};
/* 走哪種格子：鎮上走路和廣場、橋；海邊走沙灘；後山走小路 */
const FLOOR: Record<string, string> = { village: 'pqb', beach: 'ap', hill: 'pg' };

/* 這張地圖現在該有幾個路人：深夜少、下雨少（帶傘），鎮上每蓋一項建設多一個 */
export function folkCount(S: GameState, mapId: string): number {
  if (!LOOKS[mapId]) return 0;
  const m = S.minutes % 1440, night = m >= 21 * 60 || m < 6 * 60, eve = m >= 19 * 60;
  let n = mapId === 'village' ? 4 + projectsDone(S) : mapId === 'beach' ? (seasonOf(S.day) === 1 ? 5 : 3) : 3;
  if (weatherOf(S.day) !== 'sun') n = Math.ceil(n * 0.6);
  if (night) n = mapId === 'village' ? Math.min(2, n) : 0; else if (eve) n = Math.ceil(n * 0.6);
  return Math.min(10, n);
}

let W: Walker[] = [], onMap = '', seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
const floorOk = (M: MapData, ok: (x: number, y: number) => boolean, x: number, y: number) => FLOOR[M.id]?.includes(at(M, x, y)) && ok(x, y);

function spawn(M: MapData, ok: (x: number, y: number) => boolean, i: number, avoid?: { x: number; y: number }): Walker | null {
  for (let t = 0; t < 60; t++) {
    const x = 1 + Math.floor(rnd() * (M.w - 2)), y = 1 + Math.floor(rnd() * (M.h - 2));
    if (!floorOk(M, ok, x, y) || (avoid && Math.abs(avoid.x - x) + Math.abs(avoid.y - y) < 3)) continue;
    const [hat, item, im] = LOOKS[M.id][(i + Math.floor(rnd() * 3)) % LOOKS[M.id].length];
    return { x, y, tx: x, ty: y, dx: 0, dy: 0, wait: rnd() * 2, flip: rnd() < 0.5, moving: false, umbrella: false,
      img: 'npc/folk/' + im + '.webp', hat, item, robe: pick(ROBES), sash: pick(SASH), hair: pick(HAIR), skin: pick(SKIN) };
  }
  return null;
}

/* 每一幀推一下：換地圖重新撒人；人數照時段增減（新來的從畫面邊緣的路上冒出來就好，不用走進來） */
export function stepFolk(S: GameState, M: MapData, dt: number, walkable: (x: number, y: number) => boolean, me?: { x: number; y: number }) {
  if (onMap !== M.id) { W = []; onMap = M.id; seed = (S.day * 7919 + M.id.length * 131 + S.minutes) % 2147483646 + 1; }
  const want = folkCount(S, M.id);
  while (W.length > want) W.pop();
  for (let i = W.length; i < want; i++) { const f = spawn(M, walkable, i, me); if (!f) break; W.push(f); }
  const rain = weatherOf(S.day) === 'rain';
  for (const f of W) {
    f.umbrella = rain && f.item !== 'pole' && f.item !== 'wood';
    const ddx = f.tx - f.x, ddy = f.ty - f.y, dist = Math.abs(ddx) + Math.abs(ddy);
    if (dist > 0.02) { const sp = Math.min(dist, dt * 1.5); f.x += ddx / dist * sp; f.y += ddy / dist * sp; if (Math.abs(ddx) > 0.01) f.flip = ddx < 0; f.moving = true; continue; }
    f.x = f.tx; f.y = f.ty; f.moving = false;
    if ((f.wait -= dt) > 0) continue;
    /* 盡量照原方向直走，路口才轉彎；偶爾停下來站一下 */
    const cx = Math.round(f.x), cy = Math.round(f.y);
    const opts = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).filter(([ox, oy]) => floorOk(M, walkable, cx + ox, cy + oy));
    const fwd = opts.find(([ox, oy]) => ox === f.dx && oy === f.dy), back = opts.filter(([ox, oy]) => !(ox === -f.dx && oy === -f.dy));
    const o = fwd && rnd() < 0.8 ? fwd : back.length ? pick(back) : opts.length ? pick(opts) : null;
    if (!o) { f.wait = 1; continue; }
    f.dx = o[0]; f.dy = o[1]; f.tx = cx + o[0]; f.ty = cy + o[1];
    f.wait = rnd() < 0.06 ? 1.5 + rnd() * 3 : 0;
  }
}
export const folk = (mapId: string): Folk[] => (onMap === mapId ? W : []);

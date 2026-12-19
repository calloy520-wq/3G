import { seasonOf, weatherOf } from '../core/calendar';
import { projectsDone } from '../core/spend';
import type { GameState } from '../core/state';
import { at, type MapData } from '../world/types';
import { FOLK_EVE, FOLK_KIND, FOLK_MAP, FOLK_PROJECT, FOLK_RAIN, FOLK_SEASON, FOLK_SNOW } from '../data/talk/folk';

/* 路人街坊（12-19 她：「增加更多的路人居民？沒臉也可以」「海邊後山也要一些」）
   不能互動、不存檔、沒有臉，只在路上走來走去讓街上熱鬧。鎮上建設蓋越多人越多。
   每張地圖最多 5 個，只在鎮上、海邊、後山出現。外觀是 assets/npc/folk/ 的圖（render/draw.ts drawFolk），圖沒載到才用程式畫。 */
export type FolkHat = 'straw' | 'scarf' | 'cap' | 'bun' | 'none';
export type FolkItem = 'basket' | 'pole' | 'wood' | 'rod' | 'herb' | 'fan' | 'none';
export interface FolkLook { img?: string; hat: FolkHat; item: FolkItem; robe: string; sash: string; hair: string; skin: string; }
export interface Folk extends FolkLook { kind: string; x: number; y: number; flip: boolean; moving: boolean; umbrella: boolean; say?: string; }
interface Walker extends Folk { tx: number; ty: number; dx: number; dy: number; wait: number; hold: number; sayT: number; }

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
  let n = mapId === 'village' ? 3 + Math.floor(projectsDone(S) / 3) : mapId === 'beach' ? (seasonOf(S.day) === 1 ? 4 : 3) : 3;   /* 12-19 她嫌太多滿地跑：每張 3～5 個 */
  if (weatherOf(S.day) !== 'sun') n = Math.ceil(n * 0.6);
  if (night) n = mapId === 'village' ? Math.min(2, n) : 0; else if (eve) n = Math.ceil(n * 0.6);
  return Math.min(5, n);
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
    return { kind: im, x, y, tx: x, ty: y, dx: 0, dy: 0, wait: rnd() * 2, hold: 0, sayT: 0, flip: rnd() < 0.5, moving: false, umbrella: false,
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
    if (f.sayT > 0 && (f.sayT -= dt) <= 0) f.say = undefined;
    if (f.hold > 0) { f.hold -= dt; f.moving = false; continue; }
    f.umbrella = rain && f.item !== 'pole' && f.item !== 'wood';
    const ddx = f.tx - f.x, ddy = f.ty - f.y, dist = Math.abs(ddx) + Math.abs(ddy);
    if (dist > 0.02) { const sp = Math.min(dist, dt * 0.9); f.x += ddx / dist * sp; f.y += ddy / dist * sp; if (Math.abs(ddx) > 0.01) f.flip = ddx < 0; f.moving = true; continue; }
    f.x = f.tx; f.y = f.ty; f.moving = false;
    if ((f.wait -= dt) > 0) continue;
    /* 盡量照原方向直走，路口才轉彎；偶爾停下來站一下 */
    const cx = Math.round(f.x), cy = Math.round(f.y);
    const opts = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).filter(([ox, oy]) => floorOk(M, walkable, cx + ox, cy + oy));
    const fwd = opts.find(([ox, oy]) => ox === f.dx && oy === f.dy), back = opts.filter(([ox, oy]) => !(ox === -f.dx && oy === -f.dy));
    const o = fwd && rnd() < 0.8 ? fwd : back.length ? pick(back) : opts.length ? pick(opts) : null;
    if (!o) { f.wait = 1; continue; }
    f.dx = o[0]; f.dy = o[1]; f.tx = cx + o[0]; f.ty = cy + o[1];
    f.wait = rnd() < 0.25 ? 2 + rnd() * 4 : 0;   /* 慢慢逛，常常停下來 */
  }
}
export const folk = (mapId: string): Folk[] => (onMap === mapId ? W : []);

/* 點路人：先叫他停下來等玩家走過去，走到了講一句（12-19 她：「至少可以小對話吧」） */
export function folkAt(mapId: string, x: number, y: number): Folk | undefined {
  if (onMap !== mapId) return undefined;
  let best: Walker | undefined, bd = 0.9;
  for (const f of W) { const d = Math.abs(f.x - x) + Math.min(Math.abs(f.y - y), Math.abs(f.y - 1 - y)); if (d < bd) { bd = d; best = f; } }
  return best;
}
export function holdFolk(f: Folk) { const w = f as Walker; w.hold = 6; w.tx = w.x = Math.round(w.x); w.ty = w.y = Math.round(w.y); }
let lastLine = '';
export function folkLine(S: GameState, kind: string, mapId: string): string {
  const m = S.minutes % 1440, wt = weatherOf(S.day);
  const pool = [...(FOLK_KIND[kind] || []), ...(FOLK_MAP[mapId] || []), ...FOLK_SEASON[seasonOf(S.day)], ...FOLK_SEASON[seasonOf(S.day)]];
  if (wt === 'rain') pool.push(...FOLK_RAIN, ...FOLK_RAIN); else if (wt === 'snow') pool.push(...FOLK_SNOW, ...FOLK_SNOW);
  if (m >= 18 * 60 || m < 5 * 60) pool.push(...FOLK_EVE);
  if (mapId === 'village') for (const [k, t] of Object.entries(FOLK_PROJECT)) if (S.story['pj_' + k]) pool.push(t);
  const opts = pool.filter((t) => t !== lastLine);
  return (lastLine = opts[Math.floor(Math.random() * opts.length)] || pool[0]);
}
export function talkFolk(S: GameState, mapId: string, f: Folk, px: number) {
  const w = f as Walker; w.say = folkLine(S, w.kind, mapId); w.sayT = 4.5; w.hold = 4.5; w.flip = px < w.x;
}

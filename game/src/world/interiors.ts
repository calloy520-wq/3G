import type { Furn, MapData, Warp } from './types';
import { SILKROOM, barnRect, coopRect, greenRect, houseRect } from './farmMap';
import { COOP_NESTS } from '../data/nature';

/* 屋內：W 牆、U 匾額（擴建）、M 窗、F 地板、B 床、k 灶台、T 桌、C 衣櫃（點了換外形；12-17 小木屋也有）、J 工作台（合成、裁縫台）、O 出口、N 雞窩、R 飼料槽、Z 乾草 */
const HOUSE_ROWS: Record<number, string[]> = {
  1: ['WWUWMWWW', 'WBBCFkkW', 'WBBFFFFW', 'WFFFFFFW', 'WJFFFTTW', 'WWWOWWWW'],
  2: ['WWUWMWMWWW', 'WBBFFCJkkW', 'WBBFFFFFFW', 'WFFFFFFFFW', 'WFFFFFFFFW', 'WFFFFFFTTW', 'WWWWWOWWWW'],
  3: ['WWWUWWMWWMWW', 'WBBBFFFJCkkW', 'WBBBFFFFFFFW', 'WFFFFFFFFFFW', 'WFFFFFFFFFFW', 'WFFFFFFFFFFW', 'WFFFFFFFFTTW', 'WWWWWOWWWWWW'],
  4: ['WWWMWWUWWWMWWW', 'WBBBFFFFJCFkkW', 'WBBBFFFFFFFFFW', 'WFFFFFFFFFFFFW', 'WFFFFFFFFFFFFW', 'WFFFFFFFFFFFFW', 'WFFFFFFFFFFFFW', 'WFFFFFFFFFFTTW', 'WWWWWWOWWWWWWW'],
  5: ['WWWMWWWUWWWWMWWW', 'WBBBFFFFFFJCFkkW', 'WBBBFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFFFW', 'WFFFFFFFFFFFFTTW', 'WWWWWWWOWWWWWWWW']
};
/* 12-19 她：預設灶台靠右上、桌子放右下 */
/* 屋裡家具都能搬（她 12-17：有人就喜歡一進門就是床或灶）。佔地：床 2×2（雙翼小屋起 3×2）、灶和桌 2×1、箱子 1×1 */
const MOVABLE = 'BkCTJ';
export const furnSize = (t: string, lv: number) => t === 'B' ? { w: lv >= 3 ? 3 : 2, h: 2 } : t === 'k' || t === 'T' ? { w: 2, h: 1 } : { w: 1, h: 1 };
type Spot = { t: string; x: number; y: number };
function bare(lv: number) {
  const rows = HOUSE_ROWS[Math.max(1, Math.min(5, lv))], h = rows.length, w = rows[0].length;
  const tiles: string[] = [], items: Spot[] = [], used = new Set<number>();
  let door = { x: 0, y: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x]; tiles[y * w + x] = MOVABLE.includes(c) ? 'F' : c;
    if (c === 'O') door = { x, y };
    if (MOVABLE.includes(c) && !used.has(y * w + x)) {
      const z = furnSize(c, lv); items.push({ t: c, x, y });
      for (let j = 0; j < z.h; j++) for (let i = 0; i < z.w; i++) used.add((y + j) * w + x + i);
    }
  }
  return { tiles, items, w, h, entry: { x: door.x, y: door.y - 1 } };
}
/* 擺得下嗎：整塊都是地板、不擋進門那格、不跟別的家具重疊 */
function fits(B: ReturnType<typeof bare>, occ: Set<number>, x: number, y: number, w: number, h: number) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const cx = x + i, cy = y + j, k = cy * B.w + cx;
    if (cx < 0 || cy < 0 || cx >= B.w || cy >= B.h || B.tiles[k] !== 'F' || occ.has(k) || (cx === B.entry.x && cy === B.entry.y)) return false;
  }
  return true;
}
/* 照存檔的擺法排，擺不下的（升級後床變大之類）放回預設位置，再不行就找第一塊空地 */
export function houseLayout(lv: number, saved?: Spot[] | null): Furn[] {
  const B = bare(lv), occ = new Set<number>(), pool = [...(saved || [])], out: Furn[] = [];
  for (const d of B.items) {
    const z = furnSize(d.t, lv), pi = pool.findIndex((p) => p.t === d.t), want = pi >= 0 ? pool.splice(pi, 1)[0] : null;
    const tries = [...(want ? [want] : []), d];
    let spot = tries.find((p) => fits(B, occ, p.x, p.y, z.w, z.h));
    for (let y = 1; !spot && y < B.h; y++) for (let x = 1; !spot && x < B.w; x++) if (fits(B, occ, x, y, z.w, z.h)) spot = { t: d.t, x, y };
    if (!spot) continue;
    out.push({ t: d.t, x: spot.x, y: spot.y, w: z.w, h: z.h });
    for (let j = 0; j < z.h; j++) for (let i = 0; i < z.w; i++) occ.add((spot.y + j) * B.w + spot.x + i);
  }
  return out;
}
/* 把第 idx 件搬到 (x,y)（左上角）：擺得下就回傳新擺法 */
export function moveFurn(lv: number, layout: Furn[], idx: number, x: number, y: number, blocked: (x: number, y: number) => boolean): Furn[] | null {
  const B = bare(lv), occ = new Set<number>(), f = layout[idx];
  layout.forEach((o, i) => { if (i !== idx) for (let j = 0; j < o.h; j++) for (let k = 0; k < o.w; k++) occ.add((o.y + j) * B.w + o.x + k); });
  if (!fits(B, occ, x, y, f.w, f.h)) return null;
  for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) if (blocked(x + i, y + j)) return null;
  return layout.map((o, i) => i === idx ? { ...o, x, y } : o);
}
function interior(id: string, name: string, rows: string[], exitTo: { x: number; y: number }): MapData {
  const h = rows.length, w = rows[0].length, t: string[] = [], warps: Record<number, Warp> = {};
  let entry = { x: 1, y: 1 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x]; t[y * w + x] = c;
    if (c === 'O') { warps[y * w + x] = { to: 'farm', x: exitTo.x, y: exitTo.y, name: '農場' }; entry = { x, y: y - 1 }; }
  }
  return { id, name, w, h, tiles: t, signs: {}, warps, buildings: [], homes: [], bldAt: {}, outdoor: false, entry };
}
export function buildHouse(lv: number, saved?: Spot[] | null): MapData {
  const H = houseRect(lv), names = ['', '小木屋', '加蓋小屋', '雙翼小屋', '兩層小樓', '花園小宅'], B = bare(lv), furn = houseLayout(lv, saved);
  const rows: string[] = [];
  for (let y = 0; y < B.h; y++) rows.push(B.tiles.slice(y * B.w, (y + 1) * B.w).join(''));
  const M = interior('house', names[Math.max(1, Math.min(5, lv))], rows, { x: H.door.x, y: H.door.y + 1 });
  for (const f of furn) for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) M.tiles[(f.y + j) * M.w + f.x + i] = f.t;
  M.furn = furn;
  return M;
}
/* 雞舍 1～3 級（12-17 她要升級時屋裡也放大）：8×6 → 10×7 → 12×8 */
/* 雞舍（12-19 她：「雞舍內有把動物分隔嗎」）：上半用矮柵欄隔成雞、鴨、鵝、兔、鴿五欄（前面開口，跟大穀倉一樣只在自己欄裡走），
   下面走道：左邊一排窩（孵蛋也在窩裡），右邊飼料槽，三級多一捆乾草。窩數＝COOP_NESTS，孵蛋一窩 2 顆 */
export const COOP_KINDS = ['chicken', 'duck', 'goose', 'rabbit', 'pigeon'] as const;
const coopPenW = (lv: number) => (lv >= 3 ? 3 : 2), coopPenH = (lv: number) => (lv >= 2 ? 4 : 3);
export function coopPens(lv = 1): Record<string, { x0: number; x1: number; y0: number; y1: number }> {
  lv = Math.max(1, Math.min(3, lv)); const w = coopPenW(lv), out: Record<string, { x0: number; x1: number; y0: number; y1: number }> = {};
  COOP_KINDS.forEach((k, i) => { const x0 = 1 + i * (w + 1); out[k] = { x0, x1: x0 + w - 1, y0: 1, y1: coopPenH(lv) }; });
  return out;
}
function coopRows(lv: number): string[] {
  const w = coopPenW(lv), inner = COOP_KINDS.length * w + COOP_KINDS.length - 1, W = inner + 2, mid = Math.floor(W / 2);
  const top = Array.from({ length: W }, (_, x) => (x > 0 && x < W - 1 && (x - 1) % (w + 1) === Math.floor(w / 2) ? 'M' : 'W')).join('');
  const pen = 'W' + COOP_KINDS.map(() => 'F'.repeat(w)).join('f') + 'W', nests = COOP_NESTS[lv], tr = lv >= 3 ? 3 : 2, hay = lv >= 3 ? 1 : 0;
  const rows = [top]; for (let y = 1; y <= coopPenH(lv); y++) rows.push(pen);
  rows.push('W' + 'F'.repeat(inner) + 'W');
  rows.push('W' + 'N'.repeat(nests) + 'F'.repeat(inner - nests - tr - hay) + 'Z'.repeat(hay) + 'R'.repeat(tr) + 'W');
  rows.push('W'.repeat(mid) + 'O' + 'W'.repeat(W - mid - 1));
  return rows;
}
export const buildCoop = (lv = 1) => { lv = Math.max(1, Math.min(3, lv)); const M = interior('coop', '雞舍', coopRows(lv), { x: coopRect(lv).door.x, y: coopRect(lv).door.y + 1 }); M.pens = coopPens(lv); return M; };
/* 大穀倉（12-17）：上半用籬笆隔成牛欄、羊欄、豬欄（前面開口，人可以走進去，動物只在自己的欄裡走），
   下半是走道：左邊飼料槽、右邊乾草 */
export const BARN_PENS: Record<string, { x0: number; x1: number; y0: number; y1: number }> = {
  cow: { x0: 1, x1: 4, y0: 1, y1: 4 },
  sheep: { x0: 6, x1: 8, y0: 1, y1: 4 },
  pig: { x0: 10, x1: 12, y0: 1, y1: 4 }
};
/* 12-19 真玩家回報「牛棚買過又縮水」：以前大穀倉擴建只有外觀和欄位上限變大，屋裡永遠 14×8，
   雞舍屋裡卻跟著變大 → 擴建後屋裡也跟著變大：每欄寬 牛 4／5／6、羊豬 3／4／5，欄深 4／4／5 */
const BARN_W: Record<number, number[]> = { 1: [4, 3, 3], 2: [5, 4, 4], 3: [6, 5, 5] }, BARN_H = [0, 4, 4, 5];
export function barnPens(lv = 1): Record<string, { x0: number; x1: number; y0: number; y1: number }> {
  lv = Math.max(1, Math.min(3, lv)); const out: Record<string, { x0: number; x1: number; y0: number; y1: number }> = {};
  let x = 1; ['cow', 'sheep', 'pig'].forEach((k, i) => { const w = BARN_W[lv][i]; out[k] = { x0: x, x1: x + w - 1, y0: 1, y1: BARN_H[lv] }; x += w + 1; });
  return out;
}
function barnRows(lv: number): string[] {
  if (lv <= 1) return ['WWMWWWMWWWWMWW', 'WFFFFfFFFfFFFW', 'WFFFFfFFFfFFFW', 'WFFFFfFFFfFFFW', 'WFFFFfFFFfFFFW', 'WRRFFFFFFFFZZW', 'WFFFFFFFFFFFFW', 'WWWWWWOWWWWWWW'];
  const P = barnPens(lv), ws = BARN_W[lv], inner = ws.reduce((a, b) => a + b, 0) + 2, W = inner + 2, mid = Math.floor(W / 2) - 1;
  const top = Array.from({ length: W }, (_, x) => (Object.values(P).some((p) => x === Math.floor((p.x0 + p.x1) / 2) + 1) ? 'M' : 'W')).join('');
  const pen = 'W' + ws.map((w) => 'F'.repeat(w)).join('f') + 'W', rows = [top];
  for (let y = 1; y <= BARN_H[lv]; y++) rows.push(pen);
  const tr = lv + 1, hay = lv + 1;
  rows.push('W' + 'R'.repeat(tr) + 'F'.repeat(inner - tr - hay) + 'Z'.repeat(hay) + 'W');
  rows.push('W' + 'F'.repeat(inner) + 'W');
  rows.push('W'.repeat(mid) + 'O' + 'W'.repeat(W - mid - 1));
  return rows;
}
export const buildBarn = (lv = 1) => { lv = Math.max(1, Math.min(3, lv)); const M = interior('barn', '大穀倉', barnRows(lv), { x: barnRect(lv).door.x, y: barnRect(lv).door.y + 1 }); M.pens = barnPens(lv); return M; };
/* 蠶房（家和雞舍中間） */
/* 蠶房 1～3 級（12-19 她：擴建後屋裡要看得出變大）：8×6 → 8×7 → 8×8，蠶箱位 3／6／10，空的也畫出來（M.slots） */
const SILK_ROWS: string[][] = [[],   /* 寬度固定 8 格（手機一個畫面放得下），擴建往下長 */
  ['WWMWWMWW', 'WFFFFRRW', 'WFFFFFFW', 'WFFFFFFW', 'WFFFFFFW', 'WWWWOWWW'],
  ['WWMWWMWW', 'WFFFFRRW', 'WFFFFFFW', 'WFFFFFFW', 'WFFFFFFW', 'WFFFFFFW', 'WWWWOWWW'],
  ['WWMWWMWW', 'WFFFFRRW', 'WFFFFFFW', 'WFFFFFFW', 'WFFFFFFW', 'WFFFFFFW', 'WFFFFFFW', 'WWWWOWWW']];
export const SILK_SLOTS = [0, 3, 6, 10];
/* 蠶箱位置：靠左邊一排一排往上放（跟以前蠶擺的位置一樣，舊存檔前 3 隻不動） */
export function silkSlots(M: MapData, n: number): [number, number][] {
  const f: [number, number][] = [];
  for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (M.tiles[y * M.w + x] === 'F') f.push([x, y]);
  return f.sort((p, q) => p[0] - q[0] || q[1] - p[1]).slice(0, n);
}
export const buildPen = (lv = 1) => { lv = Math.max(1, Math.min(3, lv)); const M = interior('silkroom', '蠶房', SILK_ROWS[lv], { x: SILKROOM.door.x, y: SILKROOM.door.y + 1 }); M.slots = silkSlots(M, SILK_SLOTS[lv]); return M; };
/* 12-19 溫室裡面（她：溫室很漂亮，不能進去種花嗎）：v＝花盆，照「左到右、上到下」編號，對 S.blooms[i]（core/flowers.ts）。
   一級 12 盆、加蓋 30 盆（data/flowers.ts 的 POTS 要一樣）。牆是玻璃（render/draw.ts 照 M.id 畫） */
const GREEN_ROWS: Record<number, string[]> = {
  1: ['WMMWMWMMW', 'WvvvFvvvW', 'WFFFFFFFW', 'WvvvFvvvW', 'WFFFFFFFW', 'WWWWOWWWW'],
  2: ['WMMWMMWMMWMMW', 'WvvvvvFvvvvvW', 'WFFFFFFFFFFFW', 'WvvvvvFvvvvvW', 'WFFFFFFFFFFFW', 'WvvvvvFvvvvvW', 'WFFFFFFFFFFFW', 'WWWWWWOWWWWWW']
};
export const buildGreenhouse = (lv = 1) => { const R = greenRect(lv); return interior('greenhouse', '溫室', GREEN_ROWS[Math.max(1, Math.min(2, lv))], { x: R.door.x, y: R.door.y }); };
/* 第幾個花盆（不是花盆回傳 -1） */
export function potIndex(M: { w: number; tiles: string[] }, k: number): number {
  if (M.tiles[k] !== 'v') return -1;
  let n = 0; for (let j = 0; j < k; j++) if (M.tiles[j] === 'v') n++;
  return n;
}

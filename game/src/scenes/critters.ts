import { ANIMALS, BUGS_BY_SEASON, PRODUCT_EMOJI } from '../data/nature';
import { animalsOn, isChick } from '../core/animals';
import { seasonOf } from '../core/calendar';
import type { Animal, GameState } from '../core/state';
import type { AnimalSprite, Bug } from '../render/draw';
import { at, type MapData } from '../world/types';
import { EAST } from '../world/farmMap';
import { BARN_PENS } from '../world/interiors';
const EAST_X = EAST.x0;

/* 動物在牧場／屋裡慢慢晃；位置不存檔 */
interface Pos { map: string; x: number; y: number; tx: number; ty: number; wait: number; heart: number; freeze: number; flip: boolean; say?: string; }
const POS: Record<string, Pos> = {};
const floorOf = (M: MapData, t: string) => (M.outdoor ? t === 'G' : t === 'F');
/* 大穀倉裡每種動物只在自己的欄裡走（12-17 她要分開種類） */
const inPen = (M: MapData, a: Animal, x: number, y: number) => { const P = M.id === 'barn' ? BARN_PENS[a.kind] : null; return !P || (x >= P.x0 && x <= P.x1 && y >= P.y0 && y <= P.y1); };
function floorTiles(M: MapData): [number, number][] { const out: [number, number][] = []; for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (floorOf(M, at(M, x, y))) out.push([x, y]); return out; }
function stillTile(S: GameState, a: Animal, M: MapData, floor: [number, number][]): [number, number] {
  const same = S.animals.filter((x) => x.kind === a.kind), i = Math.max(0, same.indexOf(a));
  const f = floor.slice().sort(M.outdoor ? (p, q) => q[0] - p[0] || p[1] - q[1] : (p, q) => p[0] - q[0] || q[1] - p[1]);
  return f[Math.min(f.length - 1, M.outdoor ? i * 2 + 1 : i)] || f[0];
}
export function stepAnimals(S: GameState, M: MapData, dt: number) {
  let floor: [number, number][] | null = null;
  for (const a of animalsOn(S, M.id)) {
    let q = POS[a.id];
    if (!q || q.map !== M.id) {
      floor ||= floorTiles(M); if (!floor.length) return;
      /* 農場上：羊、豬在東牧區吃草，其他在原本的牧場（12-17 擴建） */
      const east = M.id === 'farm' && (a.kind === 'sheep' || a.kind === 'pig');
      const zone = M.id === 'farm' ? floor.filter(([fx]) => (fx >= EAST_X) === east) : floor.filter(([fx, fy]) => inPen(M, a, fx, fy)), pool = zone.length ? zone : floor;
      const f = ANIMALS[a.kind].still ? stillTile(S, a, M, pool) : pool[Math.floor(Math.random() * pool.length)];
      q = POS[a.id] = { map: M.id, x: f[0], y: f[1], tx: f[0], ty: f[1], wait: Math.random() * 3, heart: 0, freeze: 0, flip: false };
    }
    if (q.heart > 0) q.heart -= dt;
    if (ANIMALS[a.kind].still) continue;
    if (q.freeze > 0) { q.freeze -= dt; continue; }
    const dx = q.tx - q.x, dy = q.ty - q.y, dist = Math.abs(dx) + Math.abs(dy);
    if (dist > 0.02) { const sp = Math.min(dist, dt * 1.2); q.x += dx / dist * sp; q.y += dy / dist * sp; if (Math.abs(dx) > 0.01) q.flip = dx > 0; continue; }
    q.x = q.tx; q.y = q.ty; q.wait -= dt;
    if (q.wait <= 0) {
      q.wait = 1.5 + Math.random() * 3;
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ox, oy]) => [Math.round(q!.x) + ox, Math.round(q!.y) + oy]).filter(([x, y]) => floorOf(M, at(M, x, y)) && inPen(M, a, x, y));
      if (opts.length) { const o = opts[Math.floor(Math.random() * opts.length)]; q.tx = o[0]; q.ty = o[1]; }
    }
  }
}
export function animalAt(S: GameState, M: MapData, x: number, y: number): Animal | undefined {
  /* 好幾隻擠在同一格時：先挑有東西可收的，再挑離點的位置最近的（以前只拿第一隻，點鴨子卻摸到雞） */
  let best: Animal | undefined, bd = Infinity;
  for (const a of animalsOn(S, M.id)) {
    const q = POS[a.id]; if (!q || q.map !== M.id) continue;
    const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d > 0.6) continue;
    const score = d - (a.ready ? 0.15 : 0);
    if (score < bd) { bd = score; best = a; }
  }
  return best;
}
/* 點到的動物先停下來等玩家走過去 */
export function holdAnimal(a: Animal) { const q = POS[a.id]; if (q) { q.freeze = Math.max(q.freeze, 4); q.tx = Math.round(q.x); q.ty = Math.round(q.y); } }
/* 摸完頭上先冒叫聲（「哞～♥」），沒給叫聲就冒愛心 */
export function heartAnimal(a: Animal, say?: string) { const q = POS[a.id]; if (q) { q.heart = say ? 2.5 : 2; q.freeze = 1.5; q.say = say; } }
export function animalSprites(S: GameState, M: MapData): AnimalSprite[] {
  return animalsOn(S, M.id).filter((a) => POS[a.id]?.map === M.id).map((a) => {
    const q = POS[a.id], d = ANIMALS[a.kind];
    return { x: q.x, y: q.y, kind: isChick(a) ? 'chick' : a.kind, flip: q.flip, size: isChick(a) ? Math.round(d.size * 0.7) : d.size, bubble: a.ready ? PRODUCT_EMOJI[d.product] || '✨' : q.heart > 0 && !q.say ? '❤️' : '', say: q.heart > 0 ? q.say : undefined, moving: Math.abs(q.tx - q.x) + Math.abs(q.ty - q.y) > 0.02 };
  });
}

/* 蟲：白天依季節飛來飛去，夏夜有螢火蟲 */
let BUGS: Bug[] = [], bugMap = '', bugTimer = 1;
interface BugX extends Bug { hx: number; hy: number; vx: number; vy: number; }
function bugKinds(S: GameState): string[] {
  const s = seasonOf(S.day), m = S.minutes;
  if (m > 1140 || m < 330) return s === 1 ? ['bug_firefly'] : [];
  return (BUGS_BY_SEASON[s] || []).slice();
}
export function stepBugs(S: GameState, M: MapData, dt: number, px: number, py: number, moving: boolean) {
  if (bugMap !== M.id) { BUGS = []; bugMap = M.id; }
  if (!M.outdoor || M.id === 'village' || M.id === 'mine') return;
  bugTimer -= dt;
  const kinds = bugKinds(S);
  if (bugTimer <= 0) {
    bugTimer = 5;
    if (kinds.length && BUGS.length < (M.id === 'farm' ? 6 : 3)) for (let i = 0; i < 20; i++) {
      const x = 1 + Math.floor(Math.random() * (M.w - 2)), y = 1 + Math.floor(Math.random() * (M.h - 2)), t = at(M, x, y);
      if (t === 'g' || t === 'G') { BUGS.push({ k: kinds[Math.floor(Math.random() * kinds.length)], x: x + 0.5, y: y + 0.5, hx: x + 0.5, hy: y + 0.5, vx: 0, vy: 0, t: Math.random() * 10 } as BugX); break; }
    }
  }
  for (const b of BUGS as BugX[]) {
    b.t += dt;
    if (Math.random() < dt * 0.9) { b.vx = (Math.random() - 0.5) * (b.k === 'bug_cricket' ? 2 : 1.2); b.vy = (Math.random() - 0.5); }
    const hx = b.hx - b.x, hy = b.hy - b.y; if (hx * hx + hy * hy > 4) { b.vx += hx * dt; b.vy += hy * dt; }
    const dx = px + 0.5 - b.x, dy = py + 0.5 - b.y;
    if (dx * dx + dy * dy < 1.2 && moving && Math.random() < dt * 2) { b.vx = -dx * 2; b.vy = -dy * 2; }
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  BUGS = BUGS.filter((b) => kinds.includes(b.k));
}
export const bugs = () => BUGS;
export function bugNear(x: number, y: number, r: number): Bug | null {
  let best: Bug | null = null, bd = r * r;
  for (const b of BUGS) { const d = (b.x - x) ** 2 + (b.y - y) ** 2; if (d < bd) { bd = d; best = b; } }
  return best;
}
export function catchBug(b: Bug): boolean {
  if (Math.random() < 0.85) { BUGS = BUGS.filter((x) => x !== b); return true; }
  const x = b as BugX; x.vx = (Math.random() - 0.5) * 4; x.vy = -2; return false;
}

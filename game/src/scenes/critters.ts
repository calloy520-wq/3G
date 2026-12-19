import { ANIMALS, BUGS as BUG_DEFS, PRODUCT_EMOJI, type BugAt, type BugDef } from '../data/nature';
import { inWindow, legendDone } from '../core/craft';
import { animalsOn, canTouch, isChick } from '../core/animals';
import type { Animal, GameState } from '../core/state';
import type { AnimalSprite, Bug } from '../render/draw';
import { at, type MapData } from '../world/types';
import { EAST, PASTURE3 } from '../world/farmMap';
import { WILD, wildDef } from '../data/wildlife';
import { wildDone, wildHere } from '../core/wildlife';
const EAST_X = EAST.x0;

/* 動物在牧場／屋裡慢慢晃；位置不存檔 */
interface Pos { map: string; x: number; y: number; tx: number; ty: number; wait: number; heart: number; freeze: number; flip: boolean; say?: string; }
const POS: Record<string, Pos> = {};
const floorOf = (M: MapData, t: string) => (M.outdoor ? t === 'G' : t === 'F');
/* 大穀倉、雞舍裡每種動物只在自己的欄裡走（12-17 她要分開種類；雞舍 12-19） */
/* 12-19 她：「牛要和羊豬一起」→ 農場上牛羊豬（大穀倉那群）在東牧區，雞鴨鵝兔鴿在原本的牧場，不混在一起 */
const eastKind = (a: Animal) => ANIMALS[a.kind].home === 'barn' || a.kind === 'rabbit';   /* 她：兔子也去四隻腳那區（屋裡還是住雞舍） */
/* 東牧區＝路（y6）以南；大穀倉右邊路以北那塊是雞舍動物的北牧場（12-19） */
const inZone = (M: MapData, a: Animal, x: number, y = 9) => M.id !== 'farm' || (x >= EAST_X && y > PASTURE3.y1) === eastKind(a);
const inPen = (M: MapData, a: Animal, x: number, y: number) => { if (!inZone(M, a, x, y)) return false; const P = M.pens?.[a.kind]; return !P || (x >= P.x0 && x <= P.x1 && y >= P.y0 && y <= P.y1); };
function floorTiles(M: MapData): [number, number][] { const out: [number, number][] = []; for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (floorOf(M, at(M, x, y))) out.push([x, y]); return out; }
function stillTile(S: GameState, a: Animal, M: MapData, floor: [number, number][]): [number, number] {
  const same = S.animals.filter((x) => x.kind === a.kind), i = Math.max(0, same.indexOf(a));
  if (M.slots?.length) return M.slots[Math.min(M.slots.length - 1, i)];
  const f = floor.slice().sort(M.outdoor ? (p, q) => q[0] - p[0] || p[1] - q[1] : (p, q) => p[0] - q[0] || q[1] - p[1]);
  return f[Math.min(f.length - 1, M.outdoor ? i * 2 + 1 : i)] || f[0];
}
export function stepAnimals(S: GameState, M: MapData, dt: number) {
  let floor: [number, number][] | null = null;
  for (const a of animalsOn(S, M.id)) {
    let q: Pos | undefined = POS[a.id];
    /* 12-18 雞舍、大穀倉擴建後變大：剛好站在新房子底下的動物重新找位置，不會卡在牆裡 */
    if (q && q.map === M.id && (!floorOf(M, at(M, Math.round(q.tx), Math.round(q.ty))) || !inPen(M, a, Math.round(q.x), Math.round(q.y)))) delete POS[a.id], q = undefined;
    /* 蜂箱（12-18 變擺設）：站在自己擺的那格；舊存檔還沒擺過的，就在原本牧場邊那格幫她擺好 */
    if (a.kind === 'bee' && M.id === 'farm') {
      let d = S.decor.find((o) => o.k === 'beehive' && o.id === a.id);
      if (!d) { floor ||= floorTiles(M); if (!floor.length) return; const f = stillTile(S, a, M, floor.filter(([fx]) => fx < EAST_X)); d = { m: 'farm', x: f[0], y: f[1], k: 'beehive', id: a.id }; S.decor.push(d); }
      if (!q || q.map !== M.id || q.x !== d.x || q.y !== d.y) POS[a.id] = { map: M.id, x: d.x, y: d.y, tx: d.x, ty: d.y, wait: 0, heart: q?.map === M.id ? q.heart : 0, freeze: 0, flip: false, say: q?.say };
      else if (q.heart > 0) q.heart -= dt;
      continue;
    }
    if (!q || q.map !== M.id) {
      floor ||= floorTiles(M); if (!floor.length) return;
      /* 農場上：羊、豬在東牧區吃草，其他在原本的牧場（12-17 擴建） */
      const zone = floor.filter(([fx, fy]) => inPen(M, a, fx, fy)), pool = zone.length ? zone : floor;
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
/* 摸完頭上冒叫聲（「哞～♥」）；常駐的愛心看 canTouch */
export function heartAnimal(a: Animal, say?: string) { const q = POS[a.id]; if (q) { q.heart = say ? 2.5 : 2; q.freeze = 1.5; q.say = say; } }
export function animalSprites(S: GameState, M: MapData): AnimalSprite[] {
  return animalsOn(S, M.id).filter((a) => POS[a.id]?.map === M.id).map((a) => {
    const q = POS[a.id], d = ANIMALS[a.kind];
    return { x: q.x, y: q.y, kind: isChick(a) ? 'chick' : a.kind, flip: q.flip, size: isChick(a) ? Math.round(d.size * 0.7) : d.size, bubble: a.ready ? PRODUCT_EMOJI[d.product] || '✨' : canTouch(a) ? '❤️' : '', say: q.heart > 0 ? q.say : undefined, moving: Math.abs(q.tx - q.x) + Math.abs(q.ty - q.y) > 0.02 };
  });
}

/* 蟲（12-18 擴充）：每種蟲有自己的地圖、季節、時段、天氣（data/nature.ts 的 BUGS）；照權重抽，傳說今年拿過就不再出現、同時最多一隻 */
let BUGS: Bug[] = [], bugMap = '', bugTimer = 1;
interface BugX extends Bug { hx: number; hy: number; vx: number; vy: number; }
export const bugDef = (k: string) => BUG_DEFS.find((b) => b.k === k);
function bugKinds(S: GameState, M: MapData): BugDef[] {
  const at = M.id as BugAt;
  return BUG_DEFS.filter((b) => b.at.includes(at) && inWindow(S, b) && !(b.legend && legendDone(S, b.k)));
}
export function stepBugs(S: GameState, M: MapData, dt: number, px: number, py: number, moving: boolean) {
  if (bugMap !== M.id) { BUGS = []; bugMap = M.id; }
  if (!M.outdoor || M.id === 'village' || M.id === 'mine') return;
  bugTimer -= dt;
  const defs = bugKinds(S, M), kinds = defs.map((d) => d.k);
  if (bugTimer <= 0) {
    bugTimer = 5;
    const pool = defs.filter((d) => !(d.legend && BUGS.some((b) => b.k === d.k))), total = pool.reduce((a, d) => a + d.w, 0);
    if (pool.length && BUGS.length < (M.id === 'farm' ? 6 : M.id === 'hill' ? 5 : 3)) for (let i = 0; i < 20; i++) {
      const x = 1 + Math.floor(Math.random() * (M.w - 2)), y = 1 + Math.floor(Math.random() * (M.h - 2)), t = at(M, x, y);
      if (t === 'g' || t === 'G' || (M.id === 'beach' && t === 'a')) {
        let r = Math.random() * total, k = pool[0].k;
        for (const d of pool) { r -= d.w; if (r <= 0) { k = d.k; break; } }
        BUGS.push({ k, x: x + 0.5, y: y + 0.5, hx: x + 0.5, hy: y + 0.5, vx: 0, vy: 0, t: Math.random() * 10 } as BugX); break;
      }
    }
  }
  for (const b of BUGS as BugX[]) {
    b.t += dt;
    if (Math.random() < dt * 0.9) { b.vx = (Math.random() - 0.5) * (['bug_cricket', 'bug_grasshopper', 'bug_hermit', 'bug_fiddler'].includes(b.k) ? 2 : ['bug_snail'].includes(b.k) ? 0.15 : 1.2); b.vy = (Math.random() - 0.5); }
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
/* 一網抓不抓得到：每種蟲自己的機率（越稀有越會逃），網子每升一級 +4% */
export function catchBug(b: Bug, netLv: number): boolean {
  const d = bugDef(b.k), odds = Math.min(0.95, (d?.odds ?? 0.85) + (Math.max(1, netLv) - 1) * 0.04);
  if (Math.random() < odds) { BUGS = BUGS.filter((x) => x !== b); return true; }
  const x = b as BugX; x.vx = (Math.random() - 0.5) * 4; x.vy = -2; return false;
}

/* 12-19 野外小動物：農場、後山、海邊照季節時段出現，同時最多 2 隻，慢慢晃；位置不存檔 */
interface Wild { id: number; k: string; x: number; y: number; tx: number; ty: number; wait: number; flip: boolean; freeze: number; heart: number; say?: string; }
let WILDS: Wild[] = [], wildMap = '', wildTimer = 1, wildSeq = 0;
const wildFloor = (M: MapData, x: number, y: number) => { const t = at(M, x, y); return t === 'g' || t === 'G' || (M.id === 'beach' && t === 'a'); };
export function stepWild(S: GameState, M: MapData, dt: number, px = M.w / 2, py = M.h / 2) {
  if (wildMap !== M.id) { WILDS = []; wildMap = M.id; wildTimer = 1; }
  if (!['farm', 'hill', 'beach'].includes(M.id)) return;
  const defs = wildHere(S, M.id), ks = defs.map((d) => d.k);
  /* 走遠了（超過 14 格）就讓牠離開，下一隻會在妳附近冒出來，才看得到 */
  WILDS = WILDS.filter((w) => ks.includes(w.k) && Math.abs(w.x - px) + Math.abs(w.y - py) < 14);
  wildTimer -= dt;
  if (wildTimer <= 0) {
    wildTimer = 8;
    const pool = defs.filter((d) => !WILDS.some((w) => w.k === d.k)), total = pool.reduce((a, d) => a + d.w, 0);
    if (pool.length && WILDS.length < 2) for (let i = 0; i < 30; i++) {
      const x = Math.round(px) + Math.floor(Math.random() * 13) - 6, y = Math.round(py) + Math.floor(Math.random() * 11) - 5;   /* 冒在妳附近 3～7 格 */
      if (x < 1 || y < 1 || x >= M.w - 1 || y >= M.h - 1 || Math.abs(x - px) + Math.abs(y - py) < 3 || !wildFloor(M, x, y)) continue;
      let r = Math.random() * total, k = pool[0].k;
      for (const d of pool) { r -= d.w; if (r <= 0) { k = d.k; break; } }
      WILDS.push({ id: ++wildSeq, k, x, y, tx: x, ty: y, wait: 2, flip: false, freeze: 0, heart: 0 }); break;
    }
  }
  for (const w of WILDS) {
    if (w.heart > 0) w.heart -= dt;
    if (w.freeze > 0) { w.freeze -= dt; continue; }
    const dx = w.tx - w.x, dy = w.ty - w.y, dist = Math.abs(dx) + Math.abs(dy);
    if (dist > 0.02) { const sp = Math.min(dist, dt * 1.1); w.x += dx / dist * sp; w.y += dy / dist * sp; if (Math.abs(dx) > 0.01) w.flip = dx > 0; continue; }
    w.x = w.tx; w.y = w.ty; w.wait -= dt;
    if (w.wait <= 0) {
      w.wait = 2 + Math.random() * 4;
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ox, oy]) => [Math.round(w.x) + ox, Math.round(w.y) + oy]).filter(([x, y]) => wildFloor(M, x, y));
      if (opts.length) { const o = opts[Math.floor(Math.random() * opts.length)]; w.tx = o[0]; w.ty = o[1]; }
    }
  }
}
export const wilds = () => WILDS;
export function wildAt(x: number, y: number): Wild | undefined {
  let best: Wild | undefined, bd = 0.7;
  for (const w of WILDS) { const d = (w.x - x) ** 2 + (w.y - y) ** 2; if (d < bd) { bd = d; best = w; } }
  return best;
}
export function holdWild(w: Wild) { w.freeze = Math.max(w.freeze, 4); w.tx = Math.round(w.x); w.ty = Math.round(w.y); }
export function heartWild(w: Wild, say: string) { w.heart = 2.5; w.freeze = 1.5; w.say = say; }
export function wildSprites(S: GameState): AnimalSprite[] {
  return WILDS.map((w) => ({ x: w.x, y: w.y, kind: 'w_' + w.k, flip: w.flip, size: wildDef(w.k)?.size || 32, bubble: wildDone(S, w.k) ? '' : '❤️', say: w.heart > 0 ? w.say : undefined, moving: Math.abs(w.tx - w.x) + Math.abs(w.ty - w.y) > 0.02 }));
}
export const WILD_KINDS = WILD.map((w) => w.k);

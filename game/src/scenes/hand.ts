/* 牽手：好感 30 以上（同伴、伴侶不限），她跟在妳後面走、一起換地圖；最多 3 位，不存檔，隔天自動放開 */
import { ta } from '../data/cast';
import type { HandSpot } from '../data/side';
import { npc } from '../core/people';
import type { GameState } from '../core/state';
import { FIELDS, FOREST } from '../world/farmMap';
import type { MapData } from '../world/types';

export const HAND_MAX = 3, HAND_AFF = 30;
const H = { ids: [] as string[], day: -1, trail: [] as { x: number; y: number }[], pos: {} as Record<string, { x: number; y: number }> };
export const handIds = (S: GameState) => (H.day === S.day ? H.ids : []);
export const inHand = (S: GameState, id: string) => handIds(S).includes(id);
export const canHand = (S: GameState, id: string) => { const N = npc(S, id); return N.aff >= HAND_AFF || !!N.joined || !!N.married; };
export function toggleHand(S: GameState, id: string, from: { x: number; y: number }): string {
  if (H.day !== S.day) { H.ids = []; H.pos = {}; H.day = S.day; }
  if (H.ids.includes(id)) { H.ids = H.ids.filter((x) => x !== id); delete H.pos[id]; return '放開了手'; }
  if (!canHand(S, id)) return '好感 ' + HAND_AFF + ' 才能牽手';
  if (H.ids.length >= HAND_MAX) return '最多牽 ' + HAND_MAX + ' 位';
  H.ids.push(id); H.pos[id] = { ...from };
  return '牽起了手，' + ta(id) + '會跟著妳走';
}
export function releaseAll() { H.ids = []; H.pos = {}; }
/* 無感更新重載後接回牽著的手 */
export function restoreHand(S: GameState, ids: string[], x: number, y: number) { H.day = S.day; H.ids = ids.filter((id) => canHand(S, id)).slice(0, HAND_MAX); handArrive(x, y); }
/* 換地圖：大家站到妳身上，一走就排開 */
export function handArrive(x: number, y: number) { H.trail = [{ x, y }]; for (const id of H.ids) H.pos[id] = { x, y }; }
export function stepHand(S: GameState, px: number, py: number, tx: number, ty: number, dt: number) {
  const ids = handIds(S); if (!ids.length) return;
  const h0 = H.trail[0];
  if (!h0 || h0.x !== tx || h0.y !== ty) { H.trail.unshift({ x: tx, y: ty }); H.trail.length = Math.min(H.trail.length, HAND_MAX + 2); }
  ids.forEach((id, i) => {
    const c = (H.pos[id] ||= { x: px, y: py }), t = H.trail[i + 1] || H.trail[H.trail.length - 1] || { x: px, y: py };
    const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy);
    if (d > 4) { c.x = t.x; c.y = t.y; return; }
    if (d > 0.02) { const s = Math.min(d, 6.3 * dt); c.x += dx / d * s; c.y += dy / d * s; }
  });
}
export const handSprites = (S: GameState) => handIds(S).map((id) => ({ id, x: H.pos[id]?.x ?? 0, y: H.pos[id]?.y ?? 0, say: '♥' }));
/* 現在站在哪一類地方（心願「帶她去哪裡」看這個） */
export function handSpot(M: MapData, x: number, y: number): HandSpot {
  const near = (ch: string, r = 2) => { for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (a >= 0 && b >= 0 && a < M.w && b < M.h && M.tiles[b * M.w + a] === ch) return true; return false; };
  if (M.id === 'house') return 'bed';
  if (M.id === 'hill') return 'hill';
  if (M.id === 'beach') return 'beach';
  if (M.id === 'barn') return 'barn';
  if (M.id === 'village') {
    const b = M.buildings.find((b) => ['tavern', 'courtesan', 'doctor', 'smith'].includes(b.id) && x >= b.x - 1 && x <= b.x + b.w && y >= b.y && y <= b.y + b.h + 1);
    if (b) return b.id as HandSpot;
    if (near('V')) return 'peach';
    if (near('w')) return 'river';
    return 'town';
  }
  if (M.id === 'farm') {
    let sp = false; for (let b = y - 2; b <= y + 2; b++) for (let a = x - 2; a <= x + 2; a++) if (M.tiles[b * M.w + a] === 'A') sp = true;
    if (sp) return 'spa';
    if (near('P')) return 'pear';
    if (near('w')) return 'river';
    if (FIELDS.some((F) => x >= F.x0 - 1 && x <= F.x1 + 1 && y >= F.y0 - 1 && y <= F.y1 + 1)) return 'field';
    if (x >= FOREST.x0 && x <= FOREST.x1 && y >= FOREST.y0 && y <= FOREST.y1) return 'forest';
  }
  return 'farm';
}

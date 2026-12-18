/* 同伴在農場：白天 6～17 點自己走去收成、澆水、清雜物（真的會做）；位置不存檔 */
import { CREW_LOVE, CREW_QUIPS } from '../data/bonds';
import { canWork, doTask, findTask, married, walkers, workOf, type Task } from '../core/bonds';
import type { GameState } from '../core/state';
import { idx } from '../world/farmMap';
import { inHand } from './hand';

interface Mate { x: number; y: number; task: Task | null; to: { x: number; y: number } | null; act: number; wait: number; say: string; sayT: number; }
const CREW: Record<string, Mate> = {};
export const crewTime = (S: GameState) => S.minutes >= 360 && S.minutes < 17 * 60;
const restSpot = (i: number) => ({ x: 6 + (i % 5), y: 6 + Math.floor(i / 5) });
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/* 每一幀：走、做事；onDone 讓畫面更新（撒花、HUD） */
/* 妳不在農場時（她 12-18 問：換地圖他們還會繼續做嗎）：同伴照樣在做，畫面上看不到，就照在農場時的速度每 1.5 秒各做掉一件 */
const OFF_EVERY = 1.5;
let offT = 0;
function stepAway(S: GameState, dt: number) {
  offT += dt; if (offT < OFF_EVERY) return;
  offT = 0;
  const taken = new Set<number>();
  for (const id of walkers(S).filter((w) => !inHand(S, w))) {
    if (!canWork(S, id)) continue;
    const t = findTask(S, id, 20, 14, taken); if (!t) continue;
    taken.add(idx(t.x, t.y)); doTask(S, id, t);
  }
}
export function stepCrew(S: GameState, dt: number, onDone: (t: Task, id: string) => void) {
  if (S.map !== 'farm' && crewTime(S)) stepAway(S, dt);
  const ids = S.map === 'farm' && crewTime(S) ? walkers(S).filter((id) => !inHand(S, id)) : [];
  for (const id of Object.keys(CREW)) if (!ids.includes(id)) delete CREW[id];
  const taken = new Set<number>();
  for (const id of ids) { const t = CREW[id]?.task; if (t) taken.add(idx(t.x, t.y)); }
  ids.forEach((id, i) => {
    let c = CREW[id];
    if (!c) { const r = restSpot(i); c = CREW[id] = { x: r.x, y: r.y, task: null, to: null, act: 0, wait: Math.random() * 2, say: '', sayT: 0 }; }
    c.sayT -= dt;
    if (c.act > 0) {
      c.act -= dt; if (c.act > 0) return;
      const t = c.task; c.task = null;
      if (t && doTask(S, id, t)) { onDone(t, id); if (Math.random() < 0.4) say(S, id, c); }
      else if (!t && Math.random() < 0.1) say(S, id, c);
      return;
    }
    const goal = c.task || c.to;
    if (goal) {
      const dx = goal.x - c.x, dy = goal.y - c.y, d = Math.hypot(dx, dy);
      if (d < 0.06) { c.x = goal.x; c.y = goal.y; c.to = null; c.act = c.task ? 0.6 : 0.01; return; }
      const s = Math.min(d, (c.task ? 2.4 : 1.2) * dt); c.x += dx / d * s; c.y += dy / d * s;
      return;
    }
    c.wait -= dt; if (c.wait > 0) return;
    if (canWork(S, id)) { c.task = findTask(S, id, Math.round(c.x), Math.round(c.y), taken); if (c.task) { taken.add(idx(c.task.x, c.task.y)); c.wait = 0.2; return; } }
    const r = restSpot(i); c.to = { x: r.x + Math.round(Math.random() * 2 - 1), y: r.y };
    c.wait = 1.5 + Math.random() * 3;
  });
}
function say(S: GameState, id: string, c: Mate) { c.say = married(S, id) && Math.random() < 0.5 ? pick(CREW_LOVE) : pick(CREW_QUIPS[id] || ['♪']); c.sayT = 2.2; }
/* 傳送用：同伴現在在農場哪裡（人還沒在畫面上時就是一進農場會站的休息處） */
export function crewSpot(S: GameState, id: string) { const c = CREW[id]; if (c && S.map === 'farm') return { x: c.x, y: c.y }; return restSpot(Math.max(0, walkers(S).filter((w) => !inHand(S, w)).indexOf(id))); }
/* 畫面用：誰在哪、頭上說什麼 */
export function crewSprites(S: GameState): { id: string; x: number; y: number; say?: string; icon?: string }[] {
  if (S.map !== 'farm' || !crewTime(S)) return [];
  return Object.keys(CREW).map((id) => { const c = CREW[id]; return { id, x: c.x, y: c.y, say: c.sayT > 0 ? c.say : undefined, icon: workOf(S, id) === 'rest' ? '💤' : undefined }; });
}
export function resetCrew() { for (const k of Object.keys(CREW)) delete CREW[k]; }

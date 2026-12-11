import { CROPS } from '../data/crops';
import { DAY_END, seasonOf, weatherOf } from '../core/calendar';
import { hash } from '../core/rng';
import type { GameState, Plot } from '../core/state';
import { isRipe } from '../core/farm';
import { BARN, COOP, HOUSE, PASTURE, idx, type MapData } from '../world/farmMap';
import { img } from './images';

export const TS = 48;
type Ctx = CanvasRenderingContext2D;

export interface View { cx: number; cy: number; w: number; h: number; }
export interface Actor { fx: number; fy: number; moving: boolean; act: '' | 'hoe' | 'water'; actUntil: number; }

/* 圖：底部對齊格子、寬度 = 格寬 × scale */
function prop(ctx: Ctx, path: string, px: number, py: number, scale: number, alpha = 1): boolean {
  const im = img(path); if (!im) return false;
  const w = TS * scale, h = w * im.naturalHeight / im.naturalWidth;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(im, px + (TS - w) / 2, py + TS - h + 4, w, h);
  ctx.globalAlpha = 1;
  return true;
}

function grass(ctx: Ctx, x: number, y: number, light: boolean, season: number) {
  const px = x * TS, py = y * TS, v = hash(x, y);
  const base = season === 3 ? (v > 0.5 ? '#dfe4e6' : '#d8dee1') : season === 2 ? (v > 0.5 ? '#b2a463' : '#ab9d5d') : light ? (v > 0.5 ? '#a6bf7c' : '#a2bb78') : (v > 0.5 ? '#8fac69' : '#8aa664');
  ctx.fillStyle = base; ctx.fillRect(px, py, TS, TS);
  ctx.strokeStyle = season === 3 ? 'rgba(150,160,170,0.35)' : 'rgba(70,95,45,0.4)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const gx = px + 6 + hash(x * 7 + i, y * 13 - i) * 34, gy = py + 10 + hash(y * 5 + i, x * 3 + i) * 30;
    ctx.beginPath(); ctx.moveTo(gx, gy + 6); ctx.quadraticCurveTo(gx - 2, gy + 2, gx - 3, gy); ctx.moveTo(gx + 2, gy + 6); ctx.quadraticCurveTo(gx + 4, gy + 1, gx + 6, gy - 1); ctx.stroke();
  }
  if (season === 0 && !light && v > 0.93) { ctx.fillStyle = '#e9c7cf'; ctx.beginPath(); ctx.arc(px + 30, py + 30, 3, 0, Math.PI * 2); ctx.fill(); }
}
function path(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = '#b9ad93'; ctx.fillRect(px, py, TS, TS);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = hash(x * 2 + (i % 2), y * 2 + (i >> 1)) > 0.5 ? '#d3c8ae' : '#cbbfa3';
    ctx.fillRect(px + 2 + (i % 2) * 24, py + 2 + (i >> 1) * 24, 20, 20);
  }
}
function water(ctx: Ctx, M: MapData, x: number, y: number, now: number) {
  const px = x * TS, py = y * TS, g = ctx.createLinearGradient(px, py, px, py + TS);
  g.addColorStop(0, '#6ea6b8'); g.addColorStop(1, '#5a93a8'); ctx.fillStyle = g; ctx.fillRect(px, py, TS, TS);
  ctx.strokeStyle = 'rgba(240,250,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
  const o = Math.sin(now * 1.6 + x * 0.9 + y) * 3;
  ctx.moveTo(px + 4, py + 18 + o); ctx.quadraticCurveTo(px + 14, py + 13 + o, px + 24, py + 18 + o);
  ctx.moveTo(px + 22, py + 34 - o); ctx.quadraticCurveTo(px + 32, py + 29 - o, px + 44, py + 34 - o); ctx.stroke();
  const up = M.tiles[idx(x, y - 1)];
  if (up !== 'w' && up !== 'b') { ctx.fillStyle = '#7d8f60'; ctx.fillRect(px, py, TS, 4); }
}
function bridge(ctx: Ctx, M: MapData, x: number, y: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = '#9b7046'; ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = '#7c5432'; for (let j = 0; j < 5; j++) ctx.fillRect(px, py + j * 10, TS, 2);
  ctx.fillStyle = '#a8342a';
  if (M.tiles[idx(x - 1, y)] !== 'b') ctx.fillRect(px, py, 5, TS);
  if (M.tiles[idx(x + 1, y)] !== 'b') ctx.fillRect(px + TS - 5, py, 5, TS);
}
function fence(ctx: Ctx, M: MapData, x: number, y: number) {
  const px = x * TS, py = y * TS, t = (a: number, b: number) => M.tiles[idx(a, b)] === 'f';
  const fl = t(x - 1, y), fr = t(x + 1, y), fu = t(x, y - 1), fd = t(x, y + 1);
  ctx.fillStyle = '#b4a35f';
  if (fl || fr || (!fu && !fd)) { const l = fl ? px : px + 20, wd = (fl ? 24 : 4) + (fr ? 24 : 4); ctx.fillRect(l, py + 18, wd, 4); ctx.fillRect(l, py + 29, wd, 4); }
  if (fu || fd) ctx.fillRect(px + 22, fu ? py : py + 16, 4, (fu ? 16 : 0) + (fd ? 32 : 18));
  ctx.fillStyle = '#8e8a3e'; ctx.fillRect(px + 20, py + 10, 8, 30);
  ctx.fillStyle = '#c3bb73'; ctx.fillRect(px + 20, py + 10, 8, 3);
}
function soil(ctx: Ctx, x: number, y: number, p: Plot) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = p.till ? (p.wet ? '#3f2a1a' : '#7a5433') : '#a78558'; ctx.fillRect(px, py, TS, TS);
  ctx.strokeStyle = 'rgba(70,46,26,0.22)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1);
  if (p.till) {
    ctx.fillStyle = p.wet ? '#30200f' : '#553820';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 6, py + 10 + i * 13, TS - 12, 3);
    if (p.wet) { ctx.fillStyle = 'rgba(150,200,230,0.55)'; ctx.fillRect(px + 9, py + 7, 8, 2); ctx.fillRect(px + 28, py + 20, 10, 2); }
  } else {
    ctx.fillStyle = '#957449'; for (let q = 0; q < 3; q++) ctx.fillRect(px + 6 + hash(x, y + q) * 34, py + 6 + hash(y, x + q) * 34, 4, 3);
  }
}
function crop(ctx: Ctx, x: number, y: number, p: Plot, now: number) {
  if (!p.crop) return;
  const px = x * TS, py = y * TS, C = CROPS[p.crop], ripe = isRipe(p), stage = p.grown / C.days;
  const pic = ripe ? 'props/c_' + p.crop + '.webp' : stage < 0.5 ? 'props/c_sprout.webp' : 'props/c_young.webp';
  if (!prop(ctx, pic, px, py - 2, ripe ? 1.0 : 0.8)) {
    ctx.fillStyle = ripe ? '#e8c45a' : '#5f9e4a'; ctx.beginPath(); ctx.arc(px + 24, py + 28, ripe ? 12 : 6 + stage * 6, 0, Math.PI * 2); ctx.fill();
  }
  if (ripe) { ctx.fillStyle = 'rgba(255,240,170,' + (0.5 + Math.sin(now * 4 + x) * 0.3) + ')'; ctx.beginPath(); ctx.arc(px + 40, py + 8, 3, 0, Math.PI * 2); ctx.fill(); }
}
function debris(ctx: Ctx, x: number, y: number, k: string) {
  const px = x * TS, py = y * TS, scale: Record<string, number> = { weed: 0.8, stone: 0.6, rock: 0.95, stump: 0.85, branch: 0.85 };
  if (prop(ctx, 'props/' + (k === 'branch' ? 'branch2' : k) + '.webp', px, py, scale[k] ?? 0.8)) return;
  ctx.fillStyle = k === 'weed' ? '#4f7d2f' : k === 'branch' || k === 'stump' ? '#7a5230' : '#8a8a80';
  ctx.beginPath(); ctx.ellipse(px + 24, py + 30, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
}
function sign(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  if (prop(ctx, 'props/sign.webp', px, py, 0.9)) return;
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(px + 21, py + 22, 6, 22);
  ctx.fillStyle = '#c9a46a'; ctx.fillRect(px + 8, py + 8, 32, 18);
}

/* 高的東西（樹、房子、人）要照 y 排序畫，前面的才會蓋住後面的 */
type Tall = { y: number; draw: () => void };

export function drawWorld(ctx: Ctx, S: GameState, M: MapData, V: View, A: Actor, now: number) {
  const season = seasonOf(S.day);
  const x0 = Math.max(0, Math.floor(V.cx / TS) - 1), y0 = Math.max(0, Math.floor(V.cy / TS) - 1);
  const x1 = Math.min(M.w - 1, Math.ceil((V.cx + V.w) / TS) + 1), y1 = Math.min(M.h - 1, Math.ceil((V.cy + V.h) / TS) + 3);
  ctx.save(); ctx.translate(-Math.round(V.cx), -Math.round(V.cy));
  const tall: Tall[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = M.tiles[idx(x, y)], k = idx(x, y);
    if (t === 'p' || t === 'E' || t === 'D') path(ctx, x, y);
    else if (t === 'w') water(ctx, M, x, y, now);
    else if (t === 'b') bridge(ctx, M, x, y);
    else if (t === 's') { soil(ctx, x, y, S.plots[k]); }
    else grass(ctx, x, y, t === 'G' || (t === 'f' && x >= PASTURE.x0 && x <= PASTURE.x1 && y >= PASTURE.y0 && y <= PASTURE.y1), season);
    if (t === 'f') fence(ctx, M, x, y);
    if (t === 'L') tall.push({ y, draw: () => { if (!prop(ctx, 'props/well.webp', x * TS, y * TS, 1.1)) { ctx.fillStyle = '#8a8a80'; ctx.fillRect(x * TS + 8, y * TS + 14, 32, 28); } } });
    if (t === 't') tall.push({ y, draw: () => { if (!prop(ctx, 'props/pine.webp', x * TS, y * TS, 1.25)) { ctx.fillStyle = '#3b6d44'; ctx.beginPath(); ctx.ellipse(x * TS + 24, y * TS + 20, 16, 18, 0, 0, Math.PI * 2); ctx.fill(); } } });
    if (t === 'y') tall.push({ y, draw: () => { if (!prop(ctx, 'props/willow.webp', x * TS, y * TS, 1.35)) { ctx.fillStyle = '#7fa25a'; ctx.beginPath(); ctx.ellipse(x * TS + 24, y * TS + 16, 18, 14, 0, 0, Math.PI * 2); ctx.fill(); } } });
    if (t === 'P') tall.push({ y, draw: () => { if (!prop(ctx, 'props/pear.webp', x * TS, y * TS, 2.2)) { ctx.fillStyle = '#f4f2ea'; ctx.beginPath(); ctx.ellipse(x * TS + 24, y * TS + 6, 30, 22, 0, 0, Math.PI * 2); ctx.fill(); } } });
    if (t === 'n') tall.push({ y, draw: () => sign(ctx, x, y) });
    if (t === 's') {
      const p = S.plots[k], d = S.debris[k];
      if (d) tall.push({ y, draw: () => debris(ctx, x, y, d) });
      else if (p.crop) tall.push({ y, draw: () => crop(ctx, x, y, p, now) });
    }
  }
  /* 建築：一張圖蓋住整塊房子格 */
  for (const [B, pic] of [[HOUSE, 'bld/home1.webp'], [COOP, 'bld/coop.webp'], [BARN, 'bld/barn.webp']] as const) {
    tall.push({ y: B.y + B.h - 1, draw: () => {
      const im = img(pic), w = B.w * TS * 1.15;
      if (im) { const h = w * im.naturalHeight / im.naturalWidth; ctx.drawImage(im, B.x * TS - (w - B.w * TS) / 2, (B.y + B.h) * TS - h + 6, w, h); }
      else { ctx.fillStyle = '#a0805a'; ctx.fillRect(B.x * TS, B.y * TS, B.w * TS, B.h * TS); }
    } });
  }
  tall.push({ y: A.fy + 0.01, draw: () => drawPlayer(ctx, S, A, now) });
  tall.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
  ctx.restore();
}

function drawPlayer(ctx: Ctx, S: GameState, A: Actor, now: number) {
  const act = A.act && performance.now() < A.actUntil ? A.act : '';
  const im = img('chibi/' + S.look + '/' + (act || 'walk') + '.webp');
  const cx = A.fx * TS + TS / 2, by = A.fy * TS + TS - 2;
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(cx, by, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  const bob = A.moving ? Math.abs(Math.sin(now * 12)) * 3 : 0;
  if (!im) { ctx.fillStyle = '#7fb6d6'; ctx.fillRect(cx - 12, by - 52 - bob, 24, 50); return; }
  const h = TS * 1.75, w = h * im.naturalWidth / im.naturalHeight;
  ctx.save(); ctx.translate(cx, by - bob);
  if (S.dir === 'left') ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
}

/* 早中晚色調、雨雪：蓋在整個畫面上 */
export function drawSky(ctx: Ctx, S: GameState, w: number, h: number, now: number) {
  const m = S.minutes, hr = m / 60;
  let c = '';
  if (hr < 8) c = 'rgba(255,200,120,' + (0.18 * (8 - hr) / 2) + ')';
  else if (hr >= 16 && hr < 19) c = 'rgba(255,140,60,' + (0.06 + 0.12 * (hr - 16) / 3) + ')';
  else if (hr >= 19) c = 'rgba(20,30,80,' + Math.min(0.5, 0.18 + 0.32 * (m - 19 * 60) / (DAY_END - 19 * 60)) + ')';
  if (c) { ctx.fillStyle = c; ctx.fillRect(0, 0, w, h); }
  const wx = weatherOf(S.day);
  if (wx === 'rain') {
    ctx.strokeStyle = 'rgba(200,220,255,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 70; i++) { const x = (hash(i, 3) * w + now * 40) % w, y = (hash(i, 7) * h + now * 700) % h; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12); }
    ctx.stroke();
  } else if (wx === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 60; i++) { const x = (hash(i, 3) * w + Math.sin(now + i) * 20) % w, y = (hash(i, 7) * h + now * 50) % h; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill(); }
  }
}

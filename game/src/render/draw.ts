import { gx } from '../core/gender';
import { CROPS } from '../data/crops';
import { EMOJI } from '../data/goods';
import { BUGS as BUG_DEFS } from '../data/nature';
import { DAY_END, seasonOf, weatherOf } from '../core/calendar';
import { hash } from '../core/rng';
import type { GameState, Plot } from '../core/state';
import { isRipe } from '../core/farm';
import { lakeFrozen, snowCover } from '../core/seasons';
import { PASTURE, PASTURE2 } from '../world/farmMap';
import { at, type Furn, type MapData } from '../world/types';
import { img } from './images';
import { itemEmoji, itemIcon } from '../data/items';
import { POSES } from '../data/looks';

export const TS = 48;
type Ctx = CanvasRenderingContext2D;

export interface View { cx: number; cy: number; w: number; h: number; }
export interface Actor { fx: number; fy: number; moving: boolean; act: string; actUntil: number; pose?: string; rodDrawn?: boolean; bath?: boolean; show?: { k: string; t0: number; until: number } }

/* 圖：底部對齊格子、寬度 = 格寬 × scale */
/* 12-19 四季變化：這一幀的季節狀態（drawWorld 開頭設定）。snowy＝積雪（冬天下雪那天和之後兩天）、curDay＝今天 */
let snowy = false, curDay = 1;
/* 積雪：把圖上半部蓋一層白（屋頂、樹梢），同一張圖只算一次 */
const snowCache = new Map<HTMLImageElement, HTMLCanvasElement>();
function snowCap(im: HTMLImageElement): HTMLCanvasElement | null {
  let c = snowCache.get(im); if (c) return c;
  if (typeof document === 'undefined' || !im.naturalWidth) return null;
  c = document.createElement('canvas'); c.width = Math.min(512, im.naturalWidth); c.height = Math.round(c.width * im.naturalHeight / im.naturalWidth);
  const x = c.getContext('2d'); if (!x) return null;
  x.drawImage(im, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, 'rgba(250,253,255,0.92)'); g.addColorStop(0.3, 'rgba(245,250,255,0.75)'); g.addColorStop(0.42, 'rgba(245,250,255,0)'); g.addColorStop(1, 'rgba(245,250,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  snowCache.set(im, c); return c;
}
const SNOW_PROPS = new Set(['props/pine.webp', 'props/willow.webp', 'props/o_tree_bare.webp', 'props/o_vine_bare.webp', 'props/pear.webp']);
function prop(ctx: Ctx, path: string, px: number, py: number, scale: number, alpha = 1): boolean {
  const im0 = img(path); if (!im0) return false;
  const im: HTMLImageElement | HTMLCanvasElement = (snowy && SNOW_PROPS.has(path) && snowCap(im0)) || im0;
  const w = TS * scale, h = w * im0.naturalHeight / im0.naturalWidth;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(im, px + (TS - w) / 2, py + TS - h + 4, w, h);
  ctx.globalAlpha = 1;
  return true;
}

function grass(ctx: Ctx, x: number, y: number, light: boolean, season: number) {
  const px = x * TS, py = y * TS, v = hash(x, y);
  const base = season === 3 && snowy ? (v > 0.5 ? '#f5f8fb' : '#eef3f7') : season === 3 ? (v > 0.5 ? '#dfe4e6' : '#d8dee1') : season === 2 ? (v > 0.5 ? '#b2a463' : '#ab9d5d') : light ? (v > 0.5 ? '#a6bf7c' : '#a2bb78') : (v > 0.5 ? '#8fac69' : '#8aa664');
  ctx.fillStyle = base; ctx.fillRect(px, py, TS, TS);
  ctx.strokeStyle = season === 3 ? 'rgba(150,160,170,0.35)' : 'rgba(70,95,45,0.4)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const gx = px + 6 + hash(x * 7 + i, y * 13 - i) * 34, gy = py + 10 + hash(y * 5 + i, x * 3 + i) * 30;
    ctx.beginPath(); ctx.moveTo(gx, gy + 6); ctx.quadraticCurveTo(gx - 2, gy + 2, gx - 3, gy); ctx.moveTo(gx + 2, gy + 6); ctx.quadraticCurveTo(gx + 4, gy + 1, gx + 6, gy - 1); ctx.stroke();
  }
  if (season === 0 && !light && v > 0.93) { ctx.fillStyle = '#e9c7cf'; ctx.beginPath(); ctx.arc(px + 30, py + 30, 3, 0, Math.PI * 2); ctx.fill(); }
  if (season === 2 && v > 0.55) {   /* 12-19 秋天草地上的落葉 */
    for (let i = 0; i < (v > 0.85 ? 3 : 1); i++) {
      const lx = px + 6 + hash(x * 11 + i, y * 3) * 36, ly = py + 6 + hash(y * 7 + i, x * 5) * 36, c = hash(x + i, y * 2 + i);
      ctx.fillStyle = c < 0.4 ? '#c4512c' : c < 0.75 ? '#d9962e' : '#e8c23c';
      ctx.beginPath(); ctx.ellipse(lx, ly, 4, 2.4, c * 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (season === 3 && snowy && v > 0.8) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(px + 14 + v * 20, py + 30, 10, 4, 0, 0, Math.PI * 2); ctx.fill(); }   /* 積雪小雪堆 */
}
function path(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = '#b9ad93'; ctx.fillRect(px, py, TS, TS);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = hash(x * 2 + (i % 2), y * 2 + (i >> 1)) > 0.5 ? '#d3c8ae' : '#cbbfa3';
    ctx.fillRect(px + 2 + (i % 2) * 24, py + 2 + (i >> 1) * 24, 20, 20);
  }
  if (snowy) { ctx.fillStyle = 'rgba(250,252,255,0.75)'; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(px + 8 + hash(x * 3 + i, y) * 32, py + 8 + hash(y * 3 + i, x) * 32, 9, 5, 0, 0, Math.PI * 2); ctx.fill(); } }   /* 12-19 路上的殘雪 */
}
function water(ctx: Ctx, M: MapData, x: number, y: number, now: number) {
  const px = x * TS, py = y * TS, g = ctx.createLinearGradient(px, py, px, py + TS);
  g.addColorStop(0, '#6ea6b8'); g.addColorStop(1, '#5a93a8'); ctx.fillStyle = g;
  if (M.id === 'hill') { pondTile(ctx, M, x, y, now); return; }
  if (M.id === 'mine') { const d = ctx.createLinearGradient(px, py, px, py + TS); d.addColorStop(0, '#1f3a4a'); d.addColorStop(1, '#16303e'); ctx.fillStyle = d; }   /* 地下暗河：暗一點 */
  ctx.fillRect(px, py, TS, TS);
  ctx.strokeStyle = 'rgba(240,250,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
  const o = Math.sin(now * 1.6 + x * 0.9 + y) * 3;
  ctx.moveTo(px + 4, py + 18 + o); ctx.quadraticCurveTo(px + 14, py + 13 + o, px + 24, py + 18 + o);
  ctx.moveTo(px + 22, py + 34 - o); ctx.quadraticCurveTo(px + 32, py + 29 - o, px + 44, py + 34 - o); ctx.stroke();
  const up = at(M, x, y - 1);
  if (up !== 'w' && up !== 'b') { ctx.fillStyle = M.id === 'mine' ? '#4a443c' : '#7d8f60'; ctx.fillRect(px, py, TS, 4); }
}
/* 後山瀑布潭：外角磨圓、岸邊一圈小石頭，瀑布底下水比較淺亮 */
/* 12-19 四季標本：地上閃閃發亮的小東西（有圖示就畫圖示，沒有就畫表情符號），上面一閃一閃 */
function specimen(ctx: Ctx, x: number, y: number, k: string, now: number) {
  const px = x * TS + 24, py = y * TS + 30, b = Math.sin(now * 3 + x + y) * 2;
  ctx.fillStyle = 'rgba(255,250,200,0.35)'; ctx.beginPath(); ctx.ellipse(px, py + 8, 14, 5, 0, 0, 7); ctx.fill();
  const ic = itemIcon(k), im = ic ? img(ic) : null;
  if (im) ctx.drawImage(im, px - 13, py - 16 + b, 26, 26);
  else { ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(EMOJI[k] || '✨', px, py + 4 + b); ctx.textAlign = 'left'; }
  const t = (now * 1.3 + x * 0.7) % 1, a = Math.sin(t * Math.PI);
  ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.beginPath(); const sx = px + 10, sy = py - 14 + b, r = 2 + a * 3;
  ctx.moveTo(sx, sy - r * 2); ctx.lineTo(sx + r * 0.5, sy - r * 0.5); ctx.lineTo(sx + r * 2, sy); ctx.lineTo(sx + r * 0.5, sy + r * 0.5); ctx.lineTo(sx, sy + r * 2); ctx.lineTo(sx - r * 0.5, sy + r * 0.5); ctx.lineTo(sx - r * 2, sy); ctx.lineTo(sx - r * 0.5, sy - r * 0.5); ctx.fill();
}
/* 12-19 雪堆：白色小丘，上面有小牌「⛄ 堆雪人」 */
function snowPile(ctx: Ctx, x: number, y: number, now: number) {
  const px = x * TS + 24, py = y * TS + 36;
  ctx.fillStyle = 'rgba(90,110,135,0.35)'; ctx.beginPath(); ctx.ellipse(px, py + 5, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
  const blob = () => { ctx.beginPath(); ctx.ellipse(px, py, 19, 12, 0, Math.PI, 0); ctx.closePath(); ctx.moveTo(px + 3, py - 5); ctx.ellipse(px - 6, py - 5, 10, 9, 0, 0, Math.PI * 2); ctx.moveTo(px + 15, py - 3); ctx.ellipse(px + 8, py - 3, 8, 7, 0, 0, Math.PI * 2); };
  ctx.strokeStyle = '#8ea6bd'; ctx.lineWidth = 3; blob(); ctx.stroke();
  const g = ctx.createLinearGradient(px, py - 16, px, py + 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d6e4f0'); ctx.fillStyle = g; blob(); ctx.fill();
  const b = Math.sin(now * 3 + x) * 2; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(60,35,20,.8)'; ctx.fillRect(px - 30, py - 34 + b, 60, 17); ctx.fillStyle = '#ffe9b8'; ctx.fillText('⛄ 堆雪人', px, py - 21 + b); ctx.textAlign = 'left';
}
function pondTile(ctx: Ctx, M: MapData, x: number, y: number, now: number) {
  const px = x * TS, py = y * TS, w = (dx: number, dy: number) => at(M, x + dx, y + dy) === 'w';
  const U = w(0, -1), D = w(0, 1), L = w(-1, 0), R = w(1, 0), r = 20;
  if (!U || !D || !L || !R) grass(ctx, x, y, false, seasonOf(curDay));
  const ice = lakeFrozen(curDay, y);   /* 12-19 冬天潭面結冰（瀑布底下兩排不結） */
  const g = ctx.createLinearGradient(px, py, px, py + TS);
  if (ice) { g.addColorStop(0, '#e3f0f5'); g.addColorStop(1, '#c9e0ea'); } else { g.addColorStop(0, '#79b6c6'); g.addColorStop(1, '#5f9bb0'); }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(px, py, TS, TS, [!U && !L ? r : 0, !U && !R ? r : 0, !D && !R ? r : 0, !D && !L ? r : 0]); ctx.fill();
  if (ice) {
    ctx.strokeStyle = 'rgba(140,175,195,0.6)'; ctx.lineWidth = 1; ctx.beginPath();
    const a = hash(x, y * 3), b = hash(y, x * 5);
    ctx.moveTo(px + 6 + a * 10, py + 8); ctx.lineTo(px + 20 + b * 8, py + 22); ctx.lineTo(px + 14 + a * 6, py + 40);
    ctx.moveTo(px + 20 + b * 8, py + 22); ctx.lineTo(px + 40, py + 18 + a * 10); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(px + 8 + b * 20, py + 10 + a * 20, 10, 2);
  } else {
  ctx.strokeStyle = 'rgba(240,250,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
  const o = Math.sin(now * 1.6 + x * 0.9 + y) * 3;
  ctx.moveTo(px + 8, py + 20 + o); ctx.quadraticCurveTo(px + 16, py + 16 + o, px + 24, py + 20 + o);
  ctx.moveTo(px + 24, py + 34 - o); ctx.quadraticCurveTo(px + 32, py + 30 - o, px + 40, py + 34 - o); ctx.stroke();
  }
  /* 岸邊石頭：每條沒接水的邊放 3 顆 */
  const stone = (sx: number, sy: number, k: number) => { const s = 5 + hash(sx, sy + k) * 3; ctx.fillStyle = '#9aa39a'; ctx.beginPath(); ctx.ellipse(sx, sy, s + 1, s * 0.75, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#b9c2b6'; ctx.beginPath(); ctx.ellipse(sx - 1, sy - 1.5, s * 0.6, s * 0.4, 0, 0, 7); ctx.fill(); };
  for (let i = 0; i < 3; i++) {
    const t = 8 + i * 16 + hash(x + i, y) * 4;
    if (!U && !(i === 0 && !L) && !(i === 2 && !R)) stone(px + t, py + 3, i);
    if (!D && !(i === 0 && !L) && !(i === 2 && !R)) stone(px + t, py + TS - 3, i + 3);
    if (!L && !(i === 0 && !U) && !(i === 2 && !D)) stone(px + 3, py + t, i + 6);
    if (!R && !(i === 0 && !U) && !(i === 2 && !D)) stone(px + TS - 3, py + t, i + 9);
  }
  if ((!U && !L) || (!U && !R) || (!D && !L) || (!D && !R)) { const cx = px + (L ? TS - 9 : 9), cy = py + (U ? TS - 9 : 9); stone(cx, cy, 12); }
}
/* 後山大瀑布（12-18 她要貼邊、夠壯觀）：一張大圖（h_fall，三道瀑布的整片岩壁）貼著地圖東北角，蓋住岩壁 x20-32,y1-5，水落進下面的大潭。
   上面再用程式畫：水流往下沖的白線、三道瀑布底下翻騰的水花和水霧、晴天白天潭上的彩虹 */
const FALL_W = TS * 14.4, FALL_CX = TS * 26.8, FALL_BASE = TS * 6.35;
const FALLS: [number, number, number][] = [[0.415, 0.575, 1], [0.195, 0.255, 0.45], [0.745, 0.8, 0.45]];   /* 圖裡三道瀑布的左右（佔圖寬比例）、水量 */
function waterfall(ctx: Ctx, S: GameState, now: number) {
  const im = img('props/h_fall.webp'), w = FALL_W, h = im ? w * im.naturalHeight / im.naturalWidth : TS * 5.5, x0 = FALL_CX - w / 2, top = FALL_BASE - h;
  if (im) ctx.drawImage(im, x0, top, w, h);
  else { ctx.fillStyle = '#8a8f86'; ctx.fillRect(x0, top, w, h); ctx.fillStyle = '#9fd3ea'; for (const [a, b] of FALLS) ctx.fillRect(x0 + a * w, top + h * 0.15, (b - a) * w, h * 0.8); }
  ctx.save();
  FALLS.forEach(([a, b, vol], fi) => {
    const l = x0 + a * w, fw = (b - a) * w, y0 = top + h * (fi ? 0.2 : 0.16), y1 = FALL_BASE - h * 0.13, len = y1 - y0;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineCap = 'round';
    const n = Math.round(14 * vol);
    for (let i = 0; i < n; i++) {   /* 往下沖的水紋 */
      const t = (now * (0.9 + hash(i, fi) * 0.5) + hash(fi, i)) % 1, x = l + fw * (0.1 + 0.8 * hash(i * 3, fi + 7)), y = y0 + t * len;
      ctx.lineWidth = 1.5 + vol * 1.5; ctx.globalAlpha = Math.sin(t * Math.PI) * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Math.min(y1, y + 10 + vol * 14)); ctx.stroke();
    }
    const m = Math.round(10 * vol + 4), cx = l + fw / 2;
    for (let i = 0; i < m; i++) {   /* 水花、水霧 */
      const t = (now * 0.55 + i / m) % 1;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.65; ctx.fillStyle = '#fff'; ctx.beginPath();
      ctx.arc(cx + Math.sin(i * 2.3 + fi) * fw * 0.55 + t * Math.cos(i * 1.7) * fw * 0.5, FALL_BASE - 10 - t * (16 + vol * 22), 2.5 + t * (4 + vol * 6), 0, 7); ctx.fill();
    }
  });
  const mins = S.minutes % 1440;
  if (weatherOf(S.day) === 'sun' && mins >= 7 * 60 && mins < 16 * 60) {   /* 晴天白天：水霧上掛一道彩虹 */
    const rx = x0 + w * 0.5, ry = FALL_BASE + TS * 0.9, R = TS * 3.3, cols = ['#ff6b6b', '#ffa94d', '#ffe066', '#8ce99a', '#74c0fc', '#9775fa'];
    ctx.lineWidth = 5; ctx.globalAlpha = 0.2 + Math.sin(now * 0.7) * 0.05;
    cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(rx, ry, R - i * 5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); });
  }
  ctx.restore();
}
function bridge(ctx: Ctx, M: MapData, x: number, y: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = '#9b7046'; ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = '#7c5432'; for (let j = 0; j < 5; j++) ctx.fillRect(px, py + j * 10, TS, 2);
  if (M.id === 'village') return;   /* 鎮上的橋有整張橋的圖蓋在上面，不畫紅欄杆 */
  ctx.fillStyle = '#a8342a';
  if (at(M, x - 1, y) !== 'b') ctx.fillRect(px, py, 5, TS);
  if (at(M, x + 1, y) !== 'b') ctx.fillRect(px + TS - 5, py, 5, TS);
}
function fence(ctx: Ctx, M: MapData, x: number, y: number) {
  const px = x * TS, py = y * TS, t = (a: number, b: number) => at(M, a, b) === 'f';
  const fl = t(x - 1, y), fr = t(x + 1, y), fu = t(x, y - 1), fd = t(x, y + 1);
  ctx.fillStyle = '#b4a35f';
  if (fl || fr || (!fu && !fd)) { const l = fl ? px : px + 20, wd = (fl ? 24 : 4) + (fr ? 24 : 4); ctx.fillRect(l, py + 18, wd, 4); ctx.fillRect(l, py + 29, wd, 4); }
  if (fu || fd) ctx.fillRect(px + 22, fu ? py : py + 16, 4, (fu ? 16 : 0) + (fd ? 32 : 18));
  ctx.fillStyle = '#8e8a3e'; ctx.fillRect(px + 20, py + 10, 8, 30);
  ctx.fillStyle = '#c3bb73'; ctx.fillRect(px + 20, py + 10, 8, 3);
}
function plaza(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = '#c4b89c'; ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = (x + y) % 2 ? '#dcd2b8' : '#d5caae'; ctx.fillRect(px + 1, py + 1, TS - 2, TS - 2);
}
function townWall(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  if (prop(ctx, 'props/v_hedge.webp', px, py - 2, 1.12)) return;   /* 12-19 灰白圍牆換成花叢矮籬 */
  ctx.fillStyle = '#f1ece1'; ctx.fillRect(px, py + 10, TS, TS - 12); ctx.fillStyle = '#4b525b'; ctx.fillRect(px - 1, py + 2, TS + 2, 10);
}
/* 房子、店家：圖寬比格子寬一點，底部對齊 */
function bldImage(ctx: Ctx, tx: number, ty: number, tw: number, th: number, pic: string, label?: string) {
  const x = tx * TS, y = ty * TS, w = tw * TS, h = th * TS, im = img(pic);
  if (!im) { ctx.fillStyle = '#b89a72'; ctx.fillRect(x + 4, y + 8, w - 8, h - 8); ctx.fillStyle = '#4a5160'; ctx.fillRect(x, y, w, 20); }
  else {
    let sw = w + TS * 0.8, sh = sw * im.naturalHeight / im.naturalWidth;
    if (sh > h + TS * 2) { sh = h + TS * 2; sw = sh * im.naturalWidth / im.naturalHeight; }
    ctx.drawImage((snowy && snowCap(im)) || im, x + w / 2 - sw / 2, y + h - sh + 4, sw, sh);   /* 12-19 積雪時屋頂蓋白 */
  }
  if (label) {
    ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; const lw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(60,35,20,.85)'; ctx.fillRect(x + w / 2 - lw / 2, y + h - 3, lw, 23);
    ctx.fillStyle = '#ffe9b8'; ctx.fillText(label, x + w / 2, y + h + 14); ctx.textAlign = 'left';
  }
}
/* 攤子腳下的小說明牌：比店名牌小一號 */
function propLabel(ctx: Ctx, cx: number, y: number, t: string) {
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; const lw = ctx.measureText(t).width + 12;
  ctx.fillStyle = 'rgba(60,35,20,.8)'; ctx.fillRect(cx - lw / 2, y, lw, 19);
  ctx.fillStyle = '#ffe9b8'; ctx.fillText(t, cx, y + 14); ctx.textAlign = 'left';
}
function soil(ctx: Ctx, x: number, y: number, p: Plot) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = p.till ? (p.wet ? '#3f2a1a' : '#7a5433') : p.wet ? '#7a5a3a' : '#a78558'; ctx.fillRect(px, py, TS, TS);
  ctx.strokeStyle = 'rgba(70,46,26,0.22)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1);
  if (p.till) {
    ctx.fillStyle = p.wet ? '#30200f' : '#553820';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 6, py + 10 + i * 13, TS - 12, 3);
    if (p.wet) { ctx.fillStyle = 'rgba(150,200,230,0.55)'; ctx.fillRect(px + 9, py + 7, 8, 2); ctx.fillRect(px + 28, py + 20, 10, 2); }
  } else {
    ctx.fillStyle = p.wet ? '#634629' : '#957449'; for (let q = 0; q < 3; q++) ctx.fillRect(px + 6 + hash(x, y + q) * 34, py + 6 + hash(y, x + q) * 34, 4, 3);
  }
}
function crop(ctx: Ctx, x: number, y: number, p: Plot, now: number) {
  if (!p.crop) return;
  const px = x * TS, py = y * TS, C = CROPS[p.crop], ripe = isRipe(p), stage = p.grown / C.days;
  const pic = ripe ? 'props/c_' + p.crop + '.webp' : stage < 0.5 ? 'props/c_sprout.webp' : 'props/c_young.webp';
  if (!prop(ctx, pic, px, py - 2, ripe ? 1.0 : 0.8)) {
    ctx.fillStyle = ripe ? '#e8c45a' : '#5f9e4a'; ctx.beginPath(); ctx.arc(px + 24, py + 28, ripe ? 12 : 6 + stage * 6, 0, Math.PI * 2); ctx.fill();
    if (ripe && EMOJI[p.crop]) { ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(EMOJI[p.crop], px + 24, py + 38); ctx.textAlign = 'left'; }
  }
  if (ripe) { ctx.fillStyle = 'rgba(255,240,170,' + (0.5 + Math.sin(now * 4 + x) * 0.3) + ')'; ctx.beginPath(); ctx.arc(px + 40, py + 8, 3, 0, Math.PI * 2); ctx.fill(); }
}
function debris(ctx: Ctx, x: number, y: number, k: string) {
  const px = x * TS, py = y * TS, scale: Record<string, number> = { weed: 0.8, stone: 0.6, rock: 0.95, stump: 0.85, branch: 0.85 };
  if (prop(ctx, 'props/' + (k === 'branch' ? 'branch2' : k) + '.webp', px, py, scale[k] ?? 0.8)) return;
  ctx.fillStyle = k === 'weed' ? '#4f7d2f' : k === 'branch' || k === 'stump' ? '#7a5230' : '#8a8a80';
  ctx.beginPath(); ctx.ellipse(px + 24, py + 30, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
}
function dirtMound(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  if (prop(ctx, 'props/mine_dirt.webp', px, py, 0.8)) return;
  ctx.fillStyle = '#5a3d26'; ctx.beginPath(); ctx.ellipse(px + 24, py + 32, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7b5536'; ctx.beginPath(); ctx.ellipse(px + 24, py + 28, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9a7048'; for (const [dx, dy] of [[-6, -2], [4, -4], [7, 1], [-2, 2]]) ctx.fillRect(px + 24 + dx, py + 28 + dy, 3, 2);
}
function sign(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  if (prop(ctx, 'props/sign.webp', px, py, 0.9)) return;
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(px + 21, py + 22, 6, 22);
  ctx.fillStyle = '#c9a46a'; ctx.fillRect(px + 8, py + 8, 32, 18);
}

/* 路標牌：牌子上方一直顯示方向和店名 */
/* 12-18：牌子畫在房子、樹的上面（不會被蓋掉一半），左右不超出畫面（手機窄螢幕字會被切掉）；人走到牌子後面時牌子變淡 */
/* 這一格畫出來的告示牌字板範圍（世界座標），點字板＝點牌子（game.ts 的 onUp 用） */
export const boardHits: { k: number; x0: number; y0: number; x1: number; y1: number }[] = [];
function postBoard(ctx: Ctx, x: number, y: number, lines: string[], V: View, A: Actor, k = -1) {
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16, h = lines.length * 17 + 8, top = y * TS - h + 6;
  let cx = x * TS + TS / 2;
  if (w + 8 < V.w) cx = Math.min(Math.max(cx, V.cx + w / 2 + 4), V.cx + V.w - w / 2 - 4);
  const pxc = A.fx * TS + TS / 2, pyb = A.fy * TS + TS;
  ctx.save();
  if (pxc > cx - w / 2 - TS / 2 && pxc < cx + w / 2 + TS / 2 && pyb > top && pyb - TS * 1.6 < top + h) ctx.globalAlpha = 0.45;
  if (k >= 0) boardHits.push({ k, x0: cx - w / 2, y0: top, x1: cx + w / 2, y1: top + h });
  ctx.fillStyle = 'rgba(92,58,30,.92)'; ctx.fillRect(cx - w / 2, top, w, h);
  ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 2; ctx.strokeRect(cx - w / 2 + 1, top + 1, w - 2, h - 2);
  ctx.fillStyle = '#fff3cf'; lines.forEach((l, i) => ctx.fillText(l, cx, top + 18 + i * 17));
  ctx.textAlign = 'left'; ctx.restore();
}
/* 高的東西（樹、房子、人）要照 y 排序畫，前面的才會蓋住後面的 */
type Tall = { y: number; draw: () => void };

export interface Person { id: string; x: number; y: number; img: string; name: string; mark?: boolean; say?: string; line?: string; lineSide?: number; pairImg?: string; pairName?: string; hide?: boolean; hop?: boolean; bath?: boolean; }
export interface AnimalSprite { x: number; y: number; kind: string; flip: boolean; size: number; bubble: string; moving: boolean; say?: string; }
import type { Folk } from '../scenes/folk';
export interface Bug { k: string; x: number; y: number; t: number; }
/* 每張地圖不同的東西：遊戲那邊整理好丟進來畫 */
export interface Scene {
  debris: Record<number, string>;
  finds?: Record<number, string>;
  dirt?: number[];                                             /* 礦坑的鬆土堆（用鋤頭挖） */
  snowPiles?: number[];                                        /* 12-19 積雪時家門口的雪堆（點了堆雪人） */
  spotImg?: (k: number) => { img: string; dim: boolean; scale: number } | null;
  veinLeft?: (k: number) => number;
  herbDone?: (k: number) => boolean;
  animals?: AnimalSprite[];
  bugs?: Bug[];
  folk?: Folk[];                                               /* 沒有臉的路人街坊（scenes/folk.ts），不能互動 */
  bobber?: { x: number; y: number; bite: boolean } | null;
  bldEggs?: Record<string, number>;                            /* 農場上雞舍頂冒「🥚N」 */
  trough?: boolean; trays?: [number, number][]; nest?: number; hatching?: number; plaster?: boolean; bed?: number;
  pens?: { x0: number; x1: number; label: string; off?: boolean }[];  /* 大穀倉牆上的「牛欄／羊欄／豬欄」牌子 */
  props?: ScenePropItem[];                                     /* 擺設、發明、攤子：圖不在就畫 emoji */
  bld?: (id: string) => { img: string; label: string } | null;  /* 鋪面這種會變的建築 */
  flag?: { x: number; y: number; t: string } | null;
  pots?: Record<number, { ic: string; k: string; ripe: boolean; stage: number } | null>;   /* 12-19 溫室花盆：格子 → 種了什麼 */
  treeTags?: { x: number; y: number; t: string; c: string }[];  /* 果樹腳下的小牌：當季／兩天一顆／靠什麼每天結（她 12-18 問果樹旁有沒有提示） */           /* 節慶攤上方跳動的大燈籠＋字 */
  pro?: boolean;                                               /* 老手模式：不畫建築名牌、家具小泡泡 */
  dim?: boolean;                                               /* 布置模式：整張地圖蒙一層淡黃 */
  ghost?: { x: number; y: number; w: number; h: number; ok: boolean; img?: string; sc?: number; ic?: string; furn?: Furn } | null;  /* 擺東西前的半透明預覽（綠能放、紅不能放） */
}
export interface ScenePropItem { img: string; x: number; y: number; sc: number; ic?: string; flat?: boolean; w?: number; lab?: string; }  /* lab：攤子腳下的小說明牌（她 12-19 要） */

export function drawWorld(ctx: Ctx, S: GameState, M: MapData, V: View, A: Actor, now: number, people: Person[] = [], SC: Scene = { debris: {} }) {
  const season = seasonOf(S.day);
  curDay = S.day; snowy = M.outdoor && M.id !== 'mine' && snowCover(S.day);
  const x0 = Math.max(0, Math.floor(V.cx / TS) - 1), y0 = Math.max(0, Math.floor(V.cy / TS) - 1);
  const x1 = Math.min(M.w - 1, Math.ceil((V.cx + V.w) / TS) + 1), y1 = Math.min(M.h - 1, Math.ceil((V.cy + V.h) / TS) + 3);
  ctx.save(); ctx.translate(-Math.round(V.cx), -Math.round(V.cy));
  const tall: Tall[] = [], boards: (() => void)[] = [];
  for (const f of M.furn || []) tall.push({ y: f.y + f.h - 1.5, draw: () => furnPiece(ctx, f, SC) });
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = y * M.w + x, t = M.tiles[k];
    if (!M.outdoor) { interiorTile(ctx, M, x, y, SC); if (t === 'v') tall.push({ y, draw: () => flowerPot(ctx, x, y, SC.pots?.[k] || null, now) }); if (t === 'f') tall.push({ y, draw: () => fence(ctx, M, x, y) }); if (y === 0 && SC.pens) for (const pn of SC.pens) if (pn.x0 === x) tall.push({ y: 0.2, draw: () => penSign(ctx, pn) }); if (FURN[t] && !(M.furn && 'BkCTJ'.includes(t))) tall.push({ y: y - 0.5, draw: () => furniture(ctx, M, x, y, t, SC) }); continue; }
    if (t === 'p' || t === 'E' || t === 'D') path(ctx, x, y);
    else if (t === 'a' || (t === 'o' && M.id === 'beach' && M.deco?.[k] !== undefined) || ((t === 'Z' || t === 'n') && M.id === 'beach')) sand(ctx, x, y);
    else if (t === 'm') caveFloor(ctx, x, y);
    else if (t === 'c' && M.id === 'mine') caveWall(ctx, x, y);
    else if (t === 'c') cliff(ctx, M, x, y);
    else if (t === 'w') water(ctx, M, x, y, now);
    else if (t === 'b') bridge(ctx, M, x, y);
    else if (t === 's') { soil(ctx, x, y, S.plots[k] || { till: false, wet: false, grown: 0 }); }
    else if (t === 'q') plaza(ctx, x, y);
    else grass(ctx, x, y, t === 'G' || (M.id === 'farm' && t === 'f' && [PASTURE, PASTURE2].some((P) => x >= P.x0 && x <= P.x1 && y >= P.y0 && y <= P.y1)), season);
    if (t === 'r') tall.push({ y, draw: () => townWall(ctx, x, y) });
    if (t === 'f') fence(ctx, M, x, y);
    if (t === 'L') tall.push({ y, draw: () => { if (!prop(ctx, 'props/well.webp', x * TS, y * TS, 1.1)) { ctx.fillStyle = '#8a8a80'; ctx.fillRect(x * TS + 8, y * TS + 14, 32, 28); } } });
    if (t === 't') tall.push({ y, draw: () => { if (!prop(ctx, 'props/pine.webp', x * TS, y * TS, 1.25)) { ctx.fillStyle = '#3b6d44'; ctx.beginPath(); ctx.ellipse(x * TS + 24, y * TS + 20, 16, 18, 0, 0, Math.PI * 2); ctx.fill(); } } });
    if (t === 'y') tall.push({ y, draw: () => { if (!prop(ctx, 'props/willow.webp', x * TS, y * TS, 1.35)) { ctx.fillStyle = '#7fa25a'; ctx.beginPath(); ctx.ellipse(x * TS + 24, y * TS + 16, 18, 14, 0, 0, Math.PI * 2); ctx.fill(); } } });
    if (t === 'V') tall.push({ y, draw: () => { if (!prop(ctx, 'decor/peach.webp', x * TS, y * TS, 1.7)) { ctx.fillStyle = '#f2b8c6'; ctx.beginPath(); ctx.ellipse(x * TS + 24, y * TS + 12, 20, 16, 0, 0, Math.PI * 2); ctx.fill(); } } });
    if (t === 'P') tall.push({ y, draw: () => { if (!prop(ctx, 'props/pear.webp', x * TS, y * TS, 2.2)) { ctx.fillStyle = '#f4f2ea'; ctx.beginPath(); ctx.ellipse(x * TS + 24, y * TS + 6, 30, 22, 0, 0, Math.PI * 2); ctx.fill(); } } });
    if (t === 'n') { const ps = M.posts?.[k]; tall.push({ y, draw: () => sign(ctx, x, y) }); if (ps) boards.push(() => postBoard(ctx, x, y, ps, V, A, k)); }
    if (t === 's' && S.plots[k]?.crop && !SC.debris[k]) { const p = S.plots[k]; tall.push({ y, draw: () => crop(ctx, x, y, p, now) }); }
    const d = SC.debris[k];
    if (d) tall.push({ y, draw: () => debris(ctx, x, y, d) });
    if (SC.dirt?.includes(k)) dirtMound(ctx, x, y);
    if (SC.snowPiles?.includes(k)) tall.push({ y, draw: () => snowPile(ctx, x, y, now) });
    const fd = SC.finds?.[k];
    if (fd) { if (fd.startsWith('spec_')) tall.push({ y, draw: () => specimen(ctx, x, y, fd, now) }); else prop(ctx, 'props/find_' + fd + '.webp', x * TS, y * TS, fd === 'razor' ? 1 : 0.7); }
    if (t === 'I') tall.push({ y, draw: () => vein(ctx, x, y, SC.veinLeft ? SC.veinLeft(k) : 3, now) });
    if (t === 'Y') tall.push({ y, draw: () => { const done = SC.herbDone?.(k); if (done) ctx.globalAlpha = 0.35; if (!prop(ctx, 'props/h_herb.webp', x * TS, y * TS, 1.05)) { ctx.fillStyle = '#4f8f3c'; ctx.beginPath(); ctx.arc(x * TS + 24, y * TS + 30, 12, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; } });
    if (t === 'Z' && M.spots?.[k]) tall.push({ y, draw: () => { const sp = SC.spotImg?.(k); if (!sp) return; if (sp.dim) ctx.globalAlpha = 0.45; if (!prop(ctx, sp.img, x * TS, y * TS, sp.scale)) { ctx.fillStyle = '#9a8a5a'; ctx.beginPath(); ctx.arc(x * TS + 24, y * TS + 30, 12, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; } });
    const dc = M.deco?.[k];
    if (dc !== undefined && M.decoList) { const D = M.decoList[dc]; tall.push({ y, draw: () => prop(ctx, 'props/' + D.k + '.webp', x * TS, y * TS, D.sc) }); }
  }
  /* 建築：一張圖蓋住整塊房子格 */
  for (const B of M.buildings) if (B.x <= x1 && B.x + B.w >= x0 && B.y <= y1 + 3 && B.y + B.h >= y0) {
    const o = SC.bld?.(B.id);
    tall.push({ y: B.y + B.h - 1, draw: () => { bldImage(ctx, B.x, B.y, B.w, B.h, o ? o.img : B.img, SC.pro ? undefined : M.id === 'village' ? (o ? o.label : B.label) : M.id === 'farm' && B.id !== 'home' ? B.label : undefined); const e = SC.bldEggs?.[B.id]; if (e) eggSign(ctx, (B.x + B.w / 2) * TS, B.y * TS + 10, e, performance.now() / 1000); } });
  }
  if (M.id === 'hill' && x1 >= 19 && y0 <= 8) tall.push({ y: 5.9, draw: () => waterfall(ctx, S, now) });
  for (const D of SC.props || []) {
    const draw = () => {
      const px = (D.x + ((D.w || 1) - 1) / 2) * TS, py = D.y * TS;
      if (!D.flat) { ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.beginPath(); ctx.ellipse(px + TS / 2, py + TS - 4, TS * D.sc * 0.36, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      if (!prop(ctx, D.img, px, py, D.sc) && D.ic) { ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(D.ic, px + TS / 2, py + TS / 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
      if (D.lab && !SC.pro) propLabel(ctx, px + TS / 2, py + TS + 2, D.lab);
    };
    if (D.flat) draw(); else tall.push({ y: D.y, draw });
  }
  for (const H of M.homes) if (H.x <= x1 && H.x + H.w >= x0 && H.y <= y1 + 3 && H.y + H.h >= y0) tall.push({ y: H.y + H.h - 1, draw: () => bldImage(ctx, H.x, H.y, H.w, H.h, H.img) });
  for (const P of people) if (!P.hide) tall.push({ y: P.y, draw: () => drawPerson(ctx, P, now) });
  for (const [tx, ty] of SC.trays || []) tall.push({ y: ty, draw: () => emptyTray(ctx, tx, ty) });
  for (const a of SC.animals || []) tall.push({ y: a.y, draw: () => drawAnimal(ctx, a, now) });
  for (const f of SC.folk || []) if (f.x >= x0 - 1 && f.x <= x1 + 1 && f.y >= y0 - 1 && f.y <= y1 + 2) tall.push({ y: f.y, draw: () => drawFolk(ctx, f, now) });
  for (const b of SC.bugs || []) tall.push({ y: b.y, draw: () => drawBug(ctx, b) });
  tall.push({ y: A.fy + 0.01, draw: () => drawPlayer(ctx, S, A, now) });
  tall.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
  /* 對話泡泡最後畫，才不會被後面的人或房子蓋住 */
  for (const P of people) if (P.line && !P.hide) {
    const by = P.y * TS + TS - 2, cx = P.x * TS + TS / 2 + (P.pairImg ? TS / 2 : 0);
    if (P.bath) drawLine(ctx, P.line, cx, cx, by - TS * 1.2 - 30);
    else drawLine(ctx, P.line, cx + (P.lineSide || 0) * TS * 0.35, cx, by - TS * 1.7 - (P.say === '💕' ? 62 : 40));
  }
  for (const f of SC.folk || []) if (f.say) { const cx = f.x * TS + TS / 2; drawLine(ctx, gx(f.say), cx, cx, f.y * TS + TS - 2 - TS * 1.6 - 30); }   /* 路人講的那一句 */
  boardHits.length = 0; boards.forEach((f) => f());
  if (SC.bobber && M.id === 'hill' && lakeFrozen(S.day, SC.bobber.y)) { const bx = SC.bobber.x * TS + TS / 2, by = SC.bobber.y * TS + TS / 2 + 4; ctx.fillStyle = '#f4fafd'; ctx.beginPath(); ctx.ellipse(bx, by, 15, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2d5a70'; ctx.beginPath(); ctx.ellipse(bx, by, 11, 5.5, 0, 0, Math.PI * 2); ctx.fill(); }   /* 12-19 冰釣：鑿開的冰洞 */
  if (SC.bobber) drawBobber(ctx, SC.bobber, A, now);
  if (SC.treeTags) { ctx.textAlign = 'center'; ctx.font = 'bold 11px sans-serif';
    for (const g of SC.treeTags) { const cx = g.x * TS + TS / 2, cy = g.y * TS + TS + 2, w = ctx.measureText(g.t).width + 10;
      ctx.fillStyle = 'rgba(255,250,236,.92)'; ctx.strokeStyle = g.c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(cx - w / 2, cy, w, 16, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = g.c; ctx.fillText(g.t, cx, cy + 12); }
    ctx.textAlign = 'left'; ctx.lineWidth = 1; }
  if (SC.flag) {
    const fx = SC.flag.x * TS, fy = SC.flag.y * TS - TS * 2.6 + Math.sin(now * 4) * 5;
    ctx.textAlign = 'center'; ctx.font = 'bold 30px sans-serif'; ctx.fillText('🏮', fx, fy);
    ctx.font = 'bold 14px sans-serif'; const w = ctx.measureText(SC.flag.t).width + 16;
    ctx.fillStyle = '#c0392b'; ctx.fillRect(fx - w / 2, fy + 6, w, 22); ctx.fillStyle = '#fff'; ctx.fillText(SC.flag.t, fx, fy + 22);
  }
  if (SC.dim) { ctx.fillStyle = 'rgba(255,240,160,0.16)'; ctx.fillRect(0, 0, M.w * TS, M.h * TS); }
  if (SC.ghost) ghostPiece(ctx, SC.ghost, SC, now);
  ctx.restore();
}

function sand(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = hash(x, y) > 0.5 ? '#ecd9a8' : '#e6d29f'; ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = 'rgba(180,150,90,0.25)'; ctx.fillRect(px + hash(y, x) * 40, py + hash(x + 3, y) * 40, 3, 2);
}
/* 礦坑：地面和岩壁用程式畫（沒有另外的圖） */
function caveFloor(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS, v = ((x * 7 + y * 13) % 5) * 4;
  ctx.fillStyle = 'rgb(' + (92 + v) + ',' + (80 + v) + ',' + (68 + v) + ')'; ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(px + ((x * 5) % 30), py + ((y * 11) % 30), 8, 5); ctx.fillRect(px + ((x * 17) % 34), py + ((y * 3) % 36), 5, 4);
}
function caveWall(ctx: Ctx, x: number, y: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = '#3d342c'; ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = '#4f453b'; ctx.fillRect(px + 4 + (x % 3) * 5, py + 6, 20, 14); ctx.fillRect(px + 18 - (y % 2) * 8, py + 26, 24, 14);
  ctx.fillStyle = '#2a231d'; ctx.fillRect(px, py + TS - 5, TS, 5);
}
function cliff(ctx: Ctx, M: MapData, x: number, y: number) {
  const px = x * TS, py = y * TS;
  if (M.id === 'hill' && x >= 20 && y <= 5) { grass(ctx, x, y, false, 0); return; }   /* 大瀑布岩壁：圖由 waterfall() 一次畫 */
  if (img('props/h_cliff.webp')) { grass(ctx, x, y, false, 0); prop(ctx, 'props/h_cliff.webp', px, py, 1.1); return; }
  ctx.fillStyle = '#8a7f6e'; ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = '#9c917e'; ctx.fillRect(px + 3 + (x % 3) * 4, py + 6, 18, 12); ctx.fillRect(px + 20 - (x % 2) * 6, py + 24, 22, 13);
  ctx.fillStyle = '#6b6152'; ctx.fillRect(px, py + TS - 6, TS, 6);
}
function vein(ctx: Ctx, x: number, y: number, left: number, now: number) {
  const px = x * TS, py = y * TS;
  if (left <= 0) ctx.globalAlpha = 0.4;   /* 12-19 她：挖空的礦脈要變淡（跟採完的採集點一樣） */
  if (!prop(ctx, 'props/h_vein.webp', px, py, 1.25) && !prop(ctx, 'props/rock.webp', px, py, 1.15)) { ctx.fillStyle = '#7d7a72'; ctx.beginPath(); ctx.ellipse(px + 24, py + 30, 22, 16, 0, 0, 7); ctx.fill(); }
  for (let i = 0; i < left; i++) { ctx.fillStyle = 'rgba(255,230,140,' + (0.55 + Math.sin(now * 2 + i * 2.1 + x) * 0.35) + ')'; ctx.beginPath(); ctx.arc(px + 14 + i * 10, py + 22 + (i % 2) * 6, 2.5, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}
/* 屋內 */
const FURN: Record<string, string> = { B: 'i_bed', k: 'i_stove', C: 'i_wardrobe', T: 'i_table', J: 'i_workbench', N: 'i_nest', R: 'i_trough', Z: 'i_hay' };
function penSign(ctx: Ctx, p: { x0: number; x1: number; label: string; off?: boolean }) {
  const cx = (p.x0 + p.x1 + 1) / 2 * TS, cy = TS * 0.55;
  ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(p.label).width + 18;
  ctx.fillStyle = p.off ? 'rgba(110,90,70,0.75)' : '#8a5a32'; ctx.fillRect(cx - w / 2, cy - 13, w, 24);
  ctx.fillStyle = p.off ? '#d8ccb8' : '#fbecc8'; ctx.fillText(p.label, cx, cy + 5); ctx.textAlign = 'left';
}
function interiorTile(ctx: Ctx, M: MapData, x: number, y: number, SC: Scene) {
  const t = at(M, x, y), px = x * TS, py = y * TS;
  if (t === 'W' || t === 'U' || t === 'M') {
    const bottom = y === M.h - 1;
    if (M.id === 'greenhouse') {   /* 12-19 溫室：白框玻璃牆 */
      ctx.fillStyle = bottom ? '#7d8f86' : '#cfe8e4'; ctx.fillRect(px, py, TS, TS);
      if (!bottom) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(px + 6, py + 4, 6, TS - 16); ctx.fillStyle = '#f4f7f2'; ctx.fillRect(px, py, 3, TS); ctx.fillRect(px, py, TS, 3); ctx.fillStyle = '#9fb7a8'; ctx.fillRect(px, py + TS - 8, TS, 8); }
      if (t === 'M' && !bottom) { ctx.fillStyle = 'rgba(150,200,150,0.55)'; ctx.beginPath(); ctx.ellipse(px + 30, py + 26, 10, 8, 0, 0, 7); ctx.fill(); }
      return;
    }
    ctx.fillStyle = bottom ? '#5a3b22' : (SC.plaster ? '#e9dfc6' : '#c9ad84'); ctx.fillRect(px, py, TS, TS);
    if (!bottom) { ctx.fillStyle = '#6e4a2d'; ctx.fillRect(px, py + TS - 8, TS, 8); }
    if (t === 'M') { const im = img('props/i_window.webp'); if (im) ctx.drawImage(im, px + 4, py + 2, TS - 8, TS - 8); else { ctx.fillStyle = '#9cc4d8'; ctx.fillRect(px + 10, py + 8, 28, 26); } }
    if (t === 'U') { const im = img('props/i_plaque.webp'); if (im) ctx.drawImage(im, px + 8, py + 1, TS - 16, TS - 6); }
    return;
  }
  if (M.id === 'house') { ctx.fillStyle = SC.plaster ? '#c69a62' : ((x + y) % 2 ? '#b59a72' : '#b0956d'); ctx.fillRect(px, py, TS, TS); ctx.fillStyle = 'rgba(90,65,40,0.18)'; ctx.fillRect(px, py + TS - 1, TS, 1); }
  else if (M.id === 'greenhouse') { ctx.fillStyle = (x + y) % 2 ? '#c98f6a' : '#c48863'; ctx.fillRect(px, py, TS, TS); ctx.strokeStyle = 'rgba(120,70,45,0.35)'; ctx.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1); }
  else { ctx.fillStyle = '#b39467'; ctx.fillRect(px, py, TS, TS); ctx.fillStyle = 'rgba(201,168,90,0.6)'; ctx.fillRect(px + hash(x, y) * 36, py + 12, 10, 2); ctx.fillRect(px + hash(y, x) * 36, py + 30, 12, 2); }
  if (t === 'O') { ctx.fillStyle = '#8a3a2c'; ctx.fillRect(px + 6, py + 20, TS - 12, 24); ctx.fillStyle = '#c9973b'; ctx.fillRect(px + 10, py + 24, TS - 20, 2); }
}
/* 12-19 溫室花盆：陶盆＋土；在長畫小苗，開了畫花（還沒畫圖，先用表情符號）＋閃光 */
function flowerPot(ctx: Ctx, x: number, y: number, p: { ic: string; k: string; ripe: boolean; stage: number } | null, now: number) {
  const px = x * TS, py = y * TS;
  ctx.fillStyle = '#a8552f'; ctx.beginPath(); ctx.moveTo(px + 9, py + 26); ctx.lineTo(px + 39, py + 26); ctx.lineTo(px + 34, py + 44); ctx.lineTo(px + 14, py + 44); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c56a3e'; ctx.fillRect(px + 7, py + 23, 34, 6);
  ctx.fillStyle = '#5a3d26'; ctx.beginPath(); ctx.ellipse(px + 24, py + 25, 15, 3.5, 0, 0, 7); ctx.fill();
  if (!p) return;
  if (!p.ripe) {
    const s = 0.5 + p.stage * 0.6; ctx.strokeStyle = '#4f8f3a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(px + 24, py + 25); ctx.lineTo(px + 24, py + 25 - 14 * s); ctx.stroke();
    ctx.fillStyle = '#6fb34f'; ctx.beginPath(); ctx.ellipse(px + 24 - 6 * s, py + 25 - 10 * s, 6 * s, 3 * s, -0.5, 0, 7); ctx.ellipse(px + 24 + 6 * s, py + 25 - 12 * s, 6 * s, 3 * s, 0.5, 0, 7); ctx.fill(); ctx.lineWidth = 1;
    return;
  }
  const im = img('icons/i_fl_' + p.k + '.webp');   /* 開了：用圖鑑那張花的圖，裁成圓的放在盆上 */
  if (im) { ctx.save(); ctx.beginPath(); ctx.arc(px + 24, py + 10, 17, 0, 7); ctx.clip(); ctx.drawImage(im, px + 3, py - 11, 42, 42); ctx.restore(); ctx.strokeStyle = 'rgba(255,250,235,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px + 24, py + 10, 17, 0, 7); ctx.stroke(); ctx.lineWidth = 1; }
  else { ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.ic, px + 24, py + 20); ctx.textAlign = 'left'; }
  ctx.fillStyle = 'rgba(255,240,170,' + (0.5 + Math.sin(now * 4 + x) * 0.3) + ')'; ctx.beginPath(); ctx.arc(px + 40, py + 2, 3, 0, Math.PI * 2); ctx.fill();
}
/* 屋裡可搬的家具（正面圖）：底部貼齊佔地格，往上長一點 */
/* 預覽：底下一塊綠／紅色框，上面疊半透明的擺設或家具 */
function ghostPiece(ctx: Ctx, G: NonNullable<Scene['ghost']>, SC: Scene, now: number) {
  const px = G.x * TS, py = G.y * TS, bw = G.w * TS, bh = G.h * TS, pulse = 0.5 + 0.5 * Math.sin(now * 6);
  ctx.fillStyle = G.ok ? 'rgba(70,200,100,' + (0.28 + 0.12 * pulse) + ')' : 'rgba(230,60,60,' + (0.32 + 0.12 * pulse) + ')';
  ctx.fillRect(px, py, bw, bh);
  ctx.globalAlpha = 0.6;
  if (G.furn) furnPiece(ctx, G.furn, SC);
  else if (G.img && !prop(ctx, G.img, px, py, G.sc || 1.3, 0.6) && G.ic) { ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(G.ic, px + TS / 2, py + TS / 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3; ctx.strokeStyle = G.ok ? '#2e9e4f' : '#d23a3a'; ctx.strokeRect(px + 1.5, py + 1.5, bw - 3, bh - 3);
  ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = G.ok ? '#2e9e4f' : '#d23a3a'; ctx.beginPath(); ctx.arc(px + bw - 4, py + 4, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(G.ok ? '✓' : '✕', px + bw - 4, py + 5);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
function furnPiece(ctx: Ctx, f: Furn, SC: Scene) {
  const px = f.x * TS, py = f.y * TS, bw = f.w * TS, bh = f.h * TS, im = img('props/' + (f.t === 'B' ? 'i_bed' + (SC.bed || 1) : FURN[f.t]) + '.webp');
  const up = f.t === 'k' ? 0.5 : f.t === 'C' ? 0.6 : 0.3,   /* 12-19 她選 C：家具改從上往下看、貼齊格子，只留一小條往上 */ pad = 4;
  const ww = bw + pad * 2, hh = bh + TS * up;
  if (!im) { ctx.fillStyle = '#7a4c2a'; ctx.fillRect(px + 4, py + 4, bw - 8, bh - 8); return; }
  const s = Math.min(ww / im.naturalWidth, hh / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s;
  ctx.drawImage(im, px - pad + (ww - iw) / 2, py + bh - ih, iw, ih);
  if (f.t === 'C' && !SC.pro) bubble(ctx, px + bw / 2, py + bh - ih + 6, '🪞');   /* 衣櫃、工作台：一看就知道能點（她 12-17 找不到） */
  if (f.t === 'J' && !SC.pro) bubble(ctx, px + bw / 2, py + bh - ih + 6, '🔨');
}
function furniture(ctx: Ctx, M: MapData, x: number, y: number, t: string, SC: Scene) {
  /* 家具常跨好幾格：只在左上角那格畫整塊 */
  if ((at(M, x - 1, y) === t && t !== 'N' && t !== 'Z') || (at(M, x, y - 1) === t && t !== 'N' && t !== 'Z')) return;
  let w = 1, h = 1;
  if (t !== 'N' && t !== 'Z') { while (at(M, x + w, y) === t) w++; while (at(M, x, y + h) === t) h++; }
  const px = x * TS, py = y * TS, bw = w * TS, bh = h * TS, im = img('props/' + (t === 'B' ? 'i_bed' + (SC.bed || 1) : FURN[t]) + '.webp');
  let fw = bw; const fit = (dx: number, dy: number, ww: number, hh: number) => { if (!im) { ctx.fillStyle = '#7a4c2a'; ctx.fillRect(dx + 4, dy + 4, ww - 8, hh - 8); return; } const s = Math.min(ww / im.naturalWidth, hh / im.naturalHeight); const iw = im.naturalWidth * s, ih = im.naturalHeight * s; fw = iw; ctx.drawImage(im, dx + (ww - iw) / 2, dy + hh - ih, iw, ih); };
  if (t === 'B') fit(px - 6, py - 10, bw + 12, bh + 10);
  else if (t === 'k') fit(px - 4, py - 12, bw + 8, bh + 10);
  else fit(px + 2, py + 2, bw - 4, bh - 4);
  if (t === 'C' && !SC.pro && M.id === 'house' && at(M, x - 1, y) !== 'C') bubble(ctx, px + TS / 2, py + 4, '🪞');
  if (t === 'J' && !SC.pro) bubble(ctx, px + TS / 2, py + 4, '🔨');   /* 衣櫃：一看就知道點這裡換外形 */
  if (t === 'R' && SC.trough) { const tw = Math.min(bw - 16, fw * 0.8); ctx.fillStyle = '#d6b36b'; ctx.fillRect(px + (bw - tw) / 2, py + 18, tw, 8); }   /* 飼料條跟著槽的圖寬，不會凸出去 */
  if (t === 'N' && SC.nest) {
    const c = Math.min(4, SC.nest);
    for (let e = 0; e < c; e++) { ctx.fillStyle = '#fff8ea'; ctx.strokeStyle = '#c9b48a'; ctx.beginPath(); ctx.ellipse(px + 13 + (e % 2) * 13 + (e > 1 ? 6 : 0), py + 28 - (e > 1 ? 7 : 0), 6, 8, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  /* 孵蛋（12-19 她：4 個窩只顯示 1 個在孵）：一窩孵 2 顆，從左邊的窩排起，每個在孵的窩都冒小雞 */
  if (t === 'N' && SC.hatching) {
    let i = 0; while (at(M, x - 1 - i, y) === 'N') i++;
    const n = Math.max(0, Math.min(2, SC.hatching - i * 2));
    if (n) { ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,214,120,.85)'; ctx.beginPath(); ctx.ellipse(px + TS - 11, py + TS - 11, n > 1 ? 18 : 10, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#7a3e00'; ctx.fillText(n > 1 ? '🐣🐣' : '🐣', px + TS - 11, py + TS - 5); ctx.textAlign = 'left'; }
  }
  if (t === 'N' && SC.nest && at(M, x - 1, y) !== 'N') eggSign(ctx, px + TS, py - 4, SC.nest, performance.now() / 1000);
}
/* 有蛋要明顯（她 12-17）：上下跳的大泡泡＋數字 */
function eggSign(ctx: Ctx, x: number, y: number, n: number, t: number) {
  const b = Math.abs(Math.sin(t * 3)) * 6, yy = y - b;
  ctx.fillStyle = 'rgba(255,236,170,.97)'; ctx.strokeStyle = '#c98a1a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, yy - 16, 26, 17, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 5, yy); ctx.lineTo(x + 5, yy); ctx.lineTo(x, yy + 7); ctx.closePath(); ctx.fill();
  ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#7a3e00'; ctx.fillText('🥚' + n, x, yy - 10); ctx.textAlign = 'left'; ctx.lineWidth = 1;
}
function bubble(ctx: Ctx, x: number, y: number, s: string) {
  ctx.fillStyle = 'rgba(255,252,242,.95)'; ctx.beginPath(); ctx.ellipse(x, y - 12, 15, 13, 0, 0, 7); ctx.fill();
  ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(s, x, y - 6); ctx.textAlign = 'left';
}
/* 蠶房空的蠶箱（竹編圓匾，還沒放蠶）：擴建後就看得到多出來的位置 */
function emptyTray(ctx: Ctx, x: number, y: number) {
  const bx = x * TS + TS / 2, by = y * TS + TS - 10;
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(bx, by + 4, 19, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c99a5a'; ctx.strokeStyle = '#8a6236'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(bx, by - 4, 19, 10, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e0c08a'; ctx.beginPath(); ctx.ellipse(bx, by - 5, 14, 6.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(138,98,54,.45)'; ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(bx + i * 5, by - 10); ctx.lineTo(bx + i * 5, by); ctx.stroke(); }
}
function drawAnimal(ctx: Ctx, a: AnimalSprite, now: number) {
  const im = img('animal/' + a.kind + '.webp'), bx = a.x * TS + TS / 2, by = a.y * TS + TS - 4, sz = a.size;
  const bob = a.moving ? Math.abs(Math.sin(now * 10)) * 3 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(bx, by, sz * 0.35, 5, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(bx, by - bob); if (a.flip) ctx.scale(-1, 1);
  if (im) { const w = sz * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, -w / 2, -sz, w, sz); }
  else { ctx.fillStyle = '#f6eedb'; ctx.beginPath(); ctx.ellipse(0, -sz / 2, sz / 2, sz / 2.4, 0, 0, 7); ctx.fill(); }
  ctx.restore();
  if (a.bubble) bubble(ctx, bx, by - sz - 4, a.bubble);
  else if (a.say) {   /* 點動物冒的叫聲泡泡（她 12-18） */
    ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; const sw = ctx.measureText(a.say).width + 14, y0 = by - sz - 26;
    ctx.fillStyle = 'rgba(255,252,242,.95)'; ctx.fillRect(bx - sw / 2, y0, sw, 20);
    ctx.beginPath(); ctx.moveTo(bx - 4, y0 + 20); ctx.lineTo(bx + 4, y0 + 20); ctx.lineTo(bx, y0 + 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a22'; ctx.fillText(a.say, bx, y0 + 15); ctx.textAlign = 'left';
  }
}
function drawBug(ctx: Ctx, b: Bug) {
  const x = b.x * TS, y = b.y * TS - 14, f = Math.sin(b.t * 18);
  if (b.k === 'bug_butterfly') {
    ctx.fillStyle = '#f0a14a'; ctx.beginPath(); ctx.ellipse(x - 5, y, 6, Math.max(1, 4 + f * 3), -0.4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 5, y, 6, Math.max(1, 4 + f * 3), 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 1, y - 4, 2, 9);
  } else if (b.k === 'bug_dragonfly') {
    ctx.fillStyle = '#3f7fb0'; ctx.fillRect(x - 1.5, y - 8, 3, 16);
    ctx.fillStyle = 'rgba(200,230,255,0.75)'; ctx.fillRect(x - 10, y - 5 + f, 9, 3); ctx.fillRect(x + 1, y - 5 - f, 9, 3);
  } else if (b.k === 'bug_cricket') {
    const hop = Math.abs(Math.sin(b.t * 5)) * 6;
    ctx.fillStyle = '#6b4a2e'; ctx.beginPath(); ctx.ellipse(x, y + 10 - hop, 6, 3.5, 0, 0, 7); ctx.fill();
  } else if (b.k !== 'bug_firefly') { drawBugIcon(ctx, b, x, y, f); return;
  } else {
    const a = 0.5 + 0.5 * Math.sin(b.t * 4), g = ctx.createRadialGradient(x, y, 0, x, y, 14);
    g.addColorStop(0, 'rgba(255,245,150,' + a * 0.7 + ')'); g.addColorStop(1, 'rgba(255,245,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,120,' + a + ')'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
  }
}
/* 12-18 新蟲：跟原本的蝴蝶蜻蜓一樣用簡單圖形畫（圖鑑小圖有底色，不能拿來飛）。
   蝶＝兩片翅膀拍動、甲＝橢圓殼、爬＝貼地慢慢走、跳＝一蹦一蹦；會發光的晚上有光暈，傳說的有金光；梁祝雙蝶畫一對 */
const BUG_LOOK: Record<string, [string, string, string]> = {   /* [樣子, 主色, 副色] */
  bug_ladybug: ['crawl', '#d23a2a', '#222'], bug_grasshopper: ['hop', '#7bb04a', '#4f7a2a'], bug_snail: ['snail', '#c9a26a', '#8a6a44'],
  bug_redfly: ['fly2', '#d2452f', 'rgba(255,220,210,0.75)'], bug_cicada: ['wing', '#5a4a2a', 'rgba(220,235,240,0.7)'], bug_swallowtail: ['wing', '#f2d23a', '#2a2a2a'],
  bug_mantis: ['hop', '#8fcf5a', '#5f9a35'], bug_katydid: ['hop', '#6fae4a', '#3f6f25'], bug_beetle: ['shell', '#4a2a18', '#7a4a28'],
  bug_stag: ['shell', '#2a1a10', '#6a3a1a'], bug_moth: ['wing', '#c97a3a', '#f2d2a0'], bug_leafwing: ['wing', '#a8743a', '#e0b070'],
  bug_icesilk: ['worm', '#eef6ff', '#a8d8f0'], bug_hermit: ['snail', '#e8b89a', '#c0603a'], bug_fiddler: ['crab', '#e2563a', '#f2c040'],
  bug_seafirefly: ['dot', '#7adcff', '#bff0ff'], bug_goldcicada: ['wing', '#f2c230', 'rgba(255,240,170,0.85)'], bug_lovers: ['wing', '#e87ab0', '#7ac0e8'], bug_general: ['hop', '#c8962a', '#6a4a1a'], bug_frost: ['wing', '#bfeaff', '#6ab8e8'],
  bug_cabbagewhite: ['wing', '#f6f6ee', '#8a8a80'], bug_damsel: ['fly2', '#2a9ad0', 'rgba(220,240,255,0.7)'], bug_strider: ['crawl', '#4a4038', '#2a2420'],
  bug_chafer: ['shell', '#3aa86a', '#c0a030'], bug_longhorn: ['shell', '#1a1a1a', '#e8e8e8'], bug_stick: ['hop', '#8a7a4a', '#5a4a2a'],
  bug_jewel: ['shell', '#2ac08a', '#d24ab0'], bug_snowmoth: ['wing', '#f2f6ff', '#c8d8ea'], bug_ghostcrab: ['crab', '#e8d8b0', '#b09870'], bug_horseshoe: ['shell', '#6a5a3a', '#3a3020'],
  bug_bumblebee: ['fly2', '#f0c030', 'rgba(240,240,255,0.75)'], bug_inchworm: ['worm', '#8acb4a', '#5a8a2a'], bug_tigerbeetle: ['shell', '#1a8a6a', '#e0d060'], bug_mayfly: ['fly2', '#e8dcb0', 'rgba(255,255,240,0.7)'],
  bug_shieldbug: ['shell', '#5a8a3a', '#a0b050'], bug_bellcricket: ['hop', '#3a2a1a', '#8a6a3a'], bug_bagworm: ['worm', '#8a6a40', '#5a4020'], bug_winterlady: ['crawl', '#e04a2a', '#222'],
  bug_springtail: ['hop', '#3a3a4a', '#8a8aa0'], bug_snowfly: ['hop', '#2a2a2a', '#6a6a7a'], bug_sandhopper: ['hop', '#e0c8a0', '#b09060'], bug_seaangel: ['dot', '#c8eaff', '#ffb0c8']
};
export function drawBugIcon(ctx: Ctx, b: Bug, x: number, y: number, f: number) {
  const d = BUG_DEFS.find((q) => q.k === b.k), [shape, c1, c2] = BUG_LOOK[b.k] || ['wing', '#f0a14a', '#3a2a1a'];
  const ground = ['crawl', 'snail', 'crab', 'worm', 'hop'].includes(shape), yy = ground ? y + 12 : y;
  if (d?.glow || d?.legend) {
    const a = 0.55 + 0.45 * Math.sin(b.t * 4), r = d.legend ? 26 : 16, g = ctx.createRadialGradient(x, yy, 0, x, yy, r);
    const c = d.legend ? '255,215,90' : b.k === 'bug_seafirefly' ? '120,220,255' : '210,240,255';
    g.addColorStop(0, 'rgba(' + c + ',' + a * 0.75 + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, yy, r, 0, 7); ctx.fill();
  }
  const wing = (cx: number, cy: number, big: number) => {
    const h = Math.max(1, (4 + f * 3) * big);
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(cx - 5 * big, cy, 6 * big, h, -0.4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx + 5 * big, cy, 6 * big, h, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(cx - 5 * big, cy + 2, 3 * big, h * 0.45, -0.4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx + 5 * big, cy + 2, 3 * big, h * 0.45, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(cx - 1, cy - 4 * big, 2, 9 * big);
  };
  if (shape === 'wing') {
    if (b.k === 'bug_lovers') { wing(x - 9 + Math.sin(b.t * 2) * 4, yy - 4, 1); wing(x + 9 - Math.sin(b.t * 2) * 4, yy + 4, 1); }
    else wing(x, yy, b.k === 'bug_moth' || b.k === 'bug_goldcicada' || b.k === 'bug_frost' ? 1.35 : b.k === 'bug_cicada' ? 0.8 : 1);
  } else if (shape === 'fly2') {
    ctx.fillStyle = c1; ctx.fillRect(x - 1.5, yy - 8, 3, 16);
    ctx.fillStyle = c2; ctx.fillRect(x - 10, yy - 5 + f, 9, 3); ctx.fillRect(x + 1, yy - 5 - f, 9, 3);
  } else if (shape === 'hop') {
    const hop = Math.abs(Math.sin(b.t * 5)) * 6;
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, yy - hop, 8, 3, -0.2, 0, 7); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 2, yy - hop); ctx.lineTo(x - 7, yy - hop + 5); ctx.moveTo(x + 2, yy - hop); ctx.lineTo(x + 6, yy - hop + 5); ctx.stroke();
  } else if (shape === 'shell' || shape === 'crawl') {
    const r = shape === 'shell' ? 7 : 5, yb = shape === 'shell' ? yy - 6 + Math.sin(b.t * 3) * 2 : yy;
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, yb, r, r * 0.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c2; ctx.fillRect(x - 0.5, yb - r * 0.8, 1, r * 1.6);
    if (shape === 'crawl') for (const [dx, dy] of [[-2, -1], [2, 1], [-1, 2]]) { ctx.beginPath(); ctx.arc(x + dx, yb + dy, 1, 0, 7); ctx.fill(); }
    if (b.k === 'bug_beetle') { ctx.strokeStyle = c1; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, yb - r * 0.8); ctx.lineTo(x, yb - r - 5); ctx.stroke(); }
    if (b.k === 'bug_stag') { ctx.strokeStyle = c2; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 2, yb - r * 0.8); ctx.lineTo(x - 5, yb - r - 4); ctx.moveTo(x + 2, yb - r * 0.8); ctx.lineTo(x + 5, yb - r - 4); ctx.stroke(); }
  } else if (shape === 'snail') {
    ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(x + 1, yy + 3, 8, 2.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x - 1, yy - 1, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x - 1, yy - 1, 2.5, 0, 6); ctx.stroke();
  } else if (shape === 'crab') {
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, yy, 6, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 8, yy - 3 + Math.sin(b.t * 6) * 1.5, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x - 7, yy - 2, 2, 0, 7); ctx.fill();
  } else if (shape === 'worm') {
    ctx.fillStyle = c1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - 6 + i * 4, yy + Math.sin(b.t * 4 + i) * 1.5, 3, 0, 7); ctx.fill(); }
    ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 7, yy, 2, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x, yy, 3, 0, 7); ctx.fill();
  }
}
function drawBobber(ctx: Ctx, B: { x: number; y: number; bite: boolean }, A: Actor, now: number) {
  const x = B.x * TS + TS / 2, y = B.y * TS + TS / 2 + Math.sin(now * 4) * 2;
  /* 竿子：從手上斜斜往水面伸出去（畫好釣魚姿勢的 Q 版就不另外畫竿） */
  const side = x < A.fx * TS + TS / 2 - 4 ? -1 : 1, hx = A.fx * TS + TS / 2 + side * 12, hy = A.fy * TS + TS - 2 - TS * 0.7;
  const tx = hx + side * 30, ty = hy - 44 + (B.bite ? Math.sin(now * 30) * 3 : 0);
  if (!A.rodDrawn) { ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.lineCap = 'butt'; }
  if (!A.rodDrawn) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo((tx + x) / 2, Math.max(ty, y) + 6, x, y); ctx.stroke(); }
  ctx.fillStyle = '#c23b2e'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  if (B.bite) bubble(ctx, x, y - 10, '❗');
}

/* 路人：圓頭沒有臉、袍子、斗笠／頭巾／方巾／髮髻，手上提菜籃、挑扁擔、背柴、拿釣竿；下雨撐油紙傘。全部用畫的 */
function drawFolk(ctx: Ctx, f: Folk, now: number) {
  const cx = f.x * TS + TS / 2, by = f.y * TS + TS - 2, ph = (now + f.x * 0.7 + f.y * 0.3) * 9;
  const step = f.moving ? Math.sin(ph) : 0, bob = f.moving ? -Math.abs(Math.sin(ph)) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(cx, by, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, by + bob); if (f.flip) ctx.scale(-1, 1);
  const pic = f.img ? img(f.img) : null;
  if (pic && pic.naturalHeight) {
    /* 圖是 300 高的標準，照比例縮到比角色小一點；走路時左右輕輕晃 */
    const h = TS * 1.55 * pic.naturalHeight / 300, w = h * pic.naturalWidth / pic.naturalHeight;
    ctx.rotate(step * 0.05); ctx.drawImage(pic, -w / 2, -h, w, h);
    if (f.umbrella) { ctx.lineWidth = 1.5; ctx.strokeStyle = '#6b4a2e'; ctx.beginPath(); ctx.moveTo(8, -h * 0.45); ctx.lineTo(4, -h - 6); ctx.stroke(); ctx.fillStyle = 'rgba(214,92,70,.92)'; ctx.beginPath(); ctx.moveTo(-26, -h - 2); ctx.quadraticCurveTo(4, -h - 30, 34, -h - 2); ctx.quadraticCurveTo(4, -h - 8, -26, -h - 2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(120,40,30,.6)'; ctx.stroke(); }
    ctx.restore(); return;
  }
  const ink = 'rgba(70,45,30,.55)'; ctx.lineWidth = 1.5; ctx.strokeStyle = ink; ctx.lineJoin = 'round';
  /* 背後的東西：柴、藥簍 */
  if (f.item === 'wood') { ctx.fillStyle = '#a0784e'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.roundRect(-16 + i * 3, -50 + i * 2, 6, 30, 2); ctx.fill(); ctx.stroke(); } ctx.strokeStyle = '#6b4a2e'; ctx.beginPath(); ctx.moveTo(-17, -38); ctx.lineTo(-5, -36); ctx.stroke(); ctx.strokeStyle = ink; }
  if (f.item === 'herb') { ctx.fillStyle = '#c9a46a'; ctx.beginPath(); ctx.roundRect(-19, -44, 13, 20, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#6fa04f'; ctx.beginPath(); ctx.arc(-15, -45, 4, 0, 7); ctx.arc(-10, -46, 4, 0, 7); ctx.fill(); }
  /* 腿 */
  ctx.fillStyle = '#4a3a30';
  ctx.beginPath(); ctx.roundRect(-6 + step * 3, -10, 5, 10, 2); ctx.fill();
  ctx.beginPath(); ctx.roundRect(1 - step * 3, -10, 5, 10, 2); ctx.fill();
  /* 袍子＋腰帶 */
  ctx.fillStyle = f.robe; ctx.beginPath(); ctx.moveTo(-9, -36); ctx.lineTo(9, -36); ctx.quadraticCurveTo(12, -20, 13, -8); ctx.quadraticCurveTo(0, -5, -13, -8); ctx.quadraticCurveTo(-12, -20, -9, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = f.sash; ctx.fillRect(-10.5, -24, 21, 4);
  ctx.strokeStyle = 'rgba(70,45,30,.35)'; ctx.beginPath(); ctx.moveTo(-5, -36); ctx.lineTo(2, -26); ctx.stroke(); ctx.strokeStyle = ink;
  /* 手（前面那隻跟著擺） */
  ctx.fillStyle = f.robe; ctx.beginPath(); ctx.ellipse(10, -26 - step * 2, 4, 8, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = f.skin; ctx.beginPath(); ctx.arc(11, -19 - step * 2, 3, 0, 7); ctx.fill();
  /* 頭：沒有臉 */
  ctx.fillStyle = f.skin; ctx.beginPath(); ctx.arc(0, -47, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = f.hair;
  if (f.hat !== 'straw') { ctx.beginPath(); ctx.arc(0, -48, 12.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill(); }
  if (f.hat === 'bun') { ctx.beginPath(); ctx.arc(-3, -61, 5.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#d9b44a'; ctx.beginPath(); ctx.moveTo(-10, -62); ctx.lineTo(4, -59); ctx.stroke(); ctx.strokeStyle = ink; }
  if (f.hat === 'scarf') { ctx.fillStyle = f.sash; ctx.beginPath(); ctx.arc(0, -49, 13, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(10, -48); ctx.lineTo(-13, -46); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-12, -47); ctx.lineTo(-18, -40); ctx.lineTo(-13, -40); ctx.closePath(); ctx.fill(); }
  if (f.hat === 'cap') { ctx.fillStyle = '#3d3a44'; ctx.beginPath(); ctx.roundRect(-9, -64, 18, 10, 2); ctx.fill(); ctx.stroke(); ctx.fillRect(-11, -56, 22, 3); }
  if (f.hat === 'straw') { ctx.fillStyle = '#e1c27a'; ctx.beginPath(); ctx.moveTo(-21, -50); ctx.lineTo(0, -66); ctx.lineTo(21, -50); ctx.quadraticCurveTo(0, -46, -21, -50); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(140,100,40,.5)'; ctx.beginPath(); ctx.moveTo(-10, -50); ctx.lineTo(0, -64); ctx.lineTo(10, -50); ctx.stroke(); ctx.strokeStyle = ink; }
  /* 手上的東西 */
  if (f.item === 'basket') { ctx.fillStyle = '#c99a5a'; ctx.beginPath(); ctx.roundRect(8, -20 - step * 2, 13, 9, 3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(14.5, -20 - step * 2, 5, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#7fb05a'; ctx.beginPath(); ctx.arc(12, -21 - step * 2, 3, 0, 7); ctx.arc(17, -21 - step * 2, 3, 0, 7); ctx.fill(); }
  if (f.item === 'pole') { ctx.strokeStyle = '#8a6a3e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-24, -36); ctx.lineTo(24, -36); ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = ink;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 22, -36); ctx.lineTo(s * 18, -20); ctx.moveTo(s * 22, -36); ctx.lineTo(s * 26, -20); ctx.stroke(); ctx.fillStyle = '#c99a5a'; ctx.beginPath(); ctx.roundRect(s * 22 - 6, -20, 12, 9, 3); ctx.fill(); ctx.stroke(); } ctx.lineWidth = 1.5; }
  if (f.item === 'rod') { ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(11, -19); ctx.lineTo(26, -62); ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(26, -62); ctx.quadraticCurveTo(30, -40, 29, -30); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = ink; }
  if (f.item === 'fan') { ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.moveTo(11, -19 - step * 2); ctx.arc(11, -19 - step * 2, 10, -Math.PI * 0.75, -Math.PI * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (f.umbrella) { ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(11, -19); ctx.lineTo(6, -72); ctx.stroke(); ctx.lineWidth = 1.5; ctx.fillStyle = 'rgba(214,92,70,.92)'; ctx.beginPath(); ctx.moveTo(-22, -68); ctx.quadraticCurveTo(6, -94, 34, -68); ctx.quadraticCurveTo(6, -74, -22, -68); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(120,40,30,.6)'; ctx.stroke(); }
  ctx.restore();
}

function drawPerson(ctx: Ctx, P: Person, now: number) {
  /* 情侶牽手：用兩人牽手的那張圖，畫在兩格中間；走動時一蹦一跳 */
  const pim = P.pairImg ? img(P.pairImg) : null;
  if (P.bath) { drawBather(ctx, img(P.img), P.x * TS + TS / 2, P.y * TS + TS - 2, now + P.x, P.hop); return; }
  const cx = P.x * TS + TS / 2 + (pim ? TS / 2 : 0), by = P.y * TS + TS - 2, im = pim || img(P.img);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(cx, by, pim ? 28 : 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  const bob = P.hop ? -Math.abs(Math.sin(now * 7 + P.x)) * 9 : Math.sin(now * 2 + P.x) * 1.2;
  if (im) { const h = TS * 1.7, w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, cx - w / 2, by - h + bob, w, h); }
  else { ctx.fillStyle = '#d9a0a0'; ctx.fillRect(cx - 10, by - 48, 20, 46); }
  ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; const lw = ctx.measureText(P.name).width + 10;
  ctx.fillStyle = 'rgba(255,248,232,.88)'; ctx.fillRect(cx - lw / 2, by - TS * 1.7 - 14, lw, 16);
  ctx.fillStyle = '#5a3a22'; ctx.fillText(P.name, cx, by - TS * 1.7 - 2);
  if (P.say === '💕') { ctx.font = '16px sans-serif'; ctx.fillText('💕', cx, by - TS * 1.7 - 22 - Math.abs(Math.sin(now * 4 + P.x)) * 8); }   /* 情侶頭上的愛心一跳一跳 */
  else if (P.say) { const say = gx(P.say); ctx.font = '13px sans-serif'; const sw = ctx.measureText(say).width + 14; ctx.fillStyle = 'rgba(255,252,242,.95)'; ctx.fillRect(cx - sw / 2, by - TS * 1.7 - 38, sw, 20); ctx.fillStyle = '#5a3a22'; ctx.fillText(say, cx, by - TS * 1.7 - 23); }
  if (P.mark) { ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#e0a020'; ctx.fillText('！', cx + lw / 2 + 6, by - TS * 1.7 + 2 + Math.sin(now * 5) * 2); }
  ctx.textAlign = 'left';
}

/* 姿勢圖整張含竿子、舉手，縮放到人物大小跟走路圖差不多 */
const POSE_SCALE: Record<string, number> = { fish: 1.3, fish_up: 1.3, fish_down: 1.45, show: 1.15, net: 1.15, crouch: 0.85 };
function drawPlayer(ctx: Ctx, S: GameState, A: Actor, now: number) {
  const t = performance.now(), act = A.show && t >= A.show.t0 && t < A.show.until ? 'show' : A.act && t < A.actUntil ? A.act : A.pose || '';
  /* 自訂外觀（裁縫台畫的 9 個動作）用 S.me.poses，內建外形用 assets；沒畫的動作退回走路圖 */
  const me = S.me?.on && S.me.chibi ? S.me : null;
  const has = (p: string) => (me ? !!me.poses?.[p] && p !== 'walk' : POSES.has(S.look + '/' + p));
  /* 釣魚分方向：往上用背面 fish_up、往下用正面 fish_down，沒畫的退回側面 fish */
  const dirAct = act === 'fish' && (S.dir === 'up' || S.dir === 'down') && has('fish_' + S.dir) ? 'fish_' + S.dir : act;
  const own = dirAct && has(dirAct) ? img(me ? me.poses![dirAct] : 'chibi/' + S.look + '/' + dirAct + '.webp') : null;
  const mine = me ? img(me.chibi) : null;
  if (A.bath) {
    const bx = A.fx * TS + TS / 2, bby = A.fy * TS + TS - 2;
    if (mine) drawSoakCut(ctx, mine, bx, bby, now); else drawBather(ctx, img('chibi/bath/' + S.look + '.webp'), bx, bby, now);
    return;
  }
  const im = own || mine || img('chibi/' + S.look + '/walk.webp');
  A.rodDrawn = act === 'fish' && !!own;
  const cx = A.fx * TS + TS / 2, by = A.fy * TS + TS - 2;
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(cx, by, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  const bob = A.moving ? Math.abs(Math.sin(now * 12)) * 3 : 0;
  if (!im) { ctx.fillStyle = '#7fb6d6'; ctx.fillRect(cx - 12, by - 52 - bob, 24, 50); return; }
  /* 自訂外觀的動作圖是跟走路圖同比例縮好的，用高度比；內建的用 POSE_SCALE */
  const k = !own ? 1 : me ? (mine && mine.naturalHeight ? im.naturalHeight / mine.naturalHeight : 1) : POSE_SCALE[dirAct] || 1;
  const h = TS * 1.75 * k, w = h * im.naturalWidth / im.naturalHeight;
  ctx.save(); ctx.translate(cx, by - bob);
  /* 內建圖都朝右，往左走才翻；自訂外觀的走路、釣魚側面圖是朝左畫的（face 沒寫＝朝左），要反過來翻（12-18 她回報往右走臉朝左） */
  const faceL = !!me && me.face !== 'R' && (im === mine || dirAct === 'fish');
  if ((S.dir === 'left') !== faceL) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h, w, h);
  if (act === 'net' && !own) drawNet(ctx, 1 - (A.actUntil - t) / 300, h);
  ctx.restore();
  drawShow(ctx, A, cx, by - h - bob);
}
/* 泡在溫泉裡的人：泡湯圖（頭、肩膀、水波）貼著格子下緣，輕輕上下浮 */
/* 對話泡泡（情侶散步、溫泉）：圓角框＋小尾巴指向說話的人（tx），框本身以 cx 附近為中心、不超出畫面左邊 */
function drawLine(ctx: Ctx, text: string, tx: number, cx: number, y0: number) {
  const al = ctx.textAlign; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; const sw = ctx.measureText(text).width + 14, bx = Math.max(sw / 2 + 2, (tx + cx) / 2);
  ctx.fillStyle = 'rgba(255,252,242,.96)'; ctx.strokeStyle = 'rgba(140,100,70,.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(bx - sw / 2, y0, sw, 21, 8); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tx - 5, y0 + 20.5); ctx.lineTo(tx, y0 + 27); ctx.lineTo(tx + 5, y0 + 20.5); ctx.fill();
  ctx.fillStyle = '#5a3a22'; ctx.fillText(text, bx, y0 + 15); ctx.textAlign = al;
}
function drawBather(ctx: Ctx, im: HTMLImageElement | null, cx: number, by: number, now: number, hop = false) {
  if (!im) return;
  const h = TS * 1.2, w = h * im.naturalWidth / im.naturalHeight, bob = hop ? -Math.abs(Math.sin(now * 6)) * 7 : Math.sin(now * 1.6) * 1.5;   /* 游動時在水裡一跳一跳 */
  ctx.drawImage(im, cx - w / 2, by - h + bob + 4, w, h);
}
/* 自訂外觀沒有泡湯圖：只畫 Q 版的上半身，下面蓋一圈水波 */
function drawSoakCut(ctx: Ctx, im: HTMLImageElement, cx: number, by: number, now: number) {
  const h = TS * 1.75, w = h * im.naturalWidth / im.naturalHeight, show = 0.42, bob = Math.sin(now * 1.6) * 1.5;
  const top = by - h * show + bob - 2;
  ctx.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * show, cx - w / 2, top, w, h * show);
  ctx.fillStyle = 'rgba(190,225,235,0.85)'; ctx.beginPath(); ctx.ellipse(cx, by - 4 + bob, w * 0.5, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, by - 4 + bob, w * 0.5, 7, 0, 0, 7); ctx.stroke();
}
/* 還沒畫揮網姿勢時：在手邊畫一支捕蟲網，從頭上往前揮下去（p：0→1） */
function drawNet(ctx: Ctx, p: number, h: number) {
  const a = -2.3 + Math.min(1, Math.max(0, p)) * 2.0, hx = 8, hy = -h * 0.42, L = h * 0.55;
  const ex = hx + Math.cos(a) * L, ey = hy + Math.sin(a) * L;
  ctx.strokeStyle = '#8a6236'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.lineCap = 'butt';
  const r = 11, cx = ex + Math.cos(a) * r, cy = ey + Math.sin(a) * r;
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.8, a, 0, 7); ctx.fill(); ctx.stroke();
}
/* 釣到東西：把它舉在頭上展示一下（先跳起來、再上下晃，周圍閃光） */
function drawShow(ctx: Ctx, A: Actor, cx: number, top: number) {
  const s = A.show, t = performance.now(); if (!s || t > s.until || t < s.t0) return;
  const age = (t - s.t0) / 1000, left = (s.until - t) / 1000;
  const pop = Math.min(1, age / 0.25), y = top - 6 - 22 * pop + Math.sin(age * 5) * 2, sz = 34 * (0.6 + 0.4 * pop);
  ctx.save(); ctx.globalAlpha = Math.min(1, left / 0.3);
  const g = ctx.createRadialGradient(cx, y - sz / 2, 0, cx, y - sz / 2, sz);
  g.addColorStop(0, 'rgba(255,240,170,0.8)'); g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, y - sz / 2, sz, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6c8';
  for (let i = 0; i < 4; i++) { const a = age * 2 + i * Math.PI / 2, r = sz * 0.75, px = cx + Math.cos(a) * r, py = y - sz / 2 + Math.sin(a) * r, q = 2.5 + Math.sin(age * 8 + i) * 1.2; ctx.beginPath(); ctx.moveTo(px, py - q * 2); ctx.lineTo(px + q, py); ctx.lineTo(px, py + q * 2); ctx.lineTo(px - q, py); ctx.fill(); }
  const path = itemIcon(s.k), im = path ? img(path) : null;
  if (im) ctx.drawImage(im, cx - sz / 2, y - sz, sz, sz);
  else { ctx.font = Math.round(sz * 0.85) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(itemEmoji(s.k), cx, y); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; }
  ctx.restore();
}

/* 早中晚色調、雨雪：蓋在整個畫面上 */
/* 流星（core/surprise.ts）：game.ts 設好開始時間，這裡畫 1.6 秒 */
let starAt = 0;
export const shootStar = () => { starAt = performance.now(); };
function drawStar(ctx: Ctx, w: number, h: number) {
  const t = (performance.now() - starAt) / 1600; if (t < 0 || t > 1) return;
  const x0 = w * 0.98, y0 = h * 0.24, x1 = w * 0.08, y1 = h * 0.5;
  const hx = x0 + (x1 - x0) * t, hy = y0 + (y1 - y0) * t, tail = 0.3, tx = x0 + (x1 - x0) * Math.max(0, t - tail), ty = y0 + (y1 - y0) * Math.max(0, t - tail);
  const a = t < 0.8 ? 1 : (1 - t) / 0.2, g = ctx.createLinearGradient(tx, ty, hx, hy);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,250,210,' + a + ')');
  ctx.save(); ctx.strokeStyle = g; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,230,' + a + ')'; ctx.shadowColor = '#fff6b0'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
export function drawSky(ctx: Ctx, S: GameState, w: number, h: number, now: number) {
  const m = S.minutes, hr = m / 60;
  let c = '';
  if (hr < 8) c = 'rgba(255,200,120,' + (0.18 * (8 - hr) / 2) + ')';
  else if (hr >= 16 && hr < 19) c = 'rgba(255,140,60,' + (0.06 + 0.12 * (hr - 16) / 3) + ')';
  else if (hr >= 19) c = 'rgba(20,30,80,' + Math.min(0.5, 0.18 + 0.32 * (m - 19 * 60) / (DAY_END - 19 * 60)) + ')';
  if (c) { ctx.fillStyle = c; ctx.fillRect(0, 0, w, h); }
  if (starAt) drawStar(ctx, w, h);
  const wx = weatherOf(S.day);
  if (wx === 'rain') {
    ctx.strokeStyle = 'rgba(200,220,255,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 70; i++) { const x = (hash(i, 3) * w + now * 40) % w, y = (hash(i, 7) * h + now * 700) % h; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12); }
    ctx.stroke();
  } else if (wx === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 60; i++) { const x = (hash(i, 3) * w + Math.sin(now + i) * 20) % w, y = (hash(i, 7) * h + now * 50) % h; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill(); }
  }
  if (seasonOf(S.day) === 2 && wx !== 'rain') {   /* 12-19 秋天：紅葉、黃葉慢慢飄下來 */
    const C = ['#c4512c', '#d9962e', '#e8c23c', '#b8432a'];
    for (let i = 0; i < 18; i++) {
      const sp = 22 + hash(i, 11) * 26, y = (hash(i, 5) * h + now * sp) % (h + 20) - 10, x = (hash(i, 9) * w + Math.sin(now * 0.9 + i) * 30 + now * 12) % w, rot = now * (1 + hash(i, 2)) + i;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(rot))); ctx.fillStyle = C[i % 4];
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
}

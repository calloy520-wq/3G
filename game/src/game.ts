import { CROPS, type CropId } from './data/crops';
import { itemIcon, itemName } from './data/items';
import { DAY_END, WEATHER_TEXT, clockText, dateText, moneyText, weatherOf } from './core/calendar';
import { actOn, autoFarm, nextDay, seedChoices } from './core/farm';
import { saveSlot, exportText, type Slot } from './core/save';
import type { Dir, GameState } from './core/state';
import { buildFarm, idx, isField, SOLID, type MapData } from './world/farmMap';
import { findPath } from './world/path';
import { drawSky, drawWorld, TS, type Actor, type View } from './render/draw';
import { img } from './render/images';
import { closeSheet, h, sheet, sheetOpen, toast } from './ui/ui';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SPEED = 5.5;             /* 每秒走幾格 */
const MS_PER_MIN = 1000;       /* 現實 1 秒＝遊戲 1 分鐘（一天約 20 分鐘） */
const AUTOSAVE_MS = 60000;

type Goal = { x: number; y: number; kind: 'walk' | 'farm' | 'door' | 'exit' | 'sign' | 'water' | 'well' };

export class Game {
  S: GameState; M: MapData = buildFarm(); slot: Slot;
  A: Actor; route: [number, number][] = []; goal: Goal | null = null;
  cv = $<HTMLCanvasElement>('cv'); ctx = this.cv.getContext('2d')!;
  dpr = 1; vw = 0; vh = 0; raf = 0; last = 0; minAcc = 0; saveAcc = 0; running = false;
  onQuit: () => void;

  constructor(S: GameState, slot: Slot, onQuit: () => void) {
    this.S = S; this.slot = slot; this.onQuit = onQuit;
    this.A = { fx: S.x, fy: S.y, moving: false, act: '', actUntil: 0 };
  }

  start() {
    this.running = true;
    $('hud').hidden = false; $('bar').hidden = false;
    this.resize(); addEventListener('resize', this.resize);
    this.cv.addEventListener('pointerdown', this.onPointer);
    addEventListener('keydown', this.onKey);
    document.addEventListener('visibilitychange', this.onHide);
    $('b-seed').onclick = () => this.pickSeed();
    $('b-auto').onclick = () => this.doAuto();
    $('b-bag').onclick = () => this.showBag();
    $('b-menu').onclick = () => this.showMenu();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    if (!this.S.tips.farm) { this.S.tips.farm = 1; setTimeout(() => toast('點田裡的雜草、石頭就會清掉；點泥土會自動翻土、播種、澆水', 5000), 600); }
    (window as unknown as { __farm: Game }).__farm = this;
  }
  stop() {
    this.running = false; cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.resize); removeEventListener('keydown', this.onKey);
    this.cv.removeEventListener('pointerdown', this.onPointer);
    document.removeEventListener('visibilitychange', this.onHide);
    $('hud').hidden = true; $('bar').hidden = true;
  }

  resize = () => {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.vw = this.cv.clientWidth; this.vh = this.cv.clientHeight;
    this.cv.width = Math.round(this.vw * this.dpr); this.cv.height = Math.round(this.vh * this.dpr);
  };

  save(quiet = true): Promise<void> {
    return saveSlot(this.slot, this.S).then(() => { if (!quiet) toast('存好了'); }).catch(() => toast('存檔失敗：手機空間可能不夠'));
  }
  onHide = () => { if (document.visibilityState === 'hidden') this.save(); };

  /* ---------- 走路與點擊 ---------- */
  walkable = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= this.M.w || y >= this.M.h) return false;
    const t = this.M.tiles[idx(x, y)];
    const d = this.S.debris[idx(x, y)];
    return !SOLID.has(t) && t !== 'D' && d !== 'stump' && d !== 'rock';   /* 小雜物踩得過去，樹樁大石要先清 */
  };
  view(): View {
    const ww = this.M.w * TS, wh = this.M.h * TS;
    const cx = Math.max(0, Math.min(ww - this.vw, this.A.fx * TS + TS / 2 - this.vw / 2));
    const cy = Math.max(-80, Math.min(wh - this.vh + 70, this.A.fy * TS + TS / 2 - this.vh / 2));
    return { cx: ww < this.vw ? (ww - this.vw) / 2 : cx, cy, w: this.vw, h: this.vh };
  }
  onPointer = (e: PointerEvent) => {
    if (sheetOpen()) return;
    const V = this.view(), x = Math.floor((e.clientX + V.cx) / TS), y = Math.floor((e.clientY + V.cy) / TS);
    this.tapTile(x, y);
  };
  tapTile(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.M.w || y >= this.M.h) return;
    const t = this.M.tiles[idx(x, y)];
    let g: Goal;
    if (isField(x, y) && (this.S.debris[idx(x, y)] || t === 's')) g = { x, y, kind: 'farm' };
    else if (t === 'D') g = { x, y, kind: 'door' };
    else if (t === 'E') g = { x, y, kind: 'exit' };
    else if (t === 'n') g = { x, y, kind: 'sign' };
    else if (t === 'w') g = { x, y, kind: 'water' };
    else if (t === 'L') g = { x, y, kind: 'well' };
    else if (this.walkable(x, y)) g = { x, y, kind: 'walk' };
    else return;
    this.goTo(g);
  }
  goTo(g: Goal) {
    const adj = (a: number, b: number) => Math.abs(a - g.x) + Math.abs(b - g.y) === 1;
    const ok = g.kind === 'walk' || g.kind === 'exit' ? (a: number, b: number) => a === g.x && b === g.y
      : g.kind === 'door' ? (a: number, b: number) => a === g.x && b === g.y + 1
      : g.kind === 'farm' ? (a: number, b: number) => adj(a, b) || (a === g.x && b === g.y && !this.S.debris[idx(a, b)])
      : adj;
    const sx = this.S.x, sy = this.S.y;
    const p = findPath(this.M.w, this.M.h, this.walkable, sx, sy, ok);
    if (!p) { toast('走不過去'); return; }
    this.route = p; this.goal = g;
    if (!p.length) this.arrive();
  }
  face(tx: number, ty: number) {
    const dx = tx - this.S.x, dy = ty - this.S.y;
    if (dx || dy) this.S.dir = (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')) as Dir;
  }
  arrive() {
    const g = this.goal; this.goal = null; if (!g) return;
    this.face(g.x, g.y);
    if (g.kind === 'farm') this.farmAt(g.x, g.y);
    else if (g.kind === 'door') this.door(g.x, g.y);
    else if (g.kind === 'exit') toast((this.M.warps[idx(g.x, g.y)]?.name || '外面') + '：下一版開放');
    else if (g.kind === 'sign') sheet('告示牌', this.M.signs[idx(g.x, g.y)] || '');
    else if (g.kind === 'water') toast('河水清清的。釣魚下一版開放');
    else if (g.kind === 'well') toast('水井：澆水壺隨時都是滿的');
  }
  farmAt(x: number, y: number) {
    const r = actOn(this.S, x, y);
    if (r.tool === 'hoe' || r.tool === 'pick' || r.tool === 'axe') { this.A.act = 'hoe'; this.A.actUntil = performance.now() + 320; }
    if (r.tool === 'can') { this.A.act = 'water'; this.A.actUntil = performance.now() + 380; }
    if (r.ok && r.tool === 'seed' && !this.S.tips.plant) { this.S.tips.plant = 1; toast('種好了！每天澆水，熟了再點一下就收成', 4000); }
    if (r.msg) toast(r.msg);
    this.updateHud();
  }
  door(x: number, y: number) {
    const w = this.M.warps[idx(x, y)];
    if (!w) return;
    if (w.to !== 'house') { toast(w.name + '：養動物下一版開放'); return; }
    sheet('家', '茅草屋裡暖暖的。要做什麼？', [
      { text: '睡覺（到明天）', cls: 'main', onClick: () => { setTimeout(() => this.sleep(false), 0); } },
      { text: '存檔', onClick: () => { this.save(false); } },
      { text: '離開', cls: 'ghost' }
    ]);
  }
  sleep(passedOut: boolean) {
    this.route = []; this.goal = null;
    const r = nextDay(this.S, passedOut);
    this.A.fx = this.S.x; this.A.fy = this.S.y;
    this.save();
    const w = weatherOf(this.S.day);
    sheet(dateText(this.S.day) + '・' + WEATHER_TEXT[w], (r.lines.length ? r.lines.join('\n') : '新的一天開始了。') + '\n\n（已自動存檔）');
    this.updateHud();
  }

  onKey = (e: KeyboardEvent) => {
    if (sheetOpen()) { if (e.key === 'Escape') closeSheet(); return; }
    const d: Record<string, [number, number, Dir]> = { ArrowUp: [0, -1, 'up'], ArrowDown: [0, 1, 'down'], ArrowLeft: [-1, 0, 'left'], ArrowRight: [1, 0, 'right'], w: [0, -1, 'up'], s: [0, 1, 'down'], a: [-1, 0, 'left'], d: [1, 0, 'right'] };
    const m = d[e.key];
    if (m) {
      e.preventDefault(); if (this.route.length) return;
      this.S.dir = m[2]; const nx = this.S.x + m[0], ny = this.S.y + m[1];
      if (this.walkable(nx, ny)) { this.route = [[nx, ny]]; this.goal = null; }
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const f: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const [fx, fy] = f[this.S.dir]; this.tapTile(this.S.x + fx, this.S.y + fy);
    }
  };

  /* ---------- 底部按鈕 ---------- */
  pickSeed() {
    const list = seedChoices(this.S);
    if (!list.length) { toast('背簍裡沒有種子'); return; }
    const box = h('div', { class: 'grid' });
    for (const c of list) {
      const icon = itemIcon(c);
      const el = h('div', { class: 'item' + (c === this.S.seed ? ' on' : '') }, ...(icon ? [h('img', { src: './assets/' + icon, alt: '' })] : []), CROPS[c].name + ' ×' + this.S.bag['seed_' + c], h('br'), h('small', {}, CROPS[c].days + ' 天熟'));
      el.onclick = () => { this.S.seed = c as CropId; closeSheet(); this.updateHud(); };
      box.appendChild(el);
    }
    sheet('選種子', box, [{ text: '關閉', cls: 'ghost' }]);
  }
  doAuto() {
    const r = autoFarm(this.S);
    const parts = [];
    if (r.harvested) parts.push('收成 ' + r.harvested + ' 株');
    if (r.watered) parts.push('澆了 ' + r.watered + ' 格');
    toast(parts.length ? parts.join('、') + (r.tired ? '，體力不夠了' : '') : r.tired ? '體力不夠了' : '田裡沒有要做的事');
    if (r.watered) { this.A.act = 'water'; this.A.actUntil = performance.now() + 500; }
    this.updateHud();
  }
  showBag() {
    const keys = Object.keys(this.S.bag).filter((k) => this.S.bag[k] > 0);
    if (!keys.length) { sheet('背簍', '空空的。'); return; }
    const box = h('div', { class: 'grid' });
    for (const k of keys) {
      const icon = itemIcon(k);
      box.appendChild(h('div', { class: 'item' }, ...(icon ? [h('img', { src: './assets/' + icon, alt: '' })] : []), itemName(k) + ' ×' + this.S.bag[k]));
    }
    sheet('背簍', box, [{ text: '關閉', cls: 'ghost' }]);
  }
  showMenu() {
    sheet('選單', this.S.name + '・' + dateText(this.S.day), [
      { text: '存檔', onClick: () => { this.save(false); } },
      { text: '匯出備份', onClick: () => { setTimeout(() => this.exportBackup(), 0); } },
      { text: '回標題畫面', onClick: () => { this.save().then(() => { this.stop(); this.onQuit(); }); } },
      { text: '繼續玩', cls: 'ghost' }
    ]);
  }
  exportBackup() {
    const text = exportText(this.S);
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = '三國小農場-' + this.S.name + '-第' + this.S.day + '天.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch { /* 有些手機不給下載，就用下面的文字複製 */ }
    const ta = h('textarea', { readonly: '' }) as HTMLTextAreaElement; ta.value = text;
    sheet('匯出備份', h('div', {}, '已下載成檔案。如果手機沒下載，也可以複製下面整段文字存起來，之後在標題畫面「匯入備份」貼上。', ta), [
      { text: '複製文字', onClick: () => { navigator.clipboard?.writeText(text).then(() => toast('複製好了'), () => { ta.select(); toast('請長按選取複製'); }); return false; } },
      { text: '關閉', cls: 'ghost' }
    ]);
  }

  /* ---------- 畫面 ---------- */
  hudCache = '';
  updateHud() {
    const S = this.S, w = weatherOf(S.day);
    const key = S.day + '|' + Math.floor(S.minutes / 10) + '|' + S.energy + '|' + S.money + '|' + S.seed + '|' + (S.bag['seed_' + S.seed] || 0);
    if (key === this.hudCache) return; this.hudCache = key;
    $('date').textContent = dateText(S.day) + '・' + WEATHER_TEXT[w];
    $('clock').textContent = clockText(Math.floor(S.minutes / 10) * 10);
    ($('energy').firstElementChild as HTMLElement).style.width = (100 * S.energy / S.maxEnergy) + '%';
    $('money').textContent = moneyText(S.money);
    $('b-seed').textContent = '🌱 ' + CROPS[S.seed].name + ' ×' + (S.bag['seed_' + S.seed] || 0);
  }

  frame = (t: number) => {
    if (!this.running) return;
    const dt = Math.min(100, t - this.last); this.last = t;
    this.step(dt);
    const ctx = this.ctx, now = t / 1000;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#2d3a26'; ctx.fillRect(0, 0, this.vw, this.vh);
    drawWorld(ctx, this.S, this.M, this.view(), this.A, now);
    drawSky(ctx, this.S, this.vw, this.vh, now);
    this.updateHud();
    this.raf = requestAnimationFrame(this.frame);
  };
  step(dt: number) {
    const A = this.A, S = this.S;
    if (this.route.length) {
      const [nx, ny] = this.route[0];
      if (!this.walkable(nx, ny)) { this.route = []; this.goal = null; A.moving = false; }
      else {
        this.face(nx, ny);
        const dx = nx - A.fx, dy = ny - A.fy, dist = Math.hypot(dx, dy), stepLen = SPEED * dt / 1000;
        A.moving = true;
        if (dist <= stepLen) { A.fx = nx; A.fy = ny; S.x = nx; S.y = ny; this.route.shift(); if (!this.route.length) { A.moving = false; this.arrive(); } }
        else { A.fx += dx / dist * stepLen; A.fy += dy / dist * stepLen; }
      }
    } else A.moving = false;
    if (sheetOpen()) return;
    this.minAcc += dt; this.saveAcc += dt;
    while (this.minAcc >= MS_PER_MIN) {
      this.minAcc -= MS_PER_MIN; S.minutes++;
      if (S.minutes === 18 * 60 && !S.tips.night) { S.tips.night = 1; toast('天黑了。走到家門口點一下，就能睡覺、存檔', 5000); }
      if (S.minutes >= DAY_END) { this.sleep(true); break; }
    }
    if (this.saveAcc >= AUTOSAVE_MS) { this.saveAcc = 0; this.save(); }
  }
}

/* 預先載入常用圖，進遊戲時不會一格一格冒出來 */
export function warmImages(look: string) {
  for (const p of ['bld/home1.webp', 'bld/coop.webp', 'bld/barn.webp', 'props/pine.webp', 'props/willow.webp', 'props/pear.webp', 'props/well.webp', 'props/sign.webp',
    'props/weed.webp', 'props/stone.webp', 'props/rock.webp', 'props/stump.webp', 'props/branch2.webp', 'props/c_sprout.webp', 'props/c_young.webp',
    'chibi/' + look + '/walk.webp', 'chibi/' + look + '/hoe.webp', 'chibi/' + look + '/water.webp']) img(p);
}

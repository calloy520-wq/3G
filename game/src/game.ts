import { CROPS, type CropId } from './data/crops';
import { itemIcon, itemName } from './data/items';
import { DAY_END, WEATHER_TEXT, clockText, dateText, moneyText, weatherOf } from './core/calendar';
import { actOn, autoFarm, nextDay, seedChoices } from './core/farm';
import { saveSlot, exportText, type Slot } from './core/save';
import type { Dir, GameState } from './core/state';
import { answer, canGift, castOf, fill, give, giftables, npc, peopleHere, stageOf, talk, TALK } from './core/people';
import { buySeed, payDebt, seedStock, sell, sellables, sellPrice } from './core/shop';
import { CAST } from './data/cast';
import { chibi, portrait } from './data/art';
import { OPENING } from './data/talk/minor';
import { STAGE_NAME, type Line } from './data/talk/types';
import { buildFarm, isField } from './world/farmMap';
import { buildVillage } from './world/villageMap';
import { SOLID, type MapData } from './world/types';
import { findPath } from './world/path';
import { drawSky, drawWorld, TS, type Actor, type Person, type View } from './render/draw';
import { ASSET_BASE, img } from './render/images';
import { closeSheet, h, sheet, sheetOpen, toast } from './ui/ui';
import { ask, play, talking, type Said } from './ui/dialog';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SPEED = 5.5;             /* 每秒走幾格 */
const MS_PER_MIN = 1000;       /* 現實 1 秒＝遊戲 1 分鐘（一天約 20 分鐘） */
const AUTOSAVE_MS = 60000;

type Goal = { x: number; y: number; kind: 'walk' | 'farm' | 'bld' | 'exit' | 'sign' | 'water' | 'well' | 'npc'; id?: string };
/* 店家建築 → 顧店的人 */
const OWNER: Record<string, string> = { seed: 'seed', ranch: 'ranch', smith: 'smith', carpenter: 'carpenter', tavern: 'tavern', doctor: 'doctor', mayor: 'mayor' };

export class Game {
  S: GameState; maps: Record<string, MapData> = { farm: buildFarm(), village: buildVillage() }; slot: Slot;
  get M(): MapData { return this.maps[this.S.map]; }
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
    if (!this.S.story.opening) {
      this.S.story.opening = 1;
      setTimeout(() => play(OPENING.map((l) => this.said('mayor', l)), () => { this.S.tips.farm = 1; toast('點田裡的雜草、石頭就會清掉；點泥土會自動翻土、播種、澆水', 5000); this.save(); }), 300);
    } else if (!this.S.tips.farm) { this.S.tips.farm = 1; setTimeout(() => toast('點田裡的雜草、石頭就會清掉；點泥土會自動翻土、播種、澆水', 5000), 600); }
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
    const t = this.M.tiles[y * this.M.w + x];
    const d = this.S.map === 'farm' ? this.S.debris[y * this.M.w + x] : undefined;
    return !SOLID.has(t) && t !== 'D' && d !== 'stump' && d !== 'rock';   /* 小雜物踩得過去，樹樁大石要先清 */
  };
  view(): View {
    const ww = this.M.w * TS, wh = this.M.h * TS;
    const cx = Math.max(0, Math.min(ww - this.vw, this.A.fx * TS + TS / 2 - this.vw / 2));
    const cy = Math.max(-80, Math.min(wh - this.vh + 70, this.A.fy * TS + TS / 2 - this.vh / 2));
    return { cx: ww < this.vw ? (ww - this.vw) / 2 : cx, cy, w: this.vw, h: this.vh };
  }
  onPointer = (e: PointerEvent) => {
    if (sheetOpen() || talking()) return;
    const V = this.view(), x = Math.floor((e.clientX + V.cx) / TS), y = Math.floor((e.clientY + V.cy) / TS);
    this.tapTile(x, y);
  };
  tapTile(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.M.w || y >= this.M.h) return;
    const M = this.M, k = y * M.w + x, t = M.tiles[k];
    const who = this.people().find((p) => p.x === x && (p.y === y || p.y === y + 1));
    let g: Goal;
    if (who) g = { x: who.x, y: who.y, kind: 'npc', id: who.id };
    else if (M.id === 'farm' && isField(x, y) && (this.S.debris[k] || t === 's')) g = { x, y, kind: 'farm' };
    else if (M.bldAt[k] || t === 'D') { const b = M.buildings.find((b) => b.id === M.bldAt[k]) || M.buildings.find((b) => b.front.x === x && b.front.y === y + 1); if (!b) return; g = { x: b.front.x, y: b.front.y, kind: 'bld', id: b.id }; }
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
    const ok = g.kind === 'walk' || g.kind === 'exit' || g.kind === 'bld' ? (a: number, b: number) => a === g.x && b === g.y
      : g.kind === 'farm' ? (a: number, b: number) => adj(a, b) || (a === g.x && b === g.y && !this.S.debris[b * this.M.w + a])
      : g.kind === 'npc' ? (a: number, b: number) => adj(a, b) || (a === g.x && b === g.y)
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
    const k = g.y * this.M.w + g.x;
    if (g.kind === 'farm') this.farmAt(g.x, g.y);
    else if (g.kind === 'bld') { this.S.dir = 'up'; this.openBuilding(g.id!); }
    else if (g.kind === 'npc') this.talkTo(g.id!);
    else if (g.kind === 'exit') this.warp(this.M.warps[k]);
    else if (g.kind === 'sign') sheet('告示牌', this.M.signs[k] || '');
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
  warp(w?: { to: string; x: number; y: number; name: string }) {
    if (!w || !this.maps[w.to]) { toast((w?.name || '那邊') + '：下一版開放'); return; }
    this.S.map = w.to as GameState['map']; this.S.x = w.x; this.S.y = w.y;
    this.A.fx = w.x; this.A.fy = w.y; this.route = []; this.goal = null;
    toast(w.name);
  }
  openBuilding(id: string) {
    if (id === 'coop' || id === 'barn') { toast('養動物下一版開放'); return; }
    if (id === 'home') return this.home();
    if (id === 'seed') return this.seedShop();
    if (id === 'mayor') return this.mayorOffice();
    const owner = OWNER[id];
    if (owner && this.people().some((p) => p.id === owner)) return this.talkTo(owner);
    const b = this.M.buildings.find((b) => b.id === id);
    toast((b?.label || '') + '：' + (owner && castOf(owner).debut <= this.S.day ? '老闆不在，晚點再來' : '還沒開門'));
  }
  home() {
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
    const news = CAST.filter((c) => c.tier !== 'later' && c.debut === this.S.day && c.id !== 'mayor').map((c) => '聽說' + c.role.split('，')[0] + '的' + c.name + '，今天會出現在鎮上或田邊。');
    const lines = r.lines.concat(news);
    sheet(dateText(this.S.day) + '・' + WEATHER_TEXT[w], (lines.length ? lines.join('\n') : '新的一天開始了。') + '\n\n（已自動存檔）');
    this.updateHud();
  }

  onKey = (e: KeyboardEvent) => {
    if (sheetOpen()) { if (e.key === 'Escape') closeSheet(); return; }
    if (talking()) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); (document.getElementById('talk') as HTMLElement).click(); } return; }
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
    const goal = this.goalText(); $('goal').hidden = !goal; $('goal').textContent = goal;
  }
  goalText(): string {
    const S = this.S, paid = 10000 - S.debt;
    if (!S.story.ch1) return '📜 目標：種田賺錢，到鎮長府還 3 貫安家錢（已還 ' + moneyText(paid) + '）';
    if (S.debt > 0) return '📜 還欠鎮長 ' + moneyText(S.debt) + '（不急，慢慢還）';
    return '';
  }

  /* ---------- 人 ---------- */
  people(): Person[] {
    return peopleHere(this.S).map((p) => {
      const N = npc(this.S, p.id), T = TALK[p.id];
      const mark = !N.met || (!!T && N.talkDay !== this.S.day && T.events.some((e) => N.aff >= e.aff && !N.seen.includes(e.id)));
      return { ...p, img: chibi(p.id), name: castOf(p.id).name, mark };
    });
  }
  said(defaultWho: string, l: Line): Said {
    const who = l.who || defaultWho;
    if (who === 'narr') return { name: '', img: null, t: fill(this.S, defaultWho, l.t) };
    if (who === 'me') return { name: this.S.name, img: ASSET_BASE + 'chibi/' + this.S.look + '/walk.webp', t: fill(this.S, defaultWho, l.t) };
    return { name: castOf(who).name, img: ASSET_BASE + portrait(who, l.mood), t: fill(this.S, who, l.t) };
  }
  gainToast(id: string, gain: number, before: number) {
    if (gain > 0) toast('♥ ' + castOf(id).name + ' 好感 +' + gain);
    if (gain < 0) toast(castOf(id).name + ' 好感 ' + gain);
    const a = stageOf(before), b = stageOf(npc(this.S, id).aff);
    if (a !== b) toast('和' + castOf(id).name + '的關係變成「' + STAGE_NAME[b] + '」了', 3500);
  }
  talkTo(id: string) {
    const before = npc(this.S, id).aff, r = talk(this.S, id);
    if (r.kind === 'lines') {
      const lines = r.lines.map((l) => this.said(id, l));
      if (r.title) lines.unshift({ name: '', img: null, t: '✦ ' + castOf(id).name + '・' + r.title + ' ✦' });
      play(lines.slice(0, -1), () => this.after(id, lines[lines.length - 1], () => this.gainToast(id, r.gain, before)));
    } else {
      const q = r.choice.q.map((l) => this.said(id, l));
      play(q.slice(0, -1), () => ask(q[q.length - 1], r.choice.opts.map((o) => o.t), (i) => {
        const a = answer(this.S, id, r.choice, i), ls = a.lines.map((l) => this.said(id, l));
        play(ls.slice(0, -1), () => this.after(id, ls[ls.length - 1], () => this.gainToast(id, a.gain, before)));
      }));
    }
  }
  /* 最後一句停著，下面放「送禮」「再見」 */
  after(id: string, last: Said, done: () => void) {
    done();
    const opts: string[] = [];
    if (canGift(this.S, id) && giftables(this.S).length) opts.push('送禮物');
    if (!opts.length) { play([last]); return; }
    opts.push('再見');
    ask(last, opts, (i) => { if (opts[i] === '送禮物') this.giftTo(id); });
  }
  giftTo(id: string) {
    const box = h('div', { class: 'grid' });
    for (const k of giftables(this.S)) {
      const icon = itemIcon(k);
      const el = h('div', { class: 'item' }, ...(icon ? [h('img', { src: ASSET_BASE + icon, alt: '' })] : []), itemName(k) + ' ×' + this.S.bag[k]);
      el.onclick = () => {
        closeSheet();
        const before = npc(this.S, id).aff, r = give(this.S, id, k);
        play([this.said(id, { t: r.line, mood: r.gain >= 8 ? 'laugh' : r.gain > 0 ? 'smile' : 'angry' })], () => this.gainToast(id, r.gain, before));
      };
      box.appendChild(el);
    }
    sheet('送什麼給' + castOf(id).name + '？', box, [{ text: '算了', cls: 'ghost' }]);
  }

  /* ---------- 店 ---------- */
  seedShop() {
    const owner = this.people().some((p) => p.id === 'seed');
    if (!owner) { toast('青禾種子鋪：老闆娘不在（早上到傍晚開門）'); return; }
    if (!npc(this.S, 'seed').met) { this.talkTo('seed'); return; }
    const S = this.S, body = h('div');
    const draw = () => {
      body.innerHTML = '';
      body.append(h('p', {}, '手上有 ' + moneyText(S.money) + '。'), h('b', {}, '買種子（這季種得活的）'));
      const g1 = h('div', { class: 'grid' });
      for (const c of seedStock(S)) {
        const el = h('div', { class: 'item' }, h('img', { src: ASSET_BASE + itemIcon(c), alt: '' }), CROPS[c].name + '種子', h('br'), h('small', {}, CROPS[c].seed + ' 文・' + CROPS[c].days + ' 天熟'));
        const b1 = h('button', {}, '買 1'), b5 = h('button', {}, '買 5');
        b1.onclick = () => { if (!buySeed(S, c, 1)) toast('錢不夠'); draw(); this.updateHud(); };
        b5.onclick = () => { if (!buySeed(S, c, 5)) toast('錢不夠'); draw(); this.updateHud(); };
        el.append(h('div', { class: 'row2' }, b1, b5)); g1.appendChild(el);
      }
      body.append(g1, h('b', {}, '賣東西'));
      const list = sellables(S);
      if (!list.length) body.append(h('p', {}, '背簍裡沒有能賣的。'));
      const g2 = h('div', { class: 'grid' });
      for (const k of list) {
        const icon = itemIcon(k);
        const el = h('div', { class: 'item' }, ...(icon ? [h('img', { src: ASSET_BASE + icon, alt: '' })] : []), itemName(k) + ' ×' + S.bag[k], h('br'), h('small', {}, sellPrice(k) + ' 文'));
        const b1 = h('button', {}, '賣 1'), ba = h('button', {}, '全賣');
        b1.onclick = () => { const got = sell(S, k, 1); toast('+' + got + ' 文'); draw(); this.updateHud(); };
        ba.onclick = () => { const got = sell(S, k, S.bag[k]); toast('+' + moneyText(got)); draw(); this.updateHud(); };
        el.append(h('div', { class: 'row2' }, b1, ba)); g2.appendChild(el);
      }
      body.append(g2);
    };
    draw();
    sheet('青禾種子鋪', body, [{ text: '和青禾聊天', onClick: () => { setTimeout(() => this.talkTo('seed'), 0); } }, { text: '離開', cls: 'ghost' }]);
  }
  mayorOffice() {
    const S = this.S, here = this.people().some((p) => p.id === 'mayor');
    if (!here) { toast('鎮長府：鎮長出門了（晚上十點前會在鎮上）'); return; }
    const body = h('div', {}, h('p', {}, S.debt > 0 ? '還欠鎮長安家錢 ' + moneyText(S.debt) + '。手上有 ' + moneyText(S.money) + '。' : '安家錢已經還清了。'));
    const btns = [];
    if (S.debt > 0) {
      btns.push({ text: '還 1 貫', onClick: () => { this.repay(1000); } });
      btns.push({ text: '能還多少還多少', onClick: () => { this.repay(S.debt); } });
    }
    btns.push({ text: '和鎮長說話', onClick: () => { setTimeout(() => this.talkTo('mayor'), 0); } });
    btns.push({ text: '離開', cls: 'ghost' });
    sheet('鎮長府', body, btns);
  }
  repay(n: number) {
    const p = payDebt(this.S, n);
    if (!p) { toast('手上的錢不夠'); return; }
    toast('還了 ' + moneyText(p)); this.updateHud();
    if (!this.S.story.ch1 && this.S.debt <= 7000) {
      this.S.story.ch1 = 1; this.save();
      setTimeout(() => play([
        { t: '三貫？……這麼快就還了這麼多。' },
        { t: '我還以為，妳只是暫時落腳，等世道好一點就走。' },
        { who: 'me', t: '我想留下來。這裡的人都很好。' },
        { t: '……嗯。那就留下吧，{名}。桃源鎮歡迎妳。', mood: 'smile' },
        { who: 'narr', t: '📜 序章完成：妳在桃源鎮落腳了。（第一章下一版開放）' }
      ].map((l) => this.said('mayor', l as Line))), 0);
    }
  }

  frame = (t: number) => {
    if (!this.running) return;
    const dt = Math.min(100, t - this.last); this.last = t;
    this.step(dt);
    const ctx = this.ctx, now = t / 1000;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#2d3a26'; ctx.fillRect(0, 0, this.vw, this.vh);
    drawWorld(ctx, this.S, this.M, this.view(), this.A, now, this.people());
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
    if (sheetOpen() || talking()) return;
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

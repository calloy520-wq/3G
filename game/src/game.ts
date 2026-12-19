import { gx } from './core/gender';
import { projectAt, projectDone, projectProps } from './core/spend';
import { heroOf, POSES } from './data/looks';
import { CROPS, type CropId } from './data/crops';
import { aiCan, aiChat } from './scenes/aichat';
import { GOODS } from './data/goods';
import { ANIMALS, BARN_KINDS, GATHER, KIND_BUILD, PEN_NAME, TOOL_TIER } from './data/nature';
import { DAY_END, WEATHER_TEXT, clockText, dateText, moneyText, seasonOf, weatherOf, yearOf } from './core/calendar';
import { actOn, canMax, canPlantNow, clearDebris, isRipe, maxEnergy, seedChoices, soakField, toolLv } from './core/farm';
import { nextDay } from './core/day';
import { animalSound, barnLv, coopLv, silkLv, hasFeed, fatDucks, feedHome, releaseDuck, takeDucks, touchAnimal, type PenId } from './core/animals';
import { castLine, legendGot, legendOmen, netR } from './core/craft';
import { addStat, takeUps } from './core/skills';
import { doGather, gatherLeft, hasSaltPan, lowTide, mineVein, pickFind, pickHerb, wildDay } from './core/wild';
import { saveSlot, exportText, type Slot } from './core/save';
import { cloudAfterSave, cloudPanel } from './scenes/cloud';
import type { DebrisKind, Dir, GameState, MapId } from './core/state';
import { spotOf, homeSpot, mgrLotOf, atMgrLot, type TalkWhere, answer, canGift, castOf, fill, give, giftables, giftTag, isOut, eventReady, npc, peopleHere, stageOf, talk, TALK } from './core/people';
import { CAST } from './data/cast';
import { chibi, portrait } from './data/art';
import { OPENING } from './data/talk/minor';
import { STAGE_NAME, type Line } from './data/talk/types';
import { buildFarm, fieldCells, greenLvOf, houseRect, isField, reservedLot, springRect, springWater } from './world/farmMap';
import { buildSnowman, snowPiles } from './core/seasons';
import { buildVillage } from './world/villageMap';
import { RIVAL_NAME, rivalPhase } from './data/drama';
import { buildBeach, buildHill, DRIFT_SIGN } from './world/wildMaps';
import { COOP_KINDS, buildBarn, buildCoop, buildGreenhouse, buildHouse, buildPen, moveFurn, potIndex } from './world/interiors';
const FURN_NAME: Record<string, string> = { B: '床', k: '灶台', C: '衣櫃', T: '桌子', J: '工作台' };
import { SOLID, type MapData } from './world/types';
import { findPath } from './world/path';
import { boardHits, drawSky, drawWorld, shootStar, TS, type Actor, type Person, type Scene, type View } from './render/draw';
import { ASSET_BASE, img } from './render/images';

/* 章節大圖：有小動畫就靜音循環播放（先顯示原圖當封面）；播不了（舊瀏覽器、離線沒快取到）就換回原圖 */
function cgMedia(still: string, video?: string): HTMLElement {
  if (!still) return h('span', {});
  const pic = () => h('img', { src: ASSET_BASE + still, alt: '' });
  if (!video) return pic();
  const v = h('video', { poster: ASSET_BASE + still, muted: '', loop: '', autoplay: '', playsinline: '', preload: 'auto' }) as HTMLVideoElement;
  v.muted = true;
  const fallback = () => { if (v.parentNode) v.replaceWith(pic()); };
  if (!v.canPlayType('video/webm')) return pic();
  v.addEventListener('error', fallback);
  v.src = ASSET_BASE + video;
  v.play()?.catch(() => { /* 自動播放被擋就停在封面原圖 */ });
  return v;
}
import { banner, closeSheet, h, sheet, sheetOpen, toast } from './ui/ui';
import { ask, play, setSnap, talking, type Said } from './ui/dialog';
import { snap } from './scenes/snap';
import { folk, folkAt, holdFolk, stepFolk, talkFolk } from './scenes/folk';
import { animalAt, animalSprites, holdAnimal, bugDef, bugNear, bugs, catchBug, heartAnimal, stepAnimals, stepBugs, stepWild, wildAt, holdWild, heartWild, wildSprites } from './scenes/critters';
import { touchWild } from './core/wildlife';
import { cancelFishing, fishLoop, fishing, justFished, startFishing, stepFishing, waterOfMap } from './scenes/fishing';
import * as P from './scenes/places';
import { signText, wildSign } from './scenes/wildsign';
import { guideSign } from './scenes/guidesign';
import { driftSign } from './scenes/drift';
import { driftReady } from './core/drift';
import { hutPanel } from './scenes/beachhut';
import { HUT, hutOpen, inHut } from './core/beachhut';
import { arriveGuide, guideDone, guideToday } from './core/guide';
import { legendFx } from './scenes/legendfx';
import { initAudio, musicKey, playMusic, setAudioPrefs, sfx, sfxForAct } from './audio';
import * as T from './scenes/town';
import { ledger } from './scenes/shophand';
import { mgrShop } from './core/business';
import { stockOpen } from './core/stock';
import * as OR from './scenes/orchard';
import * as GH from './scenes/greenhouse';
import { bloomAt, bloomRipe } from './core/flowers';
import { FLOWERS } from './data/flowers';
import { harvestTree, treeAt, treeTag, westHere } from './core/orchard';
import { orchardProp } from './render/orchardArt';
import { TREE_SPOTS, WEST_AT } from './data/orchard';
import { tailor } from './scenes/tailor';
import { DECOR } from './data/nature';
import { TECH_PROPS } from './data/recipes';
import { built, COLLECT_AT, SHIP_AT } from './core/idle';
import { LOTS, SHOP_TYPES, STALLS, STALL_LABEL } from './data/town';
import { AX, PLAZA, WOOD_BRIDGES, isLot } from './world/villageMap';
import { canPlaceKind, pickDecor, placeDecor, decorAt, decorHave } from './core/workshop';
import { stallOpen } from './core/town';
import { goldSealed, storyCheck, storyGoal, type StoryEv } from './core/story';
import { festMorning, festToday, newYearGreet } from './core/fest';
import { openFestival } from './scenes/fest';
import { dailyPick, dailyToday, isMarket, type DailyEv } from './core/daily';
import { makeWish, starMinute, WISHES } from './core/surprise';
import { canDelete, claimMail, deleteDoneMail, deleteMail, gift, unread } from './core/mail';
import { MINE_ENTRY, buildMine, canDescend, digDirt, enterFloor, lifts, mineRock, openChest } from './core/mine';
import { FEST_AT, FEST_PROP } from './data/fest';
import { away, handHelp, livePairs, makeUp, married, pairOn, walkers, workOf } from './core/bonds';
import { COUPLE_LINES, COUPLE_LINES_ANY, COUPLES, PAIR_IMG, SPA_COUPLE_LINES, SPA_LINES } from './data/bonds';
import { crewSprites, crewSpot, crewTime, resetCrew, stepCrew } from './scenes/crew';
import { bondPanel, familyPanel } from './scenes/bonds';
import { memoPanel } from './scenes/memo';
import { backGuard, helpPanel, pro, settings, settingsPanel, tipTick } from './scenes/extra';
import { dexScan, duoDone, duoToday, memoNote } from './core/memo';
import { canHand, handArrive, handIds, handSpot, handSprites, inHand, releaseAll, restoreHand, stepHand, toggleHand } from './scenes/hand';
import { bedPanel, handPanel, playSide, spaPanel, type SideHost } from './scenes/side';
import { coupleScene, debutDone, debutToday, inSpring, soakClock, soakOnce, soakTrickle, soakWith, spaCap, spaInvitable, spaVisitors, sideReadyOf, sideScan, type HandNow } from './core/side';
import { HAND_SPOTS, SIDE_Q } from './data/side';
import { slotOf } from './core/people';
import { markResume, newVersion, updateReady } from './update';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SPEED = 5.5;             /* 每秒走幾格 */
const MS_PER_MIN = 1500;       /* 現實 1.5 秒＝遊戲 1 分鐘（一天約 30 分鐘；12-19 她要時間跑慢點） */
const AUTOSAVE_MS = 60000;

/* 點了某格：走到那裡（on）或旁邊（adj），到了做 run */
type Goal = { x: number; y: number; mode: 'on' | 'adj' | 'near' | 'block'; run?: () => void };
/* 店家建築 → 顧店的人 */
const OWNER: Record<string, string> = { seed: 'seed', ranch: 'ranch', smith: 'smith', carpenter: 'carpenter', tavern: 'tavern', doctor: 'doctor', mayor: 'mayor' };

/* 家具常佔好幾格：走到整塊家具任何一格旁邊都算到了 */
function blockNear(M: MapData, x: number, y: number) {
  const t = M.tiles[y * M.w + x];
  return (a: number, b: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => M.tiles[(b + dy) * M.w + a + dx] === t && a + dx >= 0 && a + dx < M.w);
}

export class Game implements SideHost {
  S: GameState; maps: Record<string, MapData>; slot: Slot;
  get M(): MapData { return this.maps[this.S.map]; }
  A: Actor; route: [number, number][] = []; goal: Goal | null = null;
  cv = $<HTMLCanvasElement>('cv'); ctx = this.cv.getContext('2d')!;
  dpr = 1; vw = 0; vh = 0; raf = 0; last = 0; minAcc = 0; saveAcc = 0; running = false;
  onQuit: () => void;

  constructor(S: GameState, slot: Slot, onQuit: () => void) {
    setSnap((lines) => snap(this, lines));   /* 對話框的「📷 畫這一幕」 */
    this.S = S; this.slot = slot; this.onQuit = onQuit;
    this.maps = this.buildMaps();
    if (!this.maps[S.map]) S.map = 'farm';
    if (S.map === 'hill' && !this.walkable(S.x, S.y)) { S.x = 1; S.y = 12; }
    if (S.map === 'village' && this.maps.village.deco?.[S.y * this.maps.village.w + S.x] !== undefined) { S.x = AX; S.y = 21; }   /* 12-19 鎮上多了擺設：舊存檔剛好站在那格就移到南街路口 */
    if (S.map === 'beach' && !this.walkable(S.x, S.y)) { S.x = 1; S.y = 11; }   /* 12-18 海邊加了釣魚告示牌 */   /* 12-18 後山瀑布搬家：舊存檔站在現在的潭或岩壁上，移回入口 */
    this.A = { fx: S.x, fy: S.y, moving: false, act: '', actUntil: 0 };
  }
  buildMaps(): Record<string, MapData> {
    return { farm: buildFarm(this.S.houseLv, this.S.builds, this.S.spring || 0), village: buildVillage(), hill: buildHill(), beach: buildBeach(), house: buildHouse(this.S.houseLv, this.S.furn), coop: buildCoop(coopLv(this.S)), barn: buildBarn(barnLv(this.S)), silkroom: buildPen(silkLv(this.S)), greenhouse: buildGreenhouse(greenLvOf(this.S.builds)), mine: buildMine(this.S.mine?.floor || 1, this.S.mine?.day || this.S.day) };
  }
  rebuild() { this.maps = this.buildMaps(); }

  start() {
    this.running = true;
    initAudio(); setAudioPrefs(settings()); this.lastMoney = this.S.money;
    $('hud').hidden = false; $('bar').hidden = false;
    this.resize(); addEventListener('resize', this.resize);
    this.cv.addEventListener('pointerdown', this.onPointer);
    addEventListener('pointermove', this.onMove); addEventListener('pointerup', this.onUp); addEventListener('pointercancel', this.onCancel);
    addEventListener('keydown', this.onKey);
    document.addEventListener('visibilitychange', this.onHide);
    if (unread(this.S)) setTimeout(() => toast('📮 信箱有 ' + unread(this.S) + ' 封新信（選單 → 信箱）', 4000), 1500);
    $('b-seed').onclick = () => { if (this.S.map === 'house') this.startPlacing('__move'); else this.pickSeed(); };
    $('b-auto').onclick = () => { if (this.S.map === 'house' && !this.job) T.wardrobe(this); else this.doAuto(); };
    $('b-bag').onclick = () => P.bag(this);
    $('b-menu').onclick = () => this.showMenu();
    $('ledgerBtn').onclick = () => { if (!sheetOpen() && !talking()) this.openLedger(); };   /* 12-19 她：上方狀態列日期和時間中間的空白放家計簿 */
    $('pb-ok').onclick = () => this.confirmPlace();
    $('pb-end').onclick = () => this.endPlacing('不擺了');
    $('goal').onclick = () => { if (this.festPending() && !sheetOpen() && !talking()) { this.festHint(); return; } const ids = handIds(this.S); if (ids.length && !sheetOpen() && !talking()) handPanel(this, ids[0]); };
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    if (!this.S.story.opening) {
      this.S.story.opening = 1;
      setTimeout(() => this.playScene(OPENING, () => { this.S.tips.farm = 1; toast('點田裡的雜草、石頭就會清掉；點泥土一下做一步：翻土 → 播種 → 澆水', 5000); this.save(); if (this.S.tips.design) { delete this.S.tips.design; setTimeout(() => tailor(this), 400); } }), 300);
    } else if (!this.S.tips.farm && !pro()) { this.S.tips.farm = 1; setTimeout(() => toast('點田裡的雜草、石頭就會清掉；點泥土一下做一步：翻土 → 播種 → 澆水', 5000), 600); }
    npc(this.S, 'mayor').met = true;   /* 開場就見過鎮長了 */
    backGuard(() => this.save());
    (window as unknown as { __farm: Game }).__farm = this;
  }
  stop() {
    this.running = false; cancelAnimationFrame(this.raf); cancelFishing();
    removeEventListener('resize', this.resize); removeEventListener('keydown', this.onKey);
    this.cv.removeEventListener('pointerdown', this.onPointer);
    removeEventListener('pointermove', this.onMove); removeEventListener('pointerup', this.onUp); removeEventListener('pointercancel', this.onCancel); this.endDrag();
    document.removeEventListener('visibilitychange', this.onHide);
    $('hud').hidden = true; $('bar').hidden = true; $('placebar').hidden = true;
  }

  resize = () => {
    this.dpr = settings().lowq ? 1 : Math.min(2, devicePixelRatio || 1);
    this.vw = this.cv.clientWidth; this.vh = this.cv.clientHeight;
    this.cv.width = Math.round(this.vw * this.dpr); this.cv.height = Math.round(this.vh * this.dpr);
  };

  save(quiet = true): Promise<void> {
    return saveSlot(this.slot, this.S).then(() => { if (!quiet) { toast('存好了'); cloudAfterSave(this, true); } }).catch(() => toast('存檔失敗：手機空間可能不夠'));
  }
  /* 換地圖時無感更新（update.ts）：忙著就等下次換地圖 */
  busy() { return !this.running || sheetOpen() || talking() || fishing() || !!this.job || !!this.placing || this.route.length > 0; }
  checkUpdate() {
    newVersion().then((yes) => {
      if (!yes || this.busy()) return;
      saveSlot(this.slot, this.S).then(() => {
        if (this.busy()) return;
        markResume({ slot: this.slot, hand: handIds(this.S) });
        location.reload();
      }).catch(() => {});
    });
  }
  keepHand(ids: string[]) { restoreHand(this.S, ids, this.S.x, this.S.y); }
  onHide = () => { if (document.visibilityState === 'hidden') this.save(); };
  anim(act: string, ms = 360) { sfxForAct(act); this.A.act = act; this.A.actUntil = performance.now() + ms; }
  feedback(r: { msg?: string; banner?: string | null }) { if (r.msg) toast(r.msg); if (r.banner) banner(r.banner); this.updateHud(); }

  /* ---------- 走路與點擊 ---------- */
  debrisMap(): Record<number, DebrisKind> {
    if (this.S.map === 'farm') return this.S.debris;
    if (this.S.map === 'hill') return wildDay(this.S, this.M).deb;
    if (this.S.map === 'mine') return this.S.mine?.deb || {};
    return {};
  }
  walkable = (x: number, y: number) => {
    const M = this.M;
    if (x < 0 || y < 0 || x >= M.w || y >= M.h) return false;
    const t = M.tiles[y * M.w + x], d = this.debrisMap()[y * M.w + x];
    if (M.id === 'village' && (this.stallAt(x, y) || this.festAt(x, y) || this.westAt(x, y))) return false;
    if (M.id === 'village' && projectAt(this.S, x, y)) return false;
    if (M.id === 'beach' && inHut(x, y) && hutOpen(this.S)) return false;   /* 夏天的海邊小屋 */
    if (M.id === 'farm' && this.farmBox(x, y)) return false;
    if (M.id === 'farm' && t === 'A') return !!this.S.spring;   /* 溫泉挖好了就能走進去泡（她 12-17） */
    return !SOLID.has(t) && t !== 'D' && t !== 'o' && d !== 'stump' && d !== 'rock';   /* 小雜物踩得過去，樹樁大石要先清 */
  };
  /* 出口格（E 路口、O 門）：用拖曳／方向鍵走上去就直接換地圖；從出口格出發的那一步不算，免得一進門又被彈回去 */
  isExit(x: number, y: number) { const M = this.M, k = y * M.w + x, t = M.tiles[k]; return (t === 'E' || t === 'O') && !!M.warps[k]; }
  /* 出貨箱（一直都在）、收集箱（蓋了才有） */
  farmBox(x: number, y: number): 'ship' | 'collect' | '' {
    if (x === SHIP_AT.x && y === SHIP_AT.y) return 'ship';
    if (x === COLLECT_AT.x && y === COLLECT_AT.y && built(this.S, 'collector')) return 'collect';
    return '';
  }
  /* 地圖最上緣要露在狀態列下面再多 1.5 格，出口才不會被擋住、不會太邊緣 */
  topPad(): number {
    const g = document.getElementById('goal'), hd = document.getElementById('hud');
    const el = g && !g.hidden ? g : hd; const b = el ? el.getBoundingClientRect().bottom : 80;
    return Math.max(80, b + TS * 1.5);
  }
  view(): View {
    const ww = this.M.w * TS, wh = this.M.h * TS;
    const cx = Math.max(0, Math.min(ww - this.vw, this.A.fx * TS + TS / 2 - this.vw / 2));
    const top = this.topPad(), cy = Math.max(-top, Math.min(wh - this.vh + 70, this.A.fy * TS + TS / 2 - this.vh / 2));
    return { cx: ww < this.vw ? (ww - this.vw) / 2 : cx, cy: wh < this.vh - 150 ? (wh - this.vh) / 2 : cy, w: this.vw, h: this.vh };
  }
  /* 手指按下：放開時沒滑動＝點一下（走過去做事）；按住滑動＝像搖桿一樣朝那個方向一直走，放開就停 */
  press: { id: number; x: number; y: number; dx: number; dy: number; drag: boolean } | null = null;
  onPointer = (e: PointerEvent) => {
    if (sheetOpen() || talking()) return;
    if (fishing()) { if (fishing()!.phase !== 'reel') { cancelFishing(); this.recastAt = 0; toast('收竿了'); } return; }
    if (this.recastAt) { this.recastAt = 0; toast('不釣了'); return; }
    if (justFished()) return;
    if (this.job) this.stopJob('停下來了');
    this.press = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, drag: false };
  };
  onMove = (e: PointerEvent) => {
    if (!this.press && this.placing && e.pointerType === 'mouse' && e.target === this.cv && (this.M.id === 'house' || this.M.id === 'farm')) {
      const V = this.view(), x = Math.floor((e.clientX + V.cx) / TS), y = Math.floor((e.clientY + V.cy) / TS);
      if (x >= 0 && y >= 0 && x < this.M.w && y < this.M.h && (!this.ghost || this.ghost.x !== x || this.ghost.y !== y || this.ghost.m !== this.M.id)) this.ghost = { m: this.M.id, x, y };
    }
    const p = this.press; if (!p || p.id !== e.pointerId) return;
    p.dx = e.clientX - p.x; p.dy = e.clientY - p.y;
    if (!p.drag && Math.hypot(p.dx, p.dy) > 18) {
      p.drag = true; this.goal = null; this.route = this.route.slice(0, 1);   /* 走到眼前這一格就改照手指方向 */
      const st = $('stick'); st.style.left = p.x + 'px'; st.style.top = p.y + 'px'; st.hidden = false;
    }
    if (p.drag) { const r = Math.min(36, Math.hypot(p.dx, p.dy)), a = Math.atan2(p.dy, p.dx); ($('stick').firstElementChild as HTMLElement).style.transform = 'translate(' + Math.cos(a) * r + 'px,' + Math.sin(a) * r + 'px)'; }
  };
  onUp = (e: PointerEvent) => {
    const p = this.press; if (!p || p.id !== e.pointerId) return;
    this.endDrag();
    if (p.drag || sheetOpen() || talking() || fishing()) return;
    const V = this.view(), wx = p.x + V.cx, wy = p.y + V.cy, x = Math.floor(wx / TS), y = Math.floor(wy / TS);
    /* 點到四季飄飄牌子的字板（畫在牌子上方、蓋住小路）＝點牌子 */
    const bh = boardHits.find((b) => this.M.signs[b.k] === '@drift' && wx >= b.x0 && wx <= b.x1 && wy >= b.y0 && wy <= b.y1);
    if (bh) { this.tapTile(bh.k % this.M.w, Math.floor(bh.k / this.M.w)); return; }
    this.tapTile(x, y);
  };
  onCancel = (e: PointerEvent) => { if (this.press?.id === e.pointerId) this.endDrag(); };
  endDrag() { this.press = null; $('stick').hidden = true; }
  /* 滑動中：每走完一格，照手指方向挑下一格（主要方向走不過去就試另一個方向） */
  dragStep() {
    const p = this.press; if (!p?.drag || this.route.length) return;
    if (sheetOpen() || talking() || fishing()) { this.endDrag(); return; }
    /* 八方向：手指角度落在斜角 ±22.5° 內就斜走（兩邊都要能走，不切牆角），走不過去再退回直的 */
    const S = this.S, sx = Math.sign(p.dx), sy = Math.sign(p.dy), ax = Math.abs(p.dx), ay = Math.abs(p.dy);
    const diag = ax > 0 && ay > 0 && Math.min(ax, ay) / Math.max(ax, ay) > 0.414;
    const main: [number, number] = ax >= ay ? [sx, 0] : [0, sy], other: [number, number] = ax >= ay ? [0, sy] : [sx, 0];
    const tries: [number, number][] = diag ? [[sx, sy], main, other] : [main, ...(Math.min(ax, ay) / Math.max(ax, ay) > 0.25 ? [other] : [])];
    const ok = (ox: number, oy: number) => this.walkable(S.x + ox, S.y + oy) && (!ox || !oy || (this.walkable(S.x + ox, S.y) && this.walkable(S.x, S.y + oy)));
    for (const [ox, oy] of tries) { if (!ox && !oy) continue; if (ok(ox, oy)) { this.route = [[S.x + ox, S.y + oy]]; return; } }
    const [ox, oy] = tries[0]; this.face(S.x + ox, S.y + oy);
  };
  tapTile(x: number, y: number) {
    const M = this.M, S = this.S;
    if (x < 0 || y < 0 || x >= M.w || y >= M.h) return;
    const k = y * M.w + x, t = M.tiles[k];
    const adj = (run: () => void): Goal => ({ x, y, mode: 'BkNRTCUZM'.includes(t) && !M.outdoor ? 'block' : 'adj', run });
    if (this.placing) { if (M.id === 'house' || M.id === 'farm') { this.placeAt(x, y); return; } this.endPlacing(); }
    /* 1 動物 2 蟲 3 人 */
    const an = animalAt(S, M, x, y);
    if (an) { holdAnimal(an); return this.goTo({ x, y, mode: 'near', run: () => { heartAnimal(an, animalSound(an)); this.anim('crouch', 600); toast(touchAnimal(S, an)); this.updateHud(); } }); }
    const wl = M.outdoor ? wildAt(x, y) : undefined;   /* 12-19 野外小動物：走過去摸摸、餵 */
    if (wl) { holdWild(wl); return this.goTo({ x: Math.round(wl.x), y: Math.round(wl.y), mode: 'near', run: () => { const m = touchWild(S, wl.k); heartWild(wl, '♥'); this.anim('crouch', 600); toast(m, 4000); this.updateHud(); } }); }
    if (toolLv(S, 'net') && M.outdoor && bugNear(x + 0.5, y + 0.5, 0.9)) return this.goTo({ x, y, mode: 'near', run: () => this.swingNet(x, y) });
    const hw = (this.inPool() ? this.people().filter((p) => inHand(S, p.id)) : handSprites(S)).find((p) => Math.round(p.x) === x && (Math.round(p.y) === y || Math.round(p.y) === y + 1));
    if (hw) return handPanel(this, hw.id);
    const who = this.people().find((p) => Math.round(p.x) === x && (Math.round(p.y) === y || Math.round(p.y) === y + 1));
    if (who) return this.goTo({ x: Math.round(who.x), y: Math.round(who.y), mode: 'near', run: () => this.talkTo(who.id) });
    const fk = folkAt(M.id, x, y);   /* 路人街坊：走過去講一句 */
    if (fk) { holdFolk(fk); return this.goTo({ x: Math.round(fk.x), y: Math.round(fk.y), mode: 'near', run: () => talkFolk(S, M.id, fk, S.x) }); }
    if (M.id === 'village' && this.festAt(x, y)) return this.goTo(adj(() => festToday(this.S) ? openFestival(this) : T.marketPanel(this)));
    if (M.id === 'village' && this.westAt(x, y)) return this.goTo(adj(() => OR.westStall(this)));
    const pj = M.id === 'village' ? projectAt(S, x, y) : null;
    if (pj) return toast(pj.ic + ' ' + pj.name.replace(/^(重修|沿街掛|廣場打一口|蓋|辦|翻修|起造)/, '') + '：妳捐錢蓋的。' + pj.done);
    const st = M.id === 'village' ? this.stallAt(x, y) : null;
    if (st) return this.goTo(adj(() => T.stall(this, st.stall)));
    const tp = Object.values(TECH_PROPS).find((p, i) => p.map === M.id && S.tech.includes(Object.keys(TECH_PROPS)[i]) && x >= p.x && x < p.x + p.w && y === p.y);
    if (tp) return toast(tp.say);
    if (M.id === 'beach' && inHut(x, y) && hutOpen(S)) return this.goTo({ x: HUT.x + 1, y: HUT.y + 1, mode: 'on', run: () => { this.S.dir = 'up'; hutPanel(this); } });
    if ((M.id === 'house' || M.id === 'farm') && decorAt(S, M.id, x, y) && !this.walkable(x, y)) return toast(DECOR[decorAt(S, M.id, x, y)!.k].name);
    if (M.id === 'farm' && this.farmBox(x, y)) { const b = this.farmBox(x, y); return this.goTo(adj(() => (b === 'ship' ? P.shipPanel(this) : P.collectPanel(this)))); }
    if (M.id === 'farm' && inSpring(x, y, S.spring || 0)) return !S.spring || this.inPool() ? (S.spring ? spaPanel(this) : this.goTo(adj(() => spaPanel(this)))) : this.goTo({ x, y, mode: 'on' });
    if (M.id === 'mine' && S.mine) {
      if (k === S.mine.ladder && S.mine.open && !S.mine.deb[k]) return this.goTo({ x, y, mode: 'near', run: () => { const e = canDescend(S); if (e) { toast(e); return; } this.mineFloor(S.mine!.floor + 1); } });
      if (k === S.mine.chest && !S.mine.got) return this.goTo({ x, y, mode: 'near', run: () => { const m = openChest(S); if (m) sheet('寶箱', m); this.updateHud(); this.save(); } });
      if (S.mine.deb[k]) return this.goTo({ x, y, mode: 'near', run: () => { const r = mineRock(S, k); if (r.ok) { sfx('clink'); this.anim('hoe'); } toast(r.msg, r.msg.includes('🏺') ? 3500 : undefined); this.updateHud(); } });
      if (S.mine.dirt?.[k]) return this.goTo({ x, y, mode: 'near', run: () => { const r = digDirt(S, k); if (r.ok) this.anim('hoe'); toast(r.msg, r.fell || r.msg.includes('🏺') ? 3500 : 2200); this.updateHud(); } });
    }
    if (M.id === 'farm' && this.snowPileList().includes(k)) return this.goTo({ x, y, mode: 'near', run: () => { const m = buildSnowman(S, k); if (m) { toast(m, 3000); this.anim('crouch', 600); } this.updateHud(); this.save(); } });
    if (M.id === 'farm' && S.snowmen?.some((sm) => sm.k === k)) return toast('⛄ 妳堆的雪人，會站到冬天結束');
    /* 雜物、田 */
    if (this.debrisMap()[k]) return this.goTo({ x, y, mode: 'near', run: () => this.clearAt(x, y) });
    if (M.id === 'farm' && isField(x, y) && t === 's') return this.goTo({ x, y, mode: 'near', run: () => this.farmAt(x, y) });
    if ((M.id === 'beach' && S.beach?.day === S.day && S.beach.finds[k]) || (M.id === 'hill' && S.hill?.day === S.day && S.hill.finds?.[k])) return this.goTo({ x, y, mode: 'near', run: () => { const m = pickFind(S, this.M, k); if (m) { toast(m); this.anim('crouch', 450); } this.updateHud(); } });
    /* 建築、出口 */
    if (M.bldAt[k] || t === 'D') {
      const b = M.buildings.find((b) => b.id === M.bldAt[k]) || M.buildings.find((b) => b.front.x === x && b.front.y === y + 1); if (!b) return;
      return this.goTo({ x: b.front.x, y: b.front.y, mode: 'on', run: () => { this.S.dir = 'up'; this.openBuilding(b.id); } });
    }
    if (t === 'E' || t === 'O') return this.goTo({ x, y, mode: 'on', run: () => this.warp(this.M.warps[k]) });
    /* 東西 */
    if (t === 'n') return this.goTo(adj(() => (M.id === 'farm' && x === 23 && y === 5 ? this.pastureSign() : (M.signs[k] === '@drift' ? driftSign(this.S, () => this.updateHud()) : guideSign(this.S, M.signs[k] || '') ? 0 : signText(M.signs[k] || '') ? wildSign(this.S, signText(M.signs[k])!) : sheet('告示牌', M.signs[k] || '')))));
    if (t === 'w') return this.fishTo(x, y);
    if (t === 'L') return this.goTo(adj(() => this.fillCan()));
    if (t === 'Z' && M.spots?.[k]) return this.goTo(adj(() => { const r = doGather(S, this.M, k); if (r.tool) this.anim(r.tool); toast(r.msg); this.updateHud(); }));
    if (t === 'I') return this.goTo(adj(() => { const r = mineVein(S, this.M, k); if (r.ok) { sfx('clink'); this.anim('hoe'); } toast(r.msg); this.updateHud(); }));
    if (t === 'Y') return this.goTo(adj(() => { const r = pickHerb(S, this.M, k); this.anim('crouch', 450); toast(r.msg); this.updateHud(); }));
    if (t === 'P') return this.goTo(adj(() => this.pearTree()));
    if (t === 'v' && M.id === 'greenhouse') return this.goTo(adj(() => GH.potTap(this, potIndex(M, k), (a) => this.anim(a, 450))));
    if (t === 'X' && M.id === 'farm') return this.goTo(adj(() => OR.treeTap(this, k, (a) => this.anim(a, 450))));
    if (t === 'B') return this.goTo(adj(() => bedPanel(this)));
    if (t === 'k') return this.goTo(adj(() => P.kitchen(this)));
    if (t === 'V') return this.goTo(adj(() => toast('🌸 桃花樹：花瓣一直往下飄')));
    if (t === 'U') return P.plaque(this);   /* 牆上的匾額、窗戶：點了直接看，不用走過去 */
    if (t === 'N') return this.goTo(adj(() => P.nest(this)));
    if (t === 'R') return this.goTo(adj(() => { const hm = M.id as PenId; if (built(S, 'feeder')) { P.troughPanel(this, hm); return; } toast(feedHome(S, hm)); this.anim('water'); this.updateHud(); }));
    if (t === 'C') return this.goTo(adj(() => T.wardrobe(this)));
    if (t === 'J') return this.goTo(adj(() => this.workbench()));
    if (t === 'T') return this.goTo(adj(() => (M.id === 'house' ? this.openLedger() : toast('桌上有一壺熱茶'))));   /* 家裡的桌子當家計簿書桌 */
    if (t === 'M') return toast(M.id === 'house' ? '窗外是自家的田地' : M.id === 'greenhouse' ? '玻璃窗外是果園，溫室蓋著，果樹不當季也照常每天結' : '窗外是牧場');
    if (t === 'Z') return this.goTo(adj(() => toast('乾草堆：在飼料槽放草料就能餵動物')));
    if (this.walkable(x, y)) return this.goTo({ x, y, mode: 'on' });
  }
  goTo(g: Goal) {
    const near = (a: number, b: number) => Math.abs(a - g.x) + Math.abs(b - g.y) === 1;
    const ok = g.mode === 'on' ? (a: number, b: number) => a === g.x && b === g.y
      : g.mode === 'near' ? (a: number, b: number) => near(a, b) || (a === g.x && b === g.y)
      : g.mode === 'block' ? blockNear(this.M, g.x, g.y)
      : near;
    const p = findPath(this.M.w, this.M.h, this.walkable, this.S.x, this.S.y, ok);
    if (!p) { toast('走不過去'); return; }
    this.route = p; this.goal = g;
    if (!p.length) this.arrive();
  }
  /* 點水面：岸邊旁就走過去；點到遠處的水（海、大池子中間）就走到離那格夠近的岸邊，面向那裡把竿拋過去 */
  fishTo(x: number, y: number) {
    const M = this.M, S = this.S;
    const isW = (a: number, b: number) => a >= 0 && b >= 0 && a < M.w && b < M.h && M.tiles[b * M.w + a] === 'w';
    const nb: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (nb.some(([dx, dy]) => this.walkable(x + dx, y + dy))) return this.goTo({ x, y, mode: 'adj', run: () => this.waterAt(x, y) });
    /* 找離那格最近、走得到的岸邊（一樣近就挑離自己近的） */
    let best: { a: number; b: number; d: number; p: [number, number][] } | null = null;
    for (let b = 0; b < M.h; b++) for (let a = 0; a < M.w; a++) {
      if (!this.walkable(a, b) || !nb.some(([dx, dy]) => isW(a + dx, b + dy))) continue;
      const d = Math.abs(a - x) + Math.abs(b - y); if (best && d > best.d) continue;
      const p = findPath(M.w, M.h, this.walkable, S.x, S.y, (u, v) => u === a && v === b); if (!p) continue;
      if (!best || d < best.d || p.length < best.p.length) best = { a, b, d, p };
    }
    if (!best) { toast('走不到岸邊'); return; }
    /* 竿子拋得到的距離：3＋釣竿等級；太遠就落在那個方向拋得到的最遠處 */
    const R = 3 + Math.max(1, toolLv(S, 'rod')), sx = best.a, sy = best.b;
    let bx = x, by = y;
    if (best.d > R) { const k = R / best.d; bx = Math.round(sx + (x - sx) * k); by = Math.round(sy + (y - sy) * k); if (!isW(bx, by)) { bx = x; by = y; } }
    this.route = best.p; this.goal = { x: bx, y: by, mode: 'adj', run: () => this.waterAt(bx, by) };
    if (!best.p.length) this.arrive();
  }
  face(tx: number, ty: number) {
    const dx = tx - this.S.x, dy = ty - this.S.y;
    if (dx || dy) this.S.dir = (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')) as Dir;
  }
  arrive() {
    const g = this.goal; this.goal = null; if (!g) return;
    this.face(g.x, g.y);
    g.run?.();
  }
  farmAt(x: number, y: number) {
    this.saveSoon();
    const r = actOn(this.S, x, y);
    if (r.tool === 'hoe' || r.tool === 'pick' || r.tool === 'axe') this.anim('hoe', 320);
    if (r.tool === 'can') this.anim('water', 380);
    if (r.ok && r.tool === 'hand' && /收成|豐收|極品/.test(r.msg || '')) sfx('harvest');
    if (r.ok && (r.tool === 'hand' || r.tool === 'seed')) this.anim('crouch', 450);
    if (r.ok && r.tool === 'seed' && !this.S.tips.plant && !pro()) { this.S.tips.plant = 1; toast('種好了！每天澆水，熟了再點一下就收成', 4000); }
    this.feedback(r);
    if (r.ok) { const n = this.helpHand(x, y); if (n && !r.msg) toast(n); }
  }
  /* 牽著手的人順手幫旁邊一格（回傳要顯示的話） */
  helpHand(x: number, y: number): string {
    const done = handHelp(this.S, handIds(this.S), x, y); if (!done.length) return '';
    if (this.job) this.job.helped = (this.job.helped || 0) + done.length;
    const verb = { harvest: '收了', water: '澆了', clear: '清了' };
    return done.map((d) => (CAST.find((c) => c.id === d.id)?.name || '') + '順手' + verb[d.t.kind] + '旁邊那格').join('，');
  }
  clearAt(x: number, y: number) {
    const k = y * this.M.w + x, r = clearDebris(this.S, this.debrisMap(), k, this.S.map === 'hill');
    if (r.ok) this.anim('hoe', 320);
    this.feedback(r);
  }
  fillCan() { this.S.water = canMax(this.S); toast('水壺裝滿了（' + this.S.water + '）'); this.updateHud(); }
  /* 連續釣魚：上一竿在哪、什麼時候再拋（0＝不再拋） */
  lastCast: { map: string; x: number; y: number; px: number; py: number } | null = null; recastAt = 0;
  waterAt(x: number, y: number, again = false) {
    if (toolLv(this.S, 'rod')) {
      if (!castLine(this.S)) { this.recastAt = 0; toast(again ? '累壞了，不釣了。回家睡一覺吧' : '累壞了，回家睡一覺吧'); return; }
      this.lastCast = { map: this.S.map, x, y, px: this.S.x, py: this.S.y };
      startFishing(this.S, x, y, waterOfMap(this.S.map), again); this.updateHud(); return;
    }
    /* 她 12-17：水只有水井能裝；河、池塘是釣魚的地方 */
    toast('這裡可以釣魚（要有釣竿）。澆水壺請到水井裝水');
  }
  /* 12-18 青龍（她要的）：龍載著主角在後山上空繞一大圈再回到原地，之後才是登場特效。期間時間不走、不能操作 */
  fly: { t0: number; dur: number; x0: number; y0: number; cx: number; cy: number; r: number; a0: number; el: HTMLElement; done: () => void } | null = null;
  dragonRide(done: () => void) {
    const S = this.S, M = this.M, cx = M.w / 2, cy = M.h / 2 + 1;
    const r = Math.max(6, Math.hypot(S.x - cx, S.y - cy)), a0 = Math.atan2(S.y - cy, S.x - cx);
    const el = document.createElement('div'); el.id = 'ride'; el.textContent = '🐉'; document.body.append(el);
    cancelFishing(); this.route = []; this.goal = null;
    this.fly = { t0: performance.now(), dur: 5200, x0: S.x, y0: S.y, cx, cy, r, a0, el, done };
  }
  flyStep() {
    const F = this.fly!, A = this.A, t = Math.min(1, (performance.now() - F.t0) / F.dur);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, a = F.a0 + e * Math.PI * 2, lift = Math.sin(Math.PI * t) * 2.2;
    const blend = Math.min(1, Math.min(t, 1 - t) * 8);   /* 起飛、降落時從原地慢慢接上圓圈 */
    const px = F.cx + Math.cos(a) * F.r, py = F.cy + Math.sin(a) * F.r;
    const ox = A.fx; A.fx = F.x0 + (px - F.x0) * blend; A.fy = F.y0 + (py - F.y0) * blend - lift; A.moving = true;
    A.pose = '';   /* 12-19 她：飛的時候還拿著竿子在釣魚很好笑 → 用正常走路的樣子（她說走路節奏好） */
    const V = this.view(), sx = A.fx * TS + TS / 2 - V.cx, sy = A.fy * TS + TS - V.cy;
    F.el.style.left = sx + 'px'; F.el.style.top = sy + 'px'; F.el.style.transform = 'translate(-50%,-35%) scaleX(' + (A.fx < ox ? 1 : -1) + ')';
    if (t >= 1) { F.el.remove(); A.fx = F.x0; A.fy = F.y0; A.moving = false; A.pose = ''; this.fly = null; F.done(); }
  }
  /* 12-18 鯨王：把人沿著海灘拖著跑一段（橫向找最遠走得到的格子，最多 9 格）
     12-19 她：農場的傳說（金鯉王、玄龜）也要「小小拉動玩家」→ 同一招，最多 3 格、用平常走路的速度，拖完才出登場特效 */
  towUntil = 0; towFast = 3;
  tow(max = 9, fast = 3) {
    const S = this.S, dir = S.x < this.M.w / 2 ? 1 : -1, path: [number, number][] = [];
    for (let i = 1; i <= max && this.walkable(S.x + dir * i, S.y); i++) path.push([S.x + dir * i, S.y]);
    if (!path.length) return;
    this.route = path; this.goal = null; this.towFast = fast; this.towUntil = performance.now() + 2500;
  }
  swingNet(x: number, y: number) {
    if (this.S.energy < 1) { toast('累壞了，回家睡一覺吧'); return; }
    this.S.energy--; this.anim('net', 300);
    const b = bugNear(x + 0.5, y + 0.5, netR(this.S));
    const d = b ? bugDef(b.k) : undefined, nl = Math.max(1, toolLv(this.S, 'net'));
    if (b && d?.net && nl < d.net) toast('網子太小，罩不住牠！要把捕蟲網升到' + TOOL_TIER[d.net] + '級');
    else if (b && catchBug(b, nl)) {
      const k = d?.legend ? d.legend.drop : b.k; sfx('catch');
      this.S.bag[k] = (this.S.bag[k] || 0) + 1; addStat(this.S, 'bugs'); this.A.show = { k, t0: performance.now() + 250, until: performance.now() + 1900 };
      if (d?.legend) { legendGot(this.S, b.k); const L = d.legend; legendFx(b.k, L.name, k, L.got, () => toast('得到' + GOODS[k].name + '（' + GOODS[k].sell + ' 文），放進背簍了', 3500)); }
      else if (GOODS[k].sell >= 300) banner('✨ 抓到' + GOODS[k].name + '了！（' + GOODS[k].sell + ' 文）');
      else toast('抓到' + GOODS[k].name + '！');
    }
    else toast(b ? (d?.legend ? '差一點！' + d.legend.name + '一閃就溜了……' : '差一點！飛走了') : '網子揮空了');
    this.updateHud();
  }
  pearTree() {
    const S = this.S;
    if (seasonOf(S.day) === 2 && S.story.pearDay !== S.day) { S.story.pearDay = S.day; const n = 2 + Math.floor(Math.random() * 3); S.bag.pear = (S.bag.pear || 0) + n; toast('🍐 搖下了 ' + n + ' 顆梨子'); this.updateHud(); return; }
    toast(seasonOf(S.day) === 2 ? '今天的梨子搖過了，明天再來' : '🌸 老梨樹：秋天會結梨子');
  }
  pastureSign() {
    const S = this.S, day = S.minutes >= 420 && S.minutes < 1080, inNow = S.animalsIn === S.day;
    const btns = [];
    if (S.animals.length && day) btns.push(inNow ? { text: '🌤 放大家出去', cls: 'main', onClick: () => { S.animalsIn = 0; toast('動物們跑出來曬太陽了'); } } : { text: '🔔 叫大家回家', cls: 'main', onClick: () => { S.animalsIn = S.day; toast('動物們回屋裡了（明天照常出門）'); } });
    if ((S.bag.duck_fat || 0) > 0) btns.push({ text: '🦆 把胖鴨放進雞舍養（背簍 ' + S.bag.duck_fat + ' 隻）', onClick: () => { toast(releaseDuck(S), 3500); this.updateHud(); this.save(); } });
    if (fatDucks(S).length) btns.push({ text: '🎒 把胖鴨收回背簍（放養 ' + fatDucks(S).length + ' 隻）', onClick: () => { toast(takeDucks(S), 3500); this.updateHud(); this.save(); } });
    btns.push({ text: '關閉', cls: 'ghost' });
    sheet('🐔 牧場', '動物 ' + S.animals.length + ' 隻。白天 7～18 點在牧場散步，晚上回屋裡。\n現在：' + (!S.animals.length ? '還沒有動物' : !day ? '天黑了，大家都在屋裡睡覺' : inNow ? '今天叫回家了，都待在屋裡' : '都在牧場散步') + '\n\n🐝 蜂箱：牧歌商行買，或合成書自己做。選單「布置」擺在農場草地上就釀蜜（冬天休息），擺幾箱都行；擺在果樹 4 格內，果樹不當季也每天結。', btns);
  }
  warp(w?: { to: string; x: number; y: number; name: string }) {
    if (w?.to === 'mine' && !w.x) { this.mineGate(); return; }
    if (!w || !this.maps[w.to]) { toast((w?.name || '那邊') + '：下一版開放'); return; }
    cancelFishing();
    const T = this.maps[w.to], at = w.x || w.y ? { x: w.x, y: w.y } : T.entry || { x: 1, y: 1 };
    this.strollCache = {};
    this.S.map = w.to as MapId; this.S.x = at.x; this.S.y = at.y;
    this.A.fx = at.x; this.A.fy = at.y; this.route = []; this.goal = null; handArrive(at.x, at.y);
    toast(T.name);
    this.checkUpdate();
    if (w.to === 'hill' || w.to === 'beach') this.firstVisit(w.to);
    if (w.to === 'village') {
      const e = storyCheck(this.S, 'village');
      if (e) setTimeout(() => this.runStory(e), 200);
      else { const d = this.S.minutes < 21 * 60 ? duoToday(this.S) : null; if (d) { duoDone(this.S, d); memoNote(this.S, '看到' + d.ids.map((x) => castOf(x).name).join('和') + '「' + d.title + '」'); setTimeout(() => this.playScene([{ title: '小劇情　' + d.title, t: '（' + d.ids.map((x) => castOf(x).name).join('、') + '）' }, ...d.lines.map(([who, t]) => ({ who, t }))], () => this.save()), 300); } }
    }
  }
  /* 第一次到後山、海邊、礦坑：有人出來講兩句這裡能做什麼（core/guide.ts 的 ARRIVE） */
  firstVisit(map: string, fresh = true) {
    let L = arriveGuide(this.S, map, fresh); if (L && pro()) L = L.filter(([w]) => w === 'me');   /* 老手模式：介紹收起來，只留主角自己的念頭（例：海邊想到曬鹽） */
    if (!L?.length) return;
    setTimeout(() => this.playScene(L.map(([who, t]) => ({ who, t })), () => this.save()), 250);
  }
  openBuilding(id: string) {
    if (id === 'home' || id === 'coop' || id === 'barn' || id === 'silkroom') { const M = this.M, k = Object.keys(M.warps).map(Number).find((k) => M.warps[k].to === (id === 'home' ? 'house' : id)); this.warp(k !== undefined ? M.warps[k] : undefined); return; }
    const owner = OWNER[id];
    /* 鎮長府有衙役顧著（12-19 玩家回報找不到人）：鎮長出門、成親回家、去田裡幫忙時，6～24 點照樣能交委託 */
    if (owner && !this.here(owner) && !(id === 'mayor' && slotOf(this.S.minutes) && npc(this.S, owner).met)) { const b = this.M.buildings.find((b) => b.id === id); toast((b?.label || '') + '：' + (castOf(owner).debut <= this.S.day ? '老闆不在，晚點再來' : '還沒開門')); return; }
    if (owner && !npc(this.S, owner).met) { this.talkTo(owner); return; }
    if (id === 'gold') {   /* 12-19 黃金樓：錢金鈴的錢莊（跑商＋股票）；第五章查封到重新開張之間關著 */
      if (goldSealed(this.S)) return toast('黃金樓：大門貼著官府的封條' + (this.S.story.qianFell ? '，過幾天才會有消息' : '。聽說錢家兩人去了醉月酒館'));
      if (!npc(this.S, 'qianmom').met) return toast('黃金樓：伙計說錢夫人出門巡鋪子了，先在街上認識她吧');
      return T.loanPanel(this);
    }
    if (id === 'cellar') return OR.cellarPanel(this);
    if (id === 'greenhouse') { this.warp({ to: 'greenhouse', x: 0, y: 0, name: '溫室' }); return; }   /* 12-19 她：溫室能進去種花（果樹四季照常結的效果不變） */
    if (id === 'seed') return P.seedShop(this);
    if (id === 'ranch') return P.ranchShop(this);
    if (id === 'smith') return P.smithShop(this);
    if (id === 'carpenter') return P.carpenterShop(this);
    if (id === 'tavern') { const e = storyCheck(this.S, 'npc:tavern'); if (e) return this.runStory(e, () => T.tavern(this)); return T.tavern(this); }
    if (id === 'mayor') return P.mayorOffice(this);
    if (id === 'doctor') return T.clinicShop(this);
    if (id === 'casino') return T.casino(this);
    if (id === 'black') return T.blackStreet(this);
    if (id === 'courtesan') return T.courtesan(this);
    if (isLot(id)) return T.lot(this, id);
    if (owner) return this.talkTo(owner);
    const b = this.M.buildings.find((b) => b.id === id);
    toast((b?.label || '') + '：下一版開放');
  }
  /* 某人現在在哪（試玩 12-15：找不到人只能亂逛）：照實際會畫出來的位置推 */
  whereNow(id: string): string {
    const S = this.S, slot = slotOf(S.minutes);
    if (inHand(S, id)) return '跟妳牽著手';
    if (!isOut(S, id)) return '還沒出現在鎮上';
    if (!slot) return '回家睡了';
    if (spaVisitors(S).includes(id) || (this.inPool() && (this.spaWith.includes(id) || inHand(S, id)))) return '在妳家溫泉泡湯';
    if (slot === 'evening' && married(S, id)) return '在家裡';
    if (away(S, id)) return ({ fish: '在海邊釣魚', bug: '在後山抓蟲', wood: '在後山樹林砍柴', stone: '在後山石壁採石' } as Record<string, string>)[workOf(S, id)] + '（傍晚 5 點回來）';
    if ((slot === 'morning' || slot === 'day') && walkers(S).includes(id) && S.minutes >= 6 * 60 && S.minutes < 17 * 60) return '在農場幫忙';
    const lot = atMgrLot(S, id, slot); if (lot) return '在妳的「' + LOTS[lot].name + '」顧店（傍晚 5 點收工）';
    const sp = spotOf(S, id, slot), mlot = mgrLotOf(S, id), also = mlot && slot !== 'evening' ? '（也替妳管著「' + LOTS[mlot].name + '」）' : '';
    if (!sp) return '不在外面';
    const M = this.maps[sp.map]; if (!M) return '';
    if (sp.map === 'beach' && slot === 'day') return '在海邊玩水（傍晚 5 點回鎮上）';
    if (sp.map !== 'village') return M.name;
    if (sp.x >= PLAZA.x0 && sp.x <= PLAZA.x1 && sp.y >= PLAZA.y0 && sp.y <= PLAZA.y1) return '桃源鎮・廣場';
    let best = '', bd = 1e9;
    for (const b of M.buildings) { const d = Math.hypot(b.front.x - sp.x, b.front.y - sp.y); if (d < bd) { bd = d; best = b.label; } }
    return '桃源鎮・' + (bd <= 4 ? best + '一帶' : '街上') + also;
  }
  /* 傳送到鎮上某間店門口（任務簿「傳送到鎮長府門口」） */
  goBuilding(id: string) {
    const b = this.maps.village?.buildings.find((x) => x.id === id); if (!b) return;
    if (this.S.map === 'village') this.jumpTo('village', b.front.x, b.front.y); else this.warp({ to: 'village', x: b.front.x, y: b.front.y, name: '桃源鎮' });
  }
  /* 傳送到某人身邊（12-18 她要，放在關係面板和「家人與同伴」）：照畫面上真的會畫出來的位置找人，站到旁邊空格 */
  probing = false;
  findPerson(id: string): { map: MapId; x: number; y: number } | null {
    const S = this.S, cur = S.map;
    if (inHand(S, id) || !isOut(S, id) || !slotOf(S.minutes)) return null;
    if (walkers(S).includes(id) && crewTime(S)) { const c = crewSpot(S, id); return { map: 'farm', x: Math.round(c.x), y: Math.round(c.y) }; }
    const order = [cur, ...(Object.keys(this.maps) as MapId[]).filter((m) => m !== cur && m !== 'mine')];
    try {
      for (const m of order) {
        S.map = m; this.probing = m !== cur;
        const p = this.peopleAll().find((p) => p.id === id);
        if (p) return { map: m, x: Math.round(p.x), y: Math.round(p.y) };
      }
    } finally { S.map = cur; this.probing = false; }
    return null;
  }
  goToPerson(id: string) {
    const S = this.S, name = castOf(id).name;
    if (inHand(S, id)) return toast(name + '就牽著妳的手呀');
    const at = this.findPerson(id);
    if (!at) return toast(name + '：' + this.whereNow(id) + '，現在過不去');
    const cur = S.map; let spot: { x: number; y: number } | null = null;
    S.map = at.map; this.probing = at.map !== cur;
    try {
      const busy = new Set(this.peopleAll().map((p) => Math.round(p.x) + ',' + Math.round(p.y)));
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1], [0, 2], [-2, 0], [2, 0], [0, -2]]) {
        const x = at.x + dx, y = at.y + dy;
        if (this.walkable(x, y) && !busy.has(x + ',' + y) && !this.M.warps[y * this.M.w + x]) { spot = { x, y }; break; }
      }
    } finally { S.map = cur; this.probing = false; }
    if (!spot) return toast(name + '身邊擠不進去，晚點再試');
    this.stopJob('');
    if (at.map === cur) { this.jumpTo(cur, spot.x, spot.y); toast('來到' + name + '身邊'); }
    else this.warp({ to: at.map, x: spot.x, y: spot.y, name: this.maps[at.map].name });
    S.dir = spot.y > at.y ? 'up' : spot.y < at.y ? 'down' : spot.x > at.x ? 'left' : 'right';
    this.save();
  }
  here(id: string) { return this.peopleAll().some((p) => p.id === id); }
  met(id: string) { return npc(this.S, id).met; }
  sleep(passedOut: boolean) {
    this.stopJob(''); this.route = []; this.goal = null; cancelFishing(); resetCrew(); releaseAll();
    const r = nextDay(this.S, passedOut);
    if (r.houseChanged) this.rebuild();
    this.A.fx = this.S.x; this.A.fy = this.S.y;
    this.save().then(() => cloudAfterSave(this, false));   /* 雲端存檔：睡覺換天自動上傳（scenes/cloud.ts） */
    const w = weatherOf(this.S.day);
    const news = CAST.filter((c) => c.debut > 0 && c.debut === this.S.day && c.id !== 'mayor').map((c) => '聽說' + c.name + '（' + c.role.split('，')[0] + '）今天會出現在鎮上或田邊。');
    const fresh = sideScan(this.S).map((k) => '🌸 ' + castOf(k.split('_')[0]).name + '有個小心願：' + SIDE_Q[k].ask + '（任務簿）');
    const lines = r.lines.concat(news, festMorning(this.S), fresh);
    const omens = legendOmen(this.S), mbody = h('div', { class: 'pr', style: 'white-space:pre-line' });   /* 傳說預兆用金框（12-18） */
    if (!lines.length) mbody.append('新的一天開始了。');
    for (const l of lines) mbody.append(omens.includes(l) ? h('div', { class: 'omen' }, '🌟 ' + l) : h('div', {}, l));
    mbody.append(h('div', {}, '\n（已自動存檔）'));
    newVersion(true);   /* 早上這張看完時若有新版就換（update.ts） */
    sheet(dateText(this.S.day) + '・' + WEATHER_TEXT[w], mbody, [{ text: '好' }], () => {
      if (updateReady()) { saveSlot(this.slot, this.S).then(() => { markResume({ slot: this.slot, hand: [], morning: true }); location.reload(); }).catch(() => this.morning()); return; }
      this.morning();
    });
    this.updateHud();
  }
  /* 早上那張看完：角色上門、引導、劇情、節慶、日常小事 */
  morning() {
    const e = storyCheck(this.S, 'morning');
    const d = debutToday(this.S);
    if (d) { memoNote(this.S, d.ids.map((x) => castOf(x).name).join('、') + '來找我'); const g = debutDone(this.S, d); setTimeout(() => this.playScene(d.lines.map(([who, t]) => ({ who, t })), () => { this.save(); this.updateHud(); if (g) banner('🎁 ' + g); if (e) setTimeout(() => this.runStory(e), 0); }), 0); return; }
    const gd = pro() ? null : guideToday(this.S);   /* 老手模式不上門； 新功能引導：相關角色上門講兩句（core/guide.ts） */
    if (gd) { guideDone(this.S, gd.g.key); setTimeout(() => this.playScene(gd.g.lines(gd.who, this.S).map(([who, t]) => ({ who, t })), () => { this.save(); if (e) setTimeout(() => this.runStory(e), 0); else if (this.festPending()) setTimeout(() => this.festHint(), 0); }), 0); return; }
    if (e) setTimeout(() => this.runStory(e), 0);
    else if (this.festPending()) setTimeout(() => this.festHint(), 0);
    else { const dv = dailyToday(this.S); if (dv) setTimeout(() => this.runDaily(dv), 0); }
  }

  onKey = (e: KeyboardEvent) => {
    if (sheetOpen()) { if (e.key === 'Escape') closeSheet(); return; }
    if (talking()) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); (document.getElementById('talk') as HTMLElement).click(); } return; }
    const d: Record<string, [number, number, Dir]> = { ArrowUp: [0, -1, 'up'], ArrowDown: [0, 1, 'down'], ArrowLeft: [-1, 0, 'left'], ArrowRight: [1, 0, 'right'], w: [0, -1, 'up'], s: [0, 1, 'down'], a: [-1, 0, 'left'], d: [1, 0, 'right'] };
    const m = d[e.key];
    if (m) {
      e.preventDefault(); if (this.route.length || fishing()) return;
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
  /* 選種子：分「本季能種」「不是這季」（她 12-17：預設本季、要分類）；不是這季的變灰、不能選，寫哪季能種 */
  pickSeed() {
    const S = this.S, list = seedChoices(S);
    if (!list.length) { toast('背簍裡沒有種子'); return; }
    const now = list.filter((c) => canPlantNow(S, c)), later = list.filter((c) => !now.includes(c));
    const cell = (c: CropId, ok: boolean) => {
      const el = h('div', { class: 'item' + (c === S.seed && ok ? ' on' : '') + (ok ? '' : ' dim') }, P.icon(c), CROPS[c].name + ' ×' + S.bag['seed_' + c], h('br'),
        h('small', {}, ok ? CROPS[c].days + ' 天熟' : (CROPS[c].seasons as number[]).map((x) => '春夏秋冬'[x]).join('、') + '天才能種'), h('br'), h('small', {}, '收成有 ' + (S.bag[c] || 0)));
      if (ok) el.onclick = () => { S.seed = c as CropId; closeSheet(); this.updateHud(); };
      return el;
    };
    const body = h('div', {}, h('h3', {}, '🌱 這季能種'), now.length ? h('div', { class: 'grid' }, ...now.map((c) => cell(c, true))) : h('p', { class: 'pr' }, '背簍裡沒有這季能種的種子，去青禾種子鋪買。'));
    if (later.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '❄ 不是這季的（先收著，' + later.length + ' 種）'), h('div', { class: 'grid' }, ...later.map((c) => cell(c, false)))));
    sheet('🌱 選種子', body, [{ text: '關閉', cls: 'ghost' }]);
  }
  /* 一鍵農事：小人自己一格一格走過去收成、播種、澆水（她 12-15：不要瞬間完成；12-17：翻好的空田也播種）；再按一次或點地圖就停 */
  job: { done: number; harvested: number; sown: number; watered: number; refills: number; helped?: number } | null = null;
  /* 一鍵播種只用選好的那包種子（她 12-17：種完就停，不自己換別種） */
  autoSeed(): CropId | null {
    const S = this.S;
    return (S.bag['seed_' + S.seed] || 0) > 0 && canPlantNow(S, S.seed) ? S.seed : null;
  }
  autoTodo(): [number, number][] {
    const out: [number, number][] = [], S = this.S;
    if (S.map !== 'farm') return out;
    const seed = this.autoSeed();
    for (const [x, y] of fieldCells(!!S.builds.field2)) {
      const k = y * this.M.w + x, p = S.plots[k];
      if (S.debris[k]) continue;
      if (p?.crop && (isRipe(p) || (!p.wet && S.water > 0))) out.push([x, y]);
      else if (p && p.till && !p.crop && seed && isField(x, y)) out.push([x, y]);   /* 她 12-17：翻好的空田也幫忙播種（沒翻的不動） */
    }
    if (S.builds.orchard) for (const [x, y] of TREE_SPOTS) if (treeAt(S, y * this.M.w + x)?.fruit) out.push([x, y]);   /* 12-18 果園掛著果子的樹也順便收 */
    return out;
  }
  /* 水壺空了、但還有作物沒澆：一鍵農事會自己走去井邊裝水再回來（一次工作最多跑 8 趟） */
  needRefill(): boolean {
    const S = this.S; if (S.map !== 'farm' || S.water > 0 || (this.job && this.job.refills >= 8)) return false;
    for (const [x, y] of fieldCells(!!S.builds.field2)) { const k = y * this.M.w + x, p = S.plots[k]; if (p?.crop && !p.wet && !S.debris[k]) return true; }
    return false;
  }
  doAuto() {
    if (this.job) { this.stopJob('停下來了'); return; }
    if (this.S.map !== 'farm') { toast('回到自家農場才能一鍵農事'); return; }
    if (!this.autoTodo().length && !this.needRefill()) { toast('沒有要收成、播種、澆水、摘果子的了（清雜物、翻土要自己點田；播種只種翻好的田）'); return; }
    this.job = { done: 0, harvested: 0, sown: 0, watered: 0, refills: 0 };
    $('b-auto').textContent = '⏹ 停下';
    this.nextJob();
  }
  stopJob(why: string) {
    const j = this.job; if (!j) return;
    this.job = null; $('b-auto').textContent = '一鍵農事';
    const parts = [];
    if (j.harvested) parts.push('收成 ' + j.harvested + ' 株');
    if (j.sown) parts.push('種了 ' + j.sown + ' 格');
    if (j.watered) parts.push('澆了 ' + j.watered + ' 格');
    if (j.helped) parts.push('牽著手的人幫了 ' + j.helped + ' 格');
    const msg = (parts.length ? parts.join('、') + '。' : '') + why; if (msg) toast(msg);
  }
  nextJob() {
    if (!this.job) return;
    if (this.S.map !== 'farm') { this.stopJob('離開農場了'); return; }
    if (++this.job.done > 400) { this.stopJob(''); return; }
    if (this.needRefill()) {
      const i = this.M.tiles.indexOf('L'); if (i < 0) { this.stopJob('水壺空了'); return; }
      this.job.refills++;
      this.goTo({ x: i % this.M.w, y: Math.floor(i / this.M.w), mode: 'adj', run: () => { if (!this.job) return; this.fillCan(); setTimeout(() => this.nextJob(), 150); } });
      return;
    }
    const todo = this.autoTodo();
    if (!todo.length) { this.stopJob(this.S.water <= 0 ? '水壺空了，去井邊裝水' : '田裡都弄好了'); return; }
    const sx = this.S.x, sy = this.S.y;
    todo.sort((a, b) => Math.abs(a[0] - sx) + Math.abs(a[1] - sy) - Math.abs(b[0] - sx) - Math.abs(b[1] - sy));
    const [x, y] = todo[0];
    this.goTo({ x, y, mode: 'near', run: () => {
      if (!this.job) return;
      const k = y * this.M.w + x;
      if (treeAt(this.S, k)) { const n = harvestTree(this.S, k); this.job.harvested += n ? 1 : 0; this.anim('crouch', 300); this.updateHud(); setTimeout(() => this.nextJob(), 150); return; }
      const p = this.S.plots[k], ripe = isRipe(p), empty = !p.crop;
      if (empty && !this.autoSeed()) { setTimeout(() => this.nextJob(), 0); return; }
      const w0 = this.S.water, r = actOn(this.S, x, y);
      if (!r.ok) { this.stopJob(r.msg || '做不下去了'); this.updateHud(); return; }
      if (ripe) this.job.harvested++; else if (empty) this.job.sown++; else { this.job.watered += Math.max(1, w0 - this.S.water); this.anim('water', 300); }   /* 升級水壺一次澆好幾格，照實際用掉的水算 */
      this.helpHand(x, y);
      if (r.banner) banner(r.banner);
      this.updateHud();
      setTimeout(() => this.nextJob(), 150);
    } });
  }
  bankOk() { return !!(this.S.loan || this.S.venture || npc(this.S, 'qianmom').met); }
  openLedger() { ledger(this, (id, back) => T.lot(this, id, back), stockOpen(this.S) ? (back) => T.loanPanel(this, 'stock', back) : undefined); }
  /* 選單：常用的排成圖示格子，存檔、設定這些系統的收在最下面一排小按鈕 */
  showMenu() {
    const later = (f: () => void) => () => { closeSheet(); setTimeout(f, 0); };
    const tile = (ic: string, name: string, on: () => void, sub = '') => { const b = h('button', { class: 'tile' }, h('span', { class: 'ti' }, ic), ' ' + name, ...(sub ? [h('small', {}, sub)] : [])); b.onclick = on; return b; };
    /* 12-18 整理：常用（移動、信箱、任務、人、布置）排前面，查資料的（技能、合成書、回憶錄、節慶）排後面；釣魚自動／手動移到設定 */
    const main = h('div', { class: 'tiles' },
      tile('🧭', '前往・回家', later(() => this.travelMenu()), '回家・鎮上・地圖・後山・海邊・溫泉・礦坑'),
      tile('📮', '信箱', later(() => this.mailbox()), unread(this.S) ? '有 ' + unread(this.S) + ' 封新信' : ''),
      tile('📒', '任務簿', later(() => T.questBook(this)), '主線・委託・心願'),
      tile('💞', '家人與同伴', later(() => familyPanel(this, () => this.showMenu())), '大家在哪・傳送'),
      ...(this.S.map === 'house' || this.S.map === 'farm' ? [tile('🪴', '布置', later(() => T.decorPanel(this)))] : []),
      ...(this.S.map === 'house' ? [tile('🪞', '衣櫃・換外形', later(() => T.wardrobe(this)))] : []),
      ...(this.bankOk() ? [tile('🏦', '黃金樓錢莊', later(() => T.loanPanel(this)), this.S.venture?.back != null ? '她跑商回來了！' : '跑商・股票')] : []),
      tile('📈', '技能・工具', later(() => P.skills(this))),
      tile('🧰', '合成書', later(() => T.craftBook(this))),
      tile('📔', '回憶錄', later(() => memoPanel(this)), '日記・劇情・圖鑑'),
      tile('🏮', '節慶', later(() => openFestival(this)), '日子與玩法'));
    const sys = (name: string, on: () => void) => { const b = h('button', { class: 'ghost' }, name); b.onclick = on; return b; };
    const foot = h('div', { class: 'sysrow' },
      sys('存檔', () => { this.save(false); closeSheet(); }),
      sys('❓ 玩法說明', later(() => helpPanel())),
      sys('⚙ 設定', later(() => settingsPanel(() => { this.lowq = settings().lowq; this.resize(); }, () => this.save()))),
      sys('☁ 雲端存檔', later(() => cloudPanel(this))),
      sys('匯出備份', later(() => this.exportBackup())),
      sys('回標題畫面', () => { closeSheet(); this.save().then(() => { this.stop(); this.onQuit(); }); }));
    sheet('選單', h('div', {}, h('p', { class: 'pr' }, this.S.name + '・' + dateText(this.S.day)), main, foot), [{ text: '關閉', cls: 'ghost' }]);
  }
  /* 礦坑：從後山洞口進去；到過第 5 層以上可以搭升降籃直接下去 */
  mailbox() {
    const S = this.S, body = h('div'), list = (S.mail || []).slice().reverse();
    if (!list.length) body.append(h('p', { class: 'pr' }, '信箱是空的。'));
    for (const m of list) {
      const g = gift(m), box = h('div', { class: 'mail' + (m.read ? '' : ' new') }, h('b', {}, (m.read ? '✉ ' : '📩 ') + m.title), h('p', {}, gx(m.body)));
      if (g) box.append(h('p', { class: 'pr' }, '附件：' + g + (m.got ? '（已領取）' : '')));
      if (g && !m.got) { const b = h('button', { class: 'main' }, '領取'); b.onclick = () => { toast(claimMail(S, m.id), 3000); this.updateHud(); this.save(); this.mailbox(); }; box.append(b); }
      else m.read = true;
      if (canDelete(m)) { const d = h('button', { class: 'ghost del' }, '🗑 刪除'); d.onclick = () => { deleteMail(S, m.id); this.updateHud(); this.save(); this.mailbox(); }; box.append(d); }
      body.append(box);
    }
    const done = list.filter(canDelete).length;
    sheet('📮 信箱', body, [...(done > 1 ? [{ text: '刪除已領的信（' + done + '）', cls: 'ghost', onClick: () => { toast('刪掉 ' + deleteDoneMail(S) + ' 封信', 2000); this.updateHud(); this.save(); setTimeout(() => this.mailbox(), 0); } }] : []), { text: '關閉', cls: 'ghost' }]);
  }
  mineGate() {
    const L = lifts(this.S);
    if (L.length <= 1) { this.mineFloor(1); return; }
    sheet('⛏ 礦坑入口', '洞口旁掛著一個升降籃。要下到第幾層？（最深到過第 ' + (this.S.mine?.best || 1) + ' 層）', [...L.map((f) => ({ text: '第 ' + f + ' 層', cls: f === L[L.length - 1] ? 'main' : '', onClick: () => { setTimeout(() => this.mineFloor(f), 0); } })), { text: '不進去了', cls: 'ghost' }]);
  }
  mineFloor(f: number) {
    const fresh = !this.S.mine;
    this.maps.mine = buildMine(f, this.S.day);
    enterFloor(this.S, f, this.maps.mine);
    this.warp({ to: 'mine', x: MINE_ENTRY.x, y: MINE_ENTRY.y, name: '礦坑・第 ' + f + ' 層' });
    this.firstVisit('mine', fresh);
    if (f > 1 && f % 5 === 0 && f === this.S.mine!.best) banner('⛏ 到了第 ' + f + ' 層！這層有升降籃，下次可以直接下來');
    this.save();
  }
  /* 流星（12-18 小驚喜）：劃過去以後問要不要許願，隔天早上應驗 */
  starWish() {
    shootStar(); toast('🌠 啊，流星！', 1600);
    setTimeout(() => {
      if (sheetOpen() || talking()) return;
      sheet('🌠 流星劃過夜空', '快！趁它還沒消失，許個願吧——', [
        ...WISHES.map((w) => ({ text: w.t, onClick: () => { const m = makeWish(this.S, w.k); this.save(); if (m) setTimeout(() => sheet('🌠 許願', m), 0); } })),
        { text: '只是看看', cls: 'ghost' }
      ]);
    }, 1700);
  }
  dailyNow() { return dailyToday(this.S); }
  /* 每天的小事件：演完前幾句，最後一句停著給選項 */
  runDaily(ev: DailyEv) {
    const lines = ev.lines.map((l) => ({ who: l.who || 'narr', t: l.t }));
    const last = lines.pop()!;
    const pick = () => ask(this.said('narr', { who: last.who, t: last.t } as Line), ev.opts.map((o) => o.t + (o.ok?.(this.S) ? '（' + o.ok(this.S) + '）' : '')), (i) => {
      if (this.S.story.dv === this.S.day) return;
      const err = ev.opts[i].ok?.(this.S); if (err) { toast(err); setTimeout(pick, 0); return; }
      const msg = dailyPick(this.S, ev, i); this.updateHud(); this.save();
      memoNote(this.S, ev.title);
      if (msg) sheet('🌾 ' + ev.title, msg);
    });
    this.playScene([{ title: ev.title, t: lines.length ? lines[0].t : '' }, ...lines.slice(1)], pick);
  }
  /* 選單「回家」（12-18 她要隨時都能用、不要直接睡覺）：白天傳到自家門口；晚上 6 點後傳進屋裡床邊，睡不睡自己點床 */
  goHome() {
    this.stopJob('');
    if (this.S.minutes < 18 * 60) {
      const f = this.maps.farm?.buildings.find((b) => b.id === 'home')?.front; if (!f) return;
      this.warp({ to: 'farm', x: f.x, y: f.y, name: '自家農場' }); return;
    }
    const H = this.maps.house; if (!H) return;
    const i = H.tiles.indexOf('B'), bx = i % H.w, by = Math.floor(i / H.w);
    const near = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].map(([dx, dy]) => ({ x: bx + dx, y: by + dy }))
      .find((p) => p.x >= 0 && p.y >= 0 && p.x < H.w && p.y < H.h && !SOLID.has(H.tiles[p.y * H.w + p.x]) && H.tiles[p.y * H.w + p.x] !== 'B');
    this.warp({ to: 'house', x: near ? near.x : 0, y: near ? near.y : 0, name: H.name });
  }
  /* 選單「前往・回家」（12-18 她要方便、不要太亂；12-19 她要回家和前往放一起，回家排第一）：回家、一鍵到鎮口、鎮上地圖（哪裡都能開，點店直接到門口）、後山、海邊、溫泉、礦坑入口 */
  travelMenu() {
    const S = this.S, go = (w: { to: string; x: number; y: number; name: string }) => () => { this.stopJob(''); setTimeout(() => this.warp(w), 0); };
    const opts = [
      ...(S.map !== 'house' ? [{ text: S.minutes >= 18 * 60 ? '🏠 回家（直接到床邊）' : '🏠 回家（到家門口）', cls: 'main', onClick: () => { setTimeout(() => this.goHome(), 0); } }] : []),
      ...(S.map !== 'village' ? [{ text: '🏘 去鎮上（鎮口）', onClick: go({ to: 'village', x: 28, y: 28, name: '桃源鎮' }) }] : []),
      ...(this.maps.village ? [{ text: '🗺 鎮上地圖（點店直接到門口）', onClick: () => { setTimeout(() => T.townMap(this, this.maps.village), 0); } }] : []),
      ...(S.map !== 'hill' ? [{ text: '⛰ 去後山', onClick: go({ to: 'hill', x: 1, y: 12, name: '後山' }) }] : []),
      ...(S.map !== 'beach' ? [{ text: '🌊 去海邊', onClick: go({ to: 'beach', x: 1, y: 11, name: '海邊' }) }] : []),
      { text: S.spring ? '♨ 溫泉（直接下池）' : '♨ 溫泉（去挖溫泉）', onClick: () => { setTimeout(() => this.spaGo(), 0); } },
      ...(S.builds.orchard ? [{ text: '🍇 果園・酒窖', onClick: go({ to: 'farm', x: 24, y: 34, name: '果園' }) }] : []),
      ...(this.maps.hill ? [{ text: '⛏ 礦坑入口', onClick: () => { this.stopJob(''); setTimeout(() => this.mineGate(), 0); } }] : []),
      { text: '關閉', cls: 'ghost' }
    ];
    sheet('🧭 前往・回家', '想去哪裡？一按就到。', opts);
  }
  /* 選單「前往」的溫泉（12-19 她要）：挖好了直接站進池子中間、打開泡湯面板（可以叫人來泡）；還沒挖就站到石縫旁邊、打開挖溫泉面板 */
  spaGo() {
    this.stopJob('');
    const S = this.S, lv = S.spring || 0;
    let at = { x: 0, y: 0 };
    if (lv) { const W = springWater(lv); at = { x: Math.round((W.x0 + W.x1) / 2), y: Math.round((W.y0 + W.y1) / 2) }; }
    else {
      const R = springRect(0), cx = (R.x0 + R.x1) / 2, old = S.map, cand: { x: number; y: number }[] = [];
      S.map = 'farm';
      for (let y = R.y0 - 2; y <= R.y1 + 2; y++) for (let x = R.x0 - 2; x <= R.x1 + 2; x++) if (this.walkable(x, y)) cand.push({ x, y });
      S.map = old;
      cand.sort((a, b) => (a.y > R.y1 ? 0 : 1) - (b.y > R.y1 ? 0 : 1) || Math.hypot(a.x - cx, a.y - R.y1) - Math.hypot(b.x - cx, b.y - R.y1));
      at = cand[0] || { x: Math.round(cx), y: R.y1 + 1 };
    }
    this.warp({ to: 'farm', x: at.x, y: at.y, name: '溫泉' });
    setTimeout(() => spaPanel(this), 250);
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
  hudCache = ''; lastMoney = 0;
  /* 狀態一變（種田、買賣、吃東西…）3 秒後存一次（試玩 12-15：手機直接滑掉，最後一分鐘會沒存到） */
  soonSave = 0;
  saveSoon() { clearTimeout(this.soonSave); this.soonSave = window.setTimeout(() => { if (this.running) this.save(); }, 3000); }
  /* fromFrame：每一格畫面都會呼叫，不能每次都重排「3 秒後存檔」（12-18 抓到：每格都重設計時，3 秒存檔永遠不會發生） */
  updateHud(fromFrame = false) {
    if (!fromFrame) this.saveSoon();
    const S = this.S, w = weatherOf(S.day);
    const ups = takeUps(); for (const u of ups) banner(u); S.maxEnergy = Math.max(S.maxEnergy, maxEnergy(S));   /* 上限一律當場跟上：技能升級、強身散、房子升級、成親都不用等睡覺 */   /* 技能升級橫幅（經商、巧藝等也會跳）；農耕 5、10 級體力上限當場跟上 */
    const goal = this.goalText();   /* 目標條也算進快取：做菜、收東西後進度（例：試吃會 0／5）要馬上跟著變（12-19 玩家回報一直 0／5） */
    const key = goal + '|' + S.day + '|' + Math.floor(S.minutes / 10) + '|' + S.energy + '|' + S.maxEnergy + '|' + S.money + '|' + S.water + '|' + S.seed + '|' + (S.bag['seed_' + S.seed] || 0) + '|' + (S.bag[S.seed] || 0) + '|' + S.debt + '|' + S.story.step + '|' + S.rep + '|' + S.map + '|' + Object.keys(S.shops).length + (stockOpen(S) ? 's' : '') + '|' + (handIds(S).length ? S.map + S.x + ',' + S.y + handIds(S).join() : '');
    if (key === this.hudCache) return; this.hudCache = key; dexScan(S);
    if (S.money > this.lastMoney) sfx('coin'); this.lastMoney = S.money;   /* 進帳「叮叮」 */
    $('date').textContent = dateText(S.day) + '・' + WEATHER_TEXT[w];
    $('clock').textContent = clockText(Math.floor(S.minutes / 10) * 10);
    $('ledgerBtn').hidden = !Object.keys(S.shops).length && !stockOpen(S);   /* 有店或能買股票才出現 */
    ($('energy').firstElementChild as HTMLElement).style.width = Math.min(100, 100 * S.energy / S.maxEnergy) + '%';
    $('enum').textContent = Math.floor(S.energy) + '／' + S.maxEnergy;   /* 體力數字跟在體力條旁邊 */
    $('money').textContent = moneyText(S.money);
    $('water').textContent = '💧' + S.water;
    /* 屋裡（她 12-17：找不到搬家具、衣櫃）：底下兩顆按鈕直接換成「搬家具」「衣櫃」 */
    const inHouse = S.map === 'house';
    /* 12-19 她：種田時也要知道收成品手上有幾個 → 第二行小字「收成有 N」 */
    if (inHouse) $('b-seed').textContent = '🪑 搬家具';
    else $('b-seed').replaceChildren('🌱 ' + CROPS[S.seed].name + ' ×' + (S.bag['seed_' + S.seed] || 0), h('small', {}, '收成有 ' + (S.bag[S.seed] || 0)));
    if (!this.job) $('b-auto').textContent = inHouse ? '🪞 衣櫃' : '一鍵農事';
    $('goal').hidden = !goal; $('goal').textContent = gx(goal); $('goal').classList.toggle('fest', goal.startsWith('🏮'));
  }
  /* 節慶當天還沒去過攤子：上方條一直提醒（她 12-15：節慶要明顯） */
  festPending() { const f = festToday(this.S); return f && (this.S.festGo || {})[f.key] !== yearOf(this.S.day) ? f : null; }
  festHint() {
    const f = this.festPending(); if (!f) return;
    sheet('🏮 今天是' + f.name + '！', f.desc + '\n\n到桃源鎮廣場中間，找掛著燈籠的節慶攤（' + (f.key === 'newyear' ? '鎮長在那裡發紅包 🧧' : '有節慶活動和限定好禮') + '）。' + ((this.S.festUp || {})[f.key] ? '' : '第一次參加，體力上限永久 +5！'), [{ text: '知道了', cls: 'main' }]);
  }
  goalText(): string {
    const H = this.handNow();
    const fp = this.festPending(); if (fp && !H.ids.length) return '🏮 今天' + fp.name + '！到鎮上廣場的節慶攤' + (fp.key === 'newyear' ? '領紅包 🧧' : '') + '（點這裡）';
    if (H.ids.length) { const sp = HAND_SPOTS[H.spot || 'farm'], rd = H.ids.find((x) => sideReadyOf(this.S, x, H)); return '🤝 ' + H.ids.map((x) => castOf(x).name).join('、') + '　' + sp[0] + ' ' + sp[1] + (rd ? '・🌸 ' + castOf(rd).name + '有話想說（點這裡）' : '（點這裡）'); }
    const g = storyGoal(this.S); return g ? '📜 ' + g : '';
  }

  scene(): Scene {
    const S = this.S, M = this.M;
    const SC: Scene = { debris: this.debrisMap(), animals: animalSprites(S, M).concat(wildSprites(S)), bugs: bugs(), folk: folk(M.id), pro: pro() };
    const F = fishing(); if (F) SC.bobber = { x: F.x, y: F.y, bite: F.phase === 'bite' };
    if (M.id === 'hill' || M.id === 'beach') {
      const W = wildDay(S, M), season = seasonOf(S.day);
      SC.finds = W.finds;
      SC.veinLeft = (k) => 3 - (W.mine[k] || 0);
      SC.herbDone = (k) => !!W.herb[k];
      SC.spotImg = (k) => {
        const kind = M.spots![k], G = GATHER[kind]; if (!G) return null;
        if (kind === 'reef') return { img: 'props/b_rock.webp', dim: !lowTide(S) || gatherLeft(S, M, k) <= 0, scale: 1.5 };
        if (kind === 'pan') { if (!hasSaltPan(S)) return null; const pd = S.saltpans[k]; return { img: 'props/' + (pd !== undefined && S.day > pd ? 'b_panready' : 'b_pan') + '.webp', dim: pd === undefined, scale: 1.5 }; }
        return { img: 'props/' + (G.img || 'h_' + kind) + '.webp', dim: kind !== 'palm' && (gatherLeft(S, M, k) <= 0 || !G.seasons.includes(season)), scale: G.sc || 1.1 };
      };
    }
    if (M.id === 'barn') SC.pens = BARN_KINDS.map((k) => ({ ...M.pens![k], label: PEN_NAME[k] + (KIND_BUILD[k] && !S.builds[KIND_BUILD[k]] ? '（還沒蓋）' : ''), off: !!KIND_BUILD[k] && !S.builds[KIND_BUILD[k]] }));
    if (M.id === 'coop' || M.id === 'barn' || M.id === 'silkroom') { SC.trough = S.animals.some((a) => hasFeed(S, a) && !ANIMALS[a.kind].nofeed && (ANIMALS[a.kind].home === M.id || ANIMALS[a.kind].still === M.id)); if (M.id === 'coop') { SC.nest = S.nest + (S.duckNest || 0); SC.hatching = S.hatch.length; SC.pens = COOP_KINDS.map((k) => ({ ...M.pens![k], label: ANIMALS[k].name })); } }
    if (M.id === 'silkroom' && M.slots) SC.trays = M.slots.slice(S.animals.filter((a) => a.kind === 'silkworm' && !a.bag).length);
    if (M.id === 'farm') { const e = S.nest + (S.duckNest || 0); if (e) SC.bldEggs = { coop: e }; }
    if (M.id === 'farm' && S.builds.orchard) SC.dirt = TREE_SPOTS.map(([x, y]) => y * M.w + x).filter((k) => !treeAt(S, k));
    if (M.id === 'greenhouse') { SC.pots = {}; for (let k = 0; k < M.tiles.length; k++) { if (M.tiles[k] !== 'v') continue; const b = bloomAt(S, potIndex(M, k)); SC.pots[k] = b ? { ic: FLOWERS[b.k].ic, k: b.k, ripe: bloomRipe(b), stage: Math.min(1, b.d / FLOWERS[b.k].days) } : null; } }
    if (M.id === 'house') { SC.plaster = S.houseLv >= 2; SC.bed = S.houseLv >= 5 ? 3 : S.houseLv >= 3 ? 2 : 1; }
    const props: NonNullable<Scene['props']> = [];
    if (M.id === 'village') {
      const fe = festToday(S); if (fe) props.push({ img: FEST_PROP[fe.key], x: FEST_AT.x, y: FEST_AT.y, sc: 2.4, w: 2, ic: '🏮' });
      else if (isMarket(S.day) && stallOpen(S)) { props.push({ img: 'props/t_cart.webp', x: FEST_AT.x, y: FEST_AT.y, sc: 2.3, w: 2, ic: '🛍' }); SC.flag = { x: FEST_AT.x + 1, y: FEST_AT.y, t: '市集日・點我' }; }
      const fp = this.festPending(); if (fp) SC.flag = { x: FEST_AT.x + 1, y: FEST_AT.y, t: fp.name + (fp.key === 'newyear' ? '・領紅包' : '・點我') };
      if (westHere(S)) { props.push({ img: 'props/t_west.webp', x: WEST_AT.x, y: WEST_AT.y, sc: 2.4, w: 2, ic: '🐪', lab: '🐪 西域旅商・樹苗收酒' }); if (!SC.flag) SC.flag = { x: WEST_AT.x + 1, y: WEST_AT.y, t: '西域旅商' }; }
      for (const bx of WOOD_BRIDGES) if (bx !== AX || !projectDone(S, 'bridge')) props.push({ img: 'props/v_woodbridge.webp', x: bx, y: 24, w: 2, sc: 2.15, flat: true });
      for (const q of projectProps(S)) props.push(q);
      if (stallOpen(S)) for (const st of STALLS) props.push({ img: 'props/' + st.k + '.webp', x: st.x, y: st.y, sc: st.stall === 'candy' ? 1.9 : 2.3, w: st.stall === 'candy' ? 1 : 2, lab: STALL_LABEL[st.stall] });
      SC.bld = (id) => { if (id === 'gold') return goldSealed(S) ? { img: 'bld/gold_off.webp', label: '黃金樓・查封中' } : { img: 'bld/gold.webp', label: '🏦 黃金樓錢莊' }; if (!isLot(id)) return null; const sh = S.shops[id]; return sh ? { img: 'bld/shop_' + sh.type + '.webp', label: SHOP_TYPES[sh.type].ic + ' 我的' + SHOP_TYPES[sh.type].name } : { img: 'bld/lot_empty.webp', label: LOTS[id].name + '・待售' }; };
    }
    if (M.id === 'mine' && S.mine) {
      const W = this.M.w;
      SC.dirt = Object.keys(S.mine.dirt || {}).map(Number);
      if (S.mine.open && S.mine.ladder >= 0 && !S.mine.deb[S.mine.ladder] && !S.mine.dirt?.[S.mine.ladder]) props.push({ img: 'props/mine_ladder.webp', x: S.mine.ladder % W, y: Math.floor(S.mine.ladder / W), sc: 1, ic: '🪜', flat: true });
      if (S.mine.chest >= 0 && !S.mine.got) props.push({ img: 'props/i_chest.webp', x: S.mine.chest % W, y: Math.floor(S.mine.chest / W), sc: 1, ic: '📦' });
    }
    SC.treeTags = undefined;
    if (M.id === 'farm' && S.builds.orchard) { const tags: { x: number; y: number; t: string; c: string }[] = [];
      for (const [x, y] of TREE_SPOTS) { const tr = treeAt(S, y * M.w + x); if (!tr) continue; props.push(orchardProp(tr, S.day, x, y)); const g = treeTag(S, tr, y * M.w + x); if (g) tags.push({ x, y, ...g }); }
      SC.treeTags = tags; }
    if (M.id === 'beach' && hutOpen(S)) props.push({ img: 'props/b_hut.webp', x: HUT.x, y: HUT.y, w: HUT.w, sc: 3.4, ic: '🏖', lab: '🏖 海邊小屋・冰品' });
    if (M.id === 'hill') props.push({ img: 'props/mine_door.webp', x: 2, y: 1, sc: 1.2, ic: '⛏' });
    if (M.id === 'hill') M.posts![DRIFT_SIGN.y * M.w + DRIFT_SIGN.x] = [driftReady(S) ? '🍃 起風了・點我玩泡泡' : '🍃 四季飄飄（點我）'];   /* 能玩時牌子上的字直接換（不另插旗：旗子會飄到別的牌子上） */
    if (M.id === 'farm') { SC.snowPiles = this.snowPileList(); for (const sm of S.snowmen || []) props.push({ img: 'decor/snowman' + sm.v + '.webp', x: sm.k % M.w, y: Math.floor(sm.k / M.w), sc: 1.3, ic: '⛄' }); }   /* 12-19 積雪的雪堆、堆好的雪人 */
    if (M.id === 'farm') { props.push({ img: 'props/i_chest.webp', x: SHIP_AT.x, y: SHIP_AT.y, sc: 1, ic: '📦' }); if (built(S, 'collector')) props.push({ img: 'props/i_chest.webp', x: COLLECT_AT.x, y: COLLECT_AT.y, sc: 1, ic: '📥' }); }
    if (M.id === 'farm') { const lv = Math.min(5, S.spring || 0), R = springRect(lv); props.push({ img: 'props/sp' + lv + '.webp', x: R.x0, y: R.y1, w: R.w, sc: [3.3, R.w, R.w, R.w, 15.8, 17.9][lv], ic: '♨', flat: lv > 0 }); }
    for (const k of S.tech) { const p = TECH_PROPS[k]; if (p && p.map === M.id) props.push({ img: 'props/' + p.k + '.webp', x: p.x, y: p.y, sc: p.sc, w: p.w, ic: p.ic }); }
    if (M.id === 'house' || M.id === 'farm') for (const d of S.decor) if (d.m === M.id && DECOR[d.k] && d.k !== 'beehive') props.push({ img: 'decor/' + d.k + '.webp', x: d.x, y: d.y, sc: DECOR[d.k].sc ?? (DECOR[d.k].flat ? 1.05 : 1.3), ic: DECOR[d.k].ic, flat: DECOR[d.k].flat });
    SC.props = props; SC.dim = !!this.placing;
    const gh = this.ghost, pk = this.placing;
    if (pk && gh && gh.m === M.id && (M.id === 'house' || M.id === 'farm')) {
      if (pk === '__move') { const f = this.moving !== null ? (M.furn || [])[this.moving] : null; if (f) SC.ghost = { x: gh.x, y: gh.y, w: f.w, h: f.h, ok: !this.furnWhy(gh.x, gh.y), furn: { ...f, x: gh.x, y: gh.y } }; }
      else if (pk !== '__pick' && DECOR[pk]) SC.ghost = { x: gh.x, y: gh.y, w: 1, h: 1, ok: !this.placeWhy(pk, gh.x, gh.y), img: 'decor/' + pk + '.webp', sc: DECOR[pk].sc ?? (DECOR[pk].flat ? 1.05 : 1.3), ic: DECOR[pk].ic };
    }
    this.syncPlaceBar();
    return SC;
  }
  /* ---------- 第 4 段：攤子、布置、劇情短戲、鎮上地圖 ---------- */
  stallAt(x: number, y: number) {
    if (!stallOpen(this.S)) return null;
    return STALLS.find((s) => y === s.y && x >= s.x && x < s.x + (s.stall === 'candy' ? 1 : 2)) || null;
  }
  westAt(x: number, y: number) { return westHere(this.S) && y === WEST_AT.y && (x === WEST_AT.x || x === WEST_AT.x + 1); }
  festAt(x: number, y: number) { return y === FEST_AT.y && (x === FEST_AT.x || x === FEST_AT.x + 1) && (!!festToday(this.S) || (isMarket(this.S.day) && stallOpen(this.S))); }
  /* 12-19 積雪的日子家門口一圈冒出的雪堆（點了堆雪人） */
  snowPileList(): number[] {
    const S = this.S, M = this.M; if (M.id !== 'farm') return [];
    const H = houseRect(S.houseLv), deb = this.debrisMap();
    return snowPiles(S, M, { x0: H.x - 5, x1: H.x + H.w + 5, y0: H.y + H.h, y1: H.y + H.h + 4 }, (k) => !!deb[k] || !!decorAt(S, 'farm', k % M.w, Math.floor(k / M.w)) || !this.walkable(k % M.w, Math.floor(k / M.w)));
  }
  placing: string | null = null;
  /* 12-18 她要放之前先看得到：點一格先出半透明預覽（綠＝能放、紅＝不能放），再點同一格或按「放這裡」才放下；滑鼠移過去就預覽 */
  ghost: { m: string; x: number; y: number } | null = null;
  startPlacing(k: string) {
    this.placing = k;
    this.moving = null; this.ghost = null;
    toast(k === '__move' ? '點要搬的家具（床、灶台、衣櫃、工作台、桌子），再點新位置放下' : k === '__pick' ? '點已經擺好的東西收回' : '點一格先看預覽：綠色能放、紅色不能放，再點一次放下', 3500);
    this.syncPlaceBar();
  }
  endPlacing(msg?: string) { this.placing = null; this.moving = null; this.ghost = null; this.syncPlaceBar(); if (msg) toast(msg); }
  /* 這格能不能放擺設：能放回傳空字串，不能放回傳原因 */
  placeWhy(k: string, x: number, y: number): string {
    const S = this.S, M = this.M, m = M.id as 'house' | 'farm';
    if (x < 0 || y < 0 || x >= M.w || y >= M.h) return '超出地圖了';
    if (!DECOR[k]) return '沒有這個擺設';
    if (!canPlaceKind(k, m)) return DECOR[k].name + (m === 'house' ? '只能擺在院子' : '只能擺在屋裡');
    const t = M.tiles[y * M.w + x];
    if (x === S.x && y === S.y) return '妳正站在這格';
    if (decorAt(S, m, x, y)) return '這格已經擺了東西';
    if (M.id === 'house') return t === 'F' ? '' : '要放在空的地板上';
    if (this.farmBox(x, y)) return '這格是箱子';
    if (reservedLot(x, y)) return '這塊是房子、雞舍穀倉、溫泉或南田的預留地';
    if (t !== 'g' && !(k === 'beehive' && t === 'G')) return '要放在草地上（不能放路上、牧草地、水邊、樹和田裡）';
    if (isField(x - 1, y) || isField(x + 1, y) || isField(x, y - 1) || isField(x, y + 1)) return '貼著田，要留一格走道';
    return '';
  }
  /* 搬家具：拿起來的那件能不能放在 (x,y)（左上角對齊） */
  furnWhy(x: number, y: number): string {
    const S = this.S, L = this.M.furn || [], i = this.moving;
    if (i === null || !L[i]) return '還沒拿起家具';
    return moveFurn(S.houseLv, L, i, x, y, (cx, cy) => (cx === S.x && cy === S.y) || !!decorAt(S, 'house', cx, cy)) ? '' : '放不下（要整塊空地板，不能壓到擺設、人或擋住門口）';
  }
  syncPlaceBar() {
    const bar = document.getElementById('placebar'); if (!bar) return;
    const k = this.placing, M = this.M;
    if (!k || (M.id !== 'house' && M.id !== 'farm')) { if (!bar.hidden) bar.hidden = true; return; }
    const g = this.ghost && this.ghost.m === M.id ? this.ghost : null;
    let html: string, can = false;
    if (k === '__pick') html = '點已經擺好的東西收回';
    else if (k === '__move' && this.moving === null) html = '點要搬的家具把它拿起來';
    else {
      const nm = k === '__move' ? FURN_NAME[(M.furn || [])[this.moving!]?.t] || '家具' : DECOR[k]?.name || '';
      const why = g ? (k === '__move' ? this.furnWhy(g.x, g.y) : this.placeWhy(k, g.x, g.y)) : '';
      can = !!g && !why;
      html = '<b>' + nm + '</b>' + (k === '__move' ? '' : ' ×' + decorHave(this.S, k)) + '　' + (!g ? '點地上一格看預覽' : why ? '<b class="no">✕ ' + why + '</b>' : '<b class="ok">✓ 可以放</b>，再點一次或按「放這裡」');
    }
    const t = bar.firstElementChild as HTMLElement, ok = $('pb-ok') as HTMLButtonElement;
    if (t.innerHTML !== html) t.innerHTML = html;
    ok.hidden = k === '__pick' || (k === '__move' && this.moving === null); ok.disabled = !can;
    if (bar.hidden) bar.hidden = false;
  }
  /* 搬家具：先點家具拿起，再點新位置（左上角那格）放下 */
  moving: number | null = null;
  moveFurnAt(x: number, y: number) {
    const S = this.S, M = this.M, L = M.furn || [];
    if (M.id !== 'house') { this.endPlacing(); return; }
    if (this.moving === null) {
      const i = L.findIndex((f) => x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h);
      if (i < 0) { toast('那裡沒有家具，點床、灶台、衣櫃、工作台或桌子；不搬了就按「結束」'); return; }
      this.moving = i; this.ghost = null; this.syncPlaceBar(); toast('拿起' + FURN_NAME[L[i].t] + '，點新位置看預覽（家具的左上角對齊那格）', 3500); return;
    }
    const why = this.furnWhy(x, y);
    if (why) { toast(why); return; }
    const next = moveFurn(S.houseLv, L, this.moving, x, y, (cx, cy) => (cx === S.x && cy === S.y) || !!decorAt(S, 'house', cx, cy))!;
    S.furn = next.map(({ t, x, y }) => ({ t, x, y })); this.endPlacing(); this.rebuild(); this.save(); toast('搬好了！');
  }
  placeAt(x: number, y: number) {
    const k = this.placing!, M = this.M, m = M.id as 'house' | 'farm';
    if (M.id !== 'house' && M.id !== 'farm') { this.endPlacing(); return; }
    if (k === '__pick') { const got = pickDecor(this.S, m, x, y); toast(got ? '收回了' + DECOR[got].name : '那裡沒有擺設；不收了就按「結束」'); if (got) this.save(); return; }
    if (k === '__move' && this.moving === null) { this.moveFurnAt(x, y); return; }
    const g = this.ghost, same = !!g && g.m === M.id && g.x === x && g.y === y;
    this.ghost = { m: M.id, x, y };
    if (same) this.confirmPlace(); else this.syncPlaceBar();
  }
  confirmPlace() {
    const S = this.S, M = this.M, g = this.ghost, k = this.placing;
    if (!g || !k || g.m !== M.id) return;
    if (k === '__move') { this.moveFurnAt(g.x, g.y); return; }
    const why = this.placeWhy(k, g.x, g.y);
    if (why || !placeDecor(S, M.id as 'house' | 'farm', g.x, g.y, k)) { toast('這格不能放：' + (why || '換一格試試')); return; }
    toast('擺好' + DECOR[k].name + '！'); this.ghost = null;
    if (!(decorHave(S, k) > 0)) this.endPlacing(); else this.syncPlaceBar();
    this.save();
  }
  playScene(lines: { who?: string; t: string; mood?: string; title?: string; cg?: string; cgTitle?: string }[], done: () => void) {
    /* 劇情中間的大圖（12-17）：帶 cg 的那句改成大圖＋這句話，看完再接著播 */
    const k = lines.findIndex((l) => l.cg);
    if (k >= 0) {
      const c = lines[k], rest = lines.slice(k + 1);
      const show = () => sheet(c.cgTitle || '', h('div', { class: 'cg' }, cgMedia(c.cg!), h('p', {}, fill(this.S, 'mayor', c.t))), [{ text: '好', cls: 'main' }], () => rest.length ? this.playScene(rest, done) : done());
      if (k) this.playScene(lines.slice(0, k), show); else show();
      return;
    }
    const fix = (w: string) => w === 'courtesan' ? 'xiaotao' : w;
    play(lines.map((l) => l.who === 'crowd' ? { name: '街坊們', img: null, t: fill(this.S, 'mayor', l.t) } : l.title ? { name: '', img: null, t: '✦ ' + l.title + ' ✦\n' + l.t } : l.who === 'yamen' ? { name: '差役', img: null, t: l.t } : l.who === 'rival' ? { name: RIVAL_NAME[rivalPhase(this.S.story.step || 0)], img: null, t: l.t } : this.said('narr', { who: l.who ? fix(l.who) : 'narr', t: l.t, mood: l.mood } as Line)), done);
  }
  jumpTo(map: string, x: number, y: number) {
    if (this.S.map !== map) return;
    this.stopJob(''); this.route = []; this.goal = null;
    this.S.x = x; this.S.y = y; this.S.dir = 'up'; this.A.fx = x; this.A.fy = y;
  }

  /* ---------- 人 ---------- */
  /* 鎮上排程 → 扣掉在農場幫忙的同伴（白天）和回家的伴侶（傍晚），再加上農場上的同伴、家裡的伴侶 */
  peopleAll(): { id: string; x: number; y: number; say?: string }[] {
    const S = this.S, slot = slotOf(S.minutes), walk = slot === 'morning' || slot === 'day' ? walkers(S) : [];
    /* 牽著手的人跟妳一起泡進池子（她 12-17：牽手時要一起泡） */
    const held = this.inPool() ? handIds(S) : [];
    const pool = this.inPool() ? [...held, ...this.spaWith.filter((id) => !held.includes(id))] : [];
    const spa = [...pool, ...spaVisitors(S).filter((id) => !inHand(S, id) && !pool.includes(id))].slice(0, spaCap(S));
    const out: { id: string; x: number; y: number; say?: string; line?: string; bath?: boolean }[] = this.strolling(peopleHere(S).filter((p) => !walk.includes(p.id) && !away(S, p.id) && !spa.includes(p.id) && !(slot === 'evening' && married(S, p.id)) && !inHand(S, p.id)), slot);
    if (S.map === 'farm' && spa.length) {
      /* 情侶兩人都在池裡就坐隔壁、輪流講溫泉專屬台詞；其他人各自偶爾冒一句（12-18 她要） */
      const order: string[] = [], pairOf: Record<string, string> = {};
      for (const id of spa) {
        if (order.includes(id)) continue; order.push(id);
        const c = COUPLES.find((c) => c.includes(id) && pairOn(this.S, c)), mate = c && (c[0] === id ? c[1] : c[0]);
        if (mate && spa.includes(mate) && !order.includes(mate)) { order.push(mate); pairOf[c![0]] = c![1]; }
      }
      /* 一次只冒一個泡泡，輪流：情侶連講兩句（一來一往），其他人各一句；每 4.5 秒換人、冒 3.5 秒 */
      const t = performance.now() / 1000, said: Record<string, string> = {};
      const mates = new Set([...Object.keys(pairOf), ...Object.values(pairOf)]), turns: { a: string; step: number }[] = [];
      for (const id of order) { if (pairOf[id]) turns.push({ a: id, step: 0 }, { a: id, step: 1 }); else if (!mates.has(id)) turns.push({ a: id, step: -1 }); }
      const slot = Math.floor(t / 4.5), u = turns[slot % turns.length], r = Math.floor(slot / turns.length);
      if (u && t % 4.5 < 3.5) {
        const L = pairOf[u.a] ? SPA_COUPLE_LINES[u.a + '_' + pairOf[u.a]] : null;
        if (u.step < 0 || !L) said[u.step < 0 ? u.a : (u.step ? pairOf[u.a] : u.a)] = SPA_LINES[(r + order.indexOf(u.a) * 3 + Math.max(0, u.step)) % SPA_LINES.length];
        else { const [who, text] = L[(r * 2 + u.step) % L.length]; said[who] = text; }
      }
      /* 情侶先挑左右相鄰的兩個位子，其他人照原本由中間往外坐 */
      const all = this.poolSeats(200, order.length), used = new Set<string>(), at: Record<string, [number, number]> = {}, k = (p: [number, number]) => p[0] + ',' + p[1];
      for (const [a, b] of Object.entries(pairOf)) {
        const L = all.find((p) => !used.has(k(p)) && all.some((q) => q[0] === p[0] + 1 && q[1] === p[1] && !used.has(k(q))));
        if (L) { const R: [number, number] = [L[0] + 1, L[1]]; at[a] = L; at[b] = R; used.add(k(L)); used.add(k(R)); }
      }
      for (const id of order) if (!at[id]) { const p = all.find((p) => !used.has(k(p))); if (p) { at[id] = p; used.add(k(p)); } }
      /* 泡著也會游來游去、一跳一跳（12-18 她要）：每人固定自己的位子，左右各游半格；同一排一起往同一邊游，間距不變所以不會撞在一起 */
      const W = springWater(S.spring || 0);
      order.forEach((id) => {
        const st = at[id]; if (!st) return;
        const ph = ((t / 9 + (st[1] - W.y0) * 0.37) % 1), f = ph < 0.3 ? 0 : ph < 0.5 ? (ph - 0.3) / 0.2 : ph < 0.8 ? 1 : 1 - (ph - 0.8) / 0.2;
        const left = Object.values(pairOf).includes(id) ? st[0] - 1 : st[0], right = pairOf[id] ? st[0] + 1 : st[0], room = left - 0.5 >= W.x0 && right + 0.5 <= W.x1;
        const dx = room ? (f - 0.5) : 0;
        out.push({ id, x: st[0] + dx, y: st[1], bath: true, line: said[id], hop: room && f > 0 && f < 1 } as typeof out[number]);
      });
    }
    out.push(...crewSprites(S), ...handSprites(S).filter((p) => !held.includes(p.id)));
    /* 派去釣魚的白天站在海邊水邊、抓蟲的在後山草地（她 12-17：去那裡找得到人，照樣能聊天送禮）；
       砍柴的站在後山南邊樹林的樹旁、採石的站在北邊石壁下（12-18） */
    if (S.map === 'beach' || S.map === 'hill') {
      const M = this.M, T = (x: number, y: number) => M.tiles[y * M.w + x];
      const spotOk: Record<string, (x: number, y: number) => boolean> = S.map === 'beach' ? { fish: (x, y) => T(x, y) === 'a' && T(x, y + 1) === 'w' && x % 4 === 2 } : {
        bug: (x, y) => T(x, y) === 'g' && (x * 7 + y * 13) % 29 === 0 && y > 4,
        wood: (x, y) => T(x, y) === 'g' && y >= 14 && (T(x + 1, y) === 't' || T(x - 1, y) === 't') && x % 2 === 1,
        stone: (x, y) => T(x, y) === 'g' && y === 2 && T(x, 1) === 'c' && x % 3 === 0 && x < 18
      };
      for (const want of Object.keys(spotOk)) {
        const who = CAST.map((c) => c.id).filter((id) => away(S, id) && workOf(S, id) === want && !inHand(S, id));
        if (!who.length) continue;
        const free: [number, number][] = [];
        for (let y = 1; y < M.h - 1; y++) for (let x = 3; x < M.w - 2; x++) {
          const k = y * M.w + x; if (M.spots?.[k] || M.warps[k]) continue;
          if (spotOk[want](x, y)) free.push([x, y]);
        }
        const taken = (p: [number, number]) => out.some((o) => o.x === p[0] && o.y === p[1]);
        who.forEach((id, i) => { for (let j = 0; j < free.length; j++) { const f = free[(i * 3 + 1 + j) % free.length]; if (!taken(f)) { out.push({ id, x: f[0], y: f[1] }); break; } } });
      }
    }
    if (S.map === 'house' && slot === 'evening') {
      const floor: [number, number][] = []; const M = this.M;
      for (let y = 3; y < M.h - 1; y++) for (let x = 1; x < M.w - 1; x++) if (M.tiles[y * M.w + x] === 'F' && (x + y) % 2 === 0) floor.push([x, y]);
      CAST.filter((c) => married(S, c.id) && !inHand(S, c.id) && !spa.includes(c.id)).forEach((c, i) => { const f = floor[(i * 3) % Math.max(1, floor.length)]; if (f) out.push({ id: c.id, x: f[0], y: f[1] }); });
    }
    return out;
  }
  /* 鎮民會走動（她 12-16 大更新 E）：在自己的位置附近來回散步，停一停再走；下雨下雪就站著不動。
     傍晚情侶（COUPLES）兩人都在同一張地圖時，會牽著一起散步。對話或打開面板時大家停下來。 */
  strolling(list: { id: string; x: number; y: number }[], slot: string | null): { id: string; x: number; y: number; say?: string; line?: string; lineSide?: number; pairImg?: string; hide?: boolean; hop?: boolean }[] {
    const S = this.S, M = this.M; if (!M.outdoor || M.id === 'mine') return list;
    const still = weatherOf(S.day) !== 'sun' || sheetOpen() || talking();
    const now = still ? (this.strollT ||= performance.now()) : (this.strollT = 0, performance.now());
    const out = list.map((p) => ({ ...p } as { id: string; x: number; y: number; say?: string; line?: string; lineSide?: number; pairImg?: string; hide?: boolean; hop?: boolean }));
    /* 情侶（12-17 她要）：兩人在同一張地圖就一起散步、頭上跳愛心；有牽手圖的用牽手圖，沒有的兩人並排走 */
    for (const [a, b] of livePairs(S)) {
      const A = out.find((p) => p.id === a), B = out.find((p) => p.id === b), img = PAIR_IMG.has(a + '_' + b);
      if (!A || !B || married(S, a) || married(S, b)) continue;
      B.x = A.x + 1; B.y = A.y; (B as { pair?: string }).pair = a; A.say = '💕';
      if (img) { A.pairImg = 'chibi/pair/' + a + '_' + b + '.webp'; B.hide = true; } else B.say = '💕';
      /* 對話泡泡：每 8 秒輪一句、冒 4 秒，兩人輪流講；有牽手圖的泡泡偏向說話的那一邊 */
      const t = now / 1000 + [...a].reduce((s, c) => s + c.charCodeAt(0), 0) % 8;
      if (t % 8 < 4) {
        const L = COUPLE_LINES[a + '_' + b], i = Math.floor(t / 8);
        const [who, text] = L ? L[i % L.length] : [i % 2 ? b : a, COUPLE_LINES_ANY[i % COUPLE_LINES_ANY.length]];
        if (img) { A.line = text; A.lineSide = who === a ? -1 : 1; } else (who === a ? A : B).line = text;
      }
    }
    /* 錯開（12-18 她：小人一直重疊）：照名單順序，每人（情侶算兩格寬）先佔自己的站位，撞到前面的人就挪到最近的空格；
       散步的方向也要整段路都不碰到別人的站位和路線。位置只看大家的排程，跟玩家怎麼走無關，所以每次都一樣 */
    const segs: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const hit = (x0: number, x1: number, y0: number, y1: number) => segs.some((r) => x0 < r.x1 + 1.6 && r.x0 < x1 + 1.6 && y0 < r.y1 + 2 && r.y0 < y1 + 2);
    const box = (x: number, y: number, w: number, off?: [number, number] | null) => ({ x0: Math.min(x, x + (off ? off[0] : 0)), x1: Math.max(x, x + (off ? off[0] : 0)) + w - 1, y0: Math.min(y, y + (off ? off[1] : 0)), y1: Math.max(y, y + (off ? off[1] : 0)) });
    const base0: Record<string, { x: number; y: number }> = {}, offs: Record<string, [number, number] | null> = {};
    for (const p of out) {
      if ((p as { pair?: string }).pair) continue;
      const w = out.some((q) => (q as { pair?: string }).pair === p.id) ? 2 : 1;
      let at = { x: p.x, y: p.y };
      if (hit(at.x, at.x + w - 1, at.y, at.y)) {
        let best: { x: number; y: number } | null = null;
        for (let r = 1; r <= 5 && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r && !best; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = p.x + dx, y = p.y + dy;
          if (this.walkable(x, y) && (w === 1 || this.walkable(x + 1, y)) && !hit(x, x + w - 1, y, y)) best = { x, y };
        }
        if (best) at = best;
      }
      base0[p.id] = at;
      const cand = this.strollOff(p.id, at.x, at.y);
      const off = cand && !hit(box(at.x, at.y, w, cand).x0, box(at.x, at.y, w, cand).x1, box(at.x, at.y, w, cand).y0, box(at.x, at.y, w, cand).y1) ? cand : null;
      offs[p.id] = off; segs.push(box(at.x, at.y, w, off));
    }
    for (const p of out) {
      const lead = (p as { pair?: string }).pair, base = base0[lead || p.id];
      p.x = base.x + (lead ? 1 : 0); p.y = base.y;
      const off = offs[lead || p.id];
      if (!off) continue;
      const seed = [...(lead || p.id)].reduce((a, c) => a + c.charCodeAt(0), 0), ph = ((now / 1000 + seed * 3.7) / 18) % 1;
      const f = ph < 0.35 ? 0 : ph < 0.5 ? (ph - 0.35) / 0.15 : ph < 0.85 ? 1 : 1 - (ph - 0.85) / 0.15;
      p.x += off[0] * f; p.y += off[1] * f;
      p.hop = f > 0 && f < 1;   /* 走動中：牽手的情侶一蹦一跳 */
    }
    return out;
  }
  strollT = 0;
  strollCache: Record<string, [number, number] | null> = {};
  /* 溫泉：玩家站在池子裡就是在泡；spaWith 是叫下來一起泡的家人，走出池子就散 */
  spaWith: string[] = []; wasPool = false; soakAt = 0;
  inPool() { if (this.probing) return false; const S = this.S, W = springWater(S.spring || 0); return S.map === 'farm' && !!S.spring && S.x >= W.x0 && S.x <= W.x1 && S.y >= W.y0 && S.y <= W.y1; }
  /* 池子裡給人坐的位置：避開玩家那格，從中間往外排 */
  poolSeats(n: number, crowd = n): [number, number][] {
    const R = springWater(this.S.spring || 0), cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, all: [number, number][] = [];
    for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) if (!(x === this.S.x && y === this.S.y)) all.push([x, y]);
    /* 隔一格坐（棋盤格先坐滿才坐中間的空位），人多也不會擠成一團 */
    /* 12-18 池子變大：位子夠就隔兩格坐（每排錯開），人在自己位子左右游也碰不到旁邊的人；不夠才退回棋盤格 */
    const g3 = (p: [number, number]) => (p[0] - R.x0 + ((p[1] - R.y0) & 1 ? 1 : 0)) % 3 === 0, wide = all.filter(g3).length >= crowd;
    const gap = (p: [number, number]) => wide ? (g3(p) ? 0 : ((p[0] + p[1]) & 1) ? 2 : 1) : ((p[0] + p[1]) & 1) && R.w * R.h > 2 * crowd + 1 ? 1 : 0;
    all.sort((a, b) => gap(a) - gap(b) || Math.hypot(a[0] - cx, (a[1] - cy) * 1.6) - Math.hypot(b[0] - cx, (b[1] - cy) * 1.6) || a[0] - b[0]);
    return all.slice(0, n);
  }
  /* 往哪個方向散步：照名字固定選一個方向，路上 3 格都走得過去才走（走不過去就減到 2 格，再不行就不走） */
  strollOff(id: string, x: number, y: number): [number, number] | null {
    const key = this.S.map + id + x + ',' + y;
    if (key in this.strollCache) return this.strollCache[key];
    const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]], s = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
    let res: [number, number] | null = null;
    for (let i = 0; i < 4 && !res; i++) { const [dx, dy] = dirs[(s + i) % 4]; for (const n of [3, 2]) { let ok = true; for (let j = 1; j <= n; j++) if (!this.walkable(x + dx * j, y + dy * j) || !this.walkable(x + 1 + dx * j, y + dy * j)) ok = false; if (ok) { res = [dx * n, dy * n]; break; } } }
    return (this.strollCache[key] = res);
  }
  people(): Person[] {
    return this.peopleAll().map((p) => {
      const N = npc(this.S, p.id), T = TALK[p.id];
      const mark = !N.met || (!!T && !!eventReady(this.S, p.id)) || !!coupleScene(this.S, p.id) || !!sideReadyOf(this.S, p.id, this.handNow());
      const mate = (p as { pairImg?: string }).pairImg?.split('/').pop()!.replace('.webp', '').split('_')[1];
      return { ...p, img: (p as { bath?: boolean }).bath ? 'chibi/bath/' + p.id + '.webp' : chibi(p.id), name: castOf(p.id).name + (mate ? ' ♥ ' + castOf(mate).name : ''), mark };
    });
  }
  /* 工作台（她 12-17：要有個做東西的地方）：合成書、裁縫台都從這裡進 */
  workbench() {
    sheet('🔨 工作台', '在這裡做東西：手工藝、布料、果樹肥、蜂箱、學會的現代手工；研究現代手工和發明，或是到裁縫台自己設計外觀。吃的都在灶台做。', [
      { text: '🧰 合成書', cls: 'main', onClick: () => { setTimeout(() => T.craftBook(this, () => this.workbench()), 0); } },
      { text: '📒 穿越者筆記（手工・發明）', onClick: () => { setTimeout(() => T.research(this, 'hand', () => this.workbench()), 0); } },
      { text: '🧵 裁縫台', onClick: () => { setTimeout(() => tailor(this), 0); } },
      { text: '關閉', cls: 'ghost' }]);
  }
  openWardrobe() { T.wardrobe(this); }
  openKitchen() { P.kitchen(this); }   /* 灶台（測試也從這裡開） */   /* 衣櫃（測試也從這裡開） */
  said(defaultWho: string, l: Line): Said {
    const who = l.who || defaultWho;
    if (who === 'narr') return { name: '', img: null, t: fill(this.S, defaultWho, l.t) };
    if (who === 'me') return { name: this.S.name, id: 'me', img: this.S.me?.on ? this.S.me.hero : ASSET_BASE + heroOf(this.S.look), t: fill(this.S, defaultWho, l.t) };   /* 主角說話用立繪（12-17 她要立繪回來） */
    /* 12-19 她：對話時要看得出誰在當掌櫃 → 名字後面標「🏪 顧哪間」 */
    const shop = mgrShop(this.S, who);
    return { name: castOf(who).name + (shop ? '・🏪顧' + (LOTS[shop]?.name || '店') : ''), id: who, img: ASSET_BASE + portrait(who, l.mood), t: fill(this.S, who, l.t) };
  }
  gainToast(id: string, gain: number, before: number) {
    if (gain > 0) toast('♥ ' + castOf(id).name + ' 好感 +' + gain);
    if (gain < 0) toast(castOf(id).name + ' 好感 ' + gain);
    const a = stageOf(before), b = stageOf(npc(this.S, id).aff);
    if (a !== b) toast('和' + castOf(id).name + '的關係變成「' + STAGE_NAME[b] + '」了', 3500);
  }
  /* 聊天時她在不在平常待的地方（店裡、閣裡…）：牽著手、在田裡幫忙、顧妳的店、不在這張地圖都不算 */
  talkWhere(id: string): TalkWhere {
    const S = this.S, slot = slotOf(S.minutes);
    if (inHand(S, id)) return 'hand';
    const home = slot ? homeSpot(S, id, slot) : undefined, p = this.peopleAll().find((q) => q.id === id);
    if (!home || !p || home.map !== S.map || (slot && atMgrLot(S, id, slot))) return 'away';
    return Math.hypot(p.x - home.x, p.y - home.y) <= 4 ? 'home' : 'away';
  }
  talkTo(id: string) {
    if (!npc(this.S, id).met) { const gr = newYearGreet(this.S, id); if (gr) setTimeout(() => toast(gr, 3500), 300); }
    if (id === 'tavern') { const e = storyCheck(this.S, 'npc:tavern'); if (e) { this.runStory(e); return; } }
    const cs = coupleScene(this.S, id);
    if (cs) { this.playScene([{ title: cs.title, t: '' }, ...cs.lines].filter((l) => l.t || l.title), () => { cs.done(); this.save(); banner('💞 ' + cs.title); this.afterTalk(); }); return; }
    const mk = makeUp(this.S, id);
    if (mk) { const b0 = npc(this.S, id).aff - 2; play([this.said(id, { t: mk, mood: 'shy' })], () => { this.gainToast(id, 2, b0); this.save(); }); return; }
    const before = npc(this.S, id).aff, r = talk(this.S, id, this.talkWhere(id));
    if (r.kind === 'lines') {
      const lines = r.lines.map((l) => this.said(id, l));
      if (r.title) memoNote(this.S, '和' + castOf(id).name + '：' + r.title);
      if (r.title) lines.unshift({ name: '', img: null, t: '✦ ' + castOf(id).name + '・' + r.title + ' ✦' });
      play(lines.slice(0, -1), () => this.after(id, lines[lines.length - 1], () => { this.gainToast(id, r.gain, before); if (r.up) banner(r.up); }));
    } else {
      const q = r.choice.q.map((l) => this.said(id, l));
      play(q.slice(0, -1), () => ask(q[q.length - 1], r.choice.opts.map((o) => o.t), (i) => {
        const a = answer(this.S, id, r.choice, i), ls = a.lines.map((l) => this.said(id, l));
        play(ls.slice(0, -1), () => this.after(id, ls[ls.length - 1], () => { this.gainToast(id, a.gain, before); if (a.up) banner(a.up); }));
      }));
    }
  }
  /* 最後一句停著，下面放「送禮」「再見」 */
  after(id: string, last: Said, done: () => void) {
    done();
    const opts: string[] = [];
    if (canGift(this.S, id) && giftables(this.S).length) opts.push('送禮物');
    const N = npc(this.S, id); if (N.aff >= 30 || N.joined || N.married) opts.push('💞 關係');
    const sk = sideReadyOf(this.S, id, this.handNow()); if (sk) opts.unshift('🌸 心願：' + SIDE_Q[sk].name);
    if (canHand(this.S, id)) opts.push(inHand(this.S, id) ? '🤝 放開手' : '🤝 牽手');
    if (id === 'mayor' && this.S.debt > 0) opts.unshift('💰 還錢（還欠 ' + moneyText(this.S.debt) + '）');   /* 她 12-17：收錢的地方要統一 → 跟程硯之說話也能開同一個還錢窗口 */
    if (aiCan(id)) opts.push('💬 多聊幾句');
    if (!opts.length) { play([last]); return; }
    opts.push('再見');
    ask(last, opts, (i) => { const o = opts[i]; if (o.startsWith('💰')) P.mayorOffice(this); if (o === '送禮物') this.giftTo(id); if (o === '💞 關係') bondPanel(this, id); if (o.startsWith('🌸')) playSide(this, sk); if (o.startsWith('🤝')) this.toggleHand(id); if (o === '💬 多聊幾句') { aiChat(this.S, id, this.M.name, () => this.afterTalk()); return; } this.afterTalk(); });
  }
  giftTo(id: string) {
    /* 她 12-19：預設只列她喜歡的，其他收在「全部」 */
    const all = giftables(this.S), rank = { love: 0, hint: 1, like: 2, '': 3 } as const;
    const tag = (k: string) => giftTag(this.S, id, k);
    const fav = all.filter((k) => tag(k)).sort((a, b) => rank[tag(a)] - rank[tag(b)]);
    const card = (k: string) => {
      const t = tag(k);
      const el = h('div', { class: 'item tap' + (t ? ' fav' : '') }, P.icon(k), GOODS[k]?.name + ' ×' + this.S.bag[k], t ? h('div', { class: 'favtag' }, t === 'love' ? '❤️ 最愛' : t === 'hint' ? '💡 聽說最想要' : '💗 喜歡') : '');
      el.onclick = () => {
        closeSheet();
        const before = npc(this.S, id).aff, r = give(this.S, id, k);
        play([this.said(id, { t: r.line, mood: r.gain >= 8 ? 'laugh' : r.gain > 0 ? 'smile' : 'angry' })], () => { this.gainToast(id, r.gain, before); if (r.up) banner(r.up); });
      };
      return el;
    };
    const box = h('div', { class: 'grid' }), wrap = h('div', {});
    const show = (list: string[]) => { box.replaceChildren(...list.map(card)); };
    const nm = castOf(id).name;
    if (fav.length) {
      show(fav);
      const more = h('button', { class: 'ghost giftmore' }, '看全部（' + all.length + ' 樣）');
      more.onclick = () => { show([...fav, ...all.filter((k) => !tag(k))]); more.remove(); };
      wrap.append(box, all.length > fav.length ? more : '');
    } else {
      const tip = h('p', { class: 'gifttip' }, '背簍裡沒有' + nm + '特別喜歡的東西。');
      const more = h('button', { class: 'ghost giftmore' }, '看全部（' + all.length + ' 樣）');
      more.onclick = () => { show(all); more.remove(); };
      wrap.append(tip, box, more);
    }
    sheet('送什麼給' + nm + '？', wrap, [{ text: '關閉', cls: 'ghost' }]);
  }
  /* 聊完：好感變了可能冒出新心願 */
  afterTalk() { const f = sideScan(this.S); if (f.length) banner('🌸 新心願：' + f.map((k) => castOf(k.split('_')[0]).name + '「' + SIDE_Q[k].name + '」').join('、') + '（選單 → 任務簿）'); }
  handNow(): HandNow { return { ids: handIds(this.S), spot: handIds(this.S).length ? handSpot(this.M, this.S.x, this.S.y) : '' }; }
  toggleHand(id: string) { toast('🤝 ' + castOf(id).name + '：' + toggleHand(this.S, id, { x: this.S.x, y: this.S.y })); this.hudCache = ''; }
  afterRepay() { const e = storyCheck(this.S, 'debt'); if (e) { closeSheet(); setTimeout(() => this.runStory(e), 0); } }
  /* 播一段主線：台詞 → 做完的獎勵 → 章節大圖 → 接下來要選的 */
  runStory(e: StoryEv, after?: () => void) {
    const fin = () => {
      const tl = e.cg?.title || e.lines.find((l) => l.title)?.title; if (tl) memoNote(this.S, tl.replace(/\s+/g, ' '));
      e.done(); this.save(); this.updateHud();
      if (e.banner) banner(e.banner);
      const next = () => { if (e.next === 'c4choose') T.c4Choose(this); else after?.(); };
      if (e.cg) { const body = h('div', { class: 'cg' }, cgMedia(e.cg.img, e.cg.video), h('p', {}, e.cg.text)); sheet(e.cg.title, body, [{ text: '好', cls: 'main' }], next); }
      else next();
    };
    if (e.lines.length) this.playScene(e.lines, fin); else fin();
  }

  lowq = settings().lowq; tipAcc = 0;
  frame = (t: number) => {
    if (!this.running) return;
    if (this.lowq && t - this.last < 30) { this.raf = requestAnimationFrame(this.frame); return; }   /* 低畫質：一秒約 30 張 */
    const dt = Math.min(100, t - this.last); this.last = t;
    this.step(dt);
    const ctx = this.ctx, now = t / 1000;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = this.M.outdoor ? '#2d3a26' : '#2a1d12'; ctx.fillRect(0, 0, this.vw, this.vh);
    drawWorld(ctx, this.S, this.M, this.view(), this.A, now, this.people(), this.scene());
    if (this.M.outdoor && this.M.id !== 'mine') drawSky(ctx, this.S, this.vw, this.vh, now);
    this.updateHud(true);
    playMusic(musicKey(this.S.map, this.S.minutes, this.S.day));   /* 地圖、時段換曲（18 點天黑換夜曲） */
    this.raf = requestAnimationFrame(this.frame);
  };
  step(dt: number) {
    const A = this.A, S = this.S;
    soakField(S);   /* 水車、下雨：整片田隨時都濕（她 12-18） */
    if (this.fly) { this.flyStep(); return; }
    this.dragStep();
    if (this.route.length) {
      const [nx, ny] = this.route[0];
      if (!this.walkable(nx, ny)) { this.route = []; this.goal = null; A.moving = false; }
      else {
        this.face(nx, ny);
        const dx = nx - A.fx, dy = ny - A.fy, dist = Math.hypot(dx, dy), stepLen = SPEED * dt / 1000 * (this.towUntil > performance.now() ? this.towFast : 1);
        A.moving = true;
        if (dist <= stepLen) { const fromExit = this.isExit(S.x, S.y); A.fx = nx; A.fy = ny; S.x = nx; S.y = ny; this.route.shift(); if (!this.route.length) { A.moving = false; if (!this.goal && !fromExit && this.isExit(nx, ny)) { this.warp(this.M.warps[ny * this.M.w + nx]); return; } this.arrive(); } }
        else { A.fx += dx / dist * stepLen; A.fy += dy / dist * stepLen; }
      }
    } else A.moving = false;
    A.pose = fishing() ? 'fish' : '';
    if (sheetOpen() || talking()) return;
    const sec = dt / 1000;
    stepAnimals(S, this.M, sec);
    stepCrew(S, sec, () => this.updateHud());
    stepHand(S, A.fx, A.fy, S.x, S.y, sec);
    stepBugs(S, this.M, sec, A.fx, A.fy, A.moving);
    stepWild(S, this.M, sec, A.fx, A.fy);
    stepFolk(S, this.M, sec, (x, y) => this.walkable(x, y), { x: S.x, y: S.y });
    const fr = stepFishing(S, sec);
    if (fr && fishLoop() && !('legend' in fr && fr.legend)) this.recastAt = performance.now() + 1100;   /* 連續釣魚：釣到或跑掉都再拋一竿；傳說先停下來看特效，看完才接著釣（上面 show 裡） */
    if (this.recastAt && !fishing() && performance.now() >= this.recastAt && !sheetOpen() && !talking()) {
      const L = this.lastCast; this.recastAt = 0;
      if (L && L.map === S.map && L.px === S.x && L.py === S.y && !this.route.length && !this.job) this.waterAt(L.x, L.y, true);
    }
    if (fr) {
      if ('lost' in fr) { sfx('miss'); toast(fr.lost); }
      else if (fr.legend) { const L = fr.legend, show = () => legendFx(L.k, L.name, L.drop, L.got, () => { toast('得到' + GOODS[L.drop].name + '（' + GOODS[L.drop].sell + ' 文），放進背簍了', 3500); if (fr.banner) banner(fr.banner); const C = this.lastCast; if (fishLoop() && C && C.map === this.S.map) setTimeout(() => { if (!fishing() && !this.route.length && !this.fly) this.fishTo(C.x, C.y); }, 1200); });   /* 連續釣魚：傳說拉上來、特效看完，走回岸邊接著釣 */ if (L.k === 'leg_dragon') { toast('🐉 青龍一扭身——把妳整個人帶上了天！', 3000); this.dragonRide(show); } else { if (L.k === 'leg_whale') { this.tow(); setTimeout(show, 1200); } else { toast('牠猛地一扯——連人帶竿被拖著走了好幾步！', 2500); this.tow(3, 1); setTimeout(show, 1200); } }   /* 鯨王、農場傳說：先看到被拖著走，再出登場特效（12-19 改，以前特效會蓋住拖人） */ }
      else { sfx('catch'); A.show = { k: fr.k, t0: performance.now(), until: performance.now() + 1800 }; if (fr.big) banner(fr.msg); else toast(fr.msg); if (fr.banner) banner(fr.banner); if (fr.duck) toast('胖鴨放進背簍了：可以賣、送人，或到牧場告示牌放進雞舍養', 4000); }
      this.updateHud();
    }
    { const pool = this.inPool(); A.bath = pool; if (pool && this.wasPool) { const [g, at] = soakTrickle(S, this.soakAt); this.soakAt = at; if (g > 0) { this.updateHud(); this.save(); } } if (pool !== this.wasPool) { this.wasPool = pool; if (pool) { this.soakAt = soakClock(S); const gain = soakOnce(S), hd = handIds(S), got = soakWith(S, hd); if (gain > 0 || got.length) { this.save(); this.updateHud(); } toast('♨ 泡進溫泉了，' + (gain > 0 ? '體力 +' + gain : gain < 0 ? '今天已經泡過，體力明天再回' : '體力是滿的，今天的次數先留著') + (hd.length ? '。' + hd.map((id) => castOf(id).name).join('、') + '也跟著泡進來' + (got.length ? '（好感 +4）' : '') : spaInvitable(S).length ? '。點池子可以叫家人朋友一起泡' : ''), 3500); } else this.spaWith = []; } }
    this.minAcc += dt; this.saveAcc += dt;
    while (this.minAcc >= MS_PER_MIN) {
      this.minAcc -= MS_PER_MIN; S.minutes++;
      if (S.minutes === 18 * 60 && !S.tips.night && !pro()) { S.tips.night = 1; toast('天黑了。回家點床就能睡覺、存檔', 5000); }
      if (S.minutes >= DAY_END) { this.sleep(true); break; }
      if (this.M.outdoor && this.M.id !== 'mine' && S.story.starSeen !== S.day) { const sm = starMinute(S); if (sm > 0 && S.minutes >= sm && S.minutes < sm + 90) { S.story.starSeen = S.day; this.starWish(); break; } }
    }
    this.tipAcc += dt; if (this.tipAcc > 1000) { this.tipAcc = 0; tipTick(S, this.M.id, !!this.M.outdoor, performance.now()); }
    if (this.saveAcc >= AUTOSAVE_MS) { this.saveAcc = 0; dexScan(S); this.save(); }
  }
}

/* 預先載入常用圖，進遊戲時不會一格一格冒出來 */
export function warmImages(look: string) {
  for (const p of ['bld/home1.webp', 'bld/coop.webp', 'bld/barn.webp', 'props/pine.webp', 'props/willow.webp', 'props/pear.webp', 'props/well.webp', 'props/sign.webp',
    'props/weed.webp', 'props/stone.webp', 'props/rock.webp', 'props/stump.webp', 'props/branch2.webp', 'props/c_sprout.webp', 'props/c_young.webp',
    'props/i_bed1.webp', 'props/i_stove.webp', 'props/i_table.webp', 'props/i_wardrobe.webp', 'props/i_workbench.webp', 'animal/chicken.webp',
    'chibi/' + look + '/walk.webp', 'chibi/bath/' + look + '.webp', heroOf(look), ...['hoe', 'water'].filter((a) => POSES.has(look + '/' + a)).map((a) => 'chibi/' + look + '/' + a + '.webp')]) img(p);
}

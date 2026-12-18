/* 後山礦坑（她 12-16 大更新 C）：從後山北邊石壁的洞口進去，一層層往下挖。
   每層一張小地圖：敲石頭（小石 2 體力、大石要十字鎬 4 體力）掉礦，越深越好；其中一顆石頭底下藏著往下的梯子，每層一個寶箱。
   第 5 層（最深處）有升降籃，下次可以直接下到那層。地圖用 floor＋天數當亂數種子，同一天同一層長一樣。
   鬆土（她 12-17：鋤頭沒用→要「往下挖的挑戰」）：每層幾堆鬆土，用鋤頭挖：挖出黏土、古錢、山貨，越深越好；梯子也可能埋在土裡；
   鋤頭越好越省力、挖到好東西機會越高，銅鋤以上還可能直接「挖穿」到下一層。
   5 層（她 12-18）：原本 30 層壓成 5 層，掉落、寶箱照「原本相當於第幾層」（deep）換算，最深處一樣有原本第 30 層的好東西。
   樓梯保留（她 12-18）：每層挖到過的梯子（或挖穿的洞）記在 stairs，之後每天再來梯子都在同一格、直接露出來；石頭、鬆土、寶箱照舊每天重生。 */
import { itemName } from '../data/items';
import { moneyText } from './calendar';
import { addItem, spend, toolLv } from './farm';
import { rng } from './rng';
import { addStat } from './skills';
import type { DebrisKind, GameState } from './state';
import type { MapData } from '../world/types';

export interface MineState { floor: number; best: number; day: number; deb: Record<number, DebrisKind>; ladder: number; open: boolean; chest: number; got: boolean; dirt?: Record<number, 1>; opened?: { day: number; floors: number[] }; stairs?: Record<number, number>; }
export const MW = 18, MH = 14, MINE_MAX = 5;
/* 第 5 層最下面兩排是地下暗河（她 12-18 要加），可以釣魚：盲眼魚、白玉蟹、夜明魚、腔棘古魚 */
export const RIVER_Y = MH - 3, CAVE_SIGN = { x: 16, y: MH - 4 };
/* 這層相當於原本 30 層礦坑的第幾層：第 1 層＝1、第 5 層＝30 */
export const deep = (floor: number) => 1 + (Math.min(floor, MINE_MAX) - 1) * 29 / (MINE_MAX - 1);
export const MINE_ENTRY = { x: 1, y: 2 };

export function buildMine(floor: number, day: number): MapData {
  const t: string[] = [], r = rng(floor * 977 + day * 31 + 5);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) t[y * MW + x] = x === 0 || y === 0 || x === MW - 1 || y === MH - 1 || y === 1 ? 'c' : 'm';
  for (let i = 0; i < 6 + Math.min(10, Math.round(deep(floor))); i++) {   /* 石柱 */
    const x = 2 + Math.floor(r() * (MW - 4)), y = 3 + Math.floor(r() * (MH - 5));
    if (Math.abs(x - MINE_ENTRY.x) + Math.abs(y - MINE_ENTRY.y) > 3) t[y * MW + x] = 'c';
  }
  if (floor === MINE_MAX) for (let y = RIVER_Y; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) t[y * MW + x] = 'w';
  t[1 * MW + 1] = 'E';
  const signs: Record<number, string> = {};
  if (floor === MINE_MAX) { t[CAVE_SIGN.y * MW + CAVE_SIGN.x] = 'n'; signs[CAVE_SIGN.y * MW + CAVE_SIGN.x] = '@cave'; }
  return { id: 'mine', name: '礦坑・第 ' + floor + ' 層', w: MW, h: MH, tiles: t, signs, warps: { [1 * MW + 1]: { to: 'hill', x: 2, y: 2, name: '後山' } }, buildings: [], homes: [], bldAt: {}, outdoor: true, entry: MINE_ENTRY };
}

/* 進新的一層：撒石頭、藏梯子、放寶箱 */
export function enterFloor(S: GameState, floor: number, M: MapData) {
  const r = rng(floor * 131 + S.day * 7 + 3), deb: Record<number, DebrisKind> = {}, free: number[] = [];
  for (let y = 2; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) { const k = y * MW + x; if (M.tiles[k] === 'm' && Math.abs(x - MINE_ENTRY.x) + Math.abs(y - MINE_ENTRY.y) > 1) free.push(k); }
  for (const k of free) if (r() < 0.32) deb[k] = r() < 0.25 + Math.min(0.35, deep(floor) * 0.02) ? 'rock' : 'stone';
  const dirt: Record<number, 1> = {};
  for (const k of free) if (!deb[k] && r() < 0.1) dirt[k] = 1;
  if (S.mine?.open && S.mine.stairs?.[S.mine.floor] == null) keepStairs(S.mine);   /* 舊存檔：當時那層已經挖開的梯子也記起來 */
  const bottom = floor >= MINE_MAX;   /* 12-18 她說：第 5 層已經是底，不再藏往下的梯子 */
  const kept = bottom ? undefined : S.mine?.stairs?.[floor];
  if (kept != null) { if (M.tiles[kept] === 'c') M.tiles[kept] = 'm'; delete deb[kept]; delete dirt[kept]; }
  const hide = Object.keys(deb).map(Number).concat(Object.keys(dirt).map(Number));
  const roll = hide.length ? hide[Math.floor(r() * hide.length)] : free[free.length - 1];
  const ladder = bottom ? -1 : kept ?? roll;
  const empty = free.filter((k) => !deb[k] && !dirt[k] && k !== ladder);
  const chest = empty.length ? empty[Math.floor(r() * empty.length)] : -1;
  const best = Math.max(S.mine?.best || 0, floor);
  /* 寶箱一天每層只開一次：出去再進來（或坐升降籃回來）同一層的寶箱還是空的，不然可以一直進出刷錢 */
  const opened = S.mine?.opened?.day === S.day ? S.mine.opened : { day: S.day, floors: [] };
  if (S.mine?.got && S.mine.day === S.day && !opened.floors.includes(S.mine.floor)) opened.floors.push(S.mine.floor);
  const stairs = { ...(S.mine?.stairs || {}) };
  if (bottom) delete stairs[floor];
  S.mine = { floor, best, day: S.day, deb, ladder, open: !bottom && !deb[ladder] && !dirt[ladder], chest, got: opened.floors.includes(floor), dirt, opened, stairs };
  if (S.mine.open) keepStairs(S.mine);
}
/* 記住這層的梯子在哪（之後每天都在） */
function keepStairs(m: MineState) { (m.stairs ||= {})[m.floor] = m.ladder; }
export const lifts = (S: GameState) => { const out = [1]; for (let f = 5; f <= Math.min(MINE_MAX, S.mine?.best || 0); f += 5) out.push(f); return out; };

/* 古物（她 12-18：後山礦場多一些老舊古蹟物品，機率小一點）。[代號, 第幾層起, 權重]：越深越多種、越值錢的越少 */
export const RELICS: [string, number, number][] = [
  ['relic_shard', 1, 30], ['relic_coin', 1, 26], ['relic_arrow', 2, 18], ['relic_tile', 2, 14], ['relic_mirror', 3, 9], ['relic_jue', 3, 6],
  ['relic_bi', 4, 4], ['relic_slips', 4, 3], ['relic_sword', 5, 2], ['relic_ding', 5, 1.2], ['relic_tiger', 5, 0.5]
];
/* 挖鬆土 4%～7%、敲石頭 1.5%～3%（越深越高）；虎符只在鬆土裡 */
export const relicOdds = (floor: number, dirt: boolean) => (dirt ? 0.04 + (Math.min(floor, MINE_MAX) - 1) * 0.0075 : 0.015 + (Math.min(floor, MINE_MAX) - 1) * 0.00375);
export function pickRelic(floor: number, roll: number, dirt = true): string {
  const pool = RELICS.filter(([k, f]) => f <= floor && (dirt || k !== 'relic_tiger')), total = pool.reduce((a, r) => a + r[2], 0);
  let r = roll * total;
  for (const [k, , w] of pool) { r -= w; if (r <= 0) return k; }
  return pool[pool.length - 1][0];
}
const relicMsg = (k: string) => '🏺 咦，' + (k === 'relic_tiger' || k === 'relic_ding' || k === 'relic_sword' ? '底下露出一角金光……' : '土裡埋著一樣老東西……') + '挖到古物「' + itemName(k) + '」！';

/* 一顆石頭掉什麼：越深越好 */
function loot(floor: number, big: boolean, roll: number): [string, number] {
  const D = deep(floor), d = D / 30, r = roll - (big ? 0.15 : 0) - d * 0.2;
  /* 玉石另外算機率（舊寫法深層大石頭會到四成），最深處大石頭最多 8% */
  if (D >= 8 && roll < 0.02 + d * 0.04 + (big ? 0.02 : 0)) return ['ore_jade', 1];
  if (r < 0.22) return ['ore_iron', D >= 5 ? 2 : 1];
  if (r < 0.45) return ['ore_copper', big ? 2 : 1];
  if (r < 0.62) return ['coal', 1];
  return ['stone', big ? 3 : 1];
}
export function mineRock(S: GameState, k: number): { ok: boolean; msg: string } {
  const m = S.mine; if (!m) return { ok: false, msg: '' };
  const kind = m.deb[k]; if (!kind) return { ok: false, msg: '' };
  const big = kind === 'rock';
  if (big && !toolLv(S, 'pick')) return { ok: false, msg: '大石頭太硬了，要有十字鎬' };
  if (!spend(S, big ? 4 : 2)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
  delete m.deb[k];
  const [it, n] = loot(m.floor, big, Math.random());
  addItem(S, it, n); addStat(S, 'forage');
  let msg = (it === 'stone' ? '敲下石料' : '挖到' + itemName(it)) + ' ×' + n;
  if (Math.random() < relicOdds(m.floor, false)) { const rk = pickRelic(m.floor, Math.random(), false); addItem(S, rk, 1); addStat(S, 'relic'); msg += '\n' + relicMsg(rk); }
  if (k === m.ladder) { m.open = true; keepStairs(m); msg += '　🪜 石頭底下有往下的梯子！'; }
  return { ok: true, msg };
}
/* 鬆土：用鋤頭挖 */
function dirtLoot(floor: number, hoe: number, roll: number): [string, number] | ['cash', number] {
  const D = deep(floor), r = roll - (hoe - 1) * 0.06 - D / 30 * 0.15;
  /* 人參、松露另外算機率（舊寫法鋤頭滿級深層會到四成）：人參最多約 5%、松露最多約 9% */
  const d = D / 30, gin = D >= 10 ? 0.015 + d * 0.02 + (hoe - 1) * 0.005 : 0;
  if (roll < gin) return ['ginseng', 1];
  if (D >= 6 && roll < gin + 0.03 + d * 0.03 + (hoe - 1) * 0.005) return ['truffle', 1];
  if (r < 0.3) return ['cash', 20 + Math.round(D) * 12];
  if (r < 0.5) return ['ore_copper', 1];
  if (r < 0.62) return ['coal', 1];
  return ['clay', 1 + (roll < 0.8 ? 0 : 1)];
}
export const dirtCost = (S: GameState) => (toolLv(S, 'hoe') >= 3 ? 1 : 2);
export function digDirt(S: GameState, k: number, roll = Math.random(), through = Math.random(), relic = Math.random()): { ok: boolean; msg: string; fell?: boolean } {
  const m = S.mine; if (!m?.dirt?.[k]) return { ok: false, msg: '' };
  if (!spend(S, dirtCost(S))) return { ok: false, msg: '累壞了，回家睡一覺吧' };
  delete m.dirt[k];
  const hoe = Math.max(1, toolLv(S, 'hoe'));
  const got = dirtLoot(m.floor, hoe, roll);
  let msg: string;
  if (got[0] === 'cash') { S.money += got[1]; msg = '🪙 挖出一串古錢，換了 ' + moneyText(got[1]); }
  else { addItem(S, got[0], got[1]); msg = '挖出' + itemName(got[0]) + ' ×' + got[1]; }
  addStat(S, 'forage');
  if (relic < relicOdds(m.floor, true)) { const rk = pickRelic(m.floor, relic / relicOdds(m.floor, true)); addItem(S, rk, 1); addStat(S, 'relic'); msg += '\n' + relicMsg(rk); }
  if (k === m.ladder) { m.open = true; keepStairs(m); msg += '　🪜 土底下埋著往下的梯子！'; }
  else if (!m.open && m.floor < MINE_MAX && hoe >= 2 && through < 0.05 + (hoe - 2) * 0.04) { m.ladder = k; m.open = true; keepStairs(m); msg += '　🕳 一鋤頭下去，挖穿了！底下就是下一層'; return { ok: true, msg, fell: true }; }
  return { ok: true, msg };
}
export function openChest(S: GameState): string {
  const m = S.mine; if (!m || m.got) return '';
  m.got = true;
  if (m.opened?.day === S.day) m.opened.floors.push(m.floor); else m.opened = { day: S.day, floors: [m.floor] };
  const r = rng(m.floor * 53 + S.day), D = deep(m.floor), cash = Math.round(60 * D) + Math.floor(r() * 100);
  const pool = D >= 20 ? ['ore_jade', 'coral', 'ginseng', 'k_jade'] : D >= 10 ? ['ore_jade', 'ginseng', 'truffle', 'silk'] : ['ore_iron', 'honey', 'herb', 'resin'];
  const it = pool[Math.floor(r() * pool.length)];
  S.money += cash; addItem(S, it, 1);
  /* 第 3 層以下的寶箱四分之一會多一樣古物 */
  const rk = m.floor >= 3 && r() < 0.25 ? pickRelic(m.floor, r(), false) : '';
  if (rk) { addItem(S, rk, 1); addStat(S, 'relic'); }
  return '📦 打開寶箱：' + moneyText(cash) + '＋' + itemName(it) + (rk ? '＋古物「' + itemName(rk) + '」🏺' : '') + (m.floor === MINE_MAX ? '\n箱底壓著一張發黃的紙條：「礦坑最深處，前人到此一遊。」' : '');
}
export function canDescend(S: GameState): string {
  const m = S.mine; if (!m) return '';
  if (!m.open) return '梯子還埋在某顆石頭或某堆鬆土底下';
  if (m.floor >= MINE_MAX) return '再往下是地下暗河，過不去了。這裡就是礦坑最深處！（暗河裡可以釣魚）';
  return '';
}

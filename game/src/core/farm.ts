import { energyBonus, freeClear } from './wed';
import { CROPS, isCrop, type CropId } from '../data/crops';
import { GOODS } from '../data/goods';
import { AREA_N, CAN_MAX, ORE_ODDS, TOOLS, type ToolId } from '../data/nature';
import { seasonOf, weatherOf } from './calendar';
import { addStat, gainXp, skillLv } from './skills';
import type { DebrisKind, Dir, GameState, Plot } from './state';
import { fieldCells, FW, idx, isField } from '../world/farmMap';
import { tillFind } from './surprise';

export type Tool = 'hand' | 'hoe' | 'can' | 'axe' | 'pick' | 'seed';
export interface ActResult { ok: boolean; msg?: string; tool?: Tool; cost?: number; banner?: string | null; }

export const DEBRIS: Record<DebrisKind, { tool: ToolId | null; cost: number; drop: [string, number]; name: string }> = {
  weed: { tool: null, cost: 1, drop: ['grass', 2], name: '雜草' },
  branch: { tool: 'axe', cost: 1, drop: ['wood', 3], name: '樹枝' },
  stone: { tool: 'pick', cost: 2, drop: ['stone', 1], name: '石頭' },
  stump: { tool: 'axe', cost: 3, drop: ['wood', 10], name: '樹樁' },
  rock: { tool: 'pick', cost: 3, drop: ['stone', 4], name: '大石' }
};

export function addItem(S: GameState, k: string, n: number) { S.bag[k] = (S.bag[k] || 0) + n; if (S.bag[k] <= 0) delete S.bag[k]; else if (!k.startsWith('seed_')) (S.dex ||= {})[k] = 1; }
export const isRipe = (p: { crop?: CropId; grown: number }) => !!p.crop && p.grown >= CROPS[p.crop].days;
/* 12-19 研究台「暖房育苗法」（tech greenhouse）學會後，所有作物四季都能種 */
export const anySeason = (S: GameState) => S.tech.includes('greenhouse');
export const canPlantNow = (S: GameState, c: CropId) => anySeason(S) || (CROPS[c].seasons as number[]).includes(seasonOf(S.day));
export const toolLv = (S: GameState, k: ToolId) => S.tools[k] || 0;
export const canMax = (S: GameState) => CAN_MAX + 15 * (Math.max(1, toolLv(S, 'can')) - 1);
export function maxEnergy(S: GameState): number {
  const lv = skillLv(S, 'farm');
  return 100 + (lv >= 5 ? 10 : 0) + (lv >= 10 ? 10 : 0) + Math.max(0, Math.min(3, S.houseLv - 2)) * 10 + S.tonic.length * 5 + (S.vigor || 0) * 10 + Object.keys(S.festUp || {}).length * 5 + energyBonus(S);
}
export function farmCost(S: GameState, t: 'hoe' | 'can' | 'seed'): number {
  const lv = skillLv(S, 'farm');
  return t === 'seed' ? (lv >= 2 ? 0 : 1) : t === 'hoe' ? (lv >= 5 ? 1 : 2) : (lv >= 8 ? 0 : 1);
}
const TIRED = '累壞了，回家睡一覺吧';
export function spend(S: GameState, cost: number): boolean {
  if (S.energy < cost) return false;
  S.energy -= cost; return true;
}

/* 清雜物：農場和後山共用（store 是那張地圖的雜物表） */
export function clearDebris(S: GameState, store: Record<number, DebrisKind>, k: number, onHill: boolean): ActResult {
  const d = store[k], D = DEBRIS[d];
  const sword = freeClear(S) && !onHill;   /* 娶了冷月：一劍就碎 */
  if (D.tool && !toolLv(S, D.tool) && !sword) return { ok: false, msg: '沒有' + TOOLS[D.tool].name + '，' + D.name + '弄不動（徒手只能拔草）' };
  const cost = sword ? 0 : Math.max(1, D.cost - (D.tool ? Math.max(1, toolLv(S, D.tool)) - 1 : 0));
  if (!spend(S, cost)) return { ok: false, msg: TIRED };
  delete store[k]; addStat(S, 'cleared');
  const got: string[] = [];
  const give = (it: string, n: number) => { addItem(S, it, n); got.push(GOODS[it].name + '+' + n); };
  give(D.drop[0], D.drop[1]);
  if (d === 'weed' && Math.random() < 0.15) give('herb', 1);
  if (d === 'stump' && Math.random() < 0.3) give('resin', 1);
  if (d === 'rock' || d === 'stone') {
    const ore = onHill ? rollOdds(ORE_ODDS[d]) : d === 'rock' || Math.random() < 0.25 ? rollOre() : null;
    if (ore) give(ore, d === 'rock' && toolLv(S, 'pick') >= 3 ? 2 : 1);
  }
  return { ok: true, tool: D.tool === 'pick' || D.tool === 'axe' ? D.tool : 'hand', cost, msg: '清掉' + D.name + '　' + got.join(' ') };
}
function rollOdds(L: [string, number][]): string | null { let r = Math.random() * 100; for (const [k, w] of L) { r -= w; if (r < 0) return k; } return null; }
function rollOre(): string | null { const r = Math.random(); return r < 0.01 ? 'ore_jade' : r < 0.16 ? 'ore_iron' : r < 0.55 ? 'ore_copper' : null; }

/* 鋤頭、水壺升級後一次處理好幾格：3 格一排 → 3×2 → 3×3（往面對的方向） */
const DIRV: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export function areaTiles(x: number, y: number, lv: number, dir: Dir): [number, number][] {
  const n = AREA_N[lv] || 1, d = DIRV[dir], out: [number, number][] = [];
  if (n <= 1) return out;
  const depth = n >= 9 ? 3 : n >= 6 ? 2 : 1;
  for (let i = 0; i < depth; i++) for (let j = -1; j <= 1; j++) { if (!i && !j) continue; out.push([x + d[0] * i + d[1] * j, y + d[1] * i + d[0] * j]); }
  return out;
}
/* 今天田會不會自己濕：下雨或有水車（她 12-18：整片翻過的地都濕，不管有沒有種） */
export const autoWet = (S: GameState) => weatherOf(S.day) === 'rain' || S.tech.includes('waterwheel');
/* 有水車或下雨：整片田（翻過、沒翻、有沒有種）隨時都是濕的，當下就生效、不用等隔天 */
export function soakField(S: GameState): void {
  if (!autoWet(S)) return;
  for (const key in S.plots) { const p = S.plots[key]; if (!p.wet) { const k = Number(key); if (isField(k % FW, Math.floor(k / FW))) p.wet = true; } }
}
function spreadTool(S: GameState, tool: 'hoe' | 'can', x: number, y: number) {
  for (const [qx, qy] of areaTiles(x, y, toolLv(S, tool), S.dir)) {
    if (!isField(qx, qy)) continue;
    const k = idx(qx, qy), p = S.plots[k]; if (!p || S.debris[k]) continue;
    if (tool === 'hoe' && !p.till) { p.till = true; if (autoWet(S)) p.wet = true; }
    if (tool === 'can' && p.till && p.crop && !p.wet && !isRipe(p) && S.water > 0) { p.wet = true; S.water--; }
  }
}
export function growText(p: Plot): string {
  if (!p.crop) return '';
  const n = Math.max(0, CROPS[p.crop].days - p.grown);
  return !p.wet ? '還要澆 ' + n + ' 天水才能收成' : n <= 1 ? '明天就能收成！' : n + ' 天後收成';
}
/* 一株收幾個（12-17 她定：種田賺太少，收成加倍；金瓜本來就貴，維持 1 顆） */
/* 收一株稻子附帶幾份稻草（12-19 動物變多：2 → 5） */
export const STRAW = 5;
export const cropYield = (c: CropId) => (c === 'melon' ? 1 : 2);
/* 農耕熟手（12-19 她同意的種田小補）：4 級起每株固定多收 1 個、8 級起多收 2 個（金瓜不算），再疊上豐收／極品的機率 */
export const farmSure = (lv: number) => (lv >= 8 ? 2 : lv >= 4 ? 1 : 0);
function harvest(S: GameState, p: Plot): { n: number; extra: number; c: CropId; banner: string | null } {
  const c = p.crop!, lv = skillLv(S, 'farm'), r = Math.random();
  let extra = 0;
  const sure = c === 'melon' ? 0 : farmSure(lv);
  if (lv >= 6 && r < (lv - 5) * 0.03) extra = 2; else if (lv >= 3 && r < (lv >= 10 ? 0.5 : lv * 0.04)) extra = 1;
  addItem(S, c, cropYield(c) + sure + extra); if (c === 'rice') addItem(S, 'grass', STRAW);
  addStat(S, 'harvest'); p.crop = undefined; p.grown = 0; p.wet = autoWet(S);
  return { n: cropYield(c) + sure + extra, extra, c, banner: gainXp(S, 'farm', 3) };
}

/* 點一格田（或田上的雜物）：自動判斷要做什麼、用什麼工具 */
export function actOn(S: GameState, x: number, y: number): ActResult {
  if (!isField(x, y)) return { ok: false };
  const k = idx(x, y), p = S.plots[k];
  if (S.debris[k]) return clearDebris(S, S.debris, k, false);
  if (p.crop && isRipe(p)) {
    const h = harvest(S, p), nm = CROPS[h.c].name;
    return { ok: true, tool: 'hand', banner: h.banner, msg: h.extra === 2 ? '✨ 極品！' + nm + ' ×' + h.n : h.extra === 1 ? '豐收！' + nm + ' ×' + h.n : '收成 ' + nm + ' +' + h.n + (h.c === 'rice' ? '・稻草 +' + STRAW : '') };
  }
  if (!p.till) {
    const c = farmCost(S, 'hoe');
    if (!spend(S, c)) return { ok: false, msg: TIRED };
    p.till = true; if (autoWet(S)) p.wet = true; spreadTool(S, 'hoe', x, y);
    return { ok: true, tool: 'hoe', cost: c, banner: gainXp(S, 'farm', 1), msg: tillFind(S, k) || undefined };
  }
  if (!p.crop) {
    const c = S.seed;
    if (!S.bag['seed_' + c]) return { ok: false, msg: '沒有' + CROPS[c].name + '種子了，點下方 🌱 換一種' };
    if (!canPlantNow(S, c)) return { ok: false, msg: seasonOf(S.day) === 3 ? '冬天地凍，' + CROPS[c].name + '種不活（青菜、蘿蔔、稻米、小麥、茶葉、白菜冬天也能種；研究台學會「暖房育苗法」就四季都能種）' : CROPS[c].name + '這個季節種不活' };
    if (!spend(S, farmCost(S, 'seed'))) return { ok: false, msg: TIRED };
    addItem(S, 'seed_' + c, -1); p.crop = c; p.grown = 0;
    return { ok: true, tool: 'seed', banner: gainXp(S, 'farm', 1), msg: '種下' + CROPS[c].name + '，每天澆水，' + CROPS[c].days + ' 天後收成' };
  }
  if (!p.wet) {
    if (S.water <= 0) return { ok: false, msg: '水壺空了，去水井裝水' };
    const c = farmCost(S, 'can');
    if (!spend(S, c)) return { ok: false, msg: TIRED };
    p.wet = true; S.water--; spreadTool(S, 'can', x, y);
    return { ok: true, tool: 'can', cost: c, banner: gainXp(S, 'farm', 1), msg: '💧 ' + CROPS[p.crop].name + '：' + growText(p) };
  }
  return { ok: false, msg: CROPS[p.crop].name + '今天澆過了，' + growText(p) };
}

/* 一鍵農事：收成熟的、澆乾的，體力或水不夠就停 */
export function autoFarm(S: GameState): { harvested: number; watered: number; tired: boolean; dry: boolean; banners: string[] } {
  let harvested = 0, watered = 0, tired = false, dry = false;
  const banners: string[] = [];
  for (const [x, y] of fieldCells(!!S.builds.field2)) {
    const p = S.plots[idx(x, y)];
    if (!p?.crop || S.debris[idx(x, y)]) continue;
    if (isRipe(p)) { const h = harvest(S, p); harvested += h.n; if (h.banner) banners.push(h.banner); continue; }
    if (p.wet) continue;
    if (S.water <= 0) { dry = true; continue; }
    if (!spend(S, farmCost(S, 'can'))) { tired = true; continue; }
    p.wet = true; S.water--; watered++;
    const b = gainXp(S, 'farm', 1); if (b) banners.push(b);
  }
  return { harvested, watered, tired, dry, banners };
}

/* 換日時田裡的事：作物長大、下雨自動澆、雜草長回來一點（她 12-15：換季不枯萎，已經種下的照樣長到能收，只是換季後不能再種上一季的） */
export function fieldMorning(S: GameState, rainToday: boolean): { ripe: number } {
  let ripe = 0, sprout = 0;
  for (const key of Object.keys(S.plots)) {
    const k = Number(key), p = S.plots[k];
    if (p.crop && p.wet && !isRipe(p)) { p.grown++; if (S.tech.includes('compost') && !isRipe(p) && Math.random() < 0.3) p.grown++; }   /* 堆肥法：三成機會一晚長兩天 */
    p.wet = false;
    if (p.crop && isRipe(p)) ripe++;
    if (sprout < 4 && isField(k % FW, Math.floor(k / FW)) && !p.till && !p.crop && !S.debris[k] && Math.random() < 0.03) { S.debris[k] = 'weed'; sprout++; }
  }
  if (rainToday) for (const key in S.plots) { const k = Number(key); if (isField(k % FW, Math.floor(k / FW))) S.plots[key].wet = true; }
  soakField(S);   /* 下雨、水車：早上整片田都濕 */
  return { ripe };
}

export function seedChoices(S: GameState): CropId[] {
  return Object.keys(S.bag).filter((k) => k.startsWith('seed_') && isCrop(k.slice(5))).map((k) => k.slice(5) as CropId);
}

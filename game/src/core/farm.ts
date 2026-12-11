import { CROPS, isCrop, type CropId } from '../data/crops';
import { itemName } from '../data/items';
import { DAY_START, SEASONS, seasonOf, weatherOf } from './calendar';
import { hash } from './rng';
import type { DebrisKind, GameState } from './state';
import { FIELD, HOUSE, idx, isField } from '../world/farmMap';

export type Tool = 'hand' | 'hoe' | 'can' | 'axe' | 'pick' | 'seed';
export interface ActResult { ok: boolean; msg?: string; tool?: Tool; cost?: number; }

const DEBRIS: Record<DebrisKind, { tool: Tool; cost: number; drop?: [string, number]; name: string }> = {
  weed: { tool: 'hand', cost: 1, name: '雜草' },
  branch: { tool: 'hand', cost: 1, drop: ['wood', 1], name: '樹枝' },
  stone: { tool: 'pick', cost: 2, drop: ['stone', 1], name: '石頭' },
  stump: { tool: 'axe', cost: 4, drop: ['wood', 3], name: '樹樁' },
  rock: { tool: 'pick', cost: 4, drop: ['stone', 3], name: '大石' }
};

export function addItem(S: GameState, k: string, n: number) { S.bag[k] = (S.bag[k] || 0) + n; if (S.bag[k] <= 0) delete S.bag[k]; }
export const isRipe = (p: { crop?: CropId; grown: number }) => !!p.crop && p.grown >= CROPS[p.crop].days;
export const canPlantNow = (S: GameState, c: CropId) => (CROPS[c].seasons as number[]).includes(seasonOf(S.day));

function spend(S: GameState, cost: number): boolean {
  if (S.energy < cost) return false;
  S.energy -= cost; return true;
}

/* 點一格田（或田上的雜物）：自動判斷要做什麼、用什麼工具 */
export function actOn(S: GameState, x: number, y: number): ActResult {
  if (!isField(x, y)) return { ok: false };
  const k = idx(x, y), p = S.plots[k], d = S.debris[k];
  if (d) {
    const D = DEBRIS[d];
    if (!spend(S, D.cost)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
    delete S.debris[k]; S.stats.cleared++;
    if (D.drop) addItem(S, D.drop[0], D.drop[1]);
    return { ok: true, tool: D.tool, cost: D.cost, msg: D.drop ? itemName(D.drop[0]) + ' +' + D.drop[1] : undefined };
  }
  if (p.crop && isRipe(p)) {
    const c = p.crop; addItem(S, c, 1); S.stats.harvested++;
    p.crop = undefined; p.grown = 0;
    return { ok: true, tool: 'hand', msg: '收成 ' + CROPS[c].name + ' +1' };
  }
  if (!p.till) {
    if (!spend(S, 2)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
    p.till = true; return { ok: true, tool: 'hoe', cost: 2 };
  }
  if (!p.crop) {
    const c = S.seed;
    if (!S.bag['seed_' + c]) return { ok: false, msg: '沒有' + CROPS[c].name + '種子了' };
    if (!canPlantNow(S, c)) return { ok: false, msg: seasonOf(S.day) === 3 ? '冬天地凍，種不了東西' : CROPS[c].name + '這個季節種不活' };
    addItem(S, 'seed_' + c, -1); p.crop = c; p.grown = 0;
    return { ok: true, tool: 'seed', msg: '種下' + CROPS[c].name };
  }
  if (!p.wet) {
    if (!spend(S, 1)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
    p.wet = true; return { ok: true, tool: 'can', cost: 1 };
  }
  return { ok: false, msg: CROPS[p.crop].name + '：還要 ' + (CROPS[p.crop].days - p.grown) + ' 天' };
}

/* 一鍵農事：收成熟的、澆乾的，體力不夠就停 */
export function autoFarm(S: GameState): { harvested: number; watered: number; tired: boolean } {
  let harvested = 0, watered = 0, tired = false;
  for (let y = FIELD.y0; y <= FIELD.y1; y++) for (let x = FIELD.x0; x <= FIELD.x1; x++) {
    const p = S.plots[idx(x, y)];
    if (!p.crop || S.debris[idx(x, y)]) continue;
    if (isRipe(p)) { addItem(S, p.crop, 1); S.stats.harvested++; p.crop = undefined; p.grown = 0; harvested++; continue; }
    if (!p.wet) { if (spend(S, 1)) { p.wet = true; watered++; } else tired = true; }
  }
  return { harvested, watered, tired };
}

export interface MorningReport { lines: string[]; }

/* 換日：作物長大、換季枯萎、下雨自動澆、雜草長回來一點、體力回滿（熬夜倒下只回一半） */
export function nextDay(S: GameState, passedOut: boolean): MorningReport {
  const lines: string[] = [];
  const before = seasonOf(S.day);
  S.day++;
  const season = seasonOf(S.day), weather = weatherOf(S.day);
  let withered = 0, ripe = 0;
  for (const key of Object.keys(S.plots)) {
    const k = Number(key), p = S.plots[k];
    if (p.crop && p.wet && !isRipe(p)) p.grown++;
    p.wet = false;
    if (p.crop && !(CROPS[p.crop].seasons as number[]).includes(season)) { p.crop = undefined; p.grown = 0; withered++; }
    if (p.till && weather === 'rain') p.wet = true;
    if (p.crop && isRipe(p)) ripe++;
    if (!p.till && !p.crop && !S.debris[k] && hash(k, S.day) < 0.03) S.debris[k] = 'weed';
  }
  if (season !== before) lines.push(SEASONS[season] + '天到了' + (season === 3 ? '，冬天地凍不能種田' : '') + (withered ? '，' + withered + ' 株不合季節的作物枯了' : '') + '。');
  if (weather === 'rain') lines.push('今天下雨，田都澆透了。');
  if (weather === 'snow') lines.push('外面下雪了。');
  if (ripe) lines.push('田裡有 ' + ripe + ' 株可以收成。');
  S.energy = passedOut ? Math.ceil(S.maxEnergy / 2) : S.maxEnergy;
  if (passedOut) lines.unshift('昨晚熬太晚，在外面睡著了……體力只回了一半。');
  S.minutes = DAY_START; S.map = 'farm'; S.x = HOUSE.door.x; S.y = HOUSE.door.y + 1; S.dir = 'down';
  return { lines };
}

export function seedChoices(S: GameState): CropId[] {
  return Object.keys(S.bag).filter((k) => k.startsWith('seed_') && isCrop(k.slice(5))).map((k) => k.slice(5) as CropId);
}

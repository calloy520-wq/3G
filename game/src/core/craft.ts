import { houseMult, toolMult, toolOreLess } from './wed';
import { off } from './town';
import { GOODS } from '../data/goods';
import { FISH, HOUSES, SEA_FISH, SMITH_Q, TOOL_TIER, TOOL_UP, TOOLS, type FishDef, type ToolId, type Water } from '../data/nature';
import { HOME_DISHES } from '../data/recipes';
import { seasonOf } from './calendar';
import { addItem, maxEnergy, spend, toolLv } from './farm';
import { addStat, gainXp, skillLv } from './skills';
import type { GameState } from './state';

/* ---------- 工具升級：釣竿、捕蟲網找木匠公輸妍，其他找鐵匠鐵英姊；交出去隔天早上送到 ---------- */
export const toolBy = (k: ToolId) => (k === 'rod' || k === 'net' ? 'carpenter' : 'smith');
export const smithOpen = (S: GameState) => S.smithQ >= SMITH_Q.length;
export function toolCost(S: GameState, k: ToolId) { const u = TOOL_UP[Math.max(1, toolLv(S, k)) + 1]; return u ? { ore: u.ore, n: Math.max(1, u.n - toolOreLess(S)), money: off(S, toolBy(k), Math.round(u.money * toolMult(S))) } : null; }
export function toolEffect(k: ToolId, lv: number): string {
  if (!lv) return '';
  if (k === 'hoe') return '一次翻 ' + [1, 1, 3, 6, 9][lv] + ' 格土；礦坑挖鬆土' + (lv >= 3 ? '只要 1 體力' : '') + (lv >= 2 ? '、有機會直接挖穿到下一層' : '');
  if (k === 'can') return '一次澆 ' + [1, 1, 3, 6, 9][lv] + ' 格、裝 ' + (30 + 15 * (lv - 1)) + ' 次水';
  if (k === 'axe' || k === 'pick') return '清雜物少花 ' + (lv - 1) + ' 體力' + (lv >= 3 ? '、採集偶爾多拿' : '');
  if (k === 'rod') return lv >= 4 ? '比較容易釣到大魚，還能釣傳說之魚' : '比較容易釣到大魚';
  return '網子範圍 ' + (1.3 + 0.3 * (lv - 1)).toFixed(1) + ' 格';
}
export function orderTool(S: GameState, k: ToolId): string | null {
  const lv = toolLv(S, k);
  if (!lv) return '還沒有' + TOOLS[k].name;
  if (lv >= 4) return '已經是最好的了';
  if (S.toolSend) return S.toolSend.k === k ? '這把正在弄，明早送到' : '手上還有一把在弄，一次一把';
  const c = toolCost(S, k)!;
  if ((S.bag[c.ore] || 0) < c.n || S.money < c.money) return '材料還不夠';
  addItem(S, c.ore, -c.n); S.money -= c.money; S.toolSend = { k, lv: lv + 1, day: S.day };
  return null;
}
export function smithTurnIn(S: GameState): { ok: boolean; done: boolean; say: string } {
  const q = SMITH_Q[S.smithQ]; if (!q) return { ok: false, done: true, say: '' };
  const it = q.mat || q.ore!;
  if ((S.bag[it] || 0) < q.n) return { ok: false, done: false, say: '還不夠喔！（' + GOODS[it].name + ' ' + (S.bag[it] || 0) + '／' + q.n + '）' };
  addItem(S, it, -q.n); S.smithQ++;
  if (smithOpen(S)) { S.tools.pick ||= 1; return { ok: true, done: true, say: '' }; }
  return { ok: true, done: false, say: q.done };
}
function toolMorning(S: GameState): string[] {
  const t = S.toolSend; if (!t || t.day >= S.day) return [];
  S.toolSend = null; if (toolLv(S, t.k) < t.lv) { S.tools[t.k] = t.lv; gainXp(S, 'craft', 6 * (t.lv - 1)); }
  return ['📦 ' + (toolBy(t.k) === 'carpenter' ? '公輸妍' : '鐵英姊') + '把弄好的' + TOOL_TIER[t.lv] + TOOLS[t.k].name + '送來了：' + toolEffect(t.k, t.lv) + '。'];
}

/* ---------- 房子擴建：找公輸妍，交木料石料（後面還要礦石）＋錢，隔天早上蓋好 ---------- */
export function houseCost(S: GameState) { const H = HOUSES[S.houseLv + 1]; return H ? { wood: H.wood || 0, stone: H.stone || 0, money: off(S, 'carpenter', Math.round((H.money || 0) * houseMult(S))), ore: H.ore, oreN: H.oreN || 0 } : null; }
export function orderHouse(S: GameState): string | null {
  const c = houseCost(S); if (!c) return '已經是最大的府邸了';
  if (S.upgradeDay) return '工匠已經在蓋了，明天早上就好';
  if ((S.bag.wood || 0) < c.wood || (S.bag.stone || 0) < c.stone || S.money < c.money || (c.ore && (S.bag[c.ore] || 0) < c.oreN)) return '材料還不夠';
  addItem(S, 'wood', -c.wood); addItem(S, 'stone', -c.stone); S.money -= c.money; if (c.ore) addItem(S, c.ore, -c.oreN);
  S.upgradeDay = S.day + 1; return null;
}
function houseMorning(S: GameState): string[] {
  if (!S.upgradeDay || S.day < S.upgradeDay) return [];
  S.upgradeDay = 0; S.houseLv = Math.min(5, S.houseLv + 1);
  if (S.houseLv === 4) S.rep = (S.rep || 0) + 5; if (S.houseLv === 5) S.rep = (S.rep || 0) + 10;
  return ['🏠 工匠連夜趕工，擴建成' + HOUSES[S.houseLv].name + '了！' + HOUSES[S.houseLv].desc];
}

/* ---------- 灶台：家常菜；吃東西回體力，補品第一次吃永久 +5 體力上限 ---------- */
export const canMake = (S: GameState, need: Record<string, number>, times = 1) => Object.keys(need).every((k) => (S.bag[k] || 0) >= need[k] * times);
/* all：true＝能做多少做多少、false＝1 份、數字＝做幾份 */
export function cook(S: GameState, key: string, all: boolean | number): number {
  const r = HOME_DISHES[key]; if (!r) return 0;
  const cap = all === true ? 50 : all === false ? 1 : Math.max(0, Math.min(99, all));
  let n = 0;
  while (canMake(S, r.need) && n < cap) { for (const k of Object.keys(r.need)) addItem(S, k, -r.need[k]); n++; }
  if (n) { addItem(S, 'h_' + key, n); addStat(S, 'cooked', n); gainXp(S, 'craft', 2 * n); }
  return n;
}
export function eat(S: GameState, k: string): string | null {
  const g = GOODS[k]; if (!g?.stam || !(S.bag[k] > 0)) return null;
  addItem(S, k, -1);
  const up = !!g.tonic && !S.tonic.includes(k);
  if (up) S.tonic.push(k);
  const before = S.energy; S.maxEnergy = maxEnergy(S);
  S.energy = Math.min(Math.max(S.maxEnergy, S.energy), S.energy + g.stam);
  const gain = S.energy - before;
  return '吃了' + g.name + '，' + (gain > 0 ? '體力 +' + gain : '體力已經滿了') + (up ? '。💪 第一次吃，體力上限永久 +5！' : g.tonic ? '。補品吃過了，上限不會再加' : '');
}

/* ---------- 釣魚：挑魚＋自動判斷有沒有釣到（手動拉竿在畫面那邊） ---------- */
/* 這片水裡有哪些魚（不看季節等級）：海邊、農場的河、後山的潭各一份 */
export const fishOf = (w: Water) => (w === 'sea' ? SEA_FISH : FISH.filter((f) => !f.at || f.at.includes(w)));
export function pickFish(S: GameState, water: Water, manual: boolean): FishDef {
  const s = seasonOf(S.day), lv = skillLv(S, 'fish'), rl = Math.max(1, toolLv(S, 'rod')), all = fishOf(water);
  let pool = all.filter((f) => f.seasons.includes(s) && (!f.lv || lv >= f.lv));
  if (rl >= 4 && lv >= 7 && lv < 10) pool = pool.concat(all.filter((f) => f.legend && !pool.includes(f)));
  const sell = (f: FishDef) => GOODS[f.k].sell;
  const wt = (f: FishDef) => (manual && (sell(f) >= 300 || f.lv) ? 1.3 : 1) * f.w * (f.k === 'fish_crucian' ? Math.max(0.4, 1 - lv * 0.06 - (rl - 1) * 0.08) : 1 + (f.lv ? lv * 0.05 : 0) + (sell(f) > 200 || f.lv ? (rl - 1) * 0.15 : 0));
  let r = Math.random() * pool.reduce((a, f) => a + wt(f), 0);
  for (const f of pool) { r -= wt(f); if (r <= 0) return f; }
  return pool[0];
}
export const autoCatch = (S: GameState, f: FishDef) => Math.random() < Math.max(0.35, Math.min(0.97, 0.78 + skillLv(S, 'fish') * 0.025 + (Math.max(1, toolLv(S, 'rod')) - 1) * 0.04 - (f.diff - 1) * 0.3));
export const castCost = (S: GameState) => (skillLv(S, 'fish') >= 5 ? 1 : 2);
export function castLine(S: GameState): boolean { return spend(S, castCost(S)); }
export function landFish(S: GameState, f: FishDef, auto: boolean): { msg: string; big: boolean; banner: string | null } {
  addItem(S, f.k, 1); addStat(S, 'fish');
  const d = Math.pow(f.diff, 1.3), banner = gainXp(S, 'fish', Math.max(1, Math.round((3 + Math.round(d * 4)) * (auto ? 0.5 : 1))));
  const g = GOODS[f.k];
  if (f.legend) addStat(S, 'legend');
  return { msg: f.legend ? '🐉 傳說之魚！釣到了龍鬚鯉！' : f.duck ? '🦆 釣到一隻胖鴨？！' : (g.sell >= 300 ? '✨ 大魚上鉤！' : '釣到 ') + g.name + '（' + g.sell + ' 文）', big: g.sell >= 300 || !!f.legend, banner };
}
/* 牽手一起釣（她 12-17）：牽著的每個人有 25% 也釣到一條普通的魚（不會是傳說魚、胖鴨），給一點小加成不搶風頭 */
export function handFish(S: GameState, names: string[], water: Water, rand: () => number = Math.random): string {
  const got: string[] = [];
  for (const nm of names) {
    if (rand() >= 0.25) continue;
    let f = pickFish(S, water, false);
    if (f.legend || f.duck) f = fishOf(water).find((x) => !x.legend && !x.duck && x.seasons.includes(seasonOf(S.day))) || f;
    if (f.legend || f.duck) continue;
    addItem(S, f.k, 1); addStat(S, 'fish'); got.push(nm + '也釣到' + GOODS[f.k].name);
  }
  return got.join('、');
}
/* 捕蟲：網子範圍 */
export const netR = (S: GameState) => 1.3 + 0.3 * (Math.max(1, toolLv(S, 'net')) - 1);

export function craftMorning(S: GameState): string[] { return toolMorning(S).concat(houseMorning(S)); }

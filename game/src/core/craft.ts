import { houseMult, toolMult, toolOreLess } from './wed';
import { off } from './town';
import { GOODS } from '../data/goods';
import { BUGS, FISH, HOUSES, SEA_FISH, SMITH_Q, TOOL_TIER, TOOL_UP, TOOLS, type FishDef, type ToolId, type Water } from '../data/nature';
import { HOME_DISHES } from '../data/recipes';
import { dateOf, seasonOf, weatherOf, yearOf } from './calendar';
import { addItem, maxEnergy, spend, toolLv } from './farm';
import { addStat, gainXp, skillLv } from './skills';
import type { GameState } from './state';

/* ---------- 工具升級：釣竿、捕蟲網找木匠公輸妍（有材料當場做好）；其他找鐵匠鐵英姊（隔天早上送到） ---------- */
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
  if (S.toolSend?.k === k) return '這把正在弄，明早送到';
  if (S.toolSend && toolBy(k) === 'smith') return '手上還有一把在弄，一次一把';
  const c = toolCost(S, k)!;
  if ((S.bag[c.ore] || 0) < c.n || S.money < c.money) return '材料還不夠';
  addItem(S, c.ore, -c.n); S.money -= c.money;
  if (toolBy(k) === 'carpenter') { S.tools[k] = lv + 1; gainXp(S, 'craft', 6 * lv); }   /* 12-18 她要：公輸妍有材料就當場升好 */
  else S.toolSend = { k, lv: lv + 1, day: S.day };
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

/* ---------- 房子擴建：找公輸妍，交木料石料（後面還要礦石）＋錢，當場蓋好（12-18 她要；舊存檔施工中的照舊隔天早上好） ---------- */
export function houseCost(S: GameState) { const H = HOUSES[S.houseLv + 1]; return H ? { wood: H.wood || 0, stone: H.stone || 0, money: off(S, 'carpenter', Math.round((H.money || 0) * houseMult(S))), ore: H.ore, oreN: H.oreN || 0 } : null; }
export function orderHouse(S: GameState): string | null {
  const c = houseCost(S); if (!c) return '已經是最大的房子了';
  if (S.upgradeDay) return '工匠已經在蓋了，明天早上就好';
  if ((S.bag.wood || 0) < c.wood || (S.bag.stone || 0) < c.stone || S.money < c.money || (c.ore && (S.bag[c.ore] || 0) < c.oreN)) return '材料還不夠';
  addItem(S, 'wood', -c.wood); addItem(S, 'stone', -c.stone); S.money -= c.money; if (c.ore) addItem(S, c.ore, -c.oreN);
  houseUp(S); return null;
}
function houseUp(S: GameState) {
  S.houseLv = Math.min(5, S.houseLv + 1);
  if (S.houseLv === 4) S.rep = (S.rep || 0) + 5; if (S.houseLv === 5) S.rep = (S.rep || 0) + 10;
  S.maxEnergy = maxEnergy(S);
}
function houseMorning(S: GameState): string[] {
  if (!S.upgradeDay || S.day < S.upgradeDay) return [];
  S.upgradeDay = 0; houseUp(S);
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
/* 補品吃過沒（12-19 她：要看得出哪幾種吃過）：灶台、背簍、白芷醫館都用這個 */
export const TONICS = ['h_lobtonic', 'h_truftonic', 'h_coraltonic', 'h_dragontonic'];
export const tonicTag = (S: GameState, k: string) => !GOODS[k]?.tonic ? '' : S.tonic.includes(k) ? '💪補品 ✅已吃過' : '💪補品 ⬜未吃（上限 +5）';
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
/* 這一刻（季節、天氣、時段）這條魚／蟲出不出現 */
export function inWindow(S: GameState, d: { seasons: number[]; wx?: string; hours?: [number, number] }): boolean {
  const h = S.minutes / 60;
  return d.seasons.includes(seasonOf(S.day)) && (!d.wx || weatherOf(S.day) === d.wx) && (!d.hours || (h >= d.hours[0] && h < d.hours[1]));
}
/* 傳說（神獸、傳說蟲）每年最多一次 */
export const legendDone = (S: GameState, k: string) => S.legendYear?.[k] === yearOf(S.day);
export function legendGot(S: GameState, k: string) { (S.legendYear ||= {})[k] = yearOf(S.day); addStat(S, 'legend'); }
/* 這片水今天此刻能不能遇到神獸（等級、竿子、前置都要到） */
export function bossHere(S: GameState, water: Water): FishDef | null {
  const lv = skillLv(S, 'fish'), rl = Math.max(1, toolLv(S, 'rod'));
  return fishOf(water).find((f) => f.boss && inWindow(S, f) && !legendDone(S, f.k) && lv >= (f.lv || 0) && rl >= f.boss.rod && (!f.boss.need || !!S.dex?.[f.boss.need])) || null;
}
export function pickFish(S: GameState, water: Water, manual: boolean): FishDef {
  const lv = skillLv(S, 'fish'), rl = Math.max(1, toolLv(S, 'rod')), all = fishOf(water);
  const boss = bossHere(S, water);
  if (boss && Math.random() < boss.boss!.bite) return boss;
  let pool = all.filter((f) => !f.boss && inWindow(S, f) && (!f.lv || lv >= f.lv) && (!f.rod || rl >= f.rod));
  if (rl >= 4 && lv >= 7 && lv < 10) pool = pool.concat(all.filter((f) => f.legend && !pool.includes(f)));
  const sell = (f: FishDef) => GOODS[f.k].sell, rain = weatherOf(S.day) === 'rain';
  const wt = (f: FishDef) => (rain && f.rain ? f.rain : 1) * (manual && (sell(f) >= 300 || f.lv) ? 1.3 : 1) * f.w * (f.k === 'fish_crucian' ? Math.max(0.4, 1 - lv * 0.06 - (rl - 1) * 0.08) : 1 + (f.lv ? lv * 0.05 : 0) + (sell(f) > 200 || f.lv ? (rl - 1) * 0.15 : 0));
  let r = Math.random() * pool.reduce((a, f) => a + wt(f), 0);
  for (const f of pool) { r -= wt(f); if (r <= 0) return f; }
  return pool[0];
}
/* 釣竿越好越不會跑（她 12-18：玉釣竿跑走太多）。玉竿：大魚也頂多跑 1 成 */
const ROD_HOLD = [0, 0, 0.06, 0.12, 0.3], ROD_FLOOR = [0.35, 0.35, 0.45, 0.6, 0.9];
export const autoCatchOdds = (S: GameState, f: FishDef) => { const rl = Math.max(1, toolLv(S, 'rod')); return Math.max(ROD_FLOOR[rl], Math.min(0.98, 0.78 + skillLv(S, 'fish') * 0.025 + ROD_HOLD[rl] - (f.diff - 1) * 0.3)); };
export const autoCatch = (S: GameState, f: FishDef) => !f.boss && Math.random() < autoCatchOdds(S, f);
/* 一竿兩條（她 12-18）：玉釣竿 35% 一次釣起兩條同樣的魚（傳說、神獸、胖鴨不算） */
export const DOUBLE_ODDS = 0.35;
export const canDouble = (S: GameState, f: FishDef) => toolLv(S, 'rod') >= 4 && !f.boss && !f.legend && !f.duck;
export const castCost = (S: GameState) => (skillLv(S, 'fish') >= 5 ? 1 : 2);
export function castLine(S: GameState): boolean { return spend(S, castCost(S)); }
export function landFish(S: GameState, f: FishDef, auto: boolean, rand: () => number = Math.random): { msg: string; big: boolean; banner: string | null; legend?: { k: string; name: string; drop: string; got: string } } {
  if (f.boss) {   /* 神獸不帶走，留下寶物 */
    addItem(S, f.boss.drop, 1); addStat(S, 'fish'); legendGot(S, f.k);
    return { msg: f.boss.got + '（得到' + GOODS[f.boss.drop].name + '，' + GOODS[f.boss.drop].sell + ' 文）', big: true, banner: gainXp(S, 'fish', 40), legend: { k: f.k, name: f.boss.name, drop: f.boss.drop, got: f.boss.got } };
  }
  const two = canDouble(S, f) && rand() < DOUBLE_ODDS;
  addItem(S, f.k, two ? 2 : 1); addStat(S, 'fish', two ? 2 : 1);
  const d = Math.pow(f.diff, 1.3), banner = gainXp(S, 'fish', Math.max(1, Math.round((3 + Math.round(d * 4)) * (auto ? 0.5 : 1))));
  const g = GOODS[f.k];
  if (f.legend) addStat(S, 'legend');
  return { msg: f.legend ? '🐉 傳說之魚！釣到了龍鬚鯉！' : f.duck ? '🦆 釣到一隻胖鴨？！' : (two ? '🎣🎣 一竿兩條！' : '') + (g.sell >= 300 ? '✨ 大魚上鉤！' : '釣到 ') + g.name + (two ? ' ×2' : '') + '（' + g.sell + ' 文' + (two ? '／條' : '') + '）', big: g.sell >= 300 || !!f.legend, banner };
}
/* 牽手一起釣（她 12-17）：牽著的每個人有 25% 也釣到一條普通的魚（不會是傳說魚、胖鴨），給一點小加成不搶風頭 */
export function handFish(S: GameState, names: string[], water: Water, rand: () => number = Math.random): string {
  const got: string[] = [];
  for (const nm of names) {
    if (rand() >= 0.25) continue;
    let f = pickFish(S, water, false);
    if (f.legend || f.duck || f.boss) f = fishOf(water).find((x) => !x.legend && !x.duck && !x.boss && inWindow(S, x)) || f;
    if (f.legend || f.duck || f.boss) continue;
    addItem(S, f.k, 1); addStat(S, 'fish'); got.push(nm + '也釣到' + GOODS[f.k].name);
  }
  return got.join('、');
}
/* 捕蟲：網子範圍 */
export const netR = (S: GameState) => 1.3 + 0.3 * (Math.max(1, toolLv(S, 'net')) - 1);

/* 傳說的預兆：今天季節天氣對了、今年還沒拿過、去過那個地方，早上提一句（一天最多一句） */
export function legendOmen(S: GameState): string[] {
  const day = { ...S, minutes: 12 * 60 } as GameState, w = weatherOf(S.day), s = seasonOf(S.day);
  const fits = (d: { seasons: number[]; wx?: string }) => d.seasons.includes(s) && (!d.wx || d.wx === w);
  /* 她 12-19：預兆不要整季天天跳。只在換季第 1 天、月中第 15 天，或要下雨、下雪才出來的傳說遇到那種天氣才說 */
  const dd = dateOf(S.day), any = dd === 1 || dd === 15, ok = (d: { seasons: number[]; wx?: string }) => fits(d) && (any || (!!d.wx && d.wx !== 'sun'));   /* 晴天太常見，不算特別天氣 */
  for (const f of [...FISH, ...SEA_FISH]) if (f.boss && ok(f) && !legendDone(day, f.k) && (f.at?.includes('lake') ? S.hill : f.at ? true : S.beach)) return [f.boss.omen];
  for (const b of BUGS) if (b.legend && ok(b) && !legendDone(day, b.k) && S.hill) return [b.legend.omen];
  return [];
}
export function craftMorning(S: GameState): string[] { return toolMorning(S).concat(houseMorning(S), legendOmen(S)); }

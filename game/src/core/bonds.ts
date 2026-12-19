/* 同伴與成親：邀請、求婚（一對的要一起娶）、農場幫手做事、成親後的每天早上 */
import { ALL_COUPLES, COUPLES, COUPLE_INFO, COUPLE_VOWS, FAMILY_PAIRS, MADAM_WED, HEART_WED, JOIN, JOIN_AFF, LOVE_DAILY, LOVE_MISS, LOVE_PAIR, RING_PRICE, SHOPKEEPERS, WED, WED_AFF, type WorkMode } from '../data/bonds';
import { GOODS } from '../data/goods';
import { CAST, ta } from '../data/cast';
import { DEBRIS, addItem, autoWet, cropYield, isRipe } from './farm';
import { memoNote } from './memo';
import { addAff, castOf, npc, TALK } from './people';
import { addStat, st } from './skills';
import { smithOpen } from './craft';
import { isMgr } from './business';
import type { GameState } from './state';
import { hasFeed, loveBonus, prodOf } from './animals';
import { genderOf } from '../data/looks';
import { fieldCells, idx } from '../world/farmMap';
import { BUGS_BY_SEASON, FISH, FOOD_OF, SEA_FISH } from '../data/nature';
import { seasonOf } from './calendar';

const nm = (id: string) => castOf(id).name;
export const married = (S: GameState, id: string) => !!S.npc[id]?.married;
export const joined = (S: GameState, id: string) => !!S.npc[id]?.joined;
export const spouses = (S: GameState) => CAST.map((c) => c.id).filter((id) => married(S, id));
/* 12-19 她定：預設沒有 CP（大家單身、各自可以娶），想湊合的玩家自己牽紅線；舊存檔原本那幾對照舊（migrate 補記）。
   只記 S.story['cp_<a>+<b>']。牽了線才算一對：牽手散步、戀人劇情、要娶兩個一起娶 */
export const pairOn = (S: GameState, c: [string, string] | readonly string[]) => !!S.story['cp_' + c[0] + '+' + c[1]];
export const livePairs = (S: GameState) => COUPLES.filter((c) => pairOn(S, c));
export const mateOf = (S: GameState, id: string) => { const c = COUPLES.find((c) => c.includes(id)); return c && pairOn(S, c) ? (c[0] === id ? c[1] : c[0]) : ''; };
export const MATCH_AFF = 40;
export function canMatch(S: GameState, id: string): { show: boolean; ok: boolean; why: string; mate: string } {
  const c = COUPLES.find((c) => c.includes(id)), p = c ? (c[0] === id ? c[1] : c[0]) : '';
  if (!c || pairOn(S, c) || npc(S, id).married || npc(S, p).married) return { show: false, ok: false, why: '', mate: p };
  if (!npc(S, p).met) return { show: true, ok: false, why: '要先認識' + nm(p), mate: p };
  for (const w of [id, p]) if (npc(S, w).aff < MATCH_AFF) return { show: true, ok: false, why: nm(w) + '好感要到 ' + MATCH_AFF + '（現在 ' + npc(S, w).aff + '）', mate: p };
  return { show: true, ok: true, why: '', mate: p };
}
export function matchUp(S: GameState, id: string): { who: string; t: string; title?: string }[] | null {
  const m = canMatch(S, id); if (!m.ok) return null;
  const c = COUPLES.find((c) => c.includes(id))!, key = c.join('+');
  S.story['cp_' + key] = S.day; addAff(S, c[0], 3); addAff(S, c[1], 3); memoNote(S, '幫' + nm(c[0]) + '和' + nm(c[1]) + '牽了紅線');
  return [
    { who: 'narr', title: '牽紅線　' + (COUPLE_INFO[key]?.name || ''), t: '妳找了個藉口，把' + nm(c[0]) + '和' + nm(c[1]) + '約到醉月酒館同一張桌子，自己說要去催菜，就再也沒回來。' },
    { who: 'narr', t: '躲在門簾後面偷看：兩個人先是誰也不看誰，後來不知道誰先笑了出來。那壺酒，一直喝到打烊。' },
    { who: 'narr', t: '隔天傍晚，鎮上的人看見兩人並肩走過街口。' + nm(c[0]) + '和' + nm(c[1]) + '，成了一對。' }
  ];
}
export const coupleKey = (id: string) => COUPLES.find((c) => c.includes(id))?.join('+') || '';
const family = (a: string, b: string) => FAMILY_PAIRS.some((p) => p.includes(a) && p.includes(b));

/* 心事都看過＋她最喜歡的東西每樣都送過（香凝閣的姑娘要證明真心） */
export function heartWed(S: GameState, id: string): boolean {
  const N = npc(S, id), T = TALK[id]; if (!T) return false;
  return T.events.every((e) => N.seen.includes(e.id)) && T.gifts.love.every((k) => (N.know || []).includes(k));
}
export function heartText(S: GameState, id: string): string {
  const N = npc(S, id), T = TALK[id]; if (!T) return '';
  const ev = T.events.filter((e) => N.seen.includes(e.id)).length, kn = N.know || [];
  return '心事 ' + ev + '／' + T.events.length + '・最喜歡的東西 ' + T.gifts.love.map((k) => kn.includes(k) ? '✓' + (GOODS[k]?.name || k) : (N.hint || []).includes(k) ? '💡' + (GOODS[k]?.name || k) : '❓').join(' ');
}

/* ---------- 邀請當同伴 ---------- */
export function joinNeed(S: GameState, id: string): boolean {
  switch (id) {
    case 'hongling': return (S.rep || 0) >= 3;
    case 'xue': return (S.rep || 0) >= 5;
    case 'cuiwei': return S.animals.length >= 2;
    case 'scar': return !!S.story.guards;
    case 'qianmom': case 'qiandau': return !!S.story.qianFell;
    default: return !!JOIN[id];
  }
}
export function canJoin(S: GameState, id: string): { ok: boolean; why: string } {
  const N = npc(S, id), J = JOIN[id];
  if (!J || N.joined || N.married) return { ok: false, why: '' };
  if (N.aff < JOIN_AFF) return { ok: false, why: '好感 ' + JOIN_AFF + ' 以上才肯來（現在 ' + N.aff + '）' };
  if (!joinNeed(S, id)) return { ok: false, why: '條件：' + J.text };
  return { ok: true, why: '' };
}
export function join(S: GameState, id: string): string | null {
  if (!canJoin(S, id).ok) return null;
  const N = npc(S, id); N.joined = true; N.work = 'auto'; N.used = 0;
  return JOIN[id].say;
}

/* ---------- 求婚 ---------- */
export function wedNeed(S: GameState, id: string): boolean {
  const sold = st(S, 'shipped') + st(S, 'shopIncome');
  switch (id) {
    case 'hongling': return joined(S, id);
    case 'xue': return joined(S, id) && (S.rep || 0) >= 10;
    case 'cuiwei': return joined(S, id) && st(S, 'bugs') >= 20;
    case 'seed': return st(S, 'harvest') >= 50;
    case 'ranch': return S.animals.length >= 4;
    case 'carpenter': return S.houseLv >= 2;
    case 'mayor': return (S.rep || 0) >= 15;
    case 'tavern': return sold >= 20000;
    case 'casino': return st(S, 'diceWins') >= 20;
    case 'black': return st(S, 'blackSold') >= 30;
    case 'xiangning': return (S.rep || 0) >= 10 && heartWed(S, id);
    case 'meier': return sold >= 10000 && heartWed(S, id);
    case 'lengyue': return st(S, 'fish') >= 20 && heartWed(S, id);
    case 'xiaotao': return heartWed(S, id);
    case 'doctor': return (S.vigor || 0) >= 1;
    case 'scar': return !!S.story.guards;
    case 'qianmom': return !!S.story.qianFell && (S.rep || 0) >= 40;
    case 'qiandau': return !!S.story.qianFell;
    case 'smith': return smithOpen(S) && (S.rep || 0) >= 10;
    case 'madam': return !!S.deeds.courtesan;
    default: return false;
  }
}
/* 婚配規則：12-17 她改成男女主角都能跟任何人成親（原本男主角不能和男生成親）。
   oldNoWed＝舊規則，只留給香凝閣劇情：舊存檔裡男主角把清弦、晚舟邀成同伴就算數的進度不能斷 */
export const maleLead = (S: GameState) => genderOf(S.look) === 'm';
export const oldNoWed = (S: GameState, id: string) => maleLead(S) && !!CAST.find((c) => c.id === id)?.male;
/* 一個人能不能娶：好感 100、條件、同心結；原本一對的要等兩人都準備好一起娶 */
export function canWed(S: GameState, id: string): { ok: boolean; why: string; couple: boolean } {
  const N = npc(S, id), p = mateOf(S, id);
  if (!WED[id] || N.married) return { ok: false, why: '', couple: false };
  const couple = !!p && !married(S, p);
  const whos = couple ? [id, p] : [id];
  for (const w of whos) {
    if (npc(S, w).aff < WED_AFF) return { ok: false, why: nm(w) + '好感要到 ' + WED_AFF + '（現在 ' + npc(S, w).aff + '）', couple };
    if (!wedNeed(S, w)) return { ok: false, why: nm(w) + '的條件：' + WED[w].text, couple };
  }
  if (!(S.ring! > 0)) return { ok: false, why: '要先買同心結（香凝閣，' + RING_PRICE + ' 文）', couple };
  return { ok: true, why: '', couple };
}
export function buyRing(S: GameState): boolean { if (S.money < RING_PRICE) return false; S.money -= RING_PRICE; S.ring = (S.ring || 0) + 1; return true; }
/* 成親：回傳婚禮要播的台詞 */
export function propose(S: GameState, id: string): { lines: { who: string; t: string; title?: string }[]; text: string } | null {
  const c = canWed(S, id); if (!c.ok) return null;
  S.ring = (S.ring || 0) - 1;
  if (c.couple) {
    const p = mateOf(S, id), key = coupleKey(id), info = COUPLE_INFO[key];
    for (const w of [id, p]) { const N = npc(S, w); N.married = true; N.wedDay = S.day; } memoNote(S, '和' + castOf(id).name + '、' + castOf(p).name + '成親');
    const vows: [string, string][] = COUPLE_VOWS[key] || [[id, WED[id].yes], [p, WED[p].yes]];
    return {
      lines: [{ who: 'narr', title: '雙喜臨門', t: nm(id) + '與' + nm(p) }, ...vows.map(([who, t]) => ({ who, t })), { who: 'narr', t: '紅燭點了兩對。鎮上的人擠滿院子，說頭一回見到兩位新人一起進門。' }],
      text: nm(id) + '和' + nm(p) + '一起搬進妳家了。\n婚後加成：' + WED[id].bonus + '；' + WED[p].bonus + '。\n兩人一起：' + info.bonus + '。'
    };
  }
  const N = npc(S, id); N.married = true; N.wedDay = S.day; memoNote(S, '和' + castOf(id).name + '成親');
  const live = SHOPKEEPERS.includes(id) ? nm(id) + '白天照常顧店，晚上回家。' : id === 'madam' ? '香凝閣的帳交給小松管，溫晚舟白天照常在後樓，晚上回家。' : nm(id) + '搬進妳家了。';
  const pre = id === 'madam' ? MADAM_WED : [];
  const feast = [
    { who: 'narr', title: '成親', t: '挑了個好日子，院子裡掛滿紅綢。鎮上的人擠得水洩不通，起鬨著要新人喝交杯酒。' },
    { who: 'narr', t: nm(id) + '紅著臉舉起酒杯，輕輕碰了碰妳的杯子。紅燭一直燒到天亮。' }
  ];
  return { lines: [...pre, { who: id, t: WED[id].yes }, ...feast], text: live + '\n婚後加成：' + WED[id].bonus + '。' };
}

/* ---------- 農場幫手 ---------- */
export const crewPts = (S: GameState, id: string) => JOIN[id] ? JOIN[id].pts * (married(S, id) ? 1.5 : 1) : 0;
export const isCrew = (S: GameState, id: string) => !!JOIN[id] && (joined(S, id) || married(S, id)) && !isMgr(S, id);
/* 會在農場走來走去的（開店的人早上幫完忙就回店裡） */
export const walkers = (S: GameState) => CAST.map((c) => c.id).filter((id) => isCrew(S, id) && !SHOPKEEPERS.includes(id) && !outing(S, id));
/* 派去釣魚、抓蟲、砍柴、採石的人白天不在農場（冬天抓蟲的照常下田；砍柴採石一年四季都去） */
export const outing = (S: GameState, id: string) => { const m = workOf(S, id); return m === 'fish' || m === 'wood' || m === 'stone' || (m === 'bug' && seasonOf(S.day) !== 3); };
/* 白天真的出門去了（開店的人只是開店前順路去，人還在店裡） */
export const away = (S: GameState, id: string) => isCrew(S, id) && !SHOPKEEPERS.includes(id) && outing(S, id) && S.minutes >= 6 * 60 && S.minutes < 17 * 60;
export const helpers = (S: GameState) => CAST.map((c) => c.id).filter((id) => isCrew(S, id));
export const workOf = (S: GameState, id: string): WorkMode => npc(S, id).work || 'auto';
export function setWork(S: GameState, id: string, m: WorkMode) { npc(S, id).work = m; }
export const canWork = (S: GameState, id: string) => isCrew(S, id) && workOf(S, id) !== 'rest' && (npc(S, id).used || 0) < crewPts(S, id);

export type TaskKind = 'harvest' | 'water' | 'clear';
export interface Task { x: number; y: number; kind: TaskKind; }
const fk = idx;
/* 找最近的一件事（taken：別人已經要去做的格子） */
export function findTask(S: GameState, id: string, fx: number, fy: number, taken: Set<number> = new Set()): Task | null {
  const mode = workOf(S, id), want: TaskKind[] = mode === 'field' ? ['harvest', 'water'] : mode === 'clear' ? ['clear'] : mode === 'rest' || mode === 'animal' ? [] : ['harvest', 'water', 'clear'];
  if (!want.length) return null;
  const skill = JOIN[id]?.skill || [];
  let best: Task | null = null, bd = 1e9;
  for (const [x, y] of fieldCells(!!S.builds.field2)) {
    const k = fk(x, y); if (taken.has(k)) continue;
    const p = S.plots[k], d = S.debris[k]; let kind: TaskKind | null = null;
    if (d) { if (want.includes('clear') && (!DEBRIS[d].tool || skill.includes('clear'))) kind = 'clear'; }
    else if (p && p.crop && isRipe(p)) { if (want.includes('harvest')) kind = 'harvest'; }
    else if (p && p.crop && !p.wet && want.includes('water')) kind = 'water';
    if (!kind) continue;
    const dist = Math.abs(x - fx) + Math.abs(y - fy) + (kind === 'clear' ? 4 : 0);
    if (dist < bd) { bd = dist; best = { x, y, kind }; }
  }
  return best;
}
/* 真的做一件事：成功就扣力氣（擅長的事只扣一半） */
export function doTask(S: GameState, id: string, t: Task): boolean {
  const k = fk(t.x, t.y), p = S.plots[k]; let ok = false;
  if (t.kind === 'water' && p && p.crop && !p.wet && !isRipe(p) && !S.debris[k]) { p.wet = true; ok = true; }
  if (t.kind === 'harvest' && p && p.crop && isRipe(p)) { addItem(S, p.crop, cropYield(p.crop)); addStat(S, 'harvest'); p.crop = undefined; p.grown = 0; p.wet = autoWet(S); ok = true; }
  if (t.kind === 'clear' && S.debris[k]) { const D = DEBRIS[S.debris[k]]; addItem(S, D.drop[0], D.drop[1]); delete S.debris[k]; addStat(S, 'cleared'); ok = true; }
  if (!ok) return false;
  const N = npc(S, id); N.used = (N.used || 0) + ((JOIN[id]?.skill as string[] || []).includes(t.kind) ? 0.5 : 1);
  return true;
}
/* 牽著手的人順手幫忙（她 12-17：牽手要能一起幫忙）：妳在田裡做一件事，牽著的每個人就把旁邊 2 格內的一件事做掉 */
export function handHelp(S: GameState, ids: string[], x: number, y: number): { id: string; t: Task }[] {
  const out: { id: string; t: Task }[] = [], taken = new Set<number>([fk(x, y)]);
  for (const id of ids) {
    const t = findTask(S, id, x, y, taken);
    if (!t || Math.abs(t.x - x) + Math.abs(t.y - y) > 2) continue;
    taken.add(fk(t.x, t.y));
    if (doTask(S, id, t)) out.push({ id, t });
  }
  return out;
}
/* 派出去釣魚、抓蟲（她 12-17：早上睡醒給段文字和道具就好）。
   份數看力氣：約 力氣÷4（12～14 力氣＝3 份，成親 1.5 倍＝4～5 份）。照魚、蟲本身的權重抽，傳說魚和胖鴨不會有；
   值錢的（賣價 ≥ 150 的魚、螢火蟲）一天最多 1 份 */
export type OutKind = 'fish' | 'bug' | 'wood' | 'stone';
/* 砍柴、採石（她 12-18）：在後山樹林砍柴、北邊石壁採石。份數約「力氣×0.8」（力氣 7＝6 份、14＝11 份；砍柴 12-18 加倍成×1.6，採石 12-19 她也要多一些，一樣×1.6），擅長開墾的再多 25%，成親力氣 1.5 倍；
   砍柴 25% 順手帶回松脂 1、採石 20% 敲出 1 塊礦（銅 6 成、煤 3 成、鐵 1 成） */
function matHaul(S: GameState, id: string, kind: 'wood' | 'stone', rand: () => number): Record<string, number> {
  const good = ((JOIN[id]?.skill as string[]) || []).includes('clear');
  const n = Math.max(1, Math.round(crewPts(S, id) * 1.6 * (good ? 1.25 : 1))), got: Record<string, number> = { [kind]: n };
  if (kind === 'wood' && rand() < 0.25) got.resin = 1;
  if (kind === 'stone' && rand() < 0.2) { const r = rand(); got[r < 0.6 ? 'ore_copper' : r < 0.9 ? 'coal' : 'ore_iron'] = 1; }
  for (const k of Object.keys(got)) addItem(S, k, got[k]);
  return got;
}
export function outingHaul(S: GameState, id: string, rand: () => number = Math.random): { kind: OutKind; got: Record<string, number> } | null {
  if (!outing(S, id) || !canWork(S, id)) return null;
  const m = workOf(S, id);
  if (m === 'wood' || m === 'stone') return { kind: m, got: matHaul(S, id, m, rand) };
  const kind = m === 'fish' ? 'fish' : 'bug', s = seasonOf(S.day);
  const sea = SEA_FISH.filter((f) => f.seasons.includes(s) && !f.legend && !f.duck && !f.lv).map((f) => ({ k: f.k, w: f.w }));   /* 去的是海邊，釣海魚；這季沒有海魚才退回河魚 */
  const pool = kind === 'fish' ? sea.length ? sea : FISH.filter((f) => f.seasons.includes(s) && !f.legend && !f.duck && !f.lv).map((f) => ({ k: f.k, w: f.w }))
    : [...(BUGS_BY_SEASON[s] || []).map((k) => ({ k, w: 4 })), ...(s === 1 ? [{ k: 'bug_firefly', w: 1 }] : [])];
  if (!pool.length) return null;
  const n = Math.max(1, Math.round(crewPts(S, id) / 4)), got: Record<string, number> = {}, total = pool.reduce((a, p) => a + p.w, 0);
  let rare = 0;
  for (let i = 0; i < n; i++) {
    let r = rand() * total, k = pool[0].k;
    for (const p of pool) { r -= p.w; if (r <= 0) { k = p.k; break; } }
    const pricey = (GOODS[k]?.sell || 0) >= 150 || k === 'bug_firefly';
    if (pricey && rare++ >= 1) k = pool[0].k;   /* 第二份值錢的換成最普通的 */
    got[k] = (got[k] || 0) + 1; addItem(S, k, 1);   /* 不算進妳自己釣魚、抓蟲的次數（成親條件要自己動手） */
  }
  return { kind, got };
}
const OUT_SAY: Record<OutKind, (n: string) => string> = {
  fish: (n) => '🎣 ' + n + '昨天去海邊釣魚，早上提著魚簍回來：',
  bug: (n) => '🦋 ' + n + '昨天上後山抓蟲，早上捧著小竹籠回來：',
  wood: (n) => '🪓 ' + n + '昨天在後山樹林砍了一天柴，早上扛著一捆木頭回來：',
  stone: (n) => '⛏️ ' + n + '昨天在後山石壁敲了一天石頭，早上推著一車石料回來：'
};
/* 照顧動物（她 12-18：同伴能不能幫忙照顧動物）：每天一早餵飼料槽排不到的（用背簍的草料／桑葉，不夠就自己去割草、摘桑葉）、
   摸摸（隔天加好感，跟妳摸的一樣）、收產物和雞窩的蛋放進背簍（蓋了收集箱的話收集箱早就收好了）。
   每隻動物花 0.5 力氣，擅長照顧動物的（林翠微、秦牧歌）只花一半；派「照顧動物」的先做，「看著辦」的用剩下的力氣順手做 */
export const CARE_COST = 0.5;
export interface CareLog { id: string; fed: number; petted: number; hives: number; got: Record<string, number>; cut: Record<string, number>; }
const cutMax = (S: GameState, id: string) => (((JOIN[id]?.skill as string[]) || []).includes('animal') ? 8 : 4) * (married(S, id) ? 1.5 : 1);
export function careAnimals(S: GameState, id: string): CareLog | null {
  const m = workOf(S, id);
  if ((m !== 'animal' && m !== 'auto') || !canWork(S, id)) return null;
  const N = npc(S, id), cost = ((JOIN[id]?.skill as string[]) || []).includes('animal') ? CARE_COST / 2 : CARE_COST;
  const log: CareLog = { id, fed: 0, petted: 0, hives: 0, got: {}, cut: {} };
  const take = (k: string, n: number) => { addItem(S, k, n); log.got[k] = (log.got[k] || 0) + n; };
  let did = false, cuts = 0;
  if (!S.builds?.collector && (S.nest || S.duckNest) && canWork(S, id)) {
    if (S.nest) take('egg', S.nest);
    if (S.duckNest) { take('duck_egg', S.duckNest); for (let i = 0; i < S.duckNest; i++) addStat(S, 'animalGoods'); }
    S.nest = 0; S.duckNest = 0; N.used = (N.used || 0) + cost; did = true;
  }
  const winter = seasonOf(S.day) === 3;
  for (const a of S.animals) {
    if (a.bag) continue;
    if (!canWork(S, id)) break;
    let work = false;
    if (a.ready && !S.builds?.collector) { const p = prodOf(a), k = 1 + loveBonus(a); a.ready = false; take(p, k); for (let i = 0; i < k; i++) addStat(S, 'animalGoods'); work = true; }
    if (!hasFeed(S, a)) {
      const food = FOOD_OF(a.kind);
      if (!((S.bag[food] || 0) > 0) && cuts < cutMax(S, id) && (food === 'grass' || !winter)) { addItem(S, food, 1); log.cut[food] = (log.cut[food] || 0) + 1; cuts++; }
      if ((S.bag[food] || 0) > 0) { addItem(S, food, -1); a.fed = true; log.fed++; work = true; }
    }
    if (!a.petted) { a.petted = true; if (a.kind === 'bee') log.hives++; else log.petted++; work = true; }   /* 蜂箱（她 12-19：蜂箱也要照顧）：看看蜂群、清清箱口，早報另外寫幾箱 */
    if (work) { N.used = (N.used || 0) + cost; did = true; }
  }
  return did ? log : null;
}
/* 早上（動物出完產物之後）：派了「照顧動物」的先顧，再來是「看著辦」的；回傳早報 */
export function crewAnimals(S: GameState): string[] {
  const ids = helpers(S), order = [...ids.filter((id) => workOf(S, id) === 'animal'), ...ids.filter((id) => workOf(S, id) === 'auto')];
  const out: string[] = [];
  for (const id of order) {
    const L = careAnimals(S, id); if (!L) continue;
    const got = Object.keys(L.got).map((k) => GOODS[k].name + ' ×' + L.got[k]);
    const parts = [L.fed ? '餵了 ' + L.fed + ' 隻' : '', L.petted ? '摸了 ' + L.petted + ' 隻' : '', L.hives ? '顧了 ' + L.hives + ' 箱蜂箱' : '', got.length ? '收了' + got.join('、') + '（放進妳的背簍）' : ''].filter(Boolean);
    const cut = Object.keys(L.cut).map((k) => (k === 'grass' ? '割了 ' : '摘了 ') + L.cut[k] + ' 份' + GOODS[k].name);
    out.push('🐮 ' + nm(id) + (SHOPKEEPERS.includes(id) ? '開店前先去照顧動物：' : '一早去照顧動物：') + parts.join('、') + '。' + (cut.length ? '飼料不夠，自己去' + cut.join('、') + '來餵。' : ''));
  }
  return out;
}
/* 早上：昨天沒做完的力氣補做（開店的人就是早上過來幫忙），然後力氣歸零重算 */
export function crewMorning(S: GameState): string[] {
  const out: string[] = [];
  for (const id of helpers(S)) {
    const trip = outingHaul(S, id);
    if (trip) {
      npc(S, id).used = 0;
      const list = Object.keys(trip.got).map((k) => GOODS[k].name + ' ×' + trip.got[k]).join('、');
      out.push(OUT_SAY[trip.kind](nm(id)) + list + (trip.kind === 'wood' || trip.kind === 'stone' ? '，都堆進妳的背簍了。' : '，都放進妳的背簍了。'));
      continue;
    }
    const got: Record<TaskKind, number> = { harvest: 0, water: 0, clear: 0 };
    let guard = 0;
    while (canWork(S, id) && guard++ < 60) { const t = findTask(S, id, 20, 14); if (!t || !doTask(S, id, t)) break; got[t.kind]++; }
    npc(S, id).used = 0;
    const parts = [got.harvest ? '收成 ' + got.harvest : '', got.water ? '澆水 ' + got.water : '', got.clear ? '清雜物 ' + got.clear : ''].filter(Boolean);
    if (parts.length) out.push('🧑‍🌾 ' + nm(id) + (SHOPKEEPERS.includes(id) ? '開店前先來田裡幫忙：' : '一早就下田了：') + parts.join('、') + '。');
  }
  return out;
}

/* ---------- 成親後的每天早上（在體力算好之後呼叫） ---------- */
function waterSome(S: GameState, n: number): number {
  let done = 0;
  for (const [x, y] of fieldCells(!!S.builds.field2)) { if (!(done < n)) break; const p = S.plots[fk(x, y)]; if (p && p.crop && !p.wet && !isRipe(p)) { p.wet = true; done++; } }
  return done;
}
export function wedMorning(S: GameState, passedOut: boolean, rand: () => number = Math.random): string[] {
  const out: string[] = [], W = spouses(S); if (!W.length) return out;
  if (married(S, 'seed')) { const n = waterSome(S, 6); if (n) out.push('🌱 蘇青禾一早幫妳澆了 ' + n + ' 株。'); }
  if (married(S, 'xiaotao')) { const n = waterSome(S, 6); addItem(S, 'grass', 3); if (!passedOut) S.energy += 25; out.push('🍵 小松天沒亮就起來：澆了 ' + n + ' 株、割了 3 份草料' + (passedOut ? '。' : '，還做了早餐（體力 +25）。')); }   /* 12-19 她：原本「至少 120」後期上限早就超過、等於沒用，改成直接加 */
  if (married(S, 'ranch')) { addItem(S, 'grass', 5); out.push('🐮 秦牧歌從商行帶回 5 份草料。'); }
  if (married(S, 'cuiwei')) { addItem(S, 'grass', 6); out.push('🏹 林翠微從後山割回 6 份草料。'); }
  if (married(S, 'carpenter')) { addItem(S, 'wood', 6); addItem(S, 'stone', 2); out.push('🪚 公輸妍送來木料 6、石料 2。'); }
  if (married(S, 'xiangning') && !passedOut) { S.energy += 50; out.push('🎵 沈清弦昨晚彈了一夜琴，妳睡得很沉（體力 +50）。'); }   /* 12-19：原本「至少 150」後期沒用，改成直接加、可超過上限 */
  if (married(S, 'smith')) { addItem(S, 'ore_copper', 2); addItem(S, 'ore_iron', 1); out.push('⚒️ 劉鐵英從礦坑口順手帶回銅礦 2、鐵礦 1。'); }   /* 12-19：工具升滿後原本就沒好處了 */
  if (married(S, 'casino')) { S.money += 300; out.push('🎲 尹玲瓏把骰坊今天的分紅塞給妳：300 文。'); }   /* 12-19：不賭骰的人原本沒好處 */
  if (married(S, 'madam')) { S.energy += 30; out.push('🪭 清弦、媚兒、冷月一早回閣裡表演，溫晚舟看完才放他們回家（體力 +30）。'); }
  for (const c of ALL_COUPLES) {   /* 舊存檔已經雙人成親的（一般版拿掉的那 4 對）加成照給 */
    if (!married(S, c[0]) || !married(S, c[1])) continue;
    const k = c.join('+'), two = nm(c[0]) + '和' + nm(c[1]);
    if (k === 'smith+carpenter') { addItem(S, 'ore_copper', 1); addItem(S, 'wood', 4); addItem(S, 'stone', 2); out.push(two + '一早送來銅礦 1、木料 4、石料 2。'); }
    if (k === 'lengyue+meier') { S.energy += 20; out.push(two + '在院子裡為妳跳了一支舞（體力 +20）。'); }
    if (k === 'tavern+casino') { S.money += 1000; out.push(two + '把兩間鋪子的分紅交給妳：1 貫。'); }
    if (k === 'smith+scar') { addItem(S, 'ore_iron', 1); addItem(S, 'coal', 2); out.push(two + '一早送來鐵礦 1、煤炭 2。'); }
    if (k === 'casino+ranch') { addItem(S, 'egg', 2); addItem(S, 'milk', 1); S.money += 500; out.push(two + '送來雞蛋 2、牛奶 1，還有骰坊分紅 500 文。'); }
    if (k === 'black+xiaotao') { addItem(S, 'h_bun', 2); S.money += 300; out.push(two + '一早送來菜包子 2，還有黑街收來的 300 文。'); }
    if (k === 'doctor+cuiwei') { addItem(S, 'herb', 2); addItem(S, 'mushroom', 1); out.push(two + '從後山帶回草藥 2、香菇 1。'); }
  }
  out.push(...loveDaily(S, rand));
  return out;
}
/* 戀人日常：早餐、小禮物、姊妹插曲、冷落太久、吃醋（4 天最多一次；當天去找她說話就哄好） */
export function loveDaily(S: GameState, rand: () => number = Math.random): string[] {
  const W = spouses(S).filter((id) => LOVE_DAILY[id]); if (!W.length) return [];
  const L = (S.love ||= {}), out: string[] = [], pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const lastTalk = (id: string) => npc(S, id).talkDay || npc(S, id).wedDay || 0;
  const yesterday = W.filter((id) => lastTalk(id) === S.day - 1);
  if (W.length > 1 && yesterday.length && S.day - (L.jealDay || -99) >= 4 && rand() < 0.6) {
    const rival = yesterday[0], cand = W.filter((x) => x !== rival && lastTalk(x) < S.day - 1 && !family(x, rival));
    if (cand.length) { const j = pick(cand); L.jeal = j; L.jealDay = S.day; L.made = 0; out.push(LOVE_DAILY[j].jeal.split('{n}').join(nm(rival)) + '（今天去找' + ta(rival) + '說說話吧）'); }
  }
  if (out.length || rand() < 0.75) {
    const cd = (L.gift ||= {}), kinds = ['bf'];
    if (W.some((x) => S.day - (cd[x] ?? -99) >= 7)) kinds.push('gift');
    const pairs: [string, string][] = []; W.forEach((a, i) => W.slice(i + 1).forEach((b) => { if (!family(a, b)) pairs.push([a, b]); }));
    if (pairs.length) kinds.push('pair');
    const miss = W.filter((x) => S.day - lastTalk(x) >= 3 && !(L.jeal === x && L.jealDay === S.day));
    if (miss.length) kinds.push('miss', 'miss');
    const k = pick(kinds);
    if (k === 'bf') { if (L.bfDay !== S.day - 1) { L.bfDay = S.day; S.energy += 15; out.push(LOVE_DAILY[pick(W)].bf + '（體力 +15）'); } }   /* 同一句早餐不要天天出現：隔天休息一次 */
    else if (k === 'gift') { const g = pick(W.filter((x) => S.day - (cd[x] ?? -99) >= 7)), [it, n, say] = LOVE_DAILY[g].gift; if (GOODS[it]) { addItem(S, it, n); cd[g] = S.day; out.push(nm(g) + '塞給妳' + GOODS[it].name + ' ×' + n + '：「' + say + '」'); } }
    else if (k === 'pair') { const [a, b] = pick(pairs); out.push(pick(LOVE_PAIR).split('{a}').join(nm(a)).split('{b}').join(nm(b))); }
    else { out.push(pick(LOVE_MISS).split('{n}').join(nm(pick(miss)))); }
  }
  return out;
}
/* 吃醋的那位：今天去找她說話就哄好（好感 +2），回傳她說的話 */
export function makeUp(S: GameState, id: string): string | null {
  const L = S.love; if (!L || L.jeal !== id || L.jealDay !== S.day || L.made) return null;
  L.made = 1; const N = npc(S, id); N.aff = Math.min(100, N.aff + 2);
  return LOVE_DAILY[id].make;
}
export const isHeartWed = (id: string) => HEART_WED.includes(id);

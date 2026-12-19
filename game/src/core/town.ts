import { blackRate, diceMult, haggleBonus, questMult, repMult } from './wed';
/* 桃源鎮的經濟：聲望與委託、殺價、骰寶、黑街、肉攤與小吃攤、醫館、酒館、香凝閣、借錢、地契與收租、人口。 */
import { CROPS, CROP_IDS } from '../data/crops';
import { GOODS } from '../data/goods';
import { ANIMALS, BUGS_BY_SEASON, FISH, GATHER } from '../data/nature';
import { HAGGLE_MOVES, HAGGLE_NO, HAGGLE_OK } from '../data/recipes';
import { DEEDS, deedBaseRent, DICE_BETS, LOAN_DAYS, MEAT_STALL, VENTURE_MIN, VENTURE_OPTS, VENTURE_ROUTES, VENTURE_TALES, type VentureTier, QUEST_WHO, RUMORS, type LotDef } from '../data/town';
import { seasonOf } from './calendar';
import { questable } from './avail';
import { maxEnergy } from './farm';
import { npc, addAff } from './people';
import { hash } from './rng';
import { addStat, gainXp, skillLv } from './skills';
import type { GameState, Quest } from './state';

type Rand = () => number;
const R: Rand = () => Math.random();

export function addRep(S: GameState, n: number) { S.rep = (S.rep || 0) + (n > 0 ? n * repMult(S) : n); }
export const hasTech = (S: GameState, k: string) => S.tech.includes(k);

/* ---------- 每日委託（鎮長府公告欄）：每天三件，同一天內容固定 ---------- */
export function questPool(S: GameState): string[] {
  const s = seasonOf(S.day), pool: string[] = [];
  for (const f of FISH) if (['fish_crucian', 'fish_carp', 'fish_grass'].includes(f.k) && f.seasons.includes(s)) pool.push(f.k);
  for (const k of ['chicken', 'cow', 'sheep'] as const) if (S.animals.some((a) => a.kind === k)) pool.push(ANIMALS[k].product);
  pool.push(...(BUGS_BY_SEASON[s] || []));
  for (const c of CROP_IDS) if (c !== 'melon' && (CROPS[c].seasons as number[]).includes(s)) pool.push(c, c);
  for (const g of Object.keys(GATHER)) {
    const beach = g === 'pool' || g === 'pan';
    if (!(beach ? S.beach : S.hill)) continue;
    if (g === 'pan' && !hasTech(S, 'salt')) continue;   /* 還不會曬鹽就不會有人跟妳要鹽 */   /* 去過那裡才會有人要那裡的東西 */
    if (GATHER[g].seasons.includes(s) && !pool.includes(GATHER[g].give)) pool.push(GATHER[g].give);
  }
  if (S.day >= 8 && S.hill) pool.push('coal', 'resin');
  if (S.beach) pool.push('shell', 'seaweed', 'fish_croaker');
  if (s === 2) pool.push('pear');
  for (const k of Object.keys(S.stats)) if (k.startsWith('made_k_') && GOODS[k.slice(5)]) pool.push(k.slice(5));
  return pool.filter((k) => GOODS[k] && questable(S, k));   /* 12-19 玩家回報：只出今天真的拿得到的（不當季、剛換季還長不熟的作物不出） */
}
export function ensureQuests(S: GameState): Quest[] {
  if (S.quests && S.quests.day === S.day) return S.quests.list;
  let seq = 0; const r = () => hash(S.day * 31 + seq++, 4409);
  /* 前三天剛到鎮上：只要路邊、田裡隨手撿得到的小雜物（她 12-16） */
  const early = S.day <= 3;
  let pool = early ? ['wood', 'stone', 'grass'] : questPool(S); const list: Quest[] = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const k = pool[Math.floor(r() * pool.length)], n = early ? 3 + Math.floor(r() * 4) : 1 + Math.floor(r() * (GOODS[k].sell > 150 ? 2 : 4));
    pool = pool.filter((x) => x !== k);
    list.push({ k, n, reward: Math.round(GOODS[k].sell * n * 1.6 + 40), done: false, who: QUEST_WHO[Math.floor(r() * QUEST_WHO.length)] });
  }
  S.quests = { day: S.day, list };
  return list;
}
export function deliverQuest(S: GameState, i: number): string | null {
  const q = ensureQuests(S)[i];
  if (!q || q.done || (S.bag[q.k] || 0) < q.n) return null;
  S.bag[q.k] -= q.n; if (!S.bag[q.k]) delete S.bag[q.k];
  const pay = Math.round(q.reward * questMult(S)); S.money += pay; q.done = true; addRep(S, 1); addStat(S, 'quests');
  return q.who + '很高興，託我把 ' + pay + ' 文交給妳。';
}

/* ---------- 殺價：三回合、老闆耐心 2 顆心（失敗兩次就氣走，已砍的只留一半）；隨時可以見好就收；結果當天整天有效（買東西打折、黑街賣更貴） ---------- */
export interface Haggle { id: string; round: number; rate: number; patience: number; log: string[]; stop?: boolean; up?: string | null; }
export const dealRate = (S: GameState, id: string) => { const d = S.deals[id]; return d && d.day === S.day ? d.rate : 0; };
export const haggledToday = (S: GameState, id: string) => S.deals[id]?.day === S.day;
export const haggleMax = (S: GameState) => skillLv(S, 'talk') >= 7 ? 0.4 : 0.3;
export const haggleMoves = (S: GameState) => HAGGLE_MOVES.filter((m) => !('lv' in m) || skillLv(S, 'talk') >= (m as { lv: number }).lv);
export function hagChance(S: GameState, m: (typeof HAGGLE_MOVES)[number], id: string): number {
  const aff = npc(S, id).aff, talk = skillLv(S, 'talk');
  return Math.max(0.05, Math.min(0.97, m.base + talk * 0.045 + aff / 100 * ('aff' in m && m.aff ? 0.5 : 0.15) + (talk >= 10 ? 0.3 : 0) + haggleBonus(S)));
}
export const startHaggle = (id: string): Haggle => ({ id, round: 0, rate: 0, patience: 2, log: [] });
export const haggleOver = (H: Haggle) => !!H.stop || H.round >= 3 || H.patience <= 0;
export const hagSay = (S: GameState, m: (typeof HAGGLE_MOVES)[number]) => m.k === 'plead' && S.day > 28 ? '老闆～最近手頭真的有點緊……' : m.say;
export function haggleMove(S: GameState, H: Haggle, k: string, who: string, rand: Rand = R): boolean {
  const m = HAGGLE_MOVES.find((x) => x.k === k); if (!m || haggleOver(H)) return false;
  H.round++; H.log.push('妳：「' + hagSay(S, m) + '」');
  if (rand() < hagChance(S, m, H.id)) {
    const g = m.gain * (rand() < 0.15 ? 2 : 1);
    H.rate += g; H.log.push(who + '：「' + HAGGLE_OK[Math.floor(rand() * HAGGLE_OK.length)] + '」（-' + Math.round(g * 100) + '%）');
    return true;
  }
  H.patience--; H.log.push(who + '：「' + HAGGLE_NO[Math.floor(rand() * HAGGLE_NO.length)] + '」');
  return false;
}
/* 結束：氣走也保留已經砍下的一半 */
export function haggleEnd(S: GameState, H: Haggle): number {
  const angry = H.patience <= 0, rate = Math.min(haggleMax(S), angry ? Math.floor(H.rate * 50) / 100 : H.rate);
  S.deals[H.id] = { day: S.day, rate };
  H.up = gainXp(S, 'talk', angry ? 2 : 4 + Math.round(rate * 30));
  return rate;
}
export const off = (S: GameState, id: string, price: number) => Math.round(price * (1 - dealRate(S, id)));

/* ---------- 金骰坊：三顆骰子押大小單雙豹子；大小單雙開出豹子算莊家贏 ---------- */
export function rollDice(S: GameState, pick: string, bet: number, rand: Rand = R): { d: number[]; sum: number; win: boolean; pay: number } | null {
  const B = DICE_BETS[pick]; if (!B || bet <= 0 || S.money < bet) return null;
  S.money -= bet;
  const d = [0, 0, 0].map(() => 1 + Math.floor(rand() * 6)), sum = d[0] + d[1] + d[2], triple = d[0] === d[1] && d[1] === d[2];
  const win = pick === 'triple' ? triple : !triple && ({ big: sum >= 11, small: sum <= 10, odd: sum % 2 === 1, even: sum % 2 === 0 } as Record<string, boolean>)[pick];
  const pay = win ? bet + Math.round(bet * B.pay * diceMult(S)) : 0;
  S.money += pay; if (win) addStat(S, 'diceWins');
  return { d, sum, win, pay };
}

/* ---------- 黑街：蟲和魚高價收（1.8 倍，殺價再加），也賣金瓜種子 ---------- */
export const blackGoods = (S: GameState) => Object.keys(S.bag).filter((k) => S.bag[k] > 0 && (GOODS[k]?.kind === 'bug' || GOODS[k]?.kind === 'fish'));
export const blackPrice = (S: GameState, k: string) => Math.round(GOODS[k].sell * blackRate(S) * (1 + dealRate(S, 'black')));
export function blackSell(S: GameState, k: string): number {
  const q = Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0)); if (!q) return 0;
  const got = blackPrice(S, k) * q;
  S.bag[k] -= q; if (!S.bag[k]) delete S.bag[k];
  S.money += got; addStat(S, 'blackSold', q); gainXp(S, 'trade', Math.max(1, Math.floor(got / 150)));
  return got;
}

/* ---------- 廣場攤子：白天 7～19 點；肉攤買肉、糖葫蘆和熱茶當場吃 ---------- */
export const stallOpen = (S: GameState) => S.minutes >= 420 && S.minutes < 1140;
export function buyMeat(S: GameState, k: string, n: number): boolean {
  const m = MEAT_STALL.find((x) => x[0] === k); if (!m || S.money < m[1] * n) return false;
  S.money -= m[1] * n; S.bag[k] = (S.bag[k] || 0) + n; return true;
}
/* 花錢回體力：over＝今天可以超過上限 */
export function refresh(S: GameState, cost: number, stam: number, over = false): boolean {
  if (S.money < cost) return false;
  S.money -= cost;
  const cap = maxEnergy(S);
  S.energy = over ? Math.max(S.energy, S.energy + stam) : Math.max(S.energy, Math.min(cap, S.energy + stam));
  return true;
}

/* ---------- 白芷醫館 ---------- */
export const VIGOR_MAX = 3, VIGOR_PRICE = 5000;
export const GINSENG_PRICE = 600;
export const ginsengSold = (S: GameState) => S.limit?.day === S.day && !!S.limit.got.ginseng;   /* 一天一根 */
export function clinic(S: GameState, what: 'acu' | 'soup' | 'vigor' | 'herb' | 'ginseng'): string | null {
  if (what === 'acu') { if (S.energy >= maxEnergy(S)) return '妳現在精神很好，不用治療。'; if (S.money < 300) return '錢不夠'; S.money -= 300; S.energy = maxEnergy(S); return '針灸推拿完，全身都鬆了。體力回滿！'; }
  if (what === 'soup') return refresh(S, 900, 80, true) ? '藥膳補湯下肚，暖到腳底。體力 +80！' : '錢不夠';
  if (what === 'ginseng') { if (ginsengSold(S)) return '白芷：「人參一天只切一根，明天再來。」'; if (S.money < GINSENG_PRICE) return '錢不夠'; S.money -= GINSENG_PRICE; if (S.limit?.day !== S.day) S.limit = { day: S.day, got: {} }; S.limit.got.ginseng = 1; S.bag.ginseng = (S.bag.ginseng || 0) + 1; return '白芷從藥櫃取出一根人參包好：「燉雞湯最補。」'; }
  if (what === 'vigor') {
    if ((S.vigor || 0) >= VIGOR_MAX) return '底子已經補足了，再吃也沒用。';
    if (S.money < VIGOR_PRICE) return '錢不夠';
    S.money -= VIGOR_PRICE; S.vigor = (S.vigor || 0) + 1; S.maxEnergy = maxEnergy(S); S.energy += 10;   /* 上限當場跟上（12-19 她：吃了上限沒變，原本要睡一覺才算進去） */
    return '強身散服下，體力上限 +10（' + S.vigor + '／' + VIGOR_MAX + '）。';
  }
  const n = S.bag.herb || 0; if (!n) return '妳沒有草藥。';
  delete S.bag.herb; S.money += n * 60; return '白芷收下 ' + n + ' 株草藥，給了 ' + n * 60 + ' 文。';
}

/* ---------- 傳聞：香凝閣聽曲、酒館都聽得到 ---------- */
export const rumorOf = (S: GameState) => RUMORS[Math.floor(hash(S.day, S.minutes) * RUMORS.length)];

/* ---------- 錢家投資跑商（12-18 取代借錢）：好感 20 起，錢交給錢金鈴跑一趟，幾天後帶回本金＋賺頭（不會賠，最少 5%） ---------- */
export const ventureCap = (S: GameState) => loanCap(S);   /* 額度沿用舊借錢：好感 20 起 5 貫、50 起 20 貫、80 或成親 50 貫 */
export const ventureOpts = (S: GameState) => VENTURE_OPTS.filter((v) => v <= ventureCap(S));
export const ventureLeft = (S: GameState) => S.venture ? S.venture.day + (VENTURE_ROUTES[S.venture.route]?.days || 3) - S.day : 0;
export function invest(S: GameState, v: number, route: string): boolean {
  if (S.venture || !VENTURE_ROUTES[route] || !(v > 0) || v > ventureCap(S) || S.money < v) return false;
  S.money -= v; S.venture = { amt: v, route, day: S.day }; return true;
}
/* 擲這趟的結果：回傳賺幾 %、等級、見聞編號 */
export function ventureRoll(route: string, rand: Rand = R): { pct: number; tier: VentureTier; tale: number } {
  const T = VENTURE_ROUTES[route] || VENTURE_ROUTES.near;
  let r = rand(), row = T.table[T.table.length - 1];
  for (const t of T.table) { if (r < t[0]) { row = t; break; } r -= t[0]; }
  const pct = Math.max(VENTURE_MIN, Math.round(row[1] + (row[2] - row[1]) * rand()));
  const tales = (VENTURE_TALES[route] || VENTURE_TALES.near)[row[3]] || [''];
  return { pct, tier: row[3], tale: Math.floor(rand() * tales.length) };
}
export function ventureMorning(S: GameState, rand: Rand = R): string[] {
  const V = S.venture;
  if (!V || V.back != null || ventureLeft(S) > 0) return [];
  const o = ventureRoll(V.route, rand);
  V.back = Math.max(Math.ceil(V.amt * (1 + VENTURE_MIN / 100)), Math.round(V.amt * (1 + o.pct / 100))); V.tier = o.tier; V.tale = o.tale;
  return ['💰 錢金鈴跑商回來了！到黃金樓錢莊（或選單）聽她說這一趟。'];
}
export function ventureTale(S: GameState): string {
  const V = S.venture; if (!V || V.tier == null) return '';
  const list = (VENTURE_TALES[V.route] || VENTURE_TALES.near)[V.tier as VentureTier] || VENTURE_TALES.near.small || [];
  return list[(V.tale || 0) % Math.max(1, list.length)] || '';
}
export function collectVenture(S: GameState): { amt: number; back: number } | null {
  const V = S.venture; if (!V || V.back == null) return null;
  S.money += V.back; addAff(S, 'qianmom', 1); S.venture = null; return { amt: V.amt, back: V.back };
}

/* ---------- 舊版錢家借錢（12-18 不能再借；只留給舊存檔把沒還完的還掉） ---------- */
export function loanCap(S: GameState): number {
  const st = npc(S, 'qianmom');
  if (!st.met) return 0;
  return st.married || st.aff >= 80 ? 50000 : st.aff >= 50 ? 20000 : st.aff >= 20 ? 5000 : 0;
}
export const loanLeft = (S: GameState) => S.loan ? S.loan.day + LOAN_DAYS - S.day : 0;
export function repayLoan(S: GameState, all: boolean): { paid: number; cleared: boolean } | null {
  if (!S.loan) return null;
  const pay = all ? S.loan.owe : Math.min(1000, S.loan.owe);
  if (S.money < pay) return null;
  S.money -= pay; S.loan.owe -= pay;
  if (S.loan.owe > 0) return { paid: pay, cleared: false };
  if (!S.loan.late && S.day - S.loan.day >= 7) addAff(S, 'qianmom', 2);   /* 借滿 7 天才算守信，避免借了馬上還刷好感 */
  S.loan = null; return { paid: pay, cleared: true };
}
export function loanMorning(S: GameState): string[] {
  /* 12-18 改投資後不再罰逾期（錢金鈴是好人，舊借款慢慢還就好） */
  if (S.loan && loanLeft(S) === 3) return ['💰 借的錢再 3 天就到期了，還欠 ' + S.loan.owe + ' 文。'];
  return [];
}

/* ---------- 地契與收租：第六章才開放（story.deeds） ---------- */
export const deedsOpen = (S: GameState) => !!S.story.deeds;
export const deedCount = (S: GameState) => Object.keys(DEEDS).filter((k) => S.deeds[k]).length;
export function buyDeed(S: GameState, k: string): boolean {
  const d = DEEDS[k];
  if (!d || S.deeds[k] || S.money < d.price || !deedsOpen(S)) return false;
  S.money -= d.price; S.deeds[k] = S.day; addRep(S, 3); gainXp(S, 'trade', 40); return true;
}
/* 鎮上人口：聲望、店鋪、地契、招牌、鐵匠鋪、府邸都會讓鎮子變熱鬧；影響店裡客人和租金 */
export function townPop(S: GameState): number {
  return Math.round(120 + (S.rep || 0) * 2 + Object.keys(S.shops).length * 25 + deedCount(S) * 40 + (S.story.pop || 0) + (hasTech(S, 'ad') ? 20 : 0) + (S.smithQ >= 3 ? 15 : 0) + (S.houseLv >= 5 ? 50 : 0));
}
export const popRate = (S: GameState) => 0.8 + townPop(S) / 600;
export function rentMorning(S: GameState): string[] {
  let total = 0;
  for (const k of Object.keys(DEEDS)) if (S.deeds[k]) total += Math.round(deedBaseRent(k) * (0.7 + townPop(S) / 500));
  if (!total) return [];
  S.money += total; addStat(S, 'rent', total);
  return ['🏮 收租：' + deedCount(S) + ' 間，' + total + ' 文'];
}
export type { LotDef };

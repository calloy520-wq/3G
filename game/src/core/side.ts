/* 心願支線、戀人劇情、香凝閣的場景、溫泉、睡前時光 */
import { COUPLE_HEART, COUPLE_SIDE, HAND_SPOTS, SIDE_AFF, SIDE_AFF2, SIDE_Q, type HandSpot, type SideQ } from '../data/side';
import { COUPLE_INFO, COUPLES } from '../data/bonds';
import { GOODS } from '../data/goods';
import { addItem, toolLv } from './farm';
import { addAff, castOf, isOut, npc, TALK } from './people';
import { smithOpen } from './craft';
import { addRep } from './town';
import { st } from './skills';
import { married } from './bonds';
import type { GameState } from './state';

const nm = (id: string) => castOf(id).name;
type L = { who?: string; t: string; title?: string };
const toLines = (a: [string, string][]): L[] => a.map(([who, t]) => ({ who, t }));

/* ---------- 心願 ---------- */
export const sideWho = (k: string) => k.split('_')[0];
export const sideRec = (S: GameState, k: string) => S.side?.[k] || null;
export const sideDone = (S: GameState, k: string) => !!sideRec(S, k)?.done;
export const sideNight = (S: GameState) => S.minutes >= 1140 || S.minutes < 300;
const giveOk = (S: GameState, q: SideQ) => !q.give || Object.keys(q.give).every((g) => (S.bag[g] || 0) >= q.give![g]);
export const heartSeen = (S: GameState, id: string, aff = 60) => !!TALK[id]?.events.some((e) => e.aff >= aff && npc(S, id).seen.includes(e.id));
function gateOk(S: GameState, g?: string): boolean {
  if (!g) return true;
  if (g === 'smith') return smithOpen(S);
  if (g === 'qianFell') return !!S.story.qianFell;
  if (g.startsWith('heart:')) return heartSeen(S, g.slice(6));
  return false;
}
export function sideOpen(S: GameState, k: string): boolean {
  const q = SIDE_Q[k], id = sideWho(k), N = npc(S, id); if (!q || !N.met || sideDone(S, k)) return false;
  const second = k.endsWith('_2');
  if (second && !sideDone(S, id)) return false;
  if (!isOut(S, id) && !N.joined && !N.married) return false;
  return N.aff >= (second ? SIDE_AFF2 : SIDE_AFF) && gateOk(S, q.gate);
}
/* 新出現的心願：記下那天（stat 從這天開始算），回傳代號 */
export function sideScan(S: GameState): string[] {
  const fresh = Object.keys(SIDE_Q).filter((k) => sideOpen(S, k) && !sideRec(S, k));
  for (const k of fresh) { const q = SIDE_Q[k]; (S.side ||= {})[k] = { on: S.day }; if (q.stat) S.side[k].b = st(S, q.stat[0]); }
  return fresh;
}
const statGot = (S: GameState, k: string) => { const q = SIDE_Q[k], r = sideRec(S, k); return q.stat ? Math.max(0, st(S, q.stat[0]) - (r?.b ?? st(S, q.stat[0]))) : 0; };
/* hand：現在牽著誰、站在哪 */
export interface HandNow { ids: string[]; spot: HandSpot | ''; }
export function sideReady(S: GameState, k: string, H: HandNow): boolean {
  const q = SIDE_Q[k], id = sideWho(k); if (!sideOpen(S, k) || !sideRec(S, k)) return false;
  if (q.hand) return H.ids.includes(id) && (!q.with || H.ids.includes(q.with)) && H.spot === q.hand && (!q.night || sideNight(S)) && giveOk(S, q);
  if (q.stat) return statGot(S, k) >= q.stat[1];
  return giveOk(S, q);
}
export const sideReadyOf = (S: GameState, id: string, H: HandNow) => [id, id + '_2'].find((k) => SIDE_Q[k] && sideReady(S, k, H)) || '';
export function sideNeed(S: GameState, k: string, H: HandNow): string {
  const q = SIDE_Q[k], id = sideWho(k), out: string[] = [];
  if (q.give) for (const g of Object.keys(q.give)) out.push((GOODS[g]?.name || g) + ' ' + Math.min(q.give[g], S.bag[g] || 0) + '／' + q.give[g]);
  if (q.stat) out.push((q.statName || '') + ' ' + Math.min(q.stat[1], statGot(S, k)) + '／' + q.stat[1] + ' 把');
  if (q.hand) out.push(!H.ids.includes(id) ? '還沒牽手' : q.with && !H.ids.includes(q.with) ? '還要牽' + nm(q.with) : H.spot === q.hand ? (q.night && !sideNight(S) ? '等到晚上 7 點' : '到了') : '帶去' + HAND_SPOTS[q.hand][1]);
  return out.join('、');
}
export function sideLock(S: GameState, k: string): string {
  const q = SIDE_Q[k], id = sideWho(k), N = npc(S, id), second = k.endsWith('_2'), lv = second ? SIDE_AFF2 : SIDE_AFF, out: string[] = [];
  if (!N.met) return '還沒認識她';
  if (second && !sideDone(S, id)) out.push('先完成「' + SIDE_Q[id].name + '」');
  if (N.aff < lv) out.push('好感 ' + lv + '（現在 ' + N.aff + '）');
  if (!gateOk(S, q.gate)) out.push(q.gateText || '');
  return out.join('、');
}
/* 完成：交東西、給獎勵，回傳要播的戲和獎勵說明 */
export function sidePlay(S: GameState, k: string, H: HandNow): { lines: L[]; prize: string } | null {
  const q = SIDE_Q[k], id = sideWho(k); if (!sideReady(S, k, H)) return null;
  if (q.give) for (const g of Object.keys(q.give)) addItem(S, g, -q.give[g]);
  S.side![k].done = S.day; addAff(S, id, 5); if (q.with) addAff(S, q.with, 3); addRep(S, q.rep || 1);
  if (q.gift) addItem(S, q.gift[0], q.gift[1]);
  if (q.money) S.money += q.money;
  (S.storyLog ||= []).push('支線　' + q.name + '（' + nm(id) + '）');
  const prize = nm(id) + '好感 +5' + (q.with ? '、' + nm(q.with) + '好感 +3' : '') + '、聲望 +' + (q.rep || 1) + (q.gift ? '、' + GOODS[q.gift[0]].name + ' ×' + q.gift[1] : '') + (q.money ? '、' + q.money + ' 文' : '');
  return { lines: [{ title: '支線　' + q.name, t: '（' + nm(id) + '）' + q.ask }, ...toLines(q.lines)], prize };
}

/* ---------- 原本一對的戀人：另一半（60）、一起（兩人 80）、支線（兩人 70） ---------- */
export interface Scene { title: string; lines: L[]; done: () => void; }
export function coupleScene(S: GameState, id: string): Scene | null {
  const c = COUPLES.find((x) => x.includes(id)); if (!c) return null;
  const p = c[0] === id ? c[1] : c[0], k = c.join('+'), H = ((S.coupleH ||= {})[k] ||= {}), a = npc(S, id), b = npc(S, p), info = COUPLE_INFO[k];
  if (!b.met) return null;
  if (!H[60] && a.aff >= 60) return { title: info.name + '・另一半', lines: toLines(COUPLE_HEART[k][60]), done: () => { H[60] = S.day; addAff(S, id, 3); addAff(S, p, 3); } };
  if (H[60] && !H[80] && a.aff >= 80 && b.aff >= 80) return { title: info.name + '・一起', lines: toLines(COUPLE_HEART[k][80]), done: () => { H[80] = S.day; addAff(S, id, 3); addAff(S, p, 3); } };
  if (H[60] && !H.side && a.aff >= 70 && b.aff >= 70 && COUPLE_SIDE[k]) return { title: '支線　' + COUPLE_SIDE[k][0], lines: toLines(COUPLE_SIDE[k][1]), done: () => { H.side = S.day; addAff(S, id, 3); addAff(S, p, 3); addRep(S, 2); (S.storyLog ||= []).push('支線　' + COUPLE_SIDE[k][0]); } };
  return null;
}

/* ---------- 香凝閣：送行 → 最後一曲 → 後樓的老闆娘 → 家宴 ---------- */
export const madamOpen = (S: GameState) => married(S, 'xiangning') && married(S, 'lengyue') && married(S, 'meier');
export function hallScene(S: GameState): string {
  const H = S.hall || {}, x = married(S, 'xiangning'), t = married(S, 'lengyue') && married(S, 'meier');
  if (x && t && !H.last) return 'last';
  if (x && !H.x && !H.last) return 'x';
  if (t && !H.t && !H.last) return 't';
  if (x && t && !H.madam) return 'madam';
  if (married(S, 'madam') && !H.feast) return 'feast';
  return '';
}
export const HALL_NAME: Record<string, string> = { x: '送沈香凝離閣', t: '送雙姝離閣', last: '最後一曲', madam: '後樓的人', feast: '香凝閣家宴' };
export function hallPlay(S: GameState, k: string, replay = false): Scene | null {
  if (!replay && hallScene(S) !== k) return null;
  const wife = married(S, 'xiaotao');
  const L: Record<string, L[]> = {
    x: [{ title: '送沈香凝離閣', t: '搬走那天，沈香凝把琵琶裝進布套，在空戲台上站了一會兒。' },
      { who: 'xiangning', t: '這個台子，我站了四年。' },
      { who: 'xiaotao', t: wife ? '香凝姊姊，以後在家裡也要彈給我們聽喔。' : '姑娘……以後還回來彈嗎？' },
      { who: 'xiangning', t: wife ? '好，在家裡彈給妳聽。閣裡的琴，妳也要好好練。' : '回來。回來聽妳彈。（摸摸小桃的頭）要好好練。' },
      { who: 'narr', t: '後樓的簾子動了一下，沒有人出來。' }],
    t: [{ title: '送雙姝離閣', t: '蘇媚兒把鈴鐺一串串摘下來，冷月替她收進箱子。' },
      { who: 'meier', t: '人家的舞衣太多了啦，月兒幫我拿嘛～' },
      { who: 'lengyue', t: '……拿了。' },
      { who: 'xiaotao', t: wife ? '兩位姊姊一走，白天閣裡就剩我一個了。' : '兩位姑娘一走，台子就空了。' },
      { who: 'meier', t: wife ? '傻瓜，晚上不就見到了嘛。白天替我們看好閣。' : '傻瓜，妳還在呀。替我們看好閣。' }],
    last: [{ title: '最後一曲', t: '搬走前的最後一晚，閣裡沒有客人。三個人上了空戲台。' },
      { who: 'narr', t: '香凝撥弦，媚兒起舞，冷月的劍跟著拍子走。小桃坐在台下，一直沒眨眼。' },
      { who: 'meier', t: '好久沒三個人一起跳了。' },
      { who: 'xiangning', t: '最後一曲了。……她聽得到吧。' },
      { who: 'lengyue', t: '聽得到。' },
      { who: 'narr', t: '曲子停了。後樓傳來一聲很輕的嘆氣。三個人互看一眼，誰也沒說破。' }],
    madam: [{ title: '香凝閣　老闆娘', t: (wife ? '小桃拉著妳的袖子往後樓走：「老闆娘說想見妳。」' : '小桃說，老闆娘在後樓等妳。') + '簾子拉開了一半，一個雪白長髮的女人倚在欄杆上，手裡轉著團扇。' },
      { who: 'madam', t: '就是妳？把我三個姑娘，一個一個拐回家的那位。' },
      { who: 'me', t: '……您是？' },
      { who: 'madam', t: '溫晚棠，這間閣的主人。坐。（替妳倒了茶）我只問一句。' },
      { who: 'madam', t: '她們在妳家，晚上睡得好嗎？' },
      { who: 'me', t: '睡得很好。香凝還會打呼。' },
      { who: 'madam', t: '（愣了一下，團扇掩著嘴笑了）……香凝她，以前從來不打呼的。' },
      { who: 'madam', t: '茶喝完了。明天再來，我還沒看夠妳。' }],
    feast: [{ title: '香凝閣家宴', t: '成親後的第一個晚上，四個人把妳拉回了香凝閣。小桃早就擺好一桌菜。' },
      { who: 'meier', t: '晚棠姊坐上座！今天妳最大嘛～' },
      { who: 'madam', t: '吵死了。……香凝，彈一曲。《歸鄉》，改過結尾的那個。' },
      { who: 'xiangning', t: '（撥了撥弦）好。……以前總覺得這首太冷清，今晚不會了。' },
      { who: 'lengyue', t: '（替妳倒了酒，難得先開口）……以後常回來。' },
      { who: 'xiaotao', t: '（端上最後一道湯，被媚兒拉著坐下）小桃也、也可以一起吃嗎？……那我要坐妳旁邊！' },
      { who: 'meier', t: '坐嘛坐嘛～今天沒有客人，只有一家人。' },
      { who: 'lengyue', t: '……湯要涼了。（默默把最大塊的肉夾進小桃碗裡）' },
      { who: 'xiaotao', t: '（眼眶紅紅的）……謝謝月兒姊。' },
      { who: 'xiangning', t: '（看著滿桌的人，輕輕笑了）這樣真好。' },
      { who: 'madam', t: '（團扇擋著臉）她說的是我們家。' }]
  };
  return { title: HALL_NAME[k], lines: L[k], done: () => { (S.hall ||= {})[k] = S.day; if (k === 'madam') { npc(S, 'madam').met = true; (S.storyLog ||= []).push('香凝閣的老闆娘溫晚棠登場'); } } };
}
/* 閣裡沒人的時候小桃說的話 */
export function hallLine(S: GameState): string {
  const a = married(S, 'xiangning'), b = married(S, 'lengyue') && married(S, 'meier');
  if (married(S, 'madam')) return '（小桃撥著算盤）夫人在後樓喝茶。姊姊們早上來表演過，又回家了。閣裡的帳我管著，姑娘放心。';
  if (a && b) return S.hall?.madam ? '老闆娘在後樓，姑娘直接上去吧。' : '';
  if (a) return '首席的名牌收起來了……現在琵琶是小桃在彈，姑娘別笑。';
  if (b) return '台子空著，好安靜。後樓有時候會傳來一聲嘆氣，小桃也不敢問。';
  return '';
}

/* ---------- 溫泉：農場樹林裡挖，自己的地、自己的石頭，不用花錢 ---------- */
export const SPRING = { x0: 33, y0: 17, x1: 35, y1: 19 };
export const inSpring = (x: number, y: number) => x >= SPRING.x0 && x <= SPRING.x1 && y >= SPRING.y0 && y <= SPRING.y1;
export const SPRING_COST: Record<number, { stone: number; wood: number; pick: number; bag?: Record<string, number> }> = {
  1: { stone: 15, wood: 10, pick: 1 }, 2: { stone: 30, wood: 40, pick: 1 }, 3: { stone: 80, wood: 80, pick: 2, bag: { clay: 20, bamboo: 20 } }
};
export const SPRING_NAME = ['冒著熱氣的石縫', '露天溫泉', '竹籬溫泉', '大溫泉'];
export const springGain = (S: GameState) => [0, 60, 80, 100][S.spring || 0];
export function springNeed(S: GameState): string {
  const c = SPRING_COST[(S.spring || 0) + 1]; if (!c) return '';
  const parts = ['石料 ' + (S.bag.stone || 0) + '／' + c.stone, '木料 ' + (S.bag.wood || 0) + '／' + c.wood, '十字鎬 ' + (c.pick > 1 ? c.pick + ' 級' : '')];
  if (c.bag) for (const k of Object.keys(c.bag)) parts.push(GOODS[k].name + ' ' + (S.bag[k] || 0) + '／' + c.bag[k]);
  return parts.join('、');
}
export function buildSpring(S: GameState): string | null {
  const nx = (S.spring || 0) + 1, c = SPRING_COST[nx]; if (!c) return '已經是大溫泉了';
  if (toolLv(S, 'pick') < c.pick || (S.bag.stone || 0) < c.stone || (S.bag.wood || 0) < c.wood || (c.bag && Object.keys(c.bag).some((k) => (S.bag[k] || 0) < c.bag![k]))) return '材料還不夠';
  addItem(S, 'stone', -c.stone); addItem(S, 'wood', -c.wood); if (c.bag) for (const k of Object.keys(c.bag)) addItem(S, k, -c.bag[k]);
  S.spring = nx; S.minutes += 120;
  for (let y = SPRING.y0 - 1; y <= SPRING.y1 + 1; y++) for (let x = SPRING.x0 - 1; x <= SPRING.x1 + 1; x++) delete S.debris[y * 40 + x];
  return null;
}
export const soakMax = (S: GameState) => (married(S, 'xiangning') ? 2 : 1);
export const soaksLeft = (S: GameState) => (S.spaDay === S.day ? soakMax(S) - (S.spaN || 0) : soakMax(S));
/* 泡湯：一個人或帶家人（最多 3 位）；體力回復、一起泡的人好感 +4 */
export function soak(S: GameState, ids: string[]): string | null {
  if (!S.spring) return '還沒有溫泉';
  if (soaksLeft(S) <= 0) return '今天泡過了';
  if (S.spaDay !== S.day) { S.spaDay = S.day; S.spaN = 0; }
  S.spaN = (S.spaN || 0) + 1; S.minutes += 60;
  const g = springGain(S);
  S.energy = Math.min(S.maxEnergy + (ids.length ? 20 : 0), S.energy + g);
  for (const id of ids.slice(0, 3)) addAff(S, id, 4);
  return null;
}
export const spaMates = (S: GameState) => ['hongling', 'xue', 'cuiwei', 'seed', 'ranch', 'carpenter', 'mayor', 'tavern', 'casino', 'black', 'xiangning', 'meier', 'lengyue', 'doctor', 'scar', 'qianmom', 'qiandau', 'smith', 'xiaotao', 'madam'].filter((id) => married(S, id) || npc(S, id).joined);

/* ---------- 睡前時光：勾 1～3 位伴侶一起度過（每人好感 +3，早上體力 +20） ---------- */
export const BED_LINE = ['（她替妳倒了杯熱茶）……今天也辛苦了。', '（她靠在窗邊看月亮）明天也一起加油吧。', '（燭光下她笑了笑）陪我再聊一會兒嘛。', '（她握了握妳的手）晚安，好好睡。'];
export function bedWith(S: GameState, ids: string[]): void { S.bedWith = ids.filter((id) => married(S, id)).slice(0, 3); for (const id of S.bedWith) { addAff(S, id, 3); npc(S, id).talkDay = S.day; } }   /* 睡前聊過也算有陪她（隔天不會說好幾天沒說話） */
export function bedMorning(S: GameState, passedOut: boolean): string[] {
  const ids = S.bedWith || []; S.bedWith = [];
  if (!ids.length || passedOut) return [];
  S.energy += 20;
  return ['🛏 ' + ids.map(nm).join('、') + '在妳身邊醒來，替妳理了理頭髮。（體力 +20）'];
}

/* ---------- 新手前兩週：早上有人上門（一天最多一段，晚了隔天補） ---------- */
import { DEBUT, type DebutScene } from '../data/debut';
import { FIELD, idx, isField } from '../world/farmMap';
export function debutToday(S: GameState): DebutScene | null {
  return DEBUT.find((d) => d.day <= S.day && S.day - d.day <= 2 && !S.story['deb_' + d.key]) || null;
}
export function debutDone(S: GameState, d: DebutScene): string {
  S.story['deb_' + d.key] = S.day;
  for (const id of d.ids) { const N = npc(S, id); if (!N.met) { N.met = true; N.aff = Math.max(N.aff, 2); } }
  if (d.key === 'seed') {   /* 燕紅綾「練槍」順手翻好的六塊田：挑還沒動過的格子（玩家第一天可能已經自己種了） */
    let n = 0;
    for (let y = FIELD.y0; y <= FIELD.y1 && n < 6; y++) for (let x = FIELD.x0; x <= FIELD.x1 && n < 6; x++) {
      if (!isField(x, y)) continue;
      const k = idx(x, y), p = S.plots[k];
      if (p && (p.till || p.crop)) continue;
      delete S.debris[k]; if (p) p.till = true; else S.plots[k] = { till: true, wet: false, grown: 0 }; n++;
    }
    addItem(S, 'seed_cabbage', 6);   /* 青禾：「鎮長說給五包……多的一包妳就收著吧」 */
    return (n ? '燕紅綾翻好了 ' + n + ' 塊田・' : '') + '青菜種子 ×6';
  }
  if (d.key === 'tavern') { addItem(S, 'f_niangao', 2); return '年糕 ×2（背簍點一下能吃，體力 +35）'; }
  if (d.key === 'doctor') { addItem(S, 'herb', 2); return '藥草 ×2'; }
  if (d.key === 'cuiwei') { addItem(S, 'berry', 3); return '野莓 ×3'; }
  return '';
}

/* 傍晚 6～9 點，熟一點的人（好感 40 以上）會來妳家溫泉泡湯：小溫泉 2 位，越大越多（最多 3 位） */
export function spaVisitors(S: GameState): string[] {
  if (!S.spring || S.minutes < 18 * 60 || S.minutes >= 21 * 60) return [];
  const ids = Object.keys(S.npc).filter((id) => S.npc[id].met && S.npc[id].aff >= 40 && isOut(S, id));
  return ids.sort((a, b) => hashStr(S.day, a) - hashStr(S.day, b)).slice(0, Math.min(3, S.spring + 1));
}
function hashStr(d: number, s: string) { let h = d * 2654435761; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; }

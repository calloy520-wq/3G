import { gCall } from './gender';
import { ROOTS } from '../data/talk/roots';
import { CAST } from '../data/cast';
import { SHOPKEEPERS } from '../data/bonds';
import { FESTS, FEST_KEYS } from '../data/fest';
import { GOODS } from '../data/goods';
import { cuiwei } from '../data/talk/cuiwei';
import { doctor } from '../data/talk/doctor';
import { hongling } from '../data/talk/hongling';
import { MINOR } from '../data/talk/minor';
import { seed } from '../data/talk/seed';
import { xue } from '../data/talk/xue';
import { carpenter } from '../data/talk/carpenter';
import { mayor } from '../data/talk/mayor';
import { ranch } from '../data/talk/ranch';
import { smith } from '../data/talk/smith';
import { tavern } from '../data/talk/tavern';
import { LATER } from '../data/talk/later';
import { STAGE_AT, type CharTalk, type Choice, type Line, type Slot, type Stage } from '../data/talk/types';
import { dateOf, seasonOf, weatherOf } from './calendar';
import { hash } from './rng';
import { gainXp, skillLv } from './skills';
import type { GameState, NpcState } from './state';

export const TALK: Record<string, CharTalk> = { hongling, seed, cuiwei, doctor, xue, mayor, carpenter, smith, ranch, tavern, ...LATER };
for (const id of Object.keys(ROOTS)) if (TALK[id] && !TALK[id].events.some((e) => e.id === ROOTS[id].id)) TALK[id].events.push(ROOTS[id]);   /* 來歷（12-19） */
for (const T of Object.values(TALK)) T.events.sort((a, b) => a.aff - b.aff);   /* 心事件照好感排，新加的低好感事件會先演 */

/* 每個人在哪：早上 6–11、白天 11–17、傍晚 17–24；半夜 12 點後都回家了（12-19 她：傍晚才出現的心事來不及，傍晚拉長到半夜） */
export interface Spot { map: string; x: number; y: number; }
export const SCHEDULE: Record<string, Partial<Record<Slot, Spot>>> = {
  hongling: { morning: { map: 'farm', x: 17, y: 5 }, day: { map: 'village', x: 27, y: 11 }, evening: { map: 'village', x: 4, y: 22 } },
  seed: { morning: { map: 'village', x: 4, y: 12 }, day: { map: 'village', x: 3, y: 13 }, evening: { map: 'village', x: 24, y: 10 } },
  cuiwei: { morning: { map: 'farm', x: 30, y: 19 }, day: { map: 'village', x: 13, y: 13 }, evening: { map: 'village', x: 13, y: 22 } },
  doctor: { morning: { map: 'village', x: 12, y: 21 }, day: { map: 'village', x: 11, y: 21 }, evening: { map: 'village', x: 12, y: 22 } },
  xue: { morning: { map: 'village', x: 31, y: 13 }, day: { map: 'village', x: 46, y: 21 }, evening: { map: 'village', x: 32, y: 10 } },
  mayor: { morning: { map: 'village', x: 27, y: 6 }, day: { map: 'village', x: 30, y: 6 }, evening: { map: 'village', x: 26, y: 12 } },
  carpenter: { morning: { map: 'village', x: 46, y: 12 }, day: { map: 'village', x: 46, y: 12 }, evening: { map: 'village', x: 46, y: 12 } },
  smith: { morning: { map: 'village', x: 37, y: 12 }, day: { map: 'village', x: 37, y: 12 }, evening: { map: 'village', x: 37, y: 12 } },
  tavern: { morning: { map: 'village', x: 3, y: 21 }, day: { map: 'village', x: 3, y: 21 }, evening: { map: 'village', x: 2, y: 21 } },
  ranch: { morning: { map: 'village', x: 10, y: 12 }, day: { map: 'village', x: 10, y: 12 }, evening: { map: 'village', x: 10, y: 12 } },
  /* 第二批 */
  scar: { morning: { map: 'village', x: 24, y: 13 }, day: { map: 'village', x: 28, y: 22 }, evening: { map: 'village', x: 5, y: 21 } },
  casino: { morning: { map: 'village', x: 18, y: 13 }, day: { map: 'village', x: 20, y: 21 }, evening: { map: 'village', x: 20, y: 21 } },
  black: { day: { map: 'village', x: 55, y: 21 }, evening: { map: 'village', x: 55, y: 21 } },
  xiaotao: { morning: { map: 'village', x: 30, y: 13 }, day: { map: 'village', x: 45, y: 21 }, evening: { map: 'village', x: 46, y: 21 } },
  xiangning: { day: { map: 'village', x: 34, y: 13 }, evening: { map: 'village', x: 48, y: 21 } },
  meier: { morning: { map: 'village', x: 42, y: 13 }, day: { map: 'village', x: 35, y: 12 }, evening: { map: 'village', x: 49, y: 21 } },
  lengyue: { morning: { map: 'village', x: 50, y: 13 }, day: { map: 'village', x: 52, y: 13 }, evening: { map: 'village', x: 44, y: 21 } },
  madam: { evening: { map: 'village', x: 50, y: 21 } },
  qianmom: { morning: { map: 'village', x: 33, y: 11 }, day: { map: 'village', x: 33, y: 13 }, evening: { map: 'village', x: 25, y: 12 } },
  qiandau: { morning: { map: 'village', x: 22, y: 13 }, day: { map: 'village', x: 25, y: 17 }, evening: { map: 'village', x: 23, y: 12 } }
};
/* 錢家兩人：黃金樓查封後住在酒館（帳房、跑堂）；黃金樓重新開張（story.qianHome）後回到平常的位置 */
const QIAN_TAVERN: Record<string, Spot> = { qianmom: { map: 'village', x: 2, y: 22 }, qiandau: { map: 'village', x: 6, y: 22 } };

/* 節慶當天白天、傍晚：不用顧店的人都跑去廣場湊熱鬧 */
const FEST_CROWD: Record<string, Spot> = {
  hongling: { map: 'village', x: 25, y: 14 }, cuiwei: { map: 'village', x: 27, y: 14 }, xue: { map: 'village', x: 31, y: 10 },
  qiandau: { map: 'village', x: 30, y: 14 }, casino: { map: 'village', x: 32, y: 14 }, xiaotao: { map: 'village', x: 23, y: 14 },
  meier: { map: 'village', x: 34, y: 14 }, lengyue: { map: 'village', x: 26, y: 11 }
};
/* 夏天晴天白天（11～17 點）：不用顧店的人輪流三位去海邊玩水（12-19 她：海邊有點空虛、先全力做夏天） */
export const BEACH_FUN: Spot[] = [{ map: 'beach', x: 8, y: 13 }, { map: 'beach', x: 19, y: 13 }, { map: 'beach', x: 23, y: 12 }];
export function beachGoers(S: GameState): string[] {
  if (seasonOf(S.day) !== 1 || weatherOf(S.day) !== 'sun' || festDay(S.day)) return [];
  const pool = Object.keys(FEST_CROWD).filter((id) => isOut(S, id) && !mgrLotOf(S, id) && !(S.story.qianFell && !S.story.qianHome && QIAN_TAVERN[id]));
  const out: string[] = [];
  for (let i = 0; out.length < 3 && i < 40 && pool.length; i++) { const id = pool[Math.floor(hash(S.day, 733 + i) * pool.length)]; if (!out.includes(id)) out.push(id); }
  return out;
}
export const festDay = (day: number) => FEST_KEYS.some((k) => FESTS[k].si === seasonOf(day) && FESTS[k].day === dateOf(day));
export function slotOf(min: number): Slot | null { return min < 11 * 60 ? 'morning' : min < 17 * 60 ? 'day' : min < 24 * 60 ? 'evening' : null; }
export const castOf = (id: string) => CAST.find((c) => c.id === id)!;
export function stageOf(aff: number): Stage { return aff >= STAGE_AT.lover ? 'lover' : aff >= STAGE_AT.close ? 'close' : aff >= STAGE_AT.friend ? 'friend' : 'new'; }
export function npc(S: GameState, id: string): NpcState { return (S.npc[id] ||= { aff: 0, met: false, talkDay: 0, giftDay: 0, seen: [] }); }
export function addAff(S: GameState, id: string, n: number) { const N = npc(S, id); N.aff = Math.max(0, Math.min(100, N.aff + n)); }

/* 妳的鋪子請的掌櫃（試玩 12-18：當了掌櫃找不到人）：早上、白天站在那間鋪子門口旁邊顧店，傍晚照常。
   自己有店的老闆（青禾、鐵英…）要顧自己的店，還是站在自己店裡 */
export const MGR_SPOT: Record<string, Spot> = { lotA: { map: 'village', x: 20, y: 12 }, lotB: { map: 'village', x: 22, y: 9 }, lotC: { map: 'village', x: 54, y: 12 }, lotD: { map: 'village', x: 39, y: 21 } };
export const mgrLotOf = (S: GameState, id: string) => Object.keys(S.shops || {}).find((k) => S.shops[k].mgr === id && MGR_SPOT[k]) || '';
export const atMgrLot = (S: GameState, id: string, slot: Slot) => slot !== 'evening' && !SHOPKEEPERS.includes(id) ? mgrLotOf(S, id) : '';
/* 平常待的地方（錢家查封後住酒館；不算節慶、顧店） */
export const homeSpot = (S: GameState, id: string, slot: Slot): Spot | undefined => S.story.qianFell && !S.story.qianHome && QIAN_TAVERN[id] ? QIAN_TAVERN[id] : SCHEDULE[id]?.[slot];
/* 這個時段站在哪（顧妳的店 → 節慶湊熱鬧 → 錢家住酒館 → 平常行程） */
export function spotOf(S: GameState, id: string, slot: Slot): Spot | undefined {
  const lot = atMgrLot(S, id, slot); if (lot) return MGR_SPOT[lot];
  if (slot !== 'morning' && FEST_CROWD[id] && festDay(S.day)) return FEST_CROWD[id];
  if (slot === 'day' && beachGoers(S).includes(id)) return BEACH_FUN[beachGoers(S).indexOf(id)];
  return homeSpot(S, id, slot);
}
/* 現在這張地圖上有誰、站在哪 */
export function peopleHere(S: GameState): { id: string; x: number; y: number }[] {
  const slot = slotOf(S.minutes); if (!slot) return [];
  const out: { id: string; x: number; y: number }[] = [];
  for (const c of CAST) {
    if (!isOut(S, c.id)) continue;
    const sp = spotOf(S, c.id, slot);
    if (sp && sp.map === S.map) out.push({ id: c.id, x: sp.x, y: sp.y });
  }
  return out;
}

/* 這個人出場了沒：第一批照天數；狄三郎第一章後、錢家兩人第三章後（第五章查封後先消失，支線後在酒館） */
export function isOut(S: GameState, id: string): boolean {
  const c = castOf(id); if (!c) return false;
  if (c.debut > 0) return c.debut <= S.day;
  const step = S.story.step || 0;
  if (id === 'scar') return step >= 3;
  if (id === 'madam') return !!S.hall?.madam;   /* 隱藏角色：三位台柱都娶回家、看過「後樓的人」才登場 */
  /* 12-19 她：黃金樓是錢金鈴的店，所以她一開局就在鎮上；寶兒第三章（她出來說新店壞話）起。
     第五章黃金樓查封後兩人照舊先消失，酒館支線後在酒館 */
  if (id === 'qianmom') return step < 11 || !!S.story.qianFell;
  if (id === 'qiandau') return (step >= 6 && step < 11) || !!S.story.qianFell;
  return c.debut <= S.day;
}
/* 把 {名}、{稱} 換掉 */
export function fill(S: GameState, id: string, text: string): string {
  const T = TALK[id];
  const call = T ? gCall(T.call[stageOf(npc(S, id).aff)]).replace('{名}', S.name) : S.name;
  return text.replace(/\{稱\}/g, call).replace(/\{名\}/g, S.name);
}

export type TalkResult =
  | { kind: 'lines'; lines: Line[]; title?: string; gain: number; up?: string | null }
  | { kind: 'choice'; choice: Choice };
/* 口才：每天第一次跟人聊 +2、回答選擇題 +5、送禮 +3；5 級起聊天好感多 +1 */
export const TALK_XP = { chat: 2, choice: 5, gift: 3 };
const chatBonus = (S: GameState) => skillLv(S, 'talk') >= 5 ? 1 : 0;

/* 點了某人：第一次見面 → 介紹；好感到了 → 個人劇情；每天第一次 → 有時候問選擇題、不然講今天的話（好感 +2）；之後 → 短句 */
/* 心事件的時間：寫著傍晚、夜裡、月光、打烊、散場的，只在下午五點以後演（試玩 12-15：早上七點演「天要黑了」很怪）；
   開頭寫「一早、天還沒亮」的只在上午十一點前；開頭寫下雨的只在雨天；寫大熱天的只在夏天 */
const NIGHT = /傍晚|黃昏|入夜|晚上|夜裡|夜色|深夜|夜深|半夜|夜晚|今晚|天黑|月光|月下|天要黑|打烊|散場/;
const MORNING = /^.{0,3}(一早|一大早|清晨|天剛亮|天還沒亮)|^(早上|妳醒來)/;
const RAINY = /下起.{0,2}雨|雨下|淋著雨/;
export function eventAtNight(e: { lines: Line[]; title?: string }) { return NIGHT.test(e.title || '') || e.lines.slice(0, 2).some((l) => NIGHT.test(l.t)); }
/* 雨天、夏天才有的事件等不到就先跳過、輪到後面的；早晚的事件當天就等得到，照順序等 */
function skyFits(S: GameState, first: string) {
  if (RAINY.test(first)) return weatherOf(S.day) === 'rain';
  if (/大熱天/.test(first)) return seasonOf(S.day) === 1;
  return true;
}
export function eventFits(S: GameState, e: { lines: Line[]; title?: string }) {
  if (!skyFits(S, e.lines[0]?.t || '')) return false;
  if (eventAtNight(e)) return S.minutes >= 17 * 60;
  if (MORNING.test(e.lines[0]?.t || '')) return S.minutes < 11 * 60;
  return true;
}
export function nextEvent(S: GameState, id: string) {
  const T = TALK[id], N = npc(S, id); if (!T) return null;
  const ev = T.events.find((e) => N.aff >= e.aff && !N.seen.includes(e.id) && skyFits(S, e.lines[0]?.t || ''));
  return ev && eventFits(S, ev) ? ev : null;
}
/* 現在點下去會不會演心事件：一天最多一段。平常要當天第一次聊天；
   挑時間的（傍晚夜裡、一早）當天早先打過招呼也照演，不然早上聊過的人永遠等不到夜裡的心事 */
export function eventReady(S: GameState, id: string) {
  const N = npc(S, id), ev = nextEvent(S, id);
  if (!ev || N.evDay === S.day) return null;
  const timed = eventAtNight(ev) || MORNING.test(ev.lines[0]?.t || '');
  return N.talkDay !== S.day || timed ? ev : null;
}
/* 有心事在等時機（任務簿提示用）：回傳要什麼時候去找；沒有在等就回空字串 */
export function eventWait(S: GameState, id: string): string {
  const T = TALK[id], N = npc(S, id); if (!T || !N.met || !isOut(S, id) || eventReady(S, id)) return '';
  const open = T.events.filter((e) => N.aff >= e.aff && !N.seen.includes(e.id)); if (!open.length) return '';
  const e = open.find((x) => skyFits(S, x.lines[0]?.t || ''));
  if (e) return eventFits(S, e) ? '' : eventAtNight(e) ? '傍晚 5 點以後去找' : '一早（11 點前）去找';
  return RAINY.test(open[0].lines[0]?.t || '') ? '等下雨天去找' : '等夏天去找';
}
/* 聊天時她在哪：home＝平常待的地方；away＝在田裡幫忙、顧妳的店、別張地圖（任務簿遠距聊）；hand＝牽著手跟著妳走。
   不在 home 時不講「歡迎光臨、坐、別碰刨刀」這種只有在店裡才對的話（試玩 12-18：牽手時台詞不對） */
export type TalkWhere = 'home' | 'away' | 'hand';
export function talk(S: GameState, id: string, where: TalkWhere = 'home'): TalkResult {
  const N = npc(S, id), T = TALK[id], M = MINOR[id];
  if (!N.met) {
    N.met = true; N.talkDay = S.day; addAff(S, id, 2);
    return { kind: 'lines', lines: T ? T.intro : M.intro, gain: 2, up: gainXp(S, 'talk', TALK_XP.chat) };
  }
  if (!T) {
    const first = N.talkDay !== S.day, g = first ? 1 + chatBonus(S) : 0; N.talkDay = S.day; if (first) addAff(S, id, g);
    return { kind: 'lines', lines: [{ t: M.lines[Math.floor(hash(S.day, id.length * 7 + (first ? 0 : S.minutes)) * M.lines.length)] }], gain: g, up: first ? gainXp(S, 'talk', TALK_XP.chat) : null };
  }
  const ev = eventReady(S, id);
  if (ev) {
    N.seen.push(ev.id); N.talkDay = S.day; N.evDay = S.day; addAff(S, id, 5);
    return { kind: 'lines', lines: ev.lines, title: ev.title, gain: 5, up: gainXp(S, 'talk', TALK_XP.chat) };
  }
  if (N.talkDay === S.day) {
    const pool = [...T.again, ...(where === 'home' ? T.againHome || [] : []), ...(where === 'hand' ? T.hand || [] : [])];
    return { kind: 'lines', lines: [{ t: pool.length ? pool[Math.floor(hash(S.minutes, S.day) * pool.length)] : '嗯？' }], gain: 0 };
  }
  if (id === 'mayor' && S.day === 1) {   /* 她 12-19：第一天鎮長別出題，叫玩家回家好好休息，順便說明天做什麼 */
    const g = 2 + chatBonus(S); N.talkDay = S.day; addAff(S, id, g);
    return { kind: 'lines', lines: MAYOR_DAY1, gain: g, up: gainXp(S, 'talk', TALK_XP.chat) };
  }
  const st = stageOf(N.aff), order: Stage[] = ['new', 'friend', 'close', 'lover'];
  const ch = T.choices.find((c) => !N.seen.includes(c.id) && order.indexOf(st) >= order.indexOf(c.minStage || 'new'));
  if (ch && hash(S.day, id.charCodeAt(0)) < 0.4) { N.talkDay = S.day; return { kind: 'choice', choice: ch }; }
  const g = 2 + chatBonus(S); N.talkDay = S.day; addAff(S, id, g);
  const lines = [pickDaily(S, id, T, where)], tip = loveHint(S, id); if (tip) lines.push({ t: tip });
  return { kind: 'lines', lines, gain: g, up: gainXp(S, 'talk', TALK_XP.chat) };
}

/* 她 12-19：最愛的東西不直接標，聊天時偶爾透露線索；聽過的記在 N.hint，送禮面板標「💡 聽說最想要」 */
const HINT_T = ['說起來……我最近一直很想要{}。', '要是有人送我{}，我大概會高興一整天吧。', '不知道為什麼，一看到{}心情就變好。', '{}啊……那可是我的心頭好，別說出去喔。'];
export function loveHint(S: GameState, id: string): string {
  const T = TALK[id], N = npc(S, id); if (!T) return '';
  const left = T.gifts.love.filter((k) => !(N.know || []).includes(k) && !(N.hint || []).includes(k) && GOODS[k]);
  if (!left.length || hash(S.day, id.charCodeAt(1) * 13 + 5) >= 0.3) return '';
  const k = left[0]; (N.hint ||= []).push(k);
  return HINT_T[Math.floor(hash(S.day, id.length * 3 + 1) * HINT_T.length)].replace('{}', GOODS[k].name);
}

const MAYOR_DAY1: Line[] = [
  { t: '{名}？妳才剛醒，怎麼就跑出來了。', mood: 'surprised' },
  { t: '今天新春，鎮上熱鬧。紅包領了，再跟青禾、錢夫人打聲招呼就好，其他的事都不急。' },
  { t: '先回家好好休息，睡飽了再說。明天一早，把田裡的雜草清一清，背簍裡的種子種下去就行。', mood: 'smile' },
  { t: '安家錢慢慢還，委託板也等妳安頓好再看。……回去吧，路上小心。' }
];

function pickDaily(S: GameState, id: string, T: CharTalk, where: TalkWhere = 'home'): Line {
  if (where === 'hand' && T.hand?.length && hash(S.day, id.length * 5) < 0.5) return { t: T.hand[Math.floor(hash(S.day, id.length * 17) * T.hand.length)], mood: 'shy' };
  const st = stageOf(npc(S, id).aff), season = seasonOf(S.day), wx = weatherOf(S.day), slot = slotOf(S.minutes) || 'evening';
  const ok = T.daily.filter((l) => (where === 'home' || !l.home) && (!l.stage || l.stage.includes(st)) && (!l.season || l.season.includes(season)) && (!l.weather || l.weather.includes(wx)) && (!l.slot || l.slot.includes(slot)));
  const special = ok.filter((l) => l.weather || l.season);   /* 下雨、下雪、換季的話優先說 */
  const pool = special.length && hash(S.day, 3) < 0.5 ? special : ok;
  return pool.length ? pool[Math.floor(hash(S.day, id.length * 13) * pool.length)] : { t: '……' };
}

export function answer(S: GameState, id: string, ch: Choice, i: number): { lines: Line[]; gain: number; up: string | null } {
  const o = ch.opts[i]; const N = npc(S, id);
  const first = !N.seen.includes(ch.id); if (first) N.seen.push(ch.id);
  addAff(S, id, o.aff);
  return { lines: o.reply, gain: o.aff, up: first ? gainXp(S, 'talk', TALK_XP.choice) : null };
}

/* 送禮：一人一天一次 */
export function canGift(S: GameState, id: string) { return !!TALK[id] && npc(S, id).met && npc(S, id).giftDay !== S.day; }
export function giftables(S: GameState): string[] { return Object.keys(S.bag).filter((k) => S.bag[k] > 0 && !k.startsWith('seed_') && !k.startsWith('sap_') && !k.startsWith('fseed_')); }
/* 送禮清單先列她喜歡的：送過的最愛標「最愛」、聊天聽過線索的標「聽說最想要」，其他最愛和喜歡的一律標「喜歡」 */
export function giftTag(S: GameState, id: string, item: string): 'love' | 'hint' | 'like' | '' {
  const g = TALK[id]?.gifts; if (!g) return '';
  const N = npc(S, id);
  if (g.love.includes(item)) return (N.know || []).includes(item) ? 'love' : (N.hint || []).includes(item) ? 'hint' : 'like';
  return g.like.includes(item) ? 'like' : '';
}
export function give(S: GameState, id: string, item: string): { line: string; gain: number; up: string | null } {
  const T = TALK[id], N = npc(S, id);
  S.bag[item]--; if (!S.bag[item]) delete S.bag[item];
  N.giftDay = S.day;
  if (T.gifts.love.includes(item) && !(N.know ||= []).includes(item)) N.know.push(item);   /* 送過才知道她最喜歡 */
  const kind = T.gifts.love.includes(item) ? 'love' : T.gifts.like.includes(item) ? 'like' : T.gifts.hate.includes(item) ? 'hate' : GOODS[item] && GOODS[item].kind !== 'mat' ? 'normal' : 'hate';
  const gain = { love: 8, like: 4, normal: 2, hate: -3 }[kind];
  addAff(S, id, gain);
  return { line: T.giftLines[kind], gain, up: gainXp(S, 'talk', TALK_XP.gift) };
}

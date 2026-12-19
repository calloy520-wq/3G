import { CAST } from '../data/cast';
import { GOODS } from '../data/goods';
import {
  BRING_AFF, BRING_PRIZE, BRING_RANK, DATE_ONE, DATE_REC, DATE_TEXT, FESTS, FEST_ASK, FEST_BRING, FEST_KEYS, INVITE_FESTS, INV_LETTER, INV_LETTER_GIFT,
  MISS_LETTER, NIGHT_FESTS, RIDDLES, RIDDLE_PRIZE, festDateName, type Fest, type FestKey
} from '../data/fest';
import { dateOf, moneyText, seasonOf, yearOf } from './calendar';
import { maxEnergy } from './farm';
import { memoNote } from './memo';
import { addAff, castOf, isOut, npc } from './people';
import type { GameState } from './state';

/* 節慶：固定日子，一年一次。這裡只有規則（不碰畫面），回傳文字給面板顯示。
   年份一律記「第幾年」（yearOf，1 起算）。 */
export type FestNow = Fest & { key: FestKey };
export interface FestInvite { key: string; id: string; yr: number; }
/* 做完一件事的結果：msg＝面板上面那句話；banners＝金色提示；scene＝有人陪的場面（who 的立繪＋title） */
export interface FestResult { msg: string; banners: string[]; scene?: { who: string; title: string; bg?: string }; }

const festOn = (day: number): FestNow | null => {
  const si = seasonOf(day), d = dateOf(day);
  for (const key of FEST_KEYS) { const f = FESTS[key]; if (f.si === si && f.day === d) return { key, ...f }; }
  return null;
};
const name = (id: string) => castOf(id).name;
const give = (S: GameState, k: string, n: number) => { S.bag[k] = (S.bag[k] || 0) + n; };
/* 認識的人（照角色表的順序） */
const known = (S: GameState) => CAST.map((c) => c.id).filter((id) => S.npc[id] && S.npc[id].met);
const rank = (S: GameState, id: string) => (S.npc[id].married ? 200 : S.npc[id].aff);
export const joinedIds = (S: GameState) => CAST.map((c) => c.id).filter((id) => S.npc[id]?.joined);
export const spouseIds = (S: GameState) => CAST.map((c) => c.id).filter((id) => S.npc[id]?.married);
const uniq = (a: string[]) => a.filter((v, i) => a.indexOf(v) === i);
/* 家人：住在一起的妻子和同伴 */
export const family = (S: GameState) => uniq(spouseIds(S).concat(joinedIds(S)));

export function festToday(S: GameState): FestNow | null { return festOn(S.day); }
/* 「再過 N 天就是○○」：節慶前三天 */
export function festSoon(S: GameState): string {
  const si = seasonOf(S.day), d = dateOf(S.day);
  for (const key of FEST_KEYS) { const f = FESTS[key], left = f.day - d; if (f.si === si && left > 0 && left <= 3) return '再過 ' + left + ' 天就是' + f.name + '（' + festDateName(f) + '）。'; }
  return '';
}
export function festDone(S: GameState, k: string): boolean { return (S.fest || {})[k] === yearOf(S.day); }
/* 記下今年做過 k；第一次參加這個節慶，體力上限永久 +5（回傳要顯示的金色提示，沒有就是空字串） */
export function festMark(S: GameState, k: string): string {
  const yr = yearOf(S.day), f = festToday(S);
  (S.fest ||= {})[k] = yr; S.festUp ||= {};
  if (f) { (S.festGo ||= {})[f.key] = yr; memoNote(S, '過' + f.name); }   /* 今年有參加（錯過的話隔天會收到信） */
  if (f && !S.festUp[f.key]) { S.festUp[f.key] = 1; S.maxEnergy = maxEnergy(S); return '🎊 第一次參加' + f.name + '！沾沾喜氣，體力上限永久 +5（現在 ' + maxEnergy(S) + '）'; }
  return '';
}
/* 節慶回憶：最多 40 筆 */
export function festRec(S: GameState, t: string) {
  const f = festToday(S); if (!f) return;
  const L = (S.festLog ||= []); L.push({ y: yearOf(S.day), k: f.key, t: String(t).slice(0, 40) });
  if (L.length > 40) L.splice(0, L.length - 40);
}
const NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export function festLogLines(S: GameState): string[] {
  return (S.festLog || []).slice(-6).reverse().map((x) => '第' + (NUMS[x.y] || x.y) + '年' + (FESTS[x.k as FestKey] ? FESTS[x.k as FestKey].name : '') + '・' + x.t);
}

/* 可以約、可以發紅包的人：認識、好感 20 以上（或已婚） */
export function datable(S: GameState): string[] { return known(S).filter((id) => S.npc[id].aff >= 20 || !!S.npc[id].married); }
/* 賞燈、七夕、賞月是晚上的事：6 點後才約得到 */
export function festEve(S: GameState, f: { key: string }): boolean { return !NIGHT_FESTS.includes(f.key as FestKey) || S.minutes >= 1080; }
export function riddleNight(S: GameState): boolean { const f = festToday(S); return !!(f && f.key === 'lantern' && S.minutes >= 1080); }
/* 今天的邀約（今天就是約好的那個節慶才算） */
export function festInv(S: GameState): FestInvite | null {
  const v = S.festInv, f = festToday(S);
  return v && f && v.key === f.key && v.yr === yearOf(S.day) && castOf(v.id) ? v : null;
}
/* 還沒到的邀約（沒有節慶的日子，面板上提醒一句） */
export function festInvAhead(S: GameState): string {
  const v = S.festInv, f = v && FESTS[v.key as FestKey];
  if (!v || !f || v.yr !== yearOf(S.day) || !castOf(v.id)) return '';
  return f.si * 30 + f.day > seasonOf(S.day) * 30 + dateOf(S.day) ? '💌 ' + name(v.id) + '約妳' + f.name + '（' + festDateName(f) + '）一起過。' : '';
}

const res = (msg: string, ...banners: string[]): FestResult => ({ msg, banners: banners.filter(Boolean) });
/* 這個節慶的主要活動今年還能不能做 */
const open = (S: GameState, key: FestKey) => { const f = festToday(S); return f && f.key === key && !festDone(S, key) ? f : null; };

/* ---------- 新春：領鎮長的紅包、四處拜年；換妳發紅包 ---------- */
export const hongbaoAmount = (S: GameState) => 300 + (S.rep || 0) * 20;
export function newYearHongbao(S: GameState): FestResult | null {
  if (!open(S, 'newyear')) return null;
  const hb = hongbaoAmount(S); S.money += hb;
  for (const id of known(S)) addAff(S, id, 3);
  const up = festMark(S, 'newyear'); festRec(S, '領了鎮長的紅包，四處拜年');
  return res('程硯之笑著遞來紅包：「新年快樂！今年也要好好過喔。」', up, '🧧 新年快樂！鎮長的紅包 ' + moneyText(hb) + '・大家好感 +3');
}
/* 領過紅包之後，今天才第一次見面的人也互相拜年（好感 +3）。認識新角色的那一刻呼叫；不是新春或還沒領紅包回傳空字串 */
export function newYearGreet(S: GameState, id: string): string {
  const f = festToday(S); if (!f || f.key !== 'newyear' || !festDone(S, 'newyear') || !castOf(id)) return '';
  addAff(S, id, 3); return '🧧 互相拜了個年，' + name(id) + '好感 +3';
}
export const HONGBAO_EACH = 200;
export function giveHongbaoCost(S: GameState): number { return datable(S).length * HONGBAO_EACH; }
export function giveHongbao(S: GameState, rand: () => number = Math.random): FestResult | null {
  const f = festToday(S); if (!f || f.key !== 'newyear' || festDone(S, 'newyear_give')) return null;
  const gv = datable(S); if (!gv.length || S.money < gv.length * HONGBAO_EACH) return null;
  S.money -= gv.length * HONGBAO_EACH; for (const id of gv) addAff(S, id, 3);
  const up = festMark(S, 'newyear_give'); festRec(S, '發紅包給 ' + gv.length + ' 位熟人');
  const gid = gv[Math.min(gv.length - 1, Math.floor(rand() * gv.length))];
  return res(name(gid) + '收下紅包，偷偷捏了捏厚度：「……新年快樂。今年也請多指教。」', up, '🧧 紅包發完了！' + gv.length + ' 位熟人好感 +3');
}

/* ---------- 元宵：燈謎（三題，猜中一題 300 文） ---------- */
function shuffle<T>(a: T[], rand: () => number): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(rand() * (i + 1))); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export function riddleOpen(S: GameState): boolean { return riddleNight(S) && !festDone(S, 'lantern_riddle'); }
/* 抽三題（回傳 RIDDLES 的位置） */
export function riddlePick(rand: () => number = Math.random): number[] { return shuffle(RIDDLES.map((_, i) => i), rand).slice(0, 3); }
/* 這一題三個選項的顯示順序 */
export function riddleOrder(rand: () => number = Math.random): number[] { return shuffle([0, 1, 2], rand); }
export function riddleAnswer(qi: number, choice: number): { good: boolean; answer: string } { const r = RIDDLES[qi]; return { good: choice === r.ok, answer: r.a[r.ok] }; }
/* 三題答完：ok＝猜中幾題 */
export function riddleFinish(S: GameState, ok: number): FestResult | null {
  if (!riddleOpen(S)) return null;
  const n = Math.max(0, Math.min(3, Math.floor(ok))), won = n * RIDDLE_PRIZE; S.money += won;
  const up = festMark(S, 'lantern_riddle'); festRec(S, '猜燈謎，猜中 ' + n + ' 題');
  return res('猜中 ' + n + ' 題，得到 ' + won + ' 文！' + (n === 3 ? '（全中！攤主送妳一盞兔子燈）' : ''), up);
}

/* ---------- 端午：龍舟賽 ---------- */
export const DRAGON_PRIZE = [0, 3000, 1500, 600, 0];
export const dragonPower = (S: GameState, roll: number) => 2 + (joinedIds(S).length + spouseIds(S).length) * 1.5 + roll * 6 + (festDone(S, 'dragon_bring') ? 2 : 0);
export function dragonPlace(S: GameState, roll: number): number {
  const power = dragonPower(S, roll);
  return power >= 12 ? 1 : power >= 8 ? 2 : power >= 5 ? 3 : 4;
}
export function dragonRace(S: GameState, rand: () => number = Math.random): (FestResult & { place: number; prize: number }) | null {
  if (!open(S, 'dragon')) return null;
  const place = dragonPlace(S, rand()), prize = DRAGON_PRIZE[place];
  S.money += prize; give(S, 'm_zongzi', 5); if (place === 1) S.rep = (S.rep || 0) + 5;
  const up = festMark(S, 'dragon'); festRec(S, place <= 3 ? '龍舟賽第 ' + place + ' 名' : '龍舟賽划到船轉圈');
  const r = res(place === 1 ? '妳的隊伍一路領先，衝過終點時全鎮歡聲雷動！' : place <= 3 ? '差一點點！但大家都划得很開心。' : '划到一半船轉了個圈……下次再來吧！',
    up, (place === 1 ? '🐉 龍舟賽冠軍！' : '🚣 龍舟賽第 ' + place + ' 名') + '・' + (prize ? '賞金 ' + moneyText(prize) + '・' : '') + '粽子 ×5');
  return { ...r, place, prize };
}

/* ---------- 臘八：去醫館喝粥 ---------- */
export function laba(S: GameState, help = false): FestResult | null {
  if (!open(S, 'laba')) return null;
  S.energy = Math.max(S.energy, maxEnergy(S)) + 50; addAff(S, 'doctor', help ? 6 : 3);
  if (help) { S.minutes += 60; S.rep = (S.rep || 0) + 2; }
  const up = festMark(S, 'laba'); festRec(S, help ? '幫白芷在醫館門口分臘八粥' : '去醫館喝白芷的臘八粥');
  return res(help ? '妳挽起袖子站到大鍋旁，一碗一碗舀給排隊的鎮民。白芷在旁邊偷偷看了妳好幾次，最後把鍋底最稠的一碗留給妳：「辛苦了喔。……這碗是大夫特製的。」\n\n（花了一個鐘頭・體力 +50・聲望 +2・白芷好感 +6）'
    : '白芷遞來一碗熱騰騰的臘八粥：「趁熱喝，暖身子。」體力 +50。', up);
}

/* ---------- 12-19 重陽：結伴登後山，喝菊花酒（可以約一位好感 20 以上的人一起爬；一個人爬也行） ---------- */
export function chongyang(S: GameState, id = ''): FestResult | null {
  if (!open(S, 'chongyang')) return null;
  if (id && !datable(S).includes(id)) return null;
  S.minutes += 90; give(S, 'f_juhuajiu', 2); S.energy = Math.min(Math.max(S.energy, maxEnergy(S)), S.energy + 30);
  if (id) addAff(S, id, 8); else S.rep = (S.rep || 0) + 1;
  const up = festMark(S, 'chongyang'); festRec(S, id ? '和' + name(id) + '登後山過重陽' : '一個人登後山過重陽');
  const msg = id ? name(id) + '陪妳一路爬上後山最高的那塊石頭。滿山紅葉，風一吹就落了妳一肩。' + name(id) + '替妳撥掉頭上的葉子，倒了一杯菊花酒給妳：「……明年也一起來吧。」\n\n（花了一個半鐘頭・體力 +30・菊花酒 ×2・' + name(id) + '好感 +8）'
    : '妳一個人爬上後山，鎮上的老人家在山頂擺了菊花酒，一人塞了妳一杯：「年輕人，登高望遠，長長久久！」\n\n（花了一個半鐘頭・體力 +30・菊花酒 ×2・聲望 +1）';
  return { ...res(msg, up), scene: id ? { who: id, title: '重陽・登高' } : undefined };
}
/* ---------- 12-19 冬至：廣場大鍋搓湯圓，家人同伴一起（大家好感 +3、湯圓 ×4、體力 +40） ---------- */
export function solstice(S: GameState): (FestResult & { fam: string[] }) | null {
  if (!open(S, 'solstice')) return null;
  const fam = family(S);
  for (const id of fam) addAff(S, id, 3);
  S.minutes += 60; give(S, 'f_tangyuan', 4); S.energy += 40;
  const up = festMark(S, 'solstice'); festRec(S, fam.length ? '和' + fam.map(name).join('、') + '搓冬至湯圓' : '在廣場跟鎮民一起搓冬至湯圓');
  const msg = (fam.length ? fam.map(name).join('、') + '跟妳圍著大鍋，一人一團糯米，搓得滿手白粉。' : '廣場上的大嬸拉妳過去，塞給妳一團糯米：「冬至吃了湯圓，就長一歲啦！」')
    + '狄三郎守著大鍋，一顆一顆撈起來分給大家：「冬至大如年！吃！」\n\n（花了一個鐘頭・體力 +40・湯圓 ×4' + (fam.length ? '・大家好感 +3' : '') + '）';
  return { ...res(msg, up), scene: fam.length ? { who: fam[0], title: '冬至・搓湯圓' } : undefined, fam };
}

/* ---------- 除夕：年夜飯（家人＋約妳的人一起；大家好感 +5，赴約再 +4，體力回滿） ---------- */
/* 年夜飯上每個人的新年願望（沒寫的人用共用句） */
const EVE_WISH: Record<string, string> = {
  hongling: '明年要把師父的劍法練到第九式。……還有，明年也跟妳一起過年',
  seed: '願明年風調雨順，田裡的苗都長得好好的呢，妳也是呀',
  cuiwei: '明年要抓到後山那隻大山豬！嘿嘿，抓到了給大家加菜',
  doctor: '願大家明年都不用來醫館看病……妳尤其是喔',
  xue: '算過了，明年的帳會比今年好看三成。剩下的七成，留給一起過的日子',
  mayor: '公文少一點，糕多一點。……還有，大家都平平安安'
};
export function eveDinner(S: GameState): (FestResult & { fam: string[] }) | null {
  if (!open(S, 'eve')) return null;
  const eiv = festInv(S), fam = uniq(family(S).concat(eiv ? [eiv.id] : []));
  if (eiv) addAff(S, eiv.id, 4);
  for (const id of fam) addAff(S, id, 5);
  const up = festMark(S, 'eve'); festRec(S, fam.length ? '和' + fam.map(name).join('、') + '吃年夜飯' : '程硯之送來餃子，陪妳吃年夜飯');
  S.energy = Math.max(S.energy, maxEnergy(S));
  if (!fam.length) return { ...res('一個人吃年夜飯……鎮長程硯之敲門送來一盤餃子：「一個人過年太冷清了，來，一起吃吧。」', up), fam };
  const wish = fam.slice(0, 4).map((id) => name(id) + '：「' + (EVE_WISH[id] || '新的一年，也要一起過喔。') + '」').join('\n');
  const msg = fam.map(name).join('、') + '圍著桌子，舉杯說：「新年快樂！」\n' + wish + (eiv ? '\n' + name(eiv.id) + '坐在妳旁邊，悄悄替妳夾了一塊最大的魚：「……年年有餘。」' : '')
    + '\n\n（大家好感 +5' + (eiv ? '，' + name(eiv.id) + '再 +4' : '') + '，體力回滿。）';
  return { ...res(msg, up), scene: { who: eiv ? eiv.id : fam[0], title: '除夕・年夜飯' }, fam };
}

/* ---------- 帶東西參加：0＝不合格、1＝參加獎、2＝佳作、3＝頭名 ---------- */
export function festBringTier(fk: string, k: string): number {
  const b = FEST_BRING[fk as FestKey], g = GOODS[k]; if (!b || !g) return 0;
  if (b.best.indexOf(k) >= 0) return 3;
  return !b.ok(g, k) ? 0 : g.sell >= 300 ? 2 : 1;
}
/* 「🎁 帶年禮去鎮長府拜年」去掉前面的圖案 */
export const bringTitle = (fk: FestKey) => FEST_BRING[fk].h.slice(2).trim();
/* 背簍裡拿得出手的（名次高、值錢的在前面，最多 8 樣） */
export function festBringList(S: GameState, fk: string): string[] {
  return Object.keys(S.bag || {}).filter((k) => S.bag[k] > 0 && festBringTier(fk, k))
    .sort((x, y) => festBringTier(fk, y) - festBringTier(fk, x) || GOODS[y].sell - GOODS[x].sell).slice(0, 8);
}
export function festBringTip(fk: FestKey): string {
  return '應景的：' + FEST_BRING[fk].best.filter((k) => GOODS[k]).map((k) => GOODS[k].name).join('、') + '（拿頭名）；其他越值錢名次越好。';
}
/* 龍舟賽划完了就不能再帶吃的去加油 */
export function festBringOpen(S: GameState): boolean {
  const f = festToday(S); return !!f && !festDone(S, f.key + '_bring') && !(f.key === 'dragon' && festDone(S, 'dragon'));
}
export function festBring(S: GameState, k: string): (FestResult & { tier: number; prize: number }) | null {
  const f = festToday(S); if (!f || !festBringOpen(S)) return null;
  const b = FEST_BRING[f.key], t = festBringTier(f.key, k);
  if (!t || !(S.bag[k] > 0)) return null;
  S.bag[k]--; if (S.bag[k] <= 0) delete S.bag[k];
  const prize = BRING_PRIZE[t], gain = BRING_AFF[t], notes: string[] = [];
  S.money += prize; if (t === 3) S.rep = (S.rep || 0) + 2;
  const host = b.who && castOf(b.who) && npc(S, b.who).met ? b.who : '';
  if (host) { addAff(S, host, gain); notes.push(name(host) + '好感 +' + gain); }
  if (f.key === 'eve') { const fam = family(S); for (const id of fam) addAff(S, id, gain); if (fam.length) notes.push('家人好感各 +' + gain); }
  const iv = festInv(S); if (iv && iv.id !== host) { addAff(S, iv.id, 2); notes.push(name(iv.id) + '在旁邊替妳鼓掌，好感 +2'); }
  if (f.key === 'lantern' && t === 1) { give(S, 'f_tangyuan', 1); notes.push('湯圓 ×1'); }
  if (f.key === 'laba') { give(S, 'herb', t); notes.push('白芷回贈草藥 ×' + t); }
  const rk = BRING_RANK[t];
  const up = festMark(S, f.key + '_bring');
  festRec(S, '帶' + GOODS[k].name + '去，' + bringTitle(f.key).replace(/^帶[^去參上加給]*/, '').replace(/^去/, '') + '拿到' + rk);
  const msg = '妳帶了' + GOODS[k].name + '去。' + b.say[t - 1] + '（' + rk + '，賞 ' + moneyText(prize) + (notes.length ? '；' + notes.join('；') : '')
    + (f.key === 'dragon' && !festDone(S, 'dragon') ? '；等一下的龍舟賽划得更快' : '') + '）';
  return { ...res(msg, up, '🎊 ' + f.name + '・' + rk + '・賞 ' + moneyText(prize) + (t === 3 ? '・名聲 +2' : '')), tier: t, prize };
}

/* ---------- 約會：賞燈、七夕、賞月（晚上 6 點後；好感 20 以上或已婚，或是約了妳的人） ---------- */
export function canDate(S: GameState, ev: string, id: string): boolean {
  const f = festToday(S);
  if (!f || f.key !== ev || !NIGHT_FESTS.includes(f.key) || festDone(S, f.key) || !festEve(S, f) || !castOf(id)) return false;
  const iv = festInv(S);
  return datable(S).includes(id) || !!(iv && iv.id === id);
}
export function festDate(S: GameState, ev: string, id: string): (FestResult & { gain: number; kept: boolean }) | null {
  if (!canDate(S, ev, id)) return null;
  const f = festToday(S)!, iv = festInv(S), kept = !!(iv && iv.id === id), gain = (ev === 'qixi' ? 12 : 8) + (kept ? 4 : 0);
  addAff(S, id, gain);
  const up = festMark(S, f.key); festRec(S, '和' + name(id) + DATE_REC[f.key]);
  if (ev === 'moon') give(S, 'm_mooncake', 3);
  const msg = (kept ? '說好的約，妳來了。' : '') + (DATE_ONE[f.key]?.[id] || DATE_TEXT[f.key]!(name(id))) + '\n\n（' + name(id) + '好感 +' + gain + '）';
  return { ...res(msg, up), scene: { who: id, title: f.name, bg: 'cg/fest_' + f.key + '.webp' }, gain, kept };   /* 約會配節慶夜景大圖（12-17，沒畫人，約誰都能用） */
}

/* ---------- 早上：錯過昨天的節慶會收到信；三天後有邀約節慶，最熟的人來約 ---------- */
/* 心上人：已婚或好感 60 以上、人還在鎮上，最熟的那位 */
function beloved(S: GameState): string {
  return known(S).filter((id) => (S.npc[id].married || S.npc[id].aff >= 60) && isOut(S, id)).sort((a, b) => rank(S, b) - rank(S, a))[0] || '';
}
/* 錯過節慶 f 的信（iv＝那天的邀約）。附上一份節慶食物；體力上限 +5 只給親自參加的 */
export function festLetter(S: GameState, f: FestNow, iv: FestInvite | null): string {
  const gift = (k: string, n: number) => { give(S, k, n); return '（附上 ' + GOODS[k].name + ' ×' + n + '）'; };
  const L = MISS_LETTER[f.key], love = beloved(S);
  let who: string, say: string, tail: string;
  if (iv && INV_LETTER_GIFT[f.key]) { who = name(iv.id); say = INV_LETTER(f.name); tail = gift(INV_LETTER_GIFT[f.key]!, 2); }
  else {
    who = L.love && love ? name(love) : L.who; say = L.love && love ? L.love : L.say;
    if (L.money) { S.money += L.money; tail = '（附上紅包 ' + L.money + ' 文）'; } else tail = gift(L.item![0], L.item![1]);
  }
  const home = known(S).some((id) => S.npc[id].married && name(id) === who);   /* 住在一起的人不用寄信 */
  return (home ? '📝 錯過了' + f.name + '，' + who + '在桌上留了張字條：「' : '✉️ 錯過了' + f.name + '，' + who + '寄來一封信：「') + say + '」' + tail;
}
/* 昨天是節慶而且沒參加：回傳信的內容（沒有就是空字串） */
export function festMissed(S: GameState): string {
  const y = S.day - 1; if (y < 1) return '';
  const f = festOn(y); if (!f || (S.festGo || {})[f.key] === yearOf(y)) return '';
  const v = S.festInv, iv = v && v.key === f.key && v.yr === yearOf(y) && castOf(v.id) ? v : null;
  (S.festGo ||= {})[f.key] = yearOf(y);   /* 信只寄一次 */
  return festLetter(S, f, iv);
}
/* 三天後是邀約節慶（元宵、七夕、中秋、除夕）：好感 40 以上（或已婚）最熟的三位裡挑一位來約 */
export function festInviteMorning(S: GameState, rand: () => number = Math.random): string {
  const si = seasonOf(S.day), d = dateOf(S.day), yr = yearOf(S.day);
  const key = INVITE_FESTS.filter((k) => FESTS[k].si === si && FESTS[k].day - d === 3)[0];
  if (!key || (S.festInv && S.festInv.key === key && S.festInv.yr === yr)) return '';
  const fam = key === 'eve' ? family(S) : [];   /* 除夕家人本來就一起吃，改約還沒住一起的人 */
  let ids = known(S).filter((id) => (S.npc[id].married || S.npc[id].aff >= 40) && fam.indexOf(id) < 0 && isOut(S, id) && !!FEST_ASK[id])
    .sort((a, b) => rank(S, b) - rank(S, a)).slice(0, 3);
  const last = S.festInv;
  if (last && ids.length > 1) ids = ids.filter((id) => id !== last.id);   /* 上次約過的人讓一讓，輪流來約 */
  if (!ids.length) return '';
  const id = ids[Math.min(ids.length - 1, Math.floor(rand() * ids.length))], f = FESTS[key];
  S.festInv = { key, id, yr };
  const say = S.npc[id].married ? f.name + '那晚，我們一起去吧？我等妳。' : FEST_ASK[id].replace('{f}', f.name);   /* 成親了就不用再說「順路」 */
  return '💌 ' + name(id) + '來約妳：「' + say + '」（' + festDateName(f) + (key === 'eve' ? '' : '晚上 6 點後') + '到鎮上廣場的節慶攤赴約）';
}
/* 換日之後呼叫一次：錯過昨天節慶的信、三天後的邀約、今天／快到的節慶提醒 */
export function festMorning(S: GameState, rand: () => number = Math.random): string[] {
  const out: string[] = [];
  const letter = festMissed(S); if (letter) out.push(letter);
  const ask = festInviteMorning(S, rand); if (ask) out.push(ask);
  const f = festToday(S), soon = festSoon(S);
  if (f) out.push('🏮 今天是' + f.name + '！' + f.desc);
  else if (soon) out.push('🏮 ' + soon);
  return out;
}

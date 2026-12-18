/* 小驚喜（她 12-18「全部整理整理，多點小驚喜」；設計原則：方便、簡單、好玩、有趣、多樣、不要太累）。
   全部照天數的固定亂數算，讀檔重來結果一樣；只用 S.story（數字表）和信箱記狀態，不加新存檔欄位，舊存檔不用遷移。
   - 晴天夜裡偶爾有流星：在外面就看得到，許願（財運／豐收／姻緣）隔天早上應驗
   - 翻土偶爾挖到東西（古銅錢、玉佩…）
   - 好朋友（好感 50 以上）偶爾寄信來，附一點小禮物
   - 每年第一天：來到桃源鎮滿週年，大家聯名寫信祝賀 */
import { CAST } from '../data/cast';
import { itemName } from '../data/items';
import { moneyText, weatherOf } from './calendar';
import { addItem, isRipe } from './farm';
import { addAff, npc, TALK } from './people';
import { married } from './bonds';
import { rng } from './rng';
import type { GameState } from './state';

const YEAR = 120;

/* ---------- 流星：晴天、第 3 天起，約四晚一次；晚上 8 點到 11 點半之間某一分鐘劃過 ---------- */
export function starMinute(S: GameState): number {
  if (S.day < 3 || weatherOf(S.day) !== 'sun') return -1;
  const r = rng(S.day * 4241 + 99); r();
  if (r() >= 0.27) return -1;
  return 20 * 60 + Math.floor(r() * 210);
}
export type Wish = 'money' | 'crop' | 'love';
export const WISHES: { k: Wish; t: string }[] = [
  { k: 'money', t: '💰 財源滾滾' }, { k: 'crop', t: '🌾 五穀豐收' }, { k: 'love', t: '💕 人緣和順' }
];
const WISH_CODE: Record<Wish, number> = { money: 1, crop: 2, love: 3 };
export const wishedTonight = (S: GameState) => S.story.wishDay === S.day;
export function makeWish(S: GameState, k: Wish): string {
  if (wishedTonight(S)) return '';
  S.story.wishDay = S.day; S.story.wish = WISH_CODE[k];
  S.story.stars = (S.story.stars || 0) + 1;
  return '妳閉上眼睛，在心裡默念了一遍。流星拖著長長的尾巴，消失在後山那頭。\n（明天早上看看有沒有應驗）';
}
function wishMorning(S: GameState): string[] {
  if (!S.story.wish || S.story.wishDay !== S.day - 1) { if (S.story.wish && S.story.wishDay! < S.day - 1) delete S.story.wish; return []; }
  const w = S.story.wish; delete S.story.wish;
  const r = rng(S.day * 577);
  if (w === 1) { const n = 300 + Math.floor(r() * 7) * 100; S.money += n; return ['🌠 昨晚的願望應驗了！出門時在門檻下撿到一個小布包，裡面有 ' + moneyText(n) + '。'];
  }
  if (w === 2) {
    const g = Object.keys(S.plots).map(Number).filter((k) => S.plots[k].crop && !isRipe(S.plots[k]));
    for (const k of g) S.plots[k].grown++;
    if (g.length) return ['🌠 昨晚的願望應驗了！田裡 ' + g.length + ' 株作物一夜之間長高了一截（多長一天）。'];
    addItem(S, 'seed_melon', 1); return ['🌠 昨晚的願望應驗了……門口放著一包金瓜種子，不知道是誰留的。'];
  }
  const met = CAST.filter((c) => S.npc[c.id]?.met && TALK[c.id]).map((c) => c.id);
  for (const id of met) addAff(S, id, 2);
  return met.length ? ['🌠 昨晚的願望應驗了！今天鎮上的人看到妳都特別親切（認識的人好感 +2）。'] : [];
}

/* ---------- 翻土挖到東西：約 2.5%；玉佩、松露很稀有 ---------- */
const DIG: [string, number, number][] = [   /* [東西（$＝錢）, 權重, 數量或錢] */
  ['$', 40, 0], ['clay', 18, 2], ['shell', 10, 1], ['chestnut', 10, 3], ['flower', 10, 2], ['truffle', 7, 1], ['k_jade', 5, 1]
];
export function tillFind(S: GameState, k: number): string {
  const r = rng(S.day * 7333 + k * 31 + (S.story.digs || 0) * 977);
  if (r() >= 0.025) return '';
  S.story.digs = (S.story.digs || 0) + 1;
  let x = r() * DIG.reduce((a, d) => a + d[1], 0);
  const d = DIG.find((e) => (x -= e[1]) < 0) || DIG[0];
  if (d[0] === '$') { const n = 50 + Math.floor(r() * 16) * 10; S.money += n; return '✨ 鋤頭「噹」的一聲……挖到一串古銅錢！（' + moneyText(n) + '）'; }
  addItem(S, d[0], d[2]);
  return '✨ 鋤頭碰到硬硬的東西……挖出了' + itemName(d[0]) + (d[2] > 1 ? ' ×' + d[2] : '') + '！';
}

/* ---------- 好朋友來信：好感 50 以上、不是配偶；約 8% 的早上有一封，一個人一季最多一封 ---------- */
const LETTER = [
  '路過看到這個，想起妳，就順手留下了。別跟我客氣。',
  '最近天氣變來變去，記得多穿一件。這個給妳，算是謝禮。',
  '上次跟妳聊完，心情好了很多。這點東西，請收下。',
  '我這裡多了一個，放著也是放著，給妳正好。',
  '沒什麼特別的事……就是想寫封信給妳。附上一點小東西。'
];
function friendLetter(S: GameState): void {
  const r = rng(S.day * 2003 + 5);
  if (S.day < 10 || r() >= 0.08) return;
  const q = Math.floor((S.day - 1) / 30);
  const pool = CAST.filter((c) => TALK[c.id]?.gifts && S.npc[c.id]?.met && npc(S, c.id).aff >= 50 && !married(S, c.id) && S.story['lt_' + c.id] !== q + 1).map((c) => c.id);
  if (!pool.length) return;
  const id = pool[Math.floor(r() * pool.length)], c = CAST.find((x) => x.id === id)!;
  const pick = [...TALK[id].gifts.love, ...TALK[id].gifts.like].filter((k) => !k.startsWith('seed_'));
  const item = pick.length ? pick[Math.floor(r() * pick.length)] : 'flower';
  S.story['lt_' + id] = q + 1;
  S.mail ||= [];
  S.mail.push({ id: 'lt' + S.day, day: S.day, title: c.name + '的來信', body: LETTER[Math.floor(r() * LETTER.length)] + '\n——' + c.name, items: { [item]: 1 } });
}

/* ---------- 滿週年：每年第一天（第 121、241…天），桃源鎮大家聯名來信 ---------- */
function anniversary(S: GameState): string[] {
  if (S.day <= 1 || (S.day - 1) % YEAR !== 0) return [];
  const y = (S.day - 1) / YEAR, id = 'anniv' + y;
  S.mailSent ||= [];
  if (S.mailSent.includes(id)) return [];
  S.mailSent.push(id); S.mail ||= [];
  const names = CAST.filter((c) => S.npc[c.id]?.met).map((c) => c.name).slice(0, 8).join('、');
  S.mail.push({ id, day: S.day, title: '🎉 來到桃源鎮 ' + y + ' 週年', body: '一轉眼，妳來桃源鎮已經 ' + y + ' 年了。\n當初那片長滿雜草的地，現在是鎮上最熱鬧的農場。謝謝妳留下來。\n這是大家湊的一點心意，明年也請多多指教！\n——' + (names || '桃源鎮的大家') + (names ? '……還有桃源鎮的大家' : ''), money: 5000 * y, items: { k_lantern: 1, h_hcake: 1 } });
  return ['🎉 今天是妳來到桃源鎮滿 ' + y + ' 週年的日子！信箱裡有一封大家聯名的信。'];
}

/* 換日時呼叫（在 S.day++ 之後） */
export function surpriseMorning(S: GameState): string[] {
  const out = [...anniversary(S), ...wishMorning(S)];
  friendLetter(S);
  return out;
}

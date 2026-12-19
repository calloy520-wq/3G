/* 黃金樓錢莊的股票（12-19 她選「有漲有跌像真的」）：四檔鎮上／外地的鋪子，每天早上股價變一次。
   會漲也會跌，長期稍微往上（不至於越玩越賠）；12-19 她要瘋狂：最低跌到底價的一成、最高漲到十倍，一天最多跌一半。
   存檔 S.stock 選填：第一次打開錢莊才建立，舊存檔不用遷移。 */
import type { GameState } from './state';
import { npc } from './people';

type Rand = () => number;
export interface StockDef { id: string; name: string; ic: string; base: number; vol: number; tip: string; up: string[]; down: string[]; }
export const STOCKS: StockDef[] = [
  { id: 'tavern', name: '醉月酒館', ic: '🍶', base: 120, vol: 0.06, tip: '最穩的一檔',
    up: ['醉月酒館的新菜大賣，天天客滿', '外地商隊包下醉月酒館辦酒席'], down: ['醉月酒館的酒窖漏水，壞了好幾罈酒', '連下幾天雨，醉月酒館冷冷清清'] },
  { id: 'ranch', name: '牧歌商行', ic: '🐄', base: 200, vol: 0.10, tip: '跟著收成走，起伏不小',
    up: ['牧歌商行接了州府的大單，牛奶供不應求', '今年牧草長得好，牧歌商行的牛羊都肥'], down: ['牧歌商行的牛群鬧病，休市兩天', '鄰鎮的商行削價搶生意'] },
  { id: 'silk', name: '江南絲綢行', ic: '🧵', base: 300, vol: 0.15, tip: '外地大商號，三天兩頭有大消息',
    up: ['江南絲綢行的新花色被京城貴人看上', '海路通了，江南絲綢一船一船往外賣'], down: ['江南發大水，桑園泡了一半', '絲綢行的大掌櫃捲款跑了，正在追'] },
  { id: 'casino', name: '金骰坊', ic: '🎲', base: 150, vol: 0.25, tip: '瘋狂！一天翻倍或腰斬都有可能',
    up: ['金骰坊來了個豪客，一晚輸了上千貫', '金骰坊辦了場大賭局，全鎮都去湊熱鬧'], down: ['官府派人查金骰坊，暫停營業', '有人在金骰坊連贏十把，莊家賠慘了'] }
];
const DRIFT = 0.006;   /* 每天平均微漲：長期持有大多是賺的 */

export interface StockState { day: number; p: Record<string, number>; h: Record<string, number[]>; own: Record<string, { n: number; cost: number }>; news?: string; }
export const stockOpen = (S: GameState) => npc(S, 'qianmom').met;
export function stockOf(S: GameState): StockState {
  if (!S.stock) S.stock = { day: S.day, p: {}, h: {}, own: {} };
  const T = S.stock;
  for (const d of STOCKS) { if (!(T.p[d.id] > 0)) T.p[d.id] = d.base; if (!T.h[d.id]?.length) T.h[d.id] = [T.p[d.id]]; }
  return T;
}
/* 常態分布（兩個亂數算一個） */
function gauss(rand: Rand) { const u = Math.max(1e-9, rand()), v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

/* 換日：每檔走一步；偶爾有新聞讓某一檔大漲或大跌。回傳早報的句子（有持股才講） */
export function stockMorning(S: GameState, rand: Rand = Math.random): string[] {
  if (!S.stock) return [];
  const T = stockOf(S); if (T.day === S.day) return [];
  T.day = S.day; T.news = '';
  /* 12-19 她要「瘋狂一點」：六成的日子有新聞（某檔多跳 15%～40%），其中一成是暴漲（最多翻倍）或崩盤（最多腰斬） */
  const hit = rand() < 0.6 ? STOCKS[Math.floor(rand() * STOCKS.length)] : null, good = rand() < 0.55, crazy = rand() < 0.1;
  let value0 = 0, value1 = 0;
  for (const d of STOCKS) {
    const p0 = T.p[d.id], back = 0.05 * (d.base - p0) / d.base;   /* 離底價太遠會慢慢拉回來 */
    let r = DRIFT + d.vol * d.vol / 2 + back + d.vol * gauss(rand);   /* vol²/2：抵掉波動大自然往下漂，金骰坊才不會一路躺在地板 */
    if (hit === d) {
      r += crazy ? (good ? 0.6 + 0.4 * rand() : -(0.3 + 0.2 * rand())) : (good ? 1 : -1) * (0.15 + 0.25 * rand());
      T.news = (good ? '📈 ' : '📉 ') + (crazy ? (good ? '暴漲！' : '崩盤！') : '') + (good ? d.up : d.down)[Math.floor(rand() * 2)];
    }
    const p1 = Math.max(Math.round(d.base * 0.1), Math.min(d.base * 10, Math.round(p0 * Math.max(0.5, 1 + r))));
    T.p[d.id] = Math.max(1, p1); T.h[d.id] = [...(T.h[d.id] || []), T.p[d.id]].slice(-14);
    const n = T.own[d.id]?.n || 0; value0 += n * p0; value1 += n * T.p[d.id];
  }
  /* 12-19 她怕通知太多：只有手上有股票才報，壓成一行（今天賺賠＋新聞）；沒持股就看錢莊裡的「今日消息」 */
  if (!value0) return [];
  const diff = value1 - value0;
  return ['📊 股票今天' + (diff >= 0 ? '賺 ' + diff : '賠 ' + -diff) + ' 文' + (T.news ? '・' + T.news : '')];
}
export function buyStock(S: GameState, id: string, n: number): boolean {
  const T = stockOf(S), p = T.p[id]; if (!p || !(n > 0) || S.money < p * n) return false;
  S.money -= p * n; const o = T.own[id] || { n: 0, cost: 0 }; o.n += n; o.cost += p * n; T.own[id] = o; return true;
}
export function sellStock(S: GameState, id: string, n: number): number {
  const T = stockOf(S), o = T.own[id]; if (!o || !(n > 0)) return 0;
  const m = Math.min(n, o.n), got = m * T.p[id];
  o.cost = Math.round(o.cost * (o.n - m) / o.n); o.n -= m; if (!o.n) delete T.own[id];
  S.money += got; return got;
}
/* 小走勢圖：最近 14 天 */
export function spark(list: number[]): string {
  const bars = '▁▂▃▄▅▆▇█', lo = Math.min(...list), hi = Math.max(...list);
  return list.map((v) => bars[hi === lo ? 3 : Math.round((v - lo) / (hi - lo) * 7)]).join('');
}
export const dayChange = (T: StockState, id: string) => { const h = T.h[id] || []; return h.length < 2 ? 0 : (h[h.length - 1] - h[h.length - 2]) / h[h.length - 2]; };

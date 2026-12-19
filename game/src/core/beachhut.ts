/* 夏日海邊小屋（12-19 她：「海邊有點空虛～夏天賣冰品？只有夏天才有的海邊小屋？」）
   每年夏天海邊開一間小屋（12-19 她：先出現小屋，玩家才知道）；製冰要先在研究台研發「製冰法」（白芷，硝石化水吸熱結冰＝穿越者的力量）：
   ① 🧊 製冰：一次 1 體力 → 冰塊 30，一天 5 次（12-19 她：12 塊×3 次還是太少）
   ② 🍧 擺攤叫賣：冰品、海邊小吃賣給來玩水的人，價錢是收購價 ×1.5；晴天一天約 30 位客人，下雨天沒人來。
   12-19 她：小屋裡就能直接研發製冰法（付錢就好，不用跑研究台、不看好感）、直接做冰品；研發後家裡灶台四季也能製冰。
   每天的次數記在 S.iceMade、S.beach.sold（選填欄位），舊存檔不用遷移。 */
import { GOODS } from '../data/goods';
import { HOME_DISHES, TECHS } from '../data/recipes';
import { seasonOf, weatherOf } from './calendar';
import { addItem, spend } from './farm';
import { sellPrice } from './shop';
import { addStat, gainXp } from './skills';
import type { GameState, WildDay } from './state';
import { wildDay } from './wild';
import { buildBeach } from '../world/wildMaps';
import type { MapData } from '../world/types';

export const HUT = { x: 27, y: 9, w: 3, h: 2 };   /* 海邊地圖：x27-29、y8-9 是小屋，門口在 y10 */
export const ICE_TIMES = 5, ICE_N = 30, HUT_MULT = 1.5, HUT_GUESTS = 30;
/* 小屋收的東西：冰品、海邊小吃、涼飲 */
export const HUT_MENU = ['h_honeyice', 'h_berryice', 'h_peachice', 'h_icecream', 'h_douhua', 'h_soymilk', 'h_okonomi', 'h_takoyaki', 'h_squid', 'h_shrimp', 'h_razorboil', 'h_razorchili', 'h_cocoshrimp', 'h_cococake', 'h_htea', 'h_springtea', 'm_milktea', 'm_popcorn', 'coconut'];

export const hasIce = (S: GameState) => S.tech.includes('ice');
/* 小屋裡直接研發製冰法：只要付錢 */
export function hutLearnIce(S: GameState): string | null {
  const t = TECHS.ice;
  if (hasIce(S)) return '已經會了';
  if (S.money < t.cost) return '錢不夠';
  S.money -= t.cost; S.tech.push('ice'); gainXp(S, 'craft', 30);
  return null;
}
/* 小屋裡直接做的冰品（家裡灶台也能做） */
export const HUT_DISHES = Object.keys(HOME_DISHES).filter((k) => HOME_DISHES[k].need.ice);
export const isSummer = (S: GameState) => seasonOf(S.day) === 1;
export const hutOpen = (S: GameState) => isSummer(S);   /* 12-19 她：小屋夏天直接出現（玩家才知道有這個），製冰才要研發 */
export const inHut = (x: number, y: number) => x >= HUT.x && x < HUT.x + HUT.w && y > HUT.y - HUT.h && y <= HUT.y;

let beachMap: MapData | null = null;
const today = (S: GameState): WildDay => wildDay(S, (beachMap ||= buildBeach()));   /* 照海邊的每日資料走，沙灘撿拾物不會被洗掉 */
/* 12-19 她：冰塊只能在小屋做很難懂 → 研發製冰法後，家裡灶台四季都能做，小屋也能做，一天共 5 次 */
export const iceLeft = (S: GameState) => Math.max(0, ICE_TIMES - (S.iceMade?.day === S.day ? S.iceMade.n : 0) - (S.beach?.day === S.day ? S.beach.ice || 0 : 0));
export const guests = (S: GameState) => (weatherOf(S.day) === 'rain' ? 0 : HUT_GUESTS);
export const guestsLeft = (S: GameState) => Math.max(0, guests(S) - (S.beach?.day === S.day ? S.beach.sold || 0 : 0));
export const hutPrice = (S: GameState, k: string) => Math.round(sellPrice(S, k) * HUT_MULT);
export const hutGoods = (S: GameState) => HUT_MENU.filter((k) => GOODS[k] && (S.bag[k] || 0) > (S.keep[k] || 0));

export function makeIce(S: GameState): string {
  if (!hasIce(S)) return '🧊 要做冰，得先研發「製冰法」（海邊小屋或研究台）';
  if (iceLeft(S) <= 0) return '🧊 今天的硝石水用完了，明天再來';
  if (!spend(S, 1)) return '累壞了，回家睡一覺吧';
  S.iceMade = { day: S.day, n: (S.iceMade?.day === S.day ? S.iceMade.n : 0) + 1 }; addItem(S, 'ice', ICE_N);
  return '🧊 硝石倒進水桶，桶外的小罐慢慢結了冰。冰塊 ×' + ICE_N + '（今天還能做 ' + iceLeft(S) + ' 次）';
}
/* 賣給來玩水的客人：一位客人買一份；回傳賺多少 */
export function hutSell(S: GameState, k: string, n: number): number {
  if (!hutOpen(S) || !HUT_MENU.includes(k)) return 0;
  const m = Math.min(n, guestsLeft(S), Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0)));
  if (m <= 0) return 0;
  const got = m * hutPrice(S, k);
  S.bag[k] -= m; if (!S.bag[k]) delete S.bag[k];
  const W = today(S); W.sold = (W.sold || 0) + m;
  S.money += got; addStat(S, 'shipped', got); gainXp(S, 'trade', Math.max(1, Math.floor(got / 150)));
  return got;
}
/* 一鍵叫賣：照價錢由高到低賣，賣到客人散了為止 */
export function hutSellAll(S: GameState): { n: number; got: number } {
  let n = 0, got = 0;
  for (const k of hutGoods(S).sort((a, b) => hutPrice(S, b) - hutPrice(S, a))) {
    const before = S.bag[k] || 0, g = hutSell(S, k, Infinity); if (g) { got += g; n += before - (S.bag[k] || 0); }
    if (!guestsLeft(S)) break;
  }
  return { n, got };
}

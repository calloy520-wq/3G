/* 每天有變化（她 12-16「太空洞」）：平常日早上偶爾有人上門或出點小事，每 7 天一次廣場市集日。
   同一天算出來的事件固定（照天數的亂數），讀檔重來也一樣；做過就記在 S.story.dv。 */
import { CROPS } from '../data/crops';
import { GOODS } from '../data/goods';
import { itemName } from '../data/items';
import { FESTS, FEST_KEYS } from '../data/fest';
import { dateOf, moneyText, seasonOf, weatherOf } from './calendar';
import { addItem, isRipe } from './farm';
import { addAff, isOut } from './people';
import { rng } from './rng';
import { sellPrice } from './shop';
import type { GameState } from './state';
import { FH, FW } from '../world/farmMap';

export interface DailyOpt { t: string; ok?: (S: GameState) => string; go: (S: GameState) => string; }
export interface DailyEv { id: string; title: string; who?: string; lines: { who?: string; t: string }[]; opts: DailyOpt[]; when?: (S: GameState) => boolean; }

const isFest = (day: number) => FEST_KEYS.some((k) => FESTS[k].si === seasonOf(day) && FESTS[k].day === dateOf(day));
const food = (S: GameState) => Object.keys(S.bag).filter((k) => S.bag[k] > (S.keep[k] || 0) && (GOODS[k]?.kind === 'dish' || GOODS[k]?.kind === 'crop')).sort((a, b) => (GOODS[a]?.sell || 0) - (GOODS[b]?.sell || 0));
const growing = (S: GameState) => Object.keys(S.plots).map(Number).filter((k) => S.plots[k].crop && !isRipe(S.plots[k]));
const pay = (S: GameState, n: number) => { if (S.money < n) return false; S.money -= n; return true; };

/* 遊商一天只賣一樣，照天數輪 */
const PEDDLER: [string, number, number][] = [['seed_melon', 3, 600], ['ginseng', 1, 450], ['truffle', 1, 700], ['ore_jade', 1, 900], ['coral', 1, 800], ['silk', 3, 500], ['honey', 3, 300], ['seed_chili', 5, 120]];
const peddlerToday = (S: GameState) => PEDDLER[S.day % PEDDLER.length];

export const DAILY: DailyEv[] = [
  {
    id: 'traveler', title: '落難的旅人',
    lines: [{ who: 'narr', t: '一早，農場門口坐著一個風塵僕僕的旅人，肚子咕嚕咕嚕叫。' }, { who: 'narr', t: '「姑娘……行行好，給口吃的就行。我從北邊逃難來的。」' }],
    opts: [
      { t: '分他一份吃的', ok: (S) => food(S).length ? '' : '背簍裡沒有吃的', go: (S) => { const k = food(S)[0]; addItem(S, k, -1); S.rep = (S.rep || 0) + 2; S.story.travBack = S.day + 3; return '妳把' + itemName(k) + '遞給他。他吃得狼吞虎嚥，臨走前深深一揖：「這份恩情，我記下了。」（聲望 +2）'; } },
      { t: '給他 50 文', ok: (S) => S.money >= 50 ? '' : '錢不夠', go: (S) => { pay(S, 50); S.rep = (S.rep || 0) + 1; return '「多謝姑娘！」他把銅錢小心收進懷裡，往鎮上去了。（聲望 +1）'; } },
      { t: '我也自身難保……', go: () => '妳搖搖頭。旅人嘆了口氣，拄著樹枝慢慢走遠了。' }
    ]
  },
  {
    id: 'peddler', title: '路過的遊商',
    lines: [{ who: 'narr', t: '一個挑著擔子的遊商在田邊放下貨擔，掀開布簾。' }, { who: 'narr', t: '「南邊來的稀罕貨！今天只帶了這一樣，錯過就沒啦！」' }],
    opts: [
      { t: '買下來', ok: (S) => S.money >= peddlerToday(S)[2] ? '' : '錢不夠', go: (S) => { const [k, n, p] = peddlerToday(S); pay(S, p); addItem(S, k, n); return '買到' + itemName(k) + '×' + n + '（' + moneyText(p) + '）。遊商笑嘻嘻地挑起擔子：「下回再來找妳！」'; } },
      { t: '看看就好', go: () => '「沒關係，下次再來看看喔！」遊商挑起擔子走了。' }
    ]
  },
  {
    id: 'crows', title: '田裡的烏鴉', when: (S) => growing(S).length >= 3,
    lines: [{ who: 'narr', t: '「嘎——嘎——」一群烏鴉落在田裡，對著剛長出來的苗啄個不停！' }],
    opts: [
      { t: '拿著掃帚衝過去趕（體力 -10）', ok: (S) => S.energy >= 10 ? '' : '體力不夠', go: (S) => { S.energy -= 10; return '妳揮著掃帚滿田跑，烏鴉嘎嘎叫著飛走了。苗都保住了！'; } },
      { t: '算了，讓牠們吃吧', go: (S) => { const g = growing(S), r = rng(S.day * 31); let n = 0; for (let i = 0; i < 2 && g.length; i++) { const k = g.splice(Math.floor(r() * g.length), 1)[0]; S.plots[k].grown = Math.max(0, S.plots[k].grown - 1); n++; } return '烏鴉吃飽了才走。有 ' + n + ' 株苗被啄得長慢了一天。'; } }
    ]
  },
  {
    id: 'lostkid', title: '迷路的孩子', when: (S) => isOut(S, 'mayor'),
    lines: [{ who: 'narr', t: '田埂邊蹲著一個小男孩，哭得滿臉鼻涕：「我找不到回家的路……」' }],
    opts: [
      { t: '牽他回鎮上（花半個時辰）', go: (S) => { S.minutes += 30; S.rep = (S.rep || 0) + 3; addAff(S, 'mayor', 2); addItem(S, 'egg', 3); return '妳牽著他走到鎮上，他娘衝出來抱住他，硬塞給妳一籃雞蛋。程硯之也聽說了：「謝謝妳。」（聲望 +3・雞蛋 ×3・程硯之好感 +2）'; } },
      { t: '指給他方向', go: () => '妳指了指鎮上的方向。他抽抽噎噎地點點頭，一步一回頭地走了。' }
    ]
  },
  {
    id: 'neighbor', title: '街坊送菜',
    lines: [{ who: 'narr', t: '隔壁村的王大娘挎著竹籃走來：「家裡種太多吃不完，分妳一點！」' }],
    opts: [{ t: '謝謝大娘！', go: (S) => { const c = (['cabbage', 'radish', 'cucumber', 'corn'] as const)[S.day % 4]; addItem(S, c, 3); return '收到' + itemName(c) + '×3。「不客氣！妳田種得好，大娘看了也開心。」'; } }]
  },
  {
    id: 'storm', title: '颱風要來了', when: (S) => (seasonOf(S.day) === 1 || seasonOf(S.day) === 2) && growing(S).length >= 1,
    lines: [{ who: 'narr', t: '天邊的雲走得飛快，風裡帶著鹹味。路過的漁夫喊：「今晚颱風要來，田裡的東西綁一綁啊！」' }],
    opts: [
      { t: '用木料把田圍好（木料 ×3）', ok: (S) => (S.bag.wood || 0) >= 3 ? '' : '木料不夠 3 個', go: (S) => { addItem(S, 'wood', -3); S.story.stormSafe = S.day; return '妳把木樁一根根打進田邊、拉上草繩。這下颱風來也不怕了。'; } },
      { t: '應該沒那麼嚴重吧', go: (S) => { S.story.storm = S.day; return '妳看了看天，決定賭一把。'; } }
    ]
  },
  {
    id: 'storyteller', title: '說書人進鎮',
    lines: [{ who: 'narr', t: '一個背著木箱的說書人在路口歇腳，向妳打聽酒館怎麼走。' }, { who: 'narr', t: '「姑娘，給我一碗茶錢，我說段江湖傳聞給妳聽？」' }],
    opts: [
      { t: '給 20 文聽一段', ok: (S) => S.money >= 20 ? '' : '錢不夠', go: (S) => { pay(S, 20); const k = (['fish_gold', 'fish_koi', 'bug_firefly', 'truffle', 'coral'] as const)[S.day % 5]; return '「聽說呀……' + TALES[k] + '」說書人一拍醒木。妳記下了：' + itemName(k) + '值 ' + moneyText(sellPrice(S, k)) + '。'; } },
      { t: '指路就好', go: () => '妳指了指醉月酒館的方向。說書人拱拱手：「晚上來聽書啊！」' }
    ]
  },
  {
    id: 'harvestrain', title: '好兆頭', when: (S) => growing(S).length >= 1 && weatherOf(S.day) !== 'snow',
    lines: [{ who: 'narr', t: '一早推開門，田裡的苗上停滿了七星瓢蟲，在陽光下閃閃發亮。' }, { who: 'narr', t: '老人家說，瓢蟲落田是豐收的兆頭。' }],
    opts: [{ t: '真好！', go: (S) => { const g = growing(S); for (const k of g.slice(0, 6)) S.plots[k].grown++; return '瓢蟲吃掉了葉子上的小蟲，' + Math.min(6, g.length) + ' 株苗精神百倍，多長了一天！'; } }]
  }
];
const TALES: Record<string, string> = {
  fish_gold: '後山潭裡有一尾金鯉，誰釣到誰發財！', fish_koi: '後山瀑布底下的潭裡有龍鬚鯉，百年才露一次面。', bug_firefly: '夏夜的螢火蟲，黑街高價收。',
  truffle: '豬會拱出一種黑黑的菌子，比金子還貴！', coral: '海邊退潮的時候，礁石縫裡有紅珊瑚。'
};

/* 今天有沒有小事件：第 5 天起、平常日、約四成機會；做過就不再出 */
export function dailyToday(S: GameState): DailyEv | null {
  if (S.day < 5 || isFest(S.day) || S.story.dv === S.day) return null;
  const r = rng(S.day * 7919 + 17);
  if (r() >= 0.4) return null;
  const pool = DAILY.filter((e) => !e.when || e.when(S));
  return pool.length ? pool[Math.floor(r() * pool.length)] : null;
}
export function dailyPick(S: GameState, ev: DailyEv, i: number): string {
  const o = ev.opts[i]; if (!o) return '';
  const err = o.ok?.(S); if (err) return '';
  S.story.dv = S.day;
  return o.go(S);
}

/* 換日時：颱風的後果、旅人回禮 */
export function dailyMorning(S: GameState): string[] {
  const out: string[] = [];
  if (S.story.storm && S.story.storm === S.day - 1) {
    const g = growing(S), r = rng(S.day * 13); let n = 0;
    for (let i = 0; i < 3 && g.length; i++) { const k = g.splice(Math.floor(r() * g.length), 1)[0]; S.plots[k].grown = Math.max(0, S.plots[k].grown - 1); n++; }
    for (let i = 0; i < 6; i++) { const k = Math.floor(r() * FW * FH); if (!S.plots[k]?.crop && !S.debris[k] && S.plots[k]) S.debris[k] = 'branch'; }
    out.push('🌀 昨晚颱風過境！' + n + ' 株苗被吹得東倒西歪（長慢一天），田裡也多了些斷枝。');
    delete S.story.storm;
  }
  if (S.story.stormSafe && S.story.stormSafe === S.day - 1) { out.push('🌀 昨晚颱風過境，幸好田圍好了，一株都沒倒！'); delete S.story.stormSafe; }
  if (S.story.travBack && S.day >= S.story.travBack) { delete S.story.travBack; S.money += 800; out.push('✉️ 之前那位旅人寄來一封信：「到了南邊投靠親戚，找到活兒了。一點心意，請收下。」（附上 ' + moneyText(800) + '）'); }
  if (isMarket(S.day)) out.push('🛍 今天是市集日！外地商人在廣場中間擺攤，收購價比平常高，還有平常買不到的貨。');
  return out;
}

/* ---------- 市集日：每 7 天一次（節慶那天不擺）。廣場中間的攤子；收購當季作物 1.3 倍、賣幾樣稀罕貨 ---------- */
export const isMarket = (day: number) => day % 7 === 0 && !isFest(day);
export const MARKET_RATE = 1.3;
export function marketGoods(day: number): [string, number][] {
  const all: [string, number][] = [['seed_melon', 230], ['ginseng', 520], ['silk', 160], ['honey', 90], ['coral', 900], ['ore_jade', 950], ['truffle', 800], ['k_lantern', 300], ['k_fan', 260], ['seed_chili', 35]];
  const r = rng(day * 101); const out: [string, number][] = [];
  while (out.length < 4) { const x = all[Math.floor(r() * all.length)]; if (!out.includes(x)) out.push(x); }
  return out;
}
export const marketBuyable = (S: GameState) => Object.keys(S.bag).filter((k) => GOODS[k]?.kind === 'crop' && CROPS[k as keyof typeof CROPS]?.seasons.includes(seasonOf(S.day)) && S.bag[k] > (S.keep[k] || 0));
export const marketPrice = (S: GameState, k: string) => Math.round(sellPrice(S, k) * MARKET_RATE);
export function marketSell(S: GameState, k: string): number {
  const n = Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0)); if (!n) return 0;
  const got = n * marketPrice(S, k); addItem(S, k, -n); S.money += got; return got;
}
/* 稀有貨每次市集每樣只賣 1 個（12-17 她定：稀有的不能有錢就無限買）；金瓜種子一次 2 包 */
export const MARKET_RARE = ['ore_jade', 'coral', 'truffle', 'ginseng'];
export const MARKET_SEEDS = 2;
export const marketSoldOut = (S: GameState, k: string) => MARKET_RARE.includes(k) && S.limit?.day === S.day && !!S.limit.got['mk_' + k];
export function marketBuy(S: GameState, i: number): string {
  const g = marketGoods(S.day)[i]; if (!g) return '';
  if (marketSoldOut(S, g[0])) return '這個今天賣完了，下次市集再來';
  if (!pay(S, g[1])) return '錢不夠';
  if (MARKET_RARE.includes(g[0])) { if (S.limit?.day !== S.day) S.limit = { day: S.day, got: {} }; S.limit.got['mk_' + g[0]] = 1; }
  addItem(S, g[0], g[0].startsWith('seed_') ? MARKET_SEEDS : 1); return '';
}

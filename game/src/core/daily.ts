/* 每天有變化（她 12-16「太空洞」）：平常日早上偶爾有人上門或出點小事，每 7 天一次廣場市集日。
   同一天算出來的事件固定（照天數的亂數），讀檔重來也一樣；做過就記在 S.story.dv。 */
import { CROPS } from '../data/crops';
import { GOODS } from '../data/goods';
import { itemName } from '../data/items';
import { FESTS, FEST_KEYS } from '../data/fest';
import { dateOf, moneyText, seasonOf, weatherOf } from './calendar';
import { addItem, isRipe, maxEnergy } from './farm';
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

/* 12-18 小驚喜：再加 8 種，讓每天更多樣（她要「多點小驚喜」） */
const fishIn = (S: GameState) => Object.keys(S.bag).filter((k) => GOODS[k]?.kind === 'fish' && S.bag[k] > (S.keep[k] || 0)).sort((a, b) => (GOODS[a]?.sell || 0) - (GOODS[b]?.sell || 0));
const seasonSeed = (S: GameState) => { const c = (Object.keys(CROPS) as (keyof typeof CROPS)[]).filter((k) => k !== 'melon' && CROPS[k].seasons.includes(seasonOf(S.day))); return c.length ? c[S.day % c.length] : 'cabbage'; };
const LOTS = ['上上籤', '上籤', '中籤', '下下籤'];
const CHESS = ['走馬', '出車', '跳炮'];
DAILY.push(
  {
    id: 'fortune', title: '擺攤的算命先生',
    lines: [{ who: 'narr', t: '路口多了一張小桌子，一個瞇眼的算命先生搖著籤筒：「姑娘，印堂發亮啊！來抽一支？只要 30 文。」' }],
    opts: [
      { t: '抽一支（30 文）', ok: (S) => S.money >= 30 ? '' : '錢不夠', go: (S) => {
        pay(S, 30); const r = rng(S.day * 89), lot = Math.floor(r() * 4);
        if (lot === 0) { S.energy = Math.max(S.energy, maxEnergy(S)); return '「' + LOTS[0] + '！大吉大利！」算命先生比妳還激動。妳覺得渾身都是力氣。（體力回滿）'; }
        if (lot === 1) { const c = seasonSeed(S); addItem(S, 'seed_' + c, 3); return '「' + LOTS[1] + '，宜播種。」他從桌底摸出三包' + CROPS[c].name + '種子：「拿去，順應天時。」'; }
        if (lot === 2) { S.rep = (S.rep || 0) + 1; return '「' + LOTS[2] + '，平平安安就是福。」聽起來好像什麼都沒說……不過路人都覺得妳挺有耐心。（聲望 +1）'; }
        S.money += 30; addItem(S, 'h_roastc', 1); return '「' + LOTS[3] + '……」算命先生臉都白了，趕緊把錢退給妳，還塞了一包糖炒栗子：「當我沒說，當我沒說！」';
      } },
      { t: '我不信這個', go: () => '「信不信由妳，好運自己會來的～」算命先生搖頭晃腦地繼續吆喝。' }
    ]
  },
  {
    id: 'kitten', title: '田邊的小貓', when: (S) => !S.story.catBack,
    lines: [{ who: 'narr', t: '一隻瘦巴巴的小花貓蹲在田埂上，對著妳「喵——」了一聲，眼睛直盯著妳的背簍。' }],
    opts: [
      { t: '分牠一條魚', ok: (S) => fishIn(S).length ? '' : '背簍裡沒有魚', go: (S) => { addItem(S, fishIn(S)[0], -1); S.story.catBack = S.day + 3; return '小貓叼著魚躲到草叢裡吃完，舔舔嘴巴，蹭了蹭妳的腳才走。'; } },
      { t: '摸摸頭', go: () => '小貓讓妳摸了兩下，發現妳手上沒東西，甩甩尾巴走了。' }
    ]
  },
  {
    id: 'kite', title: '卡在樹上的風箏',
    lines: [{ who: 'narr', t: '兩個小孩站在樹下急得跳腳，一只燕子風箏卡在樹梢上。「可以幫我們拿下來嗎？拜託拜託！」' }],
    opts: [
      { t: '爬上去拿（體力 -8）', ok: (S) => S.energy >= 8 ? '' : '體力不夠', go: (S) => { S.energy -= 8; S.rep = (S.rep || 0) + 1; addItem(S, 'k_wreath', 1); return '妳三兩下爬上樹，把風箏解了下來。兩個小孩歡呼著，把剛編好的野花花環戴到妳頭上。（聲望 +1・野花花環 ×1）'; } },
      { t: '用竹竿撥撥看', go: (S) => { if (rng(S.day * 3)() < 0.5) { S.rep = (S.rep || 0) + 1; return '撥了幾下，風箏晃晃悠悠飄了下來！「謝謝！好厲害！」（聲望 +1）'; } return '撥了半天，風箏卻越卡越高……小孩們嘆口氣：「沒關係，明天叫我爹來。」'; } }
    ]
  },
  {
    id: 'rainbow', title: '雨後的彩虹', when: (S) => S.day > 1 && weatherOf(S.day - 1) === 'rain' && weatherOf(S.day) === 'sun',
    lines: [{ who: 'narr', t: '昨晚的雨停了，推開門——一道好大的彩虹，從後山一路跨到海邊。' }, { who: 'narr', t: '田裡的葉子上都掛著水珠，亮晶晶的。' }],
    opts: [
      { t: '追到彩虹的盡頭看看（體力 -10）', ok: (S) => S.energy >= 10 ? '' : '體力不夠', go: (S) => { S.energy -= 10; const g = (['ore_jade', 'coral', 'truffle', 'k_jade'] as const)[S.day % 4]; addItem(S, g, 1); return '妳一路追到後山腳下，彩虹淡掉的地方，草叢裡竟然有一個亮亮的東西——是' + itemName(g) + '！（' + itemName(g) + ' ×1）'; } },
      { t: '站在門口看就好', go: () => '妳靠著門框看了好久，直到彩虹慢慢淡掉。今天一定是好日子。' }
    ]
  },
  {
    id: 'purse', title: '路上的錢袋',
    lines: [{ who: 'narr', t: '去鎮上的路邊躺著一個繡著「錢」字的小錢袋，沉甸甸的。' }],
    opts: [
      { t: '送去鎮長府招領', go: (S) => { S.rep = (S.rep || 0) + 3; S.story.purseBack = S.day + 2; return '妳把錢袋交給鎮長府的人。「我們會貼告示找失主，謝謝妳！」（聲望 +3）'; } },
      { t: '原地等失主回來（花半個時辰）', go: (S) => { S.minutes += 30; S.rep = (S.rep || 0) + 2; S.money += 200; return '等了一會兒，一個商人滿頭大汗地跑回來，看到錢袋差點哭出來，硬塞了 200 文給妳。（聲望 +2）'; } }
    ]
  },
  {
    id: 'chess', title: '樹下的棋局',
    lines: [{ who: 'narr', t: '大榕樹下，一位白鬍子老爺爺對著棋盤嘖嘖搖頭：「沒人陪我下棋啊……小友，這步妳說怎麼走？」' }],
    opts: CHESS.map((m, i) => ({ t: m, go: (S: GameState) => {
      if (Math.floor(rng(S.day * 211)() * 3) === i) { addItem(S, 'k_flute', 1); return '「' + m + '！妙啊！」老爺爺一拍大腿，笑得鬍子都翹起來，把腰上的竹笛送給妳：「知音難覓，拿去吹著玩。」（竹笛 ×1）'; }
      addItem(S, 'chestnut', 3); return '「' + m + '？哈哈哈，將軍！」老爺爺贏得開心，分了妳一把栗子：「明天再來，老夫讓妳一車。」（栗子 ×3）';
    } }))
  },
  {
    id: 'parade', title: '路過的迎親隊',
    lines: [{ who: 'narr', t: '鑼鼓聲由遠而近，一頂大紅花轎從田邊經過，喜娘一路撒著喜糖和銅錢。' }],
    opts: [
      { t: '上前討個喜氣', go: (S) => { S.money += 88; S.energy = Math.min(maxEnergy(S), S.energy + 10); return '妳接住了一把喜錢和一顆糖，甜到心裡。喜娘笑著說：「沾沾喜氣，好事成雙！」（88 文・體力 +10）'; } },
      { t: '遠遠揮手祝福', go: (S) => { S.rep = (S.rep || 0) + 1; return '轎子裡的新娘掀開簾子一角，朝妳揮了揮手。（聲望 +1）'; } }
    ]
  },
  {
    id: 'granny', title: '神秘的老婆婆', when: (S) => S.day >= 15,
    lines: [{ who: 'narr', t: '一個拄著拐杖的老婆婆在妳田邊停下來，看了好久：「這塊地養得好。」' }, { who: 'narr', t: '「婆婆這裡有一顆怪種子，說是會長出金子的瓜。給妳，要不要？」' }],
    opts: [
      { t: '謝謝婆婆！', go: (S) => { addItem(S, 'seed_melon', 1); return '妳接過一包金瓜種子。再抬頭，老婆婆已經不見了……路上連個腳印都沒有。'; } },
      { t: '請婆婆喝碗茶', go: (S) => { S.minutes += 20; addItem(S, 'seed_melon', 1); addItem(S, 'ginseng', 1); return '老婆婆喝完茶，笑咪咪地多塞給妳一根人參：「好孩子，好人有好報。」（金瓜種子 ×1・人參 ×1）'; } }
    ]
  }
);
const TALES: Record<string, string> = {
  fish_gold: '後山潭裡有一尾金鯉，誰釣到誰發財！', fish_koi: '後山瀑布底下的潭裡有龍鬚鯉，百年才露一次面。', bug_firefly: '夏夜的螢火蟲，黑街高價收。',
  truffle: '豬會拱出一種黑黑的菌子，比金子還貴！', coral: '海邊退潮的時候，礁石縫裡有紅珊瑚。'
};

/* 今天有沒有小事件：第 5 天起、平常日、約一半機會（12-18 加到 16 種、機會從四成調成一半）；做過就不再出 */
export function dailyToday(S: GameState): DailyEv | null {
  if (S.day < 5 || isFest(S.day) || S.story.dv === S.day) return null;
  const r = rng(S.day * 7919 + 17);
  if (r() >= 0.5) return null;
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
  if (S.story.catBack && S.day >= S.story.catBack) { delete S.story.catBack; const g = (['shell', 'fish_crucian', 'flower', 'k_sachet', 'truffle'] as const)[S.day % 5]; addItem(S, g, 1); out.push('🐱 一早開門，門口放著' + itemName(g) + '——那隻小花貓坐在旁邊舔爪子，喵了一聲就跑了。（' + itemName(g) + ' ×1）'); }
  if (S.story.purseBack && S.day >= S.story.purseBack) { delete S.story.purseBack; S.money += 1000; out.push('✉️ 鎮長府來信：錢袋的失主找到了，是外地來的綢緞商。他留下 ' + moneyText(1000) + ' 謝禮，指名要給撿到的人。'); }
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
  if (seasonOf(day) === 3) out.push(['melon', MELON_WINTER[1]]);   /* 12-19 她：冬天種不了金瓜，市集冬天賣（第二部第七章不卡） */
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
export const MELON_WINTER: [number, number] = [3, 950];   /* 冬天市集的金瓜：每次最多 3 顆、一顆 950 文 */
export const MARKET_SEEDS = 2;
export const marketSoldOut = (S: GameState, k: string) => S.limit?.day === S.day && (k === 'melon' ? (S.limit.got.mk_melon || 0) >= MELON_WINTER[0] : MARKET_RARE.includes(k) && !!S.limit.got['mk_' + k]);
export function marketBuy(S: GameState, i: number): string {
  const g = marketGoods(S.day)[i]; if (!g) return '';
  if (marketSoldOut(S, g[0])) return '這個今天賣完了，下次市集再來';
  if (!pay(S, g[1])) return '錢不夠';
  if (MARKET_RARE.includes(g[0]) || g[0] === 'melon') { if (S.limit?.day !== S.day) S.limit = { day: S.day, got: {} }; S.limit.got['mk_' + g[0]] = (S.limit.got['mk_' + g[0]] || 0) + 1; }
  addItem(S, g[0], g[0].startsWith('seed_') ? MARKET_SEEDS : 1); return '';
}

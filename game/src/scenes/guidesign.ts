/* 功能立牌（12-18 她：「詳細的用立牌說明就好」）：劇情只講兩句，規則寫在場景裡的牌子上。
   告示牌文字是「@plaza」（廣場東邊：古董攤＋西域旅商）、「@orchard」（果園入口）時由這裡畫。 */
import { dateText, SEASONS } from '../core/calendar';
import type { GameState } from '../core/state';
import { fruitMax, kegCap } from '../core/orchard';
import { FRUITS, FRUIT_IDS, KEGS2, KEGS3, TREE_DAYS, WINES, westDay } from '../data/orchard';
import { GOODS } from '../data/goods';
import { h, sheet } from '../ui/ui';
import { GATHER, ORE_ODDS } from '../data/nature';
import { seasonOf } from '../core/calendar';
import { driftSign } from './drift';
import { DRIFT_GAP, DRIFT_SEC, driftNext, driftReady } from '../core/drift';

const ul = (items: string[]) => h('ul', { style: 'padding-left:18px;margin:4px 0' }, ...items.map((t) => h('li', {}, t)));

function nextWest(day: number): number { for (let d = Math.max(8, day); d < day + 10; d++) if (westDay(d)) return d; return day; }

function plaza(S: GameState) {
  const nw = nextWest(S.day);
  sheet('📋 廣場東邊', h('div', {},
    h('h3', {}, '🏺 古董攤（白天 7～19 點）'),
    ul(['收礦坑挖到的古物，當場付錢，比出貨箱多兩成。', '想賣更貴：自己開珍寶閣擺著，價錢再高四成，但每天只有零星識貨的客人，要慢慢等。']),
    h('h3', {}, '🐪 西域旅商（白天 7～19 點）'),
    ul(['第 8 天起每 5 天來一次，待兩天。' + (westDay(S.day) ? '今天就在！' : '下次：' + dateText(nw) + '。'),
      '賣：葡萄藤苗、蘋果樹苗、櫻桃樹苗、西域葡萄美酒、胡椒、乳酪。', '收：酒和飲品，價錢多五成。'])
  ), [{ text: '好', cls: 'ghost' }]);
}

function orchard(S: GameState) {
  const fruit = FRUIT_IDS.map((k) => FRUITS[k].tree + '（' + FRUITS[k].seasons.map((s) => SEASONS[s]).join('') + '，' + (FRUITS[k].shop === 'seed' ? '種子鋪' : '種子鋪、西域旅商') + '）');
  const wines = Object.values(WINES).map((w) => w.name + '：' + (GOODS[w.from]?.name || w.from) + ' ' + w.n + '，' + w.days + ' 天');
  sheet('📋 果園・酒窖', h('div', {},
    h('h3', {}, '🌳 果樹'),
    ul(['點空位（X）挑樹苗種。不用澆水，' + TREE_DAYS + ' 天長大。', '樹苗：' + fruit.join('、') + '。',
      '長大後四季都結，最多掛 ' + fruitMax(S) + ' 顆，點樹就收。當季每天一顆，不當季兩天一顆。' + (S.builds.greenhouse2 ? '' : '木匠鋪「溫室加蓋」能掛到 5 顆。'),
      ...(S.builds.collector2 ? ['收集箱接了果園：每天早上果子自動收到牧場門口的收集箱。'] : ['木匠鋪「收集箱加果園」：每天早上果子自動收進收集箱（要先有收集箱）。']),
      '不當季也想每天結：蓋溫室、施果樹肥、蜂箱擺在 4 格內、種田 9 級，任一樣就行。', '一鍵農事也會順便摘。']),
    h('h3', {}, '🍷 酒窖（' + kegCap(S) + ' 桶）'),
    ul(['點酒窖把材料裝桶，好了按「取出」。' + (S.builds.cellar3 ? '' : '木匠鋪可以擴建成 ' + (S.builds.cellar2 ? KEGS3 : KEGS2) + ' 桶。'), ...wines, '酒能喝回體力，酒館、茶鋪收，西域旅商收得更好。'])
  ), [{ text: '好', cls: 'ghost' }]);
}


/* 後山、海邊入口的說明牌（她 12-18：後山海邊的訊息不夠明白）：分類寫，採集點標這季有沒有 */
function spot(S: GameState, k: string): string {
  const g = GATHER[k], now = g.seasons.includes(seasonOf(S.day));
  const by = g.by ? '（' + Object.entries(g.by).map(([x, v]) => SEASONS[+x] + '天是' + (GOODS[v.give]?.name || v.give)).join('、') + '）' : '';
  const plus = g.plus ? '；' + SEASONS[g.plus.s] + '天順手挖到' + (GOODS[g.plus.give]?.name || g.plus.give) : '';
  return g.ic + ' ' + g.name + '→' + (GOODS[g.give]?.name || g.give) + by + (g.toolName ? '（' + g.toolName + '）' : '') + plus + (g.seasons.length === 4 ? '' : now ? '・這季有' : '・' + g.seasons.map((x) => SEASONS[x]).join('') + '天才有');
}
const odds = (k: string) => ORE_ODDS[k].map(([o, p]) => (GOODS[o]?.name || o) + ' ' + p + '%').join('、');
function hill(S: GameState, after: () => void) {
  sheet('📋 後山說明', h('div', {},
    h('h3', {}, '⛏ 礦坑'), ul(['西北角石壁上的洞口（往左上走）。共 5 層，越深礦越好。', '鬆土用鋤頭挖，偶爾挖到古物；第 5 層有地下暗河能釣魚。']),
    h('h3', {}, '🪨 礦石、石料（十字鎬）'), ul(['北邊石壁的礦脈直接敲出礦石。', '大石頭：' + odds('rock') + '。', '小石頭：' + odds('stone') + '。', spot(S, 'clay')]),
    h('h3', {}, '🪓 木料'), ul(['樹枝撿起來、樹樁用斧頭砍。', spot(S, 'bamboo'), '樹枝石頭每天會重新長。']),
    h('h3', {}, '🌿 採集'), ul(['mulberry', 'berry', 'chestnut', 'wildflower', 'osmanthus', 'plum', 'reed', 'hive'].map((k) => spot(S, k)).concat(['藥草（地上的小草藥，直接採）'])),
    h('h3', {}, '📚 四季標本'), ul(['草地上閃閃發亮的小東西是這季的標本（春：桃花瓣、蒲公英、四葉草；夏：蟬蛻、荷花瓣、鳳凰花；秋：楓葉、銀杏葉、松果；冬：霜葉、冰凌、下雪天的雪晶），每天 3 樣。', '一季的三樣都撿過：鎮長府送 2 貫、聲望 +2。四季 12 樣全齊：送「四季標本框」擺設。圖鑑「四季標本」看收了哪些。']),
    h('h3', {}, '🌊 東北角瀑布'), ul(['潭邊釣魚（有瀑布潭才有的香魚），潭邊另一塊牌子寫這季釣得到什麼。', '冬天潭面結冰（瀑布底下兩排不結）：照樣點冰面下竿，會自己鑿冰洞，冰下有胖頭魚、冰下白魚。', spot(S, 'spring') + '，偶爾撿到水晶。', spot(S, 'stoneear')]),
    h('h3', {}, '🦋 抓蟲'), ul(['草地上看到蟲，用捕蟲網撲。']),
    h('h3', {}, '🍃 四季飄飄'), ul(['入口小路南邊的「四季飄飄」牌子：風起的日子點了開始，' + DRIFT_SEC + ' 秒內點破飄上來的泡泡。普通的是文錢，藍光稀有的是這季標本，金光珍稀的是這季最少見的標本加賞錢。', '玩過要等 ' + DRIFT_GAP + ' 天才會再起風，不來也沒關係。' + (driftReady(S) ? '今天就起風了！' : '下次：' + dateText(driftNext(S)) + '。')])
  ), [...(driftReady(S) ? [{ text: '🍃 起風了，去玩泡泡', cls: 'main', onClick: () => { setTimeout(() => driftSign(S, after), 0); } }] : []), { text: '好', cls: 'ghost' }]);
}
function beach(S: GameState) {
  sheet('📋 海邊說明', h('div', {},
    h('h3', {}, '🧂 曬鹽'), ul(S.tech.includes('salt') ? ['曬鹽池點一下倒海水，隔天來收鹽。', '下雨天曬不乾：不能倒也不能收，等放晴（鹽不會不見）。'] : ['這片沙灘又平又曬得到太陽。回家到研究台研發「曬鹽法」，這裡就會多三口曬鹽池。']),
    h('h3', {}, '🏖 海邊小屋（只有夏天）'), ul(['夏天沙灘東邊會開一間小屋，其他季節收起來。', S.tech.includes('ice') ? '🧊 製冰一次 1 體力換 30 塊冰，一天 5 次（家裡灶台四季也能做，次數共用）。' : '🧊 要製冰，小屋裡就能直接研發「製冰法」（2 貫）。', '冰品、章魚燒、大阪燒這類海邊吃的拿來叫賣，收購價 ×1.5，晴天一天約 30 位客人，下雨天沒人。', '冰品在小屋或家裡灶台都能做（剉冰、冰淇淋、冰豆花）；黃豆（種子鋪夏秋賣）加鹽能做醬油。']),
    h('h3', {}, '🐚 沙灘撿東西'), ul(['每天會沖上貝殼、海帶、海星，偶爾有珊瑚，點一下就撿。', '沙上冒泡的小孔底下躲著蟶子，點一下挖，一次 2 隻（每天 4 個孔）。灶台能做川燙蟶子、辣炒蟶子、蟶子粥。']),
    h('h3', {}, '🌴 採集'), ul([spot(S, 'palm'), spot(S, 'pool') + '，也會撈到蝦子']),
    h('h3', {}, '🪨 趕海（翻礁石）'), ul(['水邊有 4 塊礁石，退潮時（早上 6～10 點、傍晚 4～8 點）點一下翻開，每塊每天 2 次（2 體力）。漲潮時礁石泡在水裡，顏色變淡。', '翻得到九孔、牡蠣（秋冬春）、海螺（春夏秋）、紫菜（冬春）、海膽，少見的是鮑魚；牡蠣偶爾開出珍珠。', '灶台能做蚵仔煎、紫菜蛋花湯、鮑魚粥。']),
    h('h3', {}, '🎣 海釣'), ul(['有釣竿就能在海邊釣，海裡的魚跟河裡不一樣。', '沙灘上另一塊牌子寫這季釣得到什麼、抓得到什麼。'])
  ), [{ text: '好', cls: 'ghost' }]);
}

/* 是功能立牌就開面板、回 true；不是就回 false 讓原本的告示牌處理 */
export function guideSign(S: GameState, sign: string, after: () => void = () => {}): boolean {
  if (sign === '@plaza') { plaza(S); return true; }
  if (sign === '@orchard') { orchard(S); return true; }
  if (sign === '@hill') { hill(S, after); return true; }
  if (sign === '@beach') { beach(S); return true; }
  return false;
}

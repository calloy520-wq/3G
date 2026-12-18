/* 功能立牌（12-18 她：「詳細的用立牌說明就好」）：劇情只講兩句，規則寫在場景裡的牌子上。
   告示牌文字是「@plaza」（廣場東邊：古董攤＋西域旅商）、「@orchard」（果園入口）時由這裡畫。 */
import { dateText, SEASONS } from '../core/calendar';
import type { GameState } from '../core/state';
import { FRUITS, FRUIT_IDS, KEGS, KEGS2, TREE_DAYS, WINES, westDay } from '../data/orchard';
import { GOODS } from '../data/goods';
import { h, sheet } from '../ui/ui';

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
      '長大後四季都結，最多掛 3 顆，點樹就收。當季每天一顆，不當季兩天一顆。',
      '不當季也想每天結：蓋溫室、施果樹肥、蜂箱擺在 4 格內、種田 9 級，任一樣就行。', '一鍵農事也會順便摘。']),
    h('h3', {}, '🍷 酒窖（' + (S.builds.cellar2 ? KEGS2 : KEGS) + ' 桶）'),
    ul(['點酒窖把材料裝桶，好了按「取出」。' + (S.builds.cellar2 ? '' : '木匠鋪可以擴建成 ' + KEGS2 + ' 桶。'), ...wines, '酒能喝回體力，酒館、茶鋪收，西域旅商收得更好。'])
  ), [{ text: '好', cls: 'ghost' }]);
}

/* 是功能立牌就開面板、回 true；不是就回 false 讓原本的告示牌處理 */
export function guideSign(S: GameState, sign: string): boolean {
  if (sign === '@plaza') { plaza(S); return true; }
  if (sign === '@orchard') { orchard(S); return true; }
  return false;
}

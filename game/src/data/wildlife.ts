/* 12-19 野外小動物（她：「更多動物」選「兩種都做」）：農場、後山、海邊照季節出現的小動物。
   不能抓、不能養：走過去點一下摸摸，背簍有牠愛吃的就餵一個，牠會回送一點小東西。每隻每天一次。
   第一次見到記進圖鑑「野外動物」（S.dex['wild_<k>']）。圖在 assets/animal/w_<k>.webp。
   at＝哪張地圖、hours＝幾點到幾點（過午夜算 24 以上）、w＝出現權重、size＝畫多大、
   likes＝愛吃的（背簍有就餵）、gift＝餵了回送 [物品, 數量]、wx＝只在這種天氣 */
import type { Weather } from '../core/calendar';
import type { BugAt } from './nature';
export interface WildDef { k: string; name: string; seasons: number[]; at: BugAt[]; hours: [number, number]; w: number; size: number; likes: string; gift: [string, number]; wx?: Weather; pet: string[]; fed: string; }
export const WILD: WildDef[] = [
  /* 春 */
  { k: 'hare', name: '野兔', seasons: [ 0 ], at: [ 'hill', 'farm' ], hours: [ 6, 18 ], w: 10, size: 34, likes: 'radish', gift: [ 'flower', 2 ],
    pet: [ '野兔豎起耳朵看著妳，鼻子動個不停', '野兔讓妳碰了一下背，咻地蹦進草叢' ], fed: '野兔抱著蘿蔔喀滋喀滋啃，吃完叼來一束野花放在妳腳邊' },
  { k: 'swallow', name: '燕子', seasons: [ 0, 1 ], at: [ 'farm' ], hours: [ 6, 18 ], w: 8, size: 28, likes: 'bug_mayfly', gift: [ 'reed', 2 ],
    pet: [ '燕子在妳頭上繞了一圈，啾啾叫著飛低又飛高', '燕子停在籬笆上歪頭看妳' ], fed: '燕子一口叼走蜉蝣，飛回來時嘴裡多了兩根蘆葦，說是幫妳補屋簷的' },
  { k: 'deer', name: '梅花鹿', seasons: [ 0, 2 ], at: [ 'hill' ], hours: [ 6, 17 ], w: 5, size: 56, likes: 'cabbage', gift: [ 'herb', 1 ],
    pet: [ '梅花鹿低頭讓妳摸摸額頭，眼睛又大又亮', '梅花鹿嚇了一跳，跑了兩步又回頭看妳' ], fed: '梅花鹿小口小口吃著高麗菜，吃完用鼻子推來一株草藥' },
  /* 夏 */
  { k: 'frog', name: '青蛙', seasons: [ 1 ], at: [ 'farm', 'hill' ], hours: [ 6, 26 ], w: 10, size: 26, likes: 'bug_grasshopper', gift: [ 'flower', 1 ],
    pet: [ '青蛙呱了一聲，鼓起好大的聲囊', '青蛙跳到妳的鞋子上，又跳走了' ], fed: '青蛙舌頭一捲就把蚱蜢吃了，蹦蹦跳跳帶妳找到一朵野花' },
  { k: 'egret', name: '白鷺', seasons: [ 1, 2 ], at: [ 'farm', 'hill' ], hours: [ 6, 18 ], w: 6, size: 48, likes: 'fish_loach', gift: [ 'reed', 3 ],
    pet: [ '白鷺單腳站著，斜眼看了妳一下', '白鷺優雅地走了兩步，沒有要飛的意思' ], fed: '白鷺把泥鰍一口吞下，叼來一把蘆葦放在妳旁邊' },
  { k: 'seaturtle', name: '海龜', seasons: [ 1 ], at: [ 'beach' ], hours: [ 18, 26 ], w: 4, size: 50, likes: 'seaweed', gift: [ 'shell', 2 ],
    pet: [ '海龜慢慢抬頭看了妳一眼，又慢慢往海邊爬', '海龜的殼摸起來涼涼的，上面有一圈一圈的花紋' ], fed: '海龜嚼著海帶，爬走前留下兩個亮晶晶的貝殼' },
  /* 秋 */
  { k: 'squirrel', name: '松鼠', seasons: [ 2 ], at: [ 'hill', 'farm' ], hours: [ 6, 18 ], w: 10, size: 30, likes: 'chestnut', gift: [ 'spec_pinecone', 2 ],
    pet: [ '松鼠抱著尾巴，從樹後探出半個頭', '松鼠在妳腳邊轉了一圈，又躥上樹' ], fed: '松鼠把栗子塞進頰囊，臉鼓得圓圓的，丟下兩顆松果當謝禮' },
  { k: 'fox', name: '狐狸', seasons: [ 2, 3 ], at: [ 'hill' ], hours: [ 16, 23 ], w: 4, size: 44, likes: 'egg', gift: [ 'berry', 2 ],
    pet: [ '狐狸瞇著眼睛看妳，尾巴蓬蓬的', '狐狸讓妳摸了一下尾巴尖，就溜回林子裡' ], fed: '狐狸叼著雞蛋跑遠，過一下又回來，放下兩顆野莓' },
  { k: 'wildgoose', name: '大雁', seasons: [ 2 ], at: [ 'farm' ], hours: [ 6, 18 ], w: 7, size: 46, likes: 'rice', gift: [ 'grass', 3 ],
    pet: [ '大雁停在田邊休息，伸長脖子叫了兩聲', '一排大雁從頭上飛過，有一隻落下來看妳' ], fed: '大雁吃了稻米，啄了一堆草料給妳當回禮，然後追上雁群' },
  /* 冬 */
  { k: 'crane', name: '丹頂鶴', seasons: [ 3 ], at: [ 'farm', 'beach' ], hours: [ 6, 17 ], w: 6, size: 54, likes: 'fish_crucian', gift: [ 'spec_frost', 2 ],
    pet: [ '丹頂鶴在雪地上跳了一段舞，頭頂紅紅的', '丹頂鶴低頭讓妳碰了碰長長的脖子' ], fed: '丹頂鶴吃了鯽魚，在雪地上踩出一串腳印，留下兩片霜葉' },
  { k: 'sparrow', name: '胖麻雀', seasons: [ 3 ], at: [ 'farm', 'hill' ], hours: [ 6, 17 ], w: 10, size: 24, likes: 'rice', gift: [ 'spec_icicle', 1 ],
    pet: [ '胖麻雀把羽毛蓬成一顆圓球，跳到妳手上取暖', '一群麻雀嘰嘰喳喳，有一隻停在妳肩上' ], fed: '胖麻雀啄著米粒，吃飽了更圓了，從屋簷下叼來一根冰凌' },
  { k: 'seal', name: '斑海豹', seasons: [ 3 ], at: [ 'beach' ], hours: [ 7, 17 ], w: 5, size: 52, likes: 'fish_anchovy', gift: [ 'shell', 2 ],
    pet: [ '斑海豹躺在沙灘上翻了個身，露出白白的肚子', '斑海豹用鰭拍拍沙子，朝妳嗷了一聲' ], fed: '斑海豹一口吞下小鯷魚，開心地拍肚子，滾出兩個貝殼給妳' }
];
export const wildDef = (k: string) => WILD.find((w) => w.k === k);

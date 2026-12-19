/* 節慶資料（照舊版 Farm.html 搬過來，文字與數字不變）。年份一律用第幾年（1 起算）。 */
import type { Good } from './goods';

export type FestKey = 'newyear' | 'lantern' | 'dragon' | 'qixi' | 'chongyang' | 'moon' | 'solstice' | 'laba' | 'eve';
export interface Fest { si: number; day: number; name: string; desc: string; }
export const FESTS: Record<FestKey, Fest> = {
  newyear: { si: 0, day: 1, name: '新春', desc: '鎮上家家戶戶貼春聯，鎮長在發紅包，到處拜年吧！' },
  lantern: { si: 0, day: 15, name: '元宵燈會', desc: '晚上廣場有花燈和燈謎，約心儀的人一起賞燈吧。' },
  dragon: { si: 1, day: 5, name: '端午', desc: '河邊有龍舟賽，家家戶戶包粽子。' },
  qixi: { si: 1, day: 20, name: '七夕', desc: '牛郎織女相會的日子，適合向心儀的人表白。' },
  chongyang: { si: 2, day: 9, name: '重陽', desc: '九九重陽，大家結伴登後山賞秋景、喝菊花酒，祈求長長久久。' },   /* 12-19 新節慶 */
  moon: { si: 2, day: 15, name: '中秋', desc: '月圓人團圓，約人賞月吃月餅吧。' },
  laba: { si: 3, day: 8, name: '臘八', desc: '醫館白芷熬了一大鍋臘八粥，免費請大家喝。' },
  solstice: { si: 3, day: 22, name: '冬至', desc: '冬至大如年，廣場上大家圍著大鍋一起搓湯圓、吃湯圓暖身子。' },   /* 12-19 新節慶 */
  eve: { si: 3, day: 30, name: '除夕', desc: '一年的最後一天，回家和家人吃年夜飯。' }
};
export const FEST_KEYS = Object.keys(FESTS) as FestKey[];
export const MONTHS = ['正月', '五月', '八月', '臘月'];
export function dayName(n: number): string { const D = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']; return n <= 10 ? '初' + D[n] : n < 20 ? '十' + D[n - 10] : n === 20 ? '二十' : n < 30 ? '廿' + D[n - 20] : '三十'; }
/* 顯示遊戲日期「夏 20 日」（試玩 12-15：每季只對一個月名，寫「五月二十」會對不上） */
export const festDateName = (f: Fest) => '春夏秋冬'[f.si] + ' ' + f.day + ' 日';

/* 元宵燈謎：每題三個選項，ok 是答案的位置 */
export interface Riddle { q: string; a: string[]; ok: number; }
export const RIDDLES: Riddle[] = [
  { q: '一點一橫長，口字在中央，大口不封口，小口裡面藏。（打一字）', a: ['高', '言', '回'], ok: 0 },
  { q: '有面無口，有腳無手，聽人講話，陪人吃酒。（打一物）', a: ['桌子', '酒壺', '扇子'], ok: 0 },
  { q: '千條線，萬條線，掉到水裡看不見。（打一自然現象）', a: ['雨', '風', '霧'], ok: 0 },
  { q: '頭戴紅帽子，身穿白袍子，走路像公子，說話伸脖子。（打一動物）', a: ['鵝', '雞', '鴨'], ok: 0 },
  { q: '半邊有毛半邊光，半邊有腿半邊長，半邊吃的山上草，半邊還在水中藏。（打一字）', a: ['鮮', '鯉', '羚'], ok: 0 },
  { q: '一物生來真稀奇，點上蠟燭團團轉，你追我趕不停步，轉來轉去總在原地。（打一物）', a: ['走馬燈', '燈籠', '風箏'], ok: 0 }
];
export const RIDDLE_PRIZE = 300;

/* 節慶帶東西參加：每個節慶一年可以帶一樣，應景的（best）拿頭名，其他合格的越值錢名次越好 */
export interface Bring { h: string; who: string; ok: (g: Good, k: string) => boolean; best: string[]; say: [string, string, string]; }
export const FEST_BRING: Record<FestKey, Bring> = {
  newyear: { h: '🎁 帶年禮去鎮長府拜年', who: 'mayor', ok: (g) => { return g.kind === 'dish' || g.kind === 'craft'; }, best: ['f_niangao', 'h_hcake', 'h_dumpling', 'honey', 'k_candle'], say: ['程硯之收下年禮，笑著回了一個小紅包：「有心了，新年大吉。」', '程硯之打開年禮直點頭：「做得真好，今年妳一定順順利利。」', '程硯之驚喜地拍手：「這年禮太講究了！來，壓歲錢包大一點。」'] },
  lantern: { h: '🏮 帶東西參加花燈評比', who: 'mayor', ok: (g, k) => { return g.kind === 'craft' || k === 'bug_firefly' || k === 'flower'; }, best: ['k_lantern', 'bug_firefly', 'k_candle'], say: ['評審點點頭：「心意到了，送妳一碗湯圓。」', '花燈掛上燈架，路過的人都停下來看。', '妳的燈一掛上去，整條街都亮了！評審當場判了頭名。'] },
  dragon: { h: '🫔 帶吃的給龍舟隊加油', who: 'smith', ok: (g) => { return g.kind === 'dish'; }, best: ['m_zongzi', 'h_dragontonic', 'h_hongshao', 'h_mutpot'], say: ['划手們吃完拍拍肚子：「有力氣了！」', '划手們吃得一乾二淨，嗓門都大了。', '划手們捧著碗大喊：「吃了這個，今天非拿頭名不可！」'] },
  qixi: { h: '🧵 帶手工參加乞巧比巧', who: 'seed', ok: (g, k) => { return g.kind === 'craft' || k === 'silk'; }, best: ['k_sachet', 'k_hanky', 'k_quilt', 'silk', 'k_hairpin'], say: ['姑娘們傳著看：「手真巧呢。」', '大家圍過來看妳的手工，直說要拜妳為師。', '比巧的姑娘們全都服了，織女娘娘也要誇妳一句巧手！'] },
  moon: { h: '🌾 帶收成參加豐收評比', who: 'ranch', ok: (g, k) => { return g.kind === 'crop' || g.kind === 'animal' || ['honey', 'chestnut', 'pear', 'm_mooncake'].indexOf(k) >= 0; }, best: ['melon', 'm_mooncake', 'honey', 'rice', 'chestnut'], say: ['評審掂了掂：「不錯，今年辛苦了。」', '評審嚐了一口直點頭：「這收成，看得出用心。」', '評審舉起來給大家看：「今年的豐收頭名，就是這一位！」'] },
  chongyang: { h: '🌼 帶東西參加重陽賞菊會', who: 'xue', ok: (g, k) => { return g.kind === 'forage' || g.kind === 'dish' || g.kind === 'drink' || g.kind === 'specimen' || k === 'flower'; }, best: ['chrysanth', 'h_chrystea', 'h_osmcake', 'spec_maple', 'h_driedpers'], say: ['司徒霽收下，點點頭：「有心。」', '司徒霽細細看了，提筆在詩箋上記了一句。', '司徒霽看了好久，笑著說：「今年的頭名，非妳莫屬。」'] },
  solstice: { h: '🍲 帶一道暖身的菜去冬至宴', who: 'scar', ok: (g) => { return g.kind === 'dish' || g.kind === 'drink'; }, best: ['h_gduck', 'h_mutpot', 'h_napaball', 'h_shootpork', 'f_tangyuan'], say: ['狄三郎嚐了一口：「能吃。」', '狄三郎一口氣喝完一碗：「好！冬天就要吃這個！」', '狄三郎拍桌大笑：「這才叫冬至！今年最暖的一道菜！」'] },
  laba: { h: '🥣 帶食材加進臘八粥', who: 'doctor', ok: (g, k) => { return ['rice', 'chestnut', 'taro', 'berry', 'honey', 'corn', 'wheat', 'pear', 'herb', 'flour'].indexOf(k) >= 0; }, best: ['chestnut', 'honey', 'berry', 'rice'], say: ['白芷把它倒進大鍋：「多一樣，就多一分暖。」', '白芷攪了攪大鍋：「這樣熬出來更香了，謝謝妳。」', '白芷嚐了一口，難得笑開了：「今年的臘八粥，是我熬過最好的一鍋。」'] },
  eve: { h: '🍲 帶一道菜上年夜飯', who: '', ok: (g) => { return g.kind === 'dish'; }, best: ['f_niangao', 'h_dumpling', 'h_hongshao', 'h_dongpo', 'h_crab'], say: ['菜一上桌，大家就動筷子了。', '大家吃得直說好，盤子很快就見底了。', '這道菜一端上桌，全桌都叫好：「年年有餘、步步高升！」'] }
};
export const BRING_PRIZE = [0, 150, 400, 800], BRING_AFF = [0, 2, 3, 5], BRING_RANK = ['', '參加獎', '佳作', '頭名'];

/* 節慶邀約：元宵、七夕、中秋、除夕，前三天早上最熟的人會主動來約。{f}＝節慶名 */
export const INVITE_FESTS: FestKey[] = ['lantern', 'qixi', 'moon', 'eve'];
export const FEST_ASK: Record<string, string> = {
  hongling: '{f}那晚，我剛好沒事……妳要是也沒事，就一起吧。不是約妳，是順路。',
  xue: '「但願人長久」……{f}那天，我想跟妳一起去，可以嗎？',
  cuiwei: '{f}那天一起去嘛！我知道一個看得最清楚的樹頂，只告訴妳喔！',
  seed: '{f}那天……要不要一起逛逛？秤、秤又壞了呀，鋪子乾脆休息一天。',
  ranch: '{f}那天，雞我會先餵好，妳把時間空出來給我，好不好？',
  carpenter: '{f}那天，我順手做了張長凳，兩個人坐剛好。……妳來不來？',
  mayor: '{f}那天鎮上忙歸忙，我替自己留了一點空……留給妳的。',
  tavern: '{f}那晚酒館早點打烊。……留一壺好酒，等妳。',
  casino: '{f}那天，跟妳賭一把：妳會來。我押全部喔～',
  black: '……{f}那天，攤子不擺了。妳來的話，我在老地方。',
  xiangning: '{f}那天，我想彈一首古曲給妳聽……作者不詳，但很適合那晚。',
  meier: '嘛～{f}那天陪人家去嘛！人家的鈴鐺……一定又會卡住，要有人幫忙才行～',
  lengyue: '……{f}那天，我不練劍。',
  doctor: '{f}那天，醫館早點關門。……妳別誤會，是要盯著妳別又累倒。',
  scar: '{f}那天老子順手多備了一份酒菜，順手！妳來吃就是了。',
  qianmom: '{f}那天，寶兒吵著要去湊熱鬧，非拉著我不可……妳也來吧。',
  qiandau: '哼，{f}那天本小姐剛好有空，才、才不是特地約妳的！妳要來喔！',
  smith: '哈哈！{f}那天爐子歇一天，妹子陪我去湊熱鬧吧！',
  xiaotao: '姑、姑娘……{f}那天，小松可以跟您一起去嗎？只、只要一下下就好！',
  madam: '{f}那天，他們三個都有人陪了。……我隨口說說，妳要是有空，就來喝杯茶。'
};

/* 約會、等天黑、錯過節慶的信 */
export const NIGHT_FESTS: FestKey[] = ['lantern', 'qixi', 'moon'];
export const FEST_WAIT: Partial<Record<FestKey, string>> = { lantern: '花燈要天黑才點', qixi: '鵲橋要天黑才熱鬧', moon: '月亮要晚上才出來' };
export const DATE_LABEL: Partial<Record<FestKey, string>> = { lantern: '約人一起賞燈', qixi: '七夕夜，約誰去鵲橋邊？', moon: '約人一起賞月' };
export const DATE_REC: Partial<Record<FestKey, string>> = { lantern: '一起賞燈', moon: '一起賞月', qixi: '在鵲橋邊過七夕' };
export const DATE_TEXT: Partial<Record<FestKey, (name: string) => string>> = {
  lantern: (n) => n + '提著一盞兔子燈，在人群裡回頭對妳笑：「好漂亮……今年能和妳一起看，真好。」',
  moon: (n) => '月光下，' + n + '把月餅掰成兩半，分妳一半：「……月亮好圓。」',
  qixi: (n) => '鵲橋邊，' + n + '紅著臉，把一條紅線繫在妳的手腕上。'
};
/* 約會時各人自己的一句（沒寫的人用上面的共用句） */
export const DATE_ONE: Partial<Record<FestKey, Record<string, string>>> = {
  lantern: {
    hongling: '燕長纓猜燈謎猜到第三個就不耐煩了，乾脆一躍上屋簷，把最高那盞燈摘下來塞給妳：「喏。……師父說搶來的不算，我付錢了。」',
    seed: '蘇青禾挑了一盞荷花燈，捧在手心慢慢走：「燈像花一樣呢……只開一晚，所以要跟重要的人一起看呀。」',
    cuiwei: '林翠微一手一串糖葫蘆，一手拉著妳往人最多的地方鑽：「走走走！那邊有兔子燈！嘿嘿，阿芷說今晚准我玩到很晚喔！」',
    doctor: '白芷把一盞小燈放進妳手裡，又替妳把披風攏緊：「晚上風大，不可以著涼喔。……燈很好看，妳也是。不、不是，我是說燈。」',
    xue: '司徒霽站在燈下，輕聲念：「東風夜放花千樹。」說完自己先笑了，「這一條街，我數過，一共三百二十盞。今年多了妳一個。」',
    mayor: '程硯之難得沒穿官服，提著燈陪妳走完整條街，最後在湯圓攤前停下：「公事明天再說。……今晚的湯圓，我請。」'
  },
  moon: {
    hongling: '燕長纓坐在屋頂上，把月餅整個塞給妳：「我不愛吃甜的。……師父以前每年中秋都陪我看月亮。今年換妳。」',
    seed: '蘇青禾泡了一壺桂花茶，跟妳並肩坐在田埂上：「月亮照著田，明天的苗會長得特別好呢……妳說是不是呀？」',
    cuiwei: '林翠微帶妳爬上後山最高的那塊石頭：「這裡看月亮最大！喔！妳看，有兔子剛跑過去！……嘿嘿，月餅我只吃一個，真的。」',
    doctor: '白芷把月餅切成小塊，一塊一塊遞給妳：「吃太多會積食喔。……可是今晚，多吃一塊也沒關係。」',
    xue: '司徒霽仰頭看了好久：「海上生明月，天涯共此時。」低下頭，聲音更輕了，「不過我們不用天涯，妳就在這裡。」',
    mayor: '程硯之把一盒月餅推到妳面前，自己先拿了最大的那塊：「別告訴別人，這盒是我私下買的，不是公帳。」'
  },
  qixi: {
    hongling: '燕長纓把紅線往妳手腕上一繞，打了個死結：「這樣就跑不掉了。……看什麼看！我、我是怕妳迷路！」',
    seed: '蘇青禾的手有點抖，紅線繫了兩次才繫好：「聽說繫上紅線，明年還能一起來呢……我、我想明年也來呀。」',
    cuiwei: '林翠微繫好紅線，舉起妳的手對著月光看：「好看！……阿芷也繫了一條給我，嘿嘿，今晚我的手腕最熱鬧！」',
    doctor: '白芷低著頭替妳繫紅線，指尖很輕：「這不是藥，沒有療效喔。……可是，我希望它有用。」',
    xue: '司徒霽繫好紅線，順手算了算：「牛郎織女一年一見，我們天天見，算起來……是三百六十五倍的福氣。」',
    mayor: '程硯之把紅線繫在妳手上，又看了看四周：「鎮長也是人，七夕也想跟喜歡的人一起過。……這句話，只說給妳聽。」'
  }
};
/* 赴約沒去：約妳的人寫信，附上的東西 */
export const INV_LETTER_GIFT: Partial<Record<FestKey, string>> = { lantern: 'f_tangyuan', qixi: 'f_qiaoguo', moon: 'm_mooncake', eve: 'f_niangao' };
/* 沒有約的時候：who＝沒有心上人時寄信的人；love＝有心上人（結婚或好感 60 以上）時的信；item＝附上的東西 */
export interface MissLetter { who: string; say: string; love?: string; item?: [string, number]; money?: number; }
export const MISS_LETTER: Record<FestKey, MissLetter> = {
  newyear: { who: '程硯之', say: '拜年怎麼沒見到妳？紅包替妳留著，新的一年也要平平安安。', money: 300 },
  lantern: { who: '程硯之', say: '昨晚燈會好熱鬧，妳沒來呢～留了湯圓給妳。', love: '昨晚的花燈好漂亮……要是妳也在就好了。留了一碗湯圓給妳。', item: ['f_tangyuan', 2] },
  dragon: { who: '程硯之', say: '昨天龍舟賽好精彩！家家戶戶包的粽子，分妳幾顆。', item: ['m_zongzi', 3] },
  qixi: { who: '蘇青禾', say: '七夕的巧果做多了，分妳一些～', love: '昨晚等了妳一晚上，星星好多……下次記得陪我看，好嗎？', item: ['f_qiaoguo', 2] },
  moon: { who: '程硯之', say: '中秋月圓人團圓，妳一個人也要記得吃月餅喔。', love: '昨晚的月亮好圓，我一直在想妳。月餅留了兩塊，一起吃才甜。', item: ['m_mooncake', 2] },
  chongyang: { who: '司徒霽', say: '重陽登高，大家在山上等了妳一會兒。菊花酒留了一壺給妳，天涼了，多添件衣服。', item: ['f_juhuajiu', 1] },
  solstice: { who: '狄三郎', say: '冬至的湯圓煮了一大鍋，妳沒來，老子替妳留了幾顆。趁熱吃！', item: ['f_tangyuan', 3] },
  laba: { who: '白芷', say: '臘八粥熬了一大鍋，妳沒來喝，我盛了一碗託人送去。天冷，要愛惜身子。', item: ['f_laba', 1] },
  eve: { who: '程硯之', say: '除夕沒見到妳，年糕留了一些，新年快樂。', love: '年夜飯少了妳，大家都在念著妳。新的一年，一定要一起過。', item: ['f_niangao', 2] }
};
export const INV_LETTER = (festName: string) => '說好的' + festName + '，妳沒來……我猜是田裡太忙了吧。東西替妳留了一份，明年可不許再失約喔。';

/* 節慶攤在廣場正中偏北，兩格寬（28、29）；每個節慶的擺設圖（元宵晚上是燈謎攤） */
export const FEST_AT = { x: 28, y: 10 };
export const FEST_PROP: Record<FestKey, string> = {
  newyear: 'props/f_newyear.webp', lantern: 'props/t_riddle.webp', dragon: 'props/f_dragon.webp', qixi: 'props/f_qixi.webp',
  moon: 'props/f_moon.webp', laba: 'props/f_laba.webp', eve: 'props/f_eve.webp',
  chongyang: 'props/f_moon.webp', solstice: 'props/f_laba.webp'   /* 12-19 重陽、冬至先借中秋、臘八的攤子，之後補自己的圖 */
};

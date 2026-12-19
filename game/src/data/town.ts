/* 桃源鎮的經濟資料：鋪面、店種、地契、委託、攤子、骰寶、借錢。數值照舊版 Farm.html（2026-12-15 搬過來）。 */
import type { Kind } from './goods';

/* 鋪面：size＝鋪面大小（客人多寡、能放幾件貨），spot＝地段（人潮）。客人 ∝ size × spot；她 12-17：貴的要真的比較好 */
export interface LotDef { name: string; price: number; size: number; spot: number; where: string; fit: string[]; }
export const LOT_FIT = 1.3;   /* 開在合適的鋪面：客人 ×1.3 */
export const LOTS: Record<string, LotDef> = {
  lotB: { name: '廣場攤位', price: 12000, size: 0.8, spot: 1.35, where: '廣場邊，人最多', fit: ['snack'] },
  lotA: { name: '西街小鋪', price: 20000, size: 1, spot: 1.2, where: '西街，離廣場幾步路', fit: ['tea', 'cloth'] },
  lotC: { name: '東街鋪面', price: 30000, size: 1.3, spot: 1.15, where: '東街，木匠鋪、鐵匠鋪的客人路過', fit: ['curio', 'cloth'] },
  lotD: { name: '南街大鋪', price: 50000, size: 1.8, spot: 1.25, where: '南街，金骰坊、香凝閣旁，靠著小河', fit: ['fish', 'snack'] }
};
export type ShopType = 'snack' | 'tea' | 'fish' | 'cloth' | 'curio';
/* 12-19 她：茶鋪不該擺料理食材 → 茶鋪只賣茶飲、酒和泡茶的材料，食材全搬去小吃攤。
   店種收什麼（她 12-18：布莊怎麼都可以賣？→ 照店名分清楚）。
   kinds＝整類都收；items＝另外點名收的單品；not＝那類裡不收的。手工品分兩邊：布料衣物去布莊，其他去珍寶閣。竹子、陶土、松脂、蘆葦、木石草料是做東西的材料，店不收（放出貨箱）。 */
export const CLOTH_GOODS = ['wool', 'rabbit_fur', 'cotton', 'silk', 'cloth', 'm_sweater', 'k_hanky', 'k_quilt', 'k_sachet', 'k_sandal'];
export interface ShopTypeDef { name: string; ic: string; kinds: Kind[]; items?: string[]; not?: string[]; desc: string; base: number; }
export const SHOP_TYPES: Record<ShopType, ShopTypeDef> = {
  snack: { name: '小吃攤', ic: '🥟', kinds: ['dish', 'crop', 'animal'], not: ['wool', 'rabbit_fur', 'cotton', 'tea', 'milk', 'h_htea', 'h_springtea', 'h_mulled', 'h_soymilk', 'h_chrystea'], items: ['soy', 'flour', 'mushroom', 'pear', 'berry', 'chestnut', 'truffle', 'stone_ear', 'coconut', 'seaweed', 'laver', 'salt', 'pepper', 'winter_shoot'], desc: '料理（茶飲除外），和做菜的食材：作物（棉花、茶葉除外）、蛋和肉、麵粉、山海採集的吃食（梨子、野莓、栗子、松露、香菇、石耳、椰子、海帶、鹽、胡椒、醬油、冬筍）', base: 10 },
  tea: { name: '茶鋪', ic: '🍵', kinds: ['drink'], items: ['h_htea', 'h_springtea', 'h_mulled', 'h_soymilk', 'h_chrystea', 'tea', 'honey', 'milk', 'spring_water', 'flower', 'chrysanth', 'osmanthus', 'plum'], desc: '茶飲和酒（珍珠奶茶、蜂蜜茶、山泉清茶、菊花茶、熱紅酒、冰豆漿、各種酒），加上泡茶的材料：茶葉、蜂蜜、牛奶、山泉、野花、野菊、桂花、紅梅', base: 8 },
  fish: { name: '魚鋪', ic: '🐟', kinds: ['fish'], not: ['turtle_shell', 'dragon_scale', 'ambergris', 'golden_scale'], desc: '魚蝦蟹（傳說寶物除外）', base: 9 },
  cloth: { name: '布莊', ic: '🧵', kinds: [], items: CLOTH_GOODS, desc: '布料衣物（羊毛、棉花、蠶絲、布料、毛衣、絲帕、蠶絲被、香包、草鞋）', base: 6 },
  curio: { name: '珍寶閣', ic: '💎', kinds: ['ore', 'bug', 'herb', 'craft', 'relic', 'specimen'], items: ['coral', 'pearl', 'shell', 'starfish', 'turtle_shell', 'dragon_scale', 'ambergris', 'golden_scale'], not: [...CLOTH_GOODS, 'flour', 'mushroom'], desc: '礦石、蟲、草藥、珊瑚貝殼海星、傳說寶物（玄龜甲、青龍鱗、龍涎香、龍門金鱗）、布料以外的手工品、四季標本；礦坑古物也能擺（賣得貴，但要等識貨的客人，很慢）', base: 5 }
};
export type PriceLine = 'cheap' | 'fair' | 'high';
export const SHOP_PRICE: Record<PriceLine, { name: string; m: number; c: number }> = {
  cheap: { name: '薄利多銷', m: 1.25, c: 1.5 }, fair: { name: '公道價', m: 1.5, c: 1 }, high: { name: '高檔路線', m: 2, c: 0.6 }
};
/* 掌櫃擅長的店：顧擅長的店客人 ×1.6，其他 ×1.3 */
export const SHOP_FAN: Record<string, ShopType[]> = {
  scar: ['snack', 'fish'], qianmom: ['snack', 'tea', 'fish', 'cloth', 'curio'], qiandau: ['cloth', 'curio'], doctor: ['tea', 'curio'], smith: ['curio', 'fish'], tavern: ['snack', 'tea'],
  ranch: ['cloth', 'snack'], seed: ['snack', 'tea'], black: ['curio', 'fish'], casino: ['curio'], meier: ['tea'], xiangning: ['tea', 'cloth'], xiaotao: ['snack', 'tea'],
  carpenter: ['curio', 'cloth'], mayor: ['snack', 'tea', 'fish', 'cloth', 'curio'], cuiwei: ['fish'], lengyue: ['fish', 'curio'], xue: ['tea', 'curio'], hongling: ['snack']
};

/* 地契：老闆照常營業，每天付租金；第六章才在鎮長府開放收購。
   她 12-17：租金要看地點和鋪面。基本租金＝鋪面格數（地圖上的 w×h）× 地段 × 行業 × 25 文，再乘鎮上人口 */
export interface DeedDef { price: number; area: number; spot: number; trade: number; where: string; }
export const DEED_UNIT = 25;
export const DEEDS: Record<string, DeedDef> = {
  seed: { price: 30000, area: 20, spot: 0.95, trade: 1, where: '西街尾' },
  ranch: { price: 45000, area: 20, spot: 1.05, trade: 1.4, where: '西街' },
  carpenter: { price: 40000, area: 20, spot: 1.05, trade: 1.25, where: '東街' },
  tavern: { price: 60000, area: 24, spot: 0.95, trade: 1.75, where: '南街尾' },
  black: { price: 70000, area: 15, spot: 0.9, trade: 3.5, where: '南街最裡面' },
  casino: { price: 90000, area: 24, spot: 1.2, trade: 2.2, where: '南街，近廣場' },
  courtesan: { price: 110000, area: 45, spot: 1.1, trade: 1.6, where: '南街' }
};
export const TRADE_NAME: Record<string, string> = { seed: '種子', ranch: '牲口買賣', carpenter: '木工', tavern: '酒菜', black: '黑市', casino: '賭坊', courtesan: '歌樓' };
export const deedBaseRent = (k: string) => { const d = DEEDS[k]; return Math.round(d.area * d.spot * d.trade * DEED_UNIT / 10) * 10; };
export const DEED_SAY: Record<string, string> = {
  seed: '以後也請多關照我的種子鋪喔！', ranch: '房東大人～動物們也要叫妳老闆了！', carpenter: '房子是妳的，手藝還是我的。', tavern: '那以後喝酒，房東大人可要常來。',
  black: '……有意思。從今天起，黑街聽妳的。', casino: '哎呀，連莊家都輸給妳了！', courtesan: '台柱們都說，以後新曲子要先彈給東家聽呢。'
};

export const QUEST_WHO = ['王大娘', '李掌櫃', '張家姑娘', '趙阿婆', '陳書生', '鐵匠鐵英姊'];
export const RUMORS = [
  '聽說後山的潭裡偶爾有金鯉，很難釣，一條值五百文。', '農場那條河，夏天到冬天晚上常有鰻魚鑽出來，滑溜溜的不好抓。', '金瓜種子只有黑街買得到，春夏秋都能種。', '雞每天放草料就會下蛋，摸摸牠們會更親人。',
  '夏天晚上田邊會有螢火蟲，黑街收得很高。', '換季時田裡已經種的不會枯，照樣長到能收；只是換季後不能再種上一季的。', '妳家樹林那條冒熱氣的石縫，聽說挖開就是溫泉。',
  '廣場上那個布攤換了個行腳商，不收銅錢，只肯以物易物，單子每天都不一樣。',
  '鐵英姊的爐子又開了，帶礦石去，工具就能升級。'
];

/* 廣場的攤子：白天 7～19 點擺攤 */
export const STALLS: { k: string; x: number; y: number; stall: 'veg' | 'cloth' | 'tea' | 'meat' | 'candy' | 'antique' }[] = [
  { k: 't_veg', x: 25, y: 9, stall: 'veg' }, { k: 't_cloth', x: 31, y: 9, stall: 'cloth' },
  { k: 't_tea', x: 24, y: 15, stall: 'tea' }, { k: 't_meat', x: 32, y: 15, stall: 'meat' }, { k: 't_candy', x: 27, y: 20, stall: 'candy' },
  { k: 't_antique', x: 34, y: 11, stall: 'antique' }   /* 12-18 古董攤：收礦坑挖到的古物，當場付錢（12-19 黃金樓蓋在正上方，往下挪一格） */
];
/* 攤子腳下的小說明（她 12-19：攤販要有小說明） */
export const STALL_LABEL: Record<string, string> = { veg: '🥬 菜攤・聊聊天', cloth: '🔄 行腳商・以物易物', tea: '🍵 茶攤・體力+10', meat: '🥩 肉攤・買生肉', candy: '🍡 糖葫蘆・體力+15', antique: '🏺 古董攤・收古物' };
/* 古董攤收古物：照賣價再 ×ANTIQUE_RATE（比出貨箱好一點，但比自己珍寶閣慢慢賣便宜） */
export const ANTIQUE_RATE = 1.2;
export const STALL_TALK: Record<string, string[]> = {
  veg: ['剛摘的青菜，水嫩著呢！種子要去青禾種子鋪買喔。', '今天的蘿蔔特別甜，可惜是給酒館的。']
};
export const MEAT_STALL: [string, number][] = [['meat_pork', 150], ['meat_beef', 200], ['meat_mutton', 180], ['meat_chicken', 190], ['meat_duck', 170]];

export const DICE_BETS: Record<string, { name: string; pay: number; tip: string }> = {
  big: { name: '大', pay: 1, tip: '11～17' }, small: { name: '小', pay: 1, tip: '4～10' }, odd: { name: '單', pay: 1, tip: '總和單數' }, even: { name: '雙', pay: 1, tip: '總和雙數' }, triple: { name: '豹子', pay: 24, tip: '三顆一樣' }
};
export const DICE_CHIPS = [50, 100, 500, 1000];

export const LOAN_DAYS = 30;

/* ---------- 錢家投資跑商（12-18 取代借錢）：交錢給錢金鈴跑一趟商，幾天後帶回本金＋賺頭。她定：不會賠，最差也拿回 1.05 倍。 ----------
   每條路的 table：[機率, 最少 %, 最多 %, 等級]，機率加起來 = 1。等級決定她講哪種見聞。 */
export type VentureTier = 'meh' | 'small' | 'good' | 'big';
export const VENTURE_OPTS = [1000, 5000, 10000, 20000, 50000];
export const VENTURE_MIN = 5;   /* 最差也賺 5%（她 12-18 定：不會賠） */
export const VENTURE_ROUTES: Record<string, { name: string; ic: string; days: number; tip: string; table: [number, number, number, VentureTier][] }> = {
  near: { name: '江南布市', ic: '🛶', days: 3, tip: '近、穩：3 天回來，多半賺一成上下', table: [[0.2, 5, 5, 'meh'], [0.65, 6, 12, 'small'], [0.15, 15, 25, 'good']] },
  far: { name: '西域駝隊', ic: '🐫', days: 6, tip: '遠、刺激：6 天回來，運氣好能翻倍，運氣差只賺一點點', table: [[0.3, 5, 5, 'meh'], [0.4, 10, 25, 'small'], [0.22, 30, 60, 'good'], [0.08, 80, 120, 'big']] }
};
/* 她回來講的路上見聞（依等級挑一則） */
export const VENTURE_TALES: Record<string, Partial<Record<VentureTier, string[]>>> = {
  near: {
    meh: ['半路下了三天雨，布泡了水，只能折價賣。好在我留了一手，還是賺了點茶錢。', '蘇州那邊今年蠶絲豐收，布價跌了一成。我沒硬撐，早早收手，賺頭薄得像紙。', '船家多收了兩成船錢，說是河道淤了。我跟他吵了半天，最後只剩一點點賺頭。……下回補給妳。'],
    small: ['江南的布商見了妳種的東西直說好，換了幾匹細布回來，小賺一筆。', '一路順風順水，船家還請我喝了碗黃酒。不多不少，賺頭剛好。', '市集上遇到老主顧，說黃金樓的貨他信得過，一口價全包了。'],
    good: ['正巧遇上大戶人家嫁女兒，整船的紅綢被搶光。……這趟，我錢金鈴笑著回來。', '湖州的絲價漲了，我趕在漲前收、漲後賣。算盤一撥，漂亮。']
  },
  far: {
    meh: ['沙暴把路埋了，駝隊在綠洲多等了五天，草料錢吃掉大半賺頭。人沒事，還是有賺一點。', '到了才知道胡商的香料今年不缺，只好換回些羊毛。回來算算，只賺了點辛苦錢。', '過關卡時遇上新官上任，多收了一道稅。我沒跟官吵，花錢消災，剩下的賺頭不多。'],
    small: ['胡人的葡萄乾換了一袋又一袋，一路上駝鈴叮噹響。賺得不多，但看到了大漠的落日。', '在玉門關外跟胡商喝了一夜馬奶酒，談下一筆小生意。他們說漢人姑娘做生意真狠。……是誇我。', '路上救了一隊迷路的商人，他們拿琉璃珠謝我，回來一轉手，小賺。'],
    good: ['西域的胡商一見江南絲綢眼睛都直了，用寶石跟我換。這一趟，賺得我扇子都搖不停。', '駝隊趕上了大集，貨一擺出來就被搶空。我還帶了兩匹汗血馬的種回來……開玩笑的，是馬的畫。', '有個胡人王子要娶親，整批絲綢他全要了，連價都沒殺。'],
    big: ['……妳坐下聽。我在龜茲遇到一位波斯大商人，他把整箱的琉璃和香料押給我換絲綢。回到長安一出手，翻了一倍不止。這種好運，十年遇一次。', '沙漠裡挖到一口古商隊留下的箱子，報了官、領了賞，又把順路帶的貨賣了好價錢。我錢金鈴跑商十年，頭一回笑出聲。']
  }
};

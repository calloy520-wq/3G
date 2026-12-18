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
/* 店種收什麼（她 12-18：布莊怎麼都可以賣？→ 照店名分清楚）。
   kinds＝整類都收；items＝另外點名收的單品；not＝那類裡不收的。手工品分兩邊：布料衣物去布莊，其他去珍寶閣。竹子、陶土、松脂、蘆葦、木石草料是做東西的材料，店不收（放出貨箱）。 */
export const CLOTH_GOODS = ['wool', 'cotton', 'silk', 'cloth', 'm_sweater', 'k_hanky', 'k_quilt', 'k_sachet', 'k_sandal'];
export interface ShopTypeDef { name: string; ic: string; kinds: Kind[]; items?: string[]; not?: string[]; desc: string; base: number; }
export const SHOP_TYPES: Record<ShopType, ShopTypeDef> = {
  snack: { name: '小吃攤', ic: '🥟', kinds: ['dish'], desc: '料理', base: 10 },
  tea: { name: '茶鋪', ic: '🍵', kinds: ['drink', 'animal', 'crop'], not: ['wool', 'cotton'], items: ['honey', 'flour', 'mushroom', 'pear', 'berry', 'chestnut', 'truffle', 'stone_ear', 'coconut', 'seaweed', 'salt', 'spring_water', 'flower'], desc: '飲品、作物（棉花除外）、蛋奶肉、蜂蜜、麵粉，和山海採集的吃食（梨子、野莓、栗子、松露、香菇、石耳、椰子、海帶、鹽、山泉、野花）', base: 8 },
  fish: { name: '魚鋪', ic: '🐟', kinds: ['fish'], desc: '魚蝦蟹', base: 9 },
  cloth: { name: '布莊', ic: '🧵', kinds: [], items: CLOTH_GOODS, desc: '布料衣物（羊毛、棉花、蠶絲、布料、毛衣、絲帕、蠶絲被、香包、草鞋）', base: 6 },
  curio: { name: '珍寶閣', ic: '💎', kinds: ['ore', 'bug', 'herb', 'craft', 'relic'], items: ['coral', 'shell', 'starfish', 'turtle_shell', 'dragon_scale', 'ambergris'], not: [...CLOTH_GOODS, 'flour'], desc: '礦石、蟲、草藥、珊瑚貝殼海星、傳說寶物（玄龜甲、青龍鱗、龍涎香）、布料以外的手工品；礦坑古物也能擺（賣得貴，但要等識貨的客人，很慢）', base: 5 }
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
  { k: 't_antique', x: 34, y: 10, stall: 'antique' }   /* 12-18 古董攤：收礦坑挖到的古物，當場付錢 */
];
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
export const LOAN_OPTS = [1000, 5000, 10000, 20000, 50000];

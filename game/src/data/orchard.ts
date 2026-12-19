/* 12-18 她要：新開的果園（種葡萄等水果）、自己釀酒、外國旅商賣酒。
   果園開在農場過河往東南那片樹林（木匠鋪「開墾果園」），附一間酒窖。果樹不用澆水，長大後當季每天多結一顆，最多掛 3 顆，點樹收。 */
export type FruitId = 'cherry' | 'peach' | 'grape' | 'apple' | 'orange' | 'persimmon';
export interface FruitDef { name: string; tree: string; seasons: number[]; sap: number; shop: 'seed' | 'west'; vine?: boolean; }
export const FRUITS: Record<FruitId, FruitDef> = {
  cherry: { name: '櫻桃', tree: '櫻桃樹', seasons: [0], sap: 1200, shop: 'west' },
  peach: { name: '水蜜桃', tree: '桃樹', seasons: [1], sap: 1000, shop: 'seed' },
  grape: { name: '葡萄', tree: '葡萄架', seasons: [1, 2], sap: 1500, shop: 'west', vine: true },
  apple: { name: '蘋果', tree: '蘋果樹', seasons: [2], sap: 1200, shop: 'west' },
  orange: { name: '柑橘', tree: '柑橘樹', seasons: [3], sap: 1200, shop: 'seed' },
  persimmon: { name: '柿子', tree: '柿子樹', seasons: [2], sap: 1200, shop: 'seed' }   /* 12-19 秋天的果樹 */
};
export const FRUIT_IDS = Object.keys(FRUITS) as FruitId[];
export const TREE_DAYS = 10;   /* 種下去 10 天長大 */
export const FRUIT_MAX = 3, FRUIT_MAX2 = 5;    /* 樹上最多掛幾顆；溫室加蓋（greenhouse2）變 5 顆 */

/* 果樹四季都結：當季每天一顆，其他季兩天一顆（她 12-18 嫌只有那季收不方便） */
/* 果園的位置（農場格子）：過橋往東南、河的南邊。開墾前是雜樹林 */
export const ORCHARD = { x0: 23, y0: 29, x1: 57, y1: 40 };
export const inOrchard = (x: number, y: number) => x >= ORCHARD.x0 && x <= ORCHARD.x1 && y >= ORCHARD.y0 && y <= ORCHARD.y1;
/* 酒窖：果園西北角的小屋（點了開酒桶面板，不用進屋） */
export const CELLAR = { x: 23, y: 31, w: 3, h: 3, front: { x: 24, y: 34 } };
/* 溫室（她 12-18：非當季減半 → 蓋溫室恢復正常）：酒窖南邊，木匠鋪蓋了才出現 */
export const GREENHOUSE = { x: 23, y: 36, w: 3, h: 3, front: { x: 24, y: 39 } };
/* 果樹位置：3 排 × 8 棵，每棵中間空 3 格好走路 */
export const TREE_COLS = [28, 32, 36, 40, 44, 48, 52, 56], TREE_ROWS = [32, 35, 38];
export const TREE_SPOTS: [number, number][] = TREE_ROWS.flatMap((y) => TREE_COLS.map((x) => [x, y] as [number, number]));
export const ORCHARD_SIGN = { x: 22, y: 31 };   /* 果園立牌：酒窖西邊、路南邊那格（12-19 酒窖擴建往東長，從 26,31 搬過來） */
export const ORCHARD_PATH_Y = 30;   /* 果園北邊那條路（從橋頭往東） */
/* 12-18 她要多幾座橋好走到果園、酒窖：開墾後河上多兩座（x40-41、x50-51），從往後山那條路（y21-22）一路接到果園的路 */
export const ORCHARD_BRIDGES = [40, 50], BRIDGE_Y0 = 23;

/* 釀酒：酒窖每個酒桶一次放一份材料，幾天後變成酒 */
export interface WineDef { name: string; from: string; n: number; days: number; }
export const WINES: Record<string, WineDef> = {
  wine_red: { name: '紅葡萄酒', from: 'grape', n: 5, days: 6 },
  wine_apple: { name: '蘋果酒', from: 'apple', n: 4, days: 4 },
  wine_cherry: { name: '櫻桃酒', from: 'cherry', n: 4, days: 4 },
  wine_peach: { name: '蜜桃酒', from: 'peach', n: 4, days: 4 },
  wine_orange: { name: '柑橘酒', from: 'orange', n: 4, days: 4 },
  wine_pear: { name: '梨子酒', from: 'pear', n: 4, days: 4 },
  wine_persimmon: { name: '柿子酒', from: 'persimmon', n: 4, days: 4 },
  wine_rice: { name: '米酒', from: 'rice', n: 4, days: 3 },
  wine_mead: { name: '蜂蜜酒', from: 'honey', n: 2, days: 5 }
};
export const KEGS = 6, KEGS2 = 12, KEGS3 = 20;   /* 酒窖 6 桶，擴建 12 桶，再擴建 20 桶（12-19 她：酒窖也要能擴充） */

/* 西域旅商：每 5 天來一次、在廣場待兩天（第 8 天起） */
export const WEST_AT = { x: 34, y: 13 };
export const westDay = (day: number) => day >= 8 && (day % 5 === 3 || day % 5 === 4);
export const WEST_RATE = 1.5;   /* 他收酒：照收購價 ×1.5 */
export const WEST_GOODS: [string, number][] = [
  ['sap_grape', 1500], ['sap_apple', 1200], ['sap_cherry', 1200],
  ['wine_west', 2000], ['pepper', 150], ['cheese', 260]
];
export const WEST_SAY = [
  '好酒！帶回西域，駱駝都要多走兩步。', '這酒香……在長安都喝不到。', '姑娘的手藝，比我們葡萄園的老師傅還好。', '成交！下回還有，我還收。'
];

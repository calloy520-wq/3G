/* 由舊版 Farm.html 原樣搬過來的資料（2026-12-15）。數值照舊，要調再改這裡。 */
export interface FishDef { k: string; seasons: number[]; w: number; diff: number; lv?: number; legend?: boolean; duck?: boolean; at?: Water[]; }
export type Water = 'river' | 'lake' | 'sea';
/* 淡水魚：at＝在哪釣得到（她 12-17 定：農場的河、後山的潭各有各的魚，海邊另一份 SEA_FISH）。潭裡魚種少，錦鯉、龍鬚鯉權重減半，機率才跟以前一樣稀有 */
export const FISH: FishDef[] = [
  { k: 'fish_crucian', seasons: [ 0, 1, 2, 3 ], w: 50, diff: 0.55, at: [ 'river', 'lake' ] },
  { k: 'fish_carp', seasons: [ 0, 1, 2 ], w: 25, diff: 0.9, at: [ 'river', 'lake' ] },
  { k: 'fish_grass', seasons: [ 1 ], w: 25, diff: 0.85, at: [ 'river' ] },
  { k: 'fish_eel', seasons: [ 1, 2, 3 ], w: 9, diff: 1.45, lv: 2, at: [ 'river' ] },
  { k: 'fish_shad', seasons: [ 0, 1 ], w: 5, diff: 1.35, lv: 3, at: [ 'river' ] },
  { k: 'fish_puffer', seasons: [ 1, 2 ], w: 2, diff: 1.6, lv: 6, at: [ 'river' ] },
  { k: 'duck_fat', seasons: [ 0, 1, 2 ], w: 4, diff: 1.25, duck: true, at: [ 'river' ] },
  { k: 'fish_mandarin', seasons: [ 3, 0 ], w: 12, diff: 1.3, at: [ 'lake' ] },
  { k: 'fish_ayu', seasons: [ 0, 1, 2 ], w: 14, diff: 1.15, at: [ 'lake' ] },   /* 12-18 瀑布潭特產 */
  { k: 'fish_gold', seasons: [ 0, 1, 2, 3 ], w: 2.5, diff: 1.8, at: [ 'lake' ] },
  { k: 'fish_koi', seasons: [ 0, 1, 2, 3 ], w: 0.8, diff: 1.9, lv: 8, at: [ 'lake' ] },
  { k: 'fish_dragon', seasons: [ 0, 1, 2, 3 ], w: 0.2, diff: 2.2, lv: 10, legend: true, at: [ 'lake' ] }
];
export const SEA_FISH: FishDef[] = [ { k: 'fish_croaker', seasons: [ 0, 1, 2, 3 ], w: 40, diff: 0.75 }, { k: 'fish_hairtail', seasons: [ 2, 3 ], w: 25, diff: 1 }, { k: 'fish_bream', seasons: [ 0, 1 ], w: 14, diff: 1.3 }, { k: 'squid', seasons: [ 1, 2 ], w: 14, diff: 1.2 }, { k: 'shrimp', seasons: [ 0, 1, 2, 3 ], w: 18, diff: 0.6 }, { k: 'lobster', seasons: [ 0, 1, 2, 3 ], w: 1.2, diff: 2, lv: 5 } ];
export const BUGS_BY_SEASON: Record<number, string[]> = { '0': [ 'bug_butterfly' ], '1': [ 'bug_butterfly', 'bug_dragonfly' ], '2': [ 'bug_cricket', 'bug_dragonfly' ], '3': [] };
export type AnimalKind = 'chicken' | 'cow' | 'sheep' | 'duck' | 'pig' | 'silkworm' | 'bee';
export interface AnimalDef { name: string; price: number; home: 'coop' | 'barn' | 'silk' | 'hive'; product: string; every: number; size: number; still?: string; nofeed?: boolean; seasons?: number[]; }
export const ANIMALS: Record<AnimalKind, AnimalDef> = {
  chicken: { name: '雞', price: 600, home: 'coop', product: 'egg', every: 1, size: 42 },
  cow: { name: '牛', price: 1500, home: 'barn', product: 'milk', every: 1, size: 72 },
  sheep: { name: '羊', price: 1100, home: 'barn', product: 'wool', every: 3, size: 62 },
  duck: { name: '鴨', price: 800, home: 'coop', product: 'duck_egg', every: 1, size: 40 },
  pig: { name: '豬', price: 1200, home: 'barn', product: 'mushroom', every: 1, size: 58 },
  silkworm: { name: '蠶', price: 1200, home: 'silk', product: 'silk', every: 2, size: 40, still: 'silkroom' },
  bee: { name: '蜂箱', price: 1000, home: 'hive', product: 'honey', every: 2, size: 46, still: 'farm', nofeed: true, seasons: [ 0, 1, 2 ] }
};
export const HOME_CAP: Record<string, number> = { coop: 8, barn: 4, silk: 3, hive: 3 };
/* 大穀倉（12-17 她定：牛棚、羊圈、豬圈合成一間，裡面分牛欄、羊欄、豬欄）：
   牛欄本來就有；羊欄、豬欄到木匠鋪蓋（設施代號沿用舊的 fold、sty，舊存檔蓋好的直接算開好）；
   大穀倉升級 barn2、barn3：每一欄 4→6→8 隻 */
export const BARN_KINDS = ['cow', 'sheep', 'pig'] as const;
export const PEN_NAME: Record<string, string> = { cow: '牛欄', sheep: '羊欄', pig: '豬欄' };
export const BARN_CAP = [0, 4, 6, 8];
/* 雞舍升級（12-17 她要）：木匠鋪蓋 coop2、coop3，雞鴨共用 8→12→16 隻，屋裡也跟著變大 */
export const COOP_CAP = [0, 8, 12, 16];
/* 要先到木匠鋪蓋才能養的：羊欄、豬欄、蠶房 */
export const KIND_BUILD: Record<string, string> = { sheep: 'fold', pig: 'sty', silkworm: 'silkroom' };
export const HOME_NAME: Record<string, string> = { coop: '雞舍', barn: '大穀倉', silk: '蠶房', hive: '牧場邊的蜂箱位' };
/* 吃什麼：蠶吃桑葉（12-17 她說蠶吃草料很怪），其他吃草料 */
export const FOOD_OF = (kind: string) => (kind === 'silkworm' ? 'mulberry_leaf' : 'grass');
export const ANIMAL_SELL: Record<string, number> = { chicken: 380, chick: 200, cow: 900, sheep: 650, duck: 450, pig: 700, silkworm: 700, bee: 600 };
export const PRODUCT_EMOJI: Record<string, string> = { egg: '🥚', milk: '🥛', wool: '🧶', duck_egg: '🥚', mushroom: '🍄', silk: '🪡', honey: '🍯' };
export const NEST_MAX = 12, HATCH_SLOTS = 2, HATCH_DAYS = 3, CHICK_DAYS = 5, CAN_MAX = 30;
export type ToolId = 'hoe' | 'can' | 'axe' | 'pick' | 'rod' | 'net';
export const TOOLS: Record<ToolId, { name: string; ic: string }> = {
  hoe: { name: '鋤頭', ic: '⛏' },
  can: { name: '水壺', ic: '💧' },
  axe: { name: '斧頭', ic: '🪓' },
  pick: { name: '十字鎬', ic: '🔨' },
  rod: { name: '釣竿', ic: '🎣' },
  net: { name: '捕蟲網', ic: '🦋' }
};
export const TOOL_TIER = [ '沒有', '基本', '銅', '鐵', '玉' ];
export const TOOL_UP: Record<number, { ore: string; n: number; money: number }> = { '2': { ore: 'ore_copper', n: 5, money: 1000 }, '3': { ore: 'ore_iron', n: 5, money: 3000 }, '4': { ore: 'ore_jade', n: 3, money: 8000 } };
export const AREA_N = [ 1, 1, 3, 6, 9 ];
export type SkillId = 'farm' | 'fish' | 'talk' | 'trade' | 'craft';
export const SKILLS: Record<SkillId, { name: string; ic: string }> = {
  farm: { name: '農耕', ic: '🌾' },
  fish: { name: '釣魚', ic: '🎣' },
  talk: { name: '口才', ic: '💬' },
  trade: { name: '經商', ic: '💰' },
  craft: { name: '巧藝', ic: '🔧' }
};
export const XP_NEED = [ 0, 0, 30, 80, 160, 280, 450, 680, 1000, 1450, 2050 ];
export const SKILL_PERKS: Record<SkillId, Record<number, string>> = {
  farm: { '2': '播種不花體力', '3': '收成有機會豐收（多收一個）', '5': '鋤地只要 1 體力；體力上限 +10', '6': '有機會收到極品（多收兩個）', '8': '澆水不花體力', '10': '神農再世：豐收機率大增；體力上限 +10' },
  fish: { '2': '農場河裡釣得到鰻魚（夏秋冬，280 文）', '3': '春夏河裡釣得到鰣魚（320 文）', '5': '拋竿只要 1 體力', '6': '夏秋河裡釣得到河豚（680 文）', '8': '後山潭裡釣得到錦鯉（1 貫 500 文）', '10': '傳說中的龍鬚鯉（5 貫）在後山潭出沒！' },
  talk: { '2': '殺價成功率提升', '4': '解鎖殺價招式「現代話術」', '5': '聊天好感多 +1', '7': '殺價最多砍到四成', '10': '舌燦蓮花：殺價幾乎必成' },
  trade: { '2': '賣價 +3%', '4': '賣價 +9%', '6': '賣價 +15%', '8': '賣價 +21%', '10': '富甲一方：賣價 +27%' },
  craft: { '2': '巧手：做東西更熟練', '5': '做東西更快更省材料', '10': '天工開物' }
};
export interface GatherDef { name: string; ic: string; tool?: ToolId; toolName?: string; times: number; cost: number; seasons: number[]; give: string; alt?: string; n: [number, number]; img?: string; sc?: number; bonus?: [string, number]; }
export const GATHER: Record<string, GatherDef> = {
  bamboo: { name: '竹叢', ic: '🎋', tool: 'axe', toolName: '斧頭', times: 1, cost: 3, seasons: [ 0, 1, 2, 3 ], give: 'bamboo', n: [ 2, 3 ] },
  clay: { name: '陶土坑', ic: '🟫', tool: 'pick', toolName: '十字鎬', times: 3, cost: 3, seasons: [ 0, 1, 2, 3 ], give: 'clay', n: [ 1, 2 ] },
  hive: { name: '蜂巢', ic: '🐝', tool: 'net', toolName: '捕蟲網', times: 1, cost: 2, seasons: [ 0, 1, 2 ], give: 'honey', n: [ 1, 2 ] },
  mulberry: { name: '桑樹', ic: '🌳', times: 1, cost: 2, seasons: [ 0, 1, 2 ], give: 'mulberry_leaf', n: [ 3, 5 ], bonus: [ 'silk', 0.25 ] },
  berry: { name: '野莓叢', ic: '🫐', times: 1, cost: 1, seasons: [ 1, 2 ], give: 'berry', n: [ 2, 4 ] },
  chestnut: { name: '栗子樹', ic: '🌰', times: 1, cost: 2, seasons: [ 2 ], give: 'chestnut', n: [ 2, 3 ] },
  reed: { name: '蘆葦叢', ic: '🌾', times: 1, cost: 1, seasons: [ 0, 1, 2 ], give: 'reed', n: [ 2, 3 ] },
  pool: { name: '潮池', ic: '🦀', tool: 'net', toolName: '捕蟲網', times: 2, cost: 1, seasons: [ 0, 1, 2, 3 ], give: 'crab', alt: 'shrimp', n: [ 1, 1 ], img: 'b_pool' },
  palm: { name: '椰子樹', ic: '🥥', times: 1, cost: 1, seasons: [ 0, 1, 2 ], give: 'coconut', n: [ 1, 2 ], img: 'b_palm', sc: 1.8 },
  pan: { name: '曬鹽池', ic: '🧂', times: 99, cost: 0, seasons: [ 0, 1, 2, 3 ], give: 'salt', n: [ 0, 0 ], img: 'b_pan' },
  /* 瀑布特產（12-18）：山泉石盆每天接一次山泉水、偶爾在石縫撿到水晶；右岸濕岩夏秋長石耳 */
  spring: { name: '山泉石盆', ic: '💧', times: 1, cost: 1, seasons: [ 0, 1, 2, 3 ], give: 'spring_water', n: [ 2, 3 ], bonus: [ 'crystal', 0.08 ], sc: 1.5 },
  stoneear: { name: '濕岩石耳', ic: '🍄', times: 1, cost: 2, seasons: [ 1, 2 ], give: 'stone_ear', n: [ 1, 2 ], sc: 1.5 },
  wildflower: { name: '野花', ic: '🌼', times: 1, cost: 1, seasons: [ 0, 1 ], give: 'flower', n: [ 1, 2 ] }
};
export const HILL_SPOTS: [string, number, number][] = [ [ 'bamboo', 2, 6 ], [ 'bamboo', 3, 17 ], [ 'bamboo', 7, 22 ], [ 'bamboo', 12, 9 ], [ 'clay', 8, 3 ], [ 'clay', 12, 3 ], [ 'clay', 6, 9 ], [ 'hive', 17, 6 ], [ 'hive', 31, 15 ], [ 'mulberry', 6, 15 ], [ 'mulberry', 11, 19 ], [ 'berry', 13, 6 ], [ 'berry', 17, 10 ], [ 'berry', 18, 21 ], [ 'chestnut', 4, 4 ], [ 'chestnut', 29, 22 ], [ 'reed', 18, 9 ], [ 'reed', 21, 11 ], [ 'reed', 30, 11 ], [ 'wildflower', 7, 10 ], [ 'wildflower', 14, 15 ], [ 'wildflower', 31, 12 ], [ 'spring', 20, 6 ], [ 'stoneear', 32, 6 ] ];
export const BEACH_SPOTS: [string, number, number][] = [ [ 'pan', 12, 8 ], [ 'pan', 15, 8 ], [ 'pan', 18, 8 ], [ 'pool', 26, 15 ], [ 'pool', 31, 14 ], [ 'palm', 6, 7 ], [ 'palm', 23, 7 ], [ 'palm', 33, 9 ] ];
export const BEACH_DECO: { k: string; x: number; y: number; sc: number }[] = [ { k: 'b_rock', x: 9, y: 16, sc: 1.4 }, { k: 'b_rock', x: 21, y: 16, sc: 1.2 }, { k: 'b_rock', x: 29, y: 16, sc: 1.3 } ];
export const HILL_DEB_W: [string, number][] = [ [ 'branch', 30 ], [ 'weed', 18 ], [ 'stone', 27 ], [ 'stump', 10 ], [ 'rock', 15 ] ];
export const ORE_ODDS: Record<string, [string, number][]> = { rock: [ [ 'ore_copper', 34 ], [ 'coal', 25 ], [ 'ore_iron', 22 ], [ 'ore_jade', 2 ] ], stone: [ [ 'ore_copper', 20 ], [ 'coal', 15 ], [ 'ore_iron', 5 ] ] };
export const SMITH_Q: { mat?: string; ore?: string; n: number; ask: string; done: string }[] = [ { mat: 'stone', n: 10, ask: '爐子冷了好幾年，裂了好幾道縫……能幫我找 10 塊石料補爐子嗎？', done: '好石頭！爐子補好了！' }, { mat: 'wood', n: 15, ask: '爐子補好了，可是沒柴燒呀。15 塊木料，拜託啦！', done: '柴火夠了！今晚就生火！' }, { ore: 'ore_copper', n: 3, ask: '最後一步！給我 3 塊銅礦，我試打一把，看看手藝生疏了沒。', done: '' } ];
export interface HouseDef { name: string; w: number; h: number; door: number; wood?: number; stone?: number; money?: number; ore?: string; oreN?: number; desc: string; }
export const HOUSES: Record<number, HouseDef> = {
  '1': { name: '小木屋', w: 3, h: 3, door: 3, desc: '遮風避雨的單間小屋。' },
  '2': { name: '加蓋小屋', w: 4, h: 3, door: 4, wood: 30, stone: 20, money: 800, desc: '右邊加蓋一間、門口多了小門廊，屋內變大，多一個儲物箱。' },
  '3': { name: '雙翼小屋', w: 5, h: 3, door: 4, wood: 60, stone: 50, money: 8000, desc: '左右各加蓋一間，還開了閣樓窗，屋內寬敞很多。體力上限 +10。' },
  '4': { name: '兩層小樓', w: 6, h: 4, door: 5, wood: 100, stone: 80, money: 30000, ore: 'ore_iron', oreN: 5, desc: '中間蓋上二樓、多了小陽台，佔地更大。體力上限再 +10、聲望 +5。' },
  '5': { name: '花園小宅', w: 7, h: 4, door: 5, wood: 160, stone: 120, money: 100000, ore: 'ore_jade', oreN: 3, desc: '加了小圓塔和玻璃花房，桃源鎮最漂亮的房子。體力上限再 +10、聲望 +10、人口 +50。' }
};
export const SPRING_COST: Record<number, { stone: number; wood: number; pick: number; bag?: Record<string, number> }> = { '1': { stone: 15, wood: 10, pick: 1 }, '2': { stone: 30, wood: 40, pick: 1 }, '3': { stone: 80, wood: 80, pick: 2, bag: { clay: 20, bamboo: 20 } } };
export interface DecorDef { name: string; price: number; ic: string; where: string; place: 'in' | 'out' | 'any'; elegance: number; flat?: boolean; }
export const DECOR: Record<string, DecorDef> = {
  bonsai: { name: '松樹盆栽', price: 300, ic: '🪴', where: 'seed', place: 'any', elegance: 2 },
  vase: { name: '青花梅瓶', price: 600, ic: '🏺', where: 'carpenter', place: 'in', elegance: 3 },
  screen: { name: '山水屏風', price: 1200, ic: '🖼', where: 'carpenter', place: 'in', elegance: 5 },
  shelf: { name: '竹簡書架', price: 900, ic: '📚', where: 'carpenter', place: 'in', elegance: 4 },
  guqin: { name: '古琴', price: 2500, ic: '🎵', where: 'carpenter', place: 'in', elegance: 8 },
  lamp: { name: '紙燈籠', price: 400, ic: '🏮', where: 'carpenter', place: 'any', elegance: 2 },
  incense: { name: '青銅香爐', price: 1500, ic: '🔥', where: 'carpenter', place: 'in', elegance: 6 },
  rug: { name: '團花地毯', price: 800, ic: '🟥', where: 'carpenter', place: 'in', elegance: 3, flat: true },
  stonelamp: { name: '石燈籠', price: 700, ic: '🗿', where: 'carpenter', place: 'out', elegance: 3 },
  peach: { name: '桃花樹', price: 1000, ic: '🌸', where: 'seed', place: 'out', elegance: 5 },
  pond: { name: '錦鯉池', price: 3000, ic: '🐟', where: 'carpenter', place: 'out', elegance: 8, flat: true },
  swing: { name: '庭院鞦韆', price: 1800, ic: '🎠', where: 'carpenter', place: 'out', elegance: 6 },
  bench: { name: '石桌石凳', price: 1200, ic: '🪨', where: 'carpenter', place: 'out', elegance: 4 }
};

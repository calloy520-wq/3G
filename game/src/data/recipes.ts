/* 由舊版 Farm.html 原樣搬過來的資料（2026-12-15）。數值照舊，要調再改這裡。 */
export interface Dish { name: string; need: Record<string, number>; sell: number; stam: number; tonic?: number; }
/* 家常菜：家裡灶台隨時能做；成品代號 h_<key> */
export const HOME_DISHES: Record<string, Dish> = {
  /* 只用魚、菜就能做（剛開小吃攤還沒養雞時也有貨賣） */
  greens: { name: '清炒青菜', need: { cabbage: 2 }, sell: 120, stam: 20 },
  bfish: { name: '烤鯽魚', need: { fish_crucian: 1 }, sell: 75, stam: 20 },
  fishrad: { name: '蘿蔔燉鯉魚', need: { fish_carp: 1, radish: 1 }, sell: 230, stam: 45 },
  fegg: { name: '荷包蛋', need: { egg: 1 }, sell: 80, stam: 20 },
  eggrice: { name: '蛋炒飯', need: { egg: 1, rice: 1 }, sell: 190, stam: 40 },
  eggpl: { name: '茄子炒蛋', need: { egg: 1, eggplant: 1 }, sell: 200, stam: 35 },
  drum: { name: '烤雞腿', need: { meat_chicken: 1 }, sell: 230, stam: 40 },
  corncb: { name: '玉米雞丁', need: { meat_chicken: 1, corn: 1 }, sell: 320, stam: 50 },
  congee: { name: '雞肉粥', need: { meat_chicken: 1, rice: 1 }, sell: 330, stam: 55 },
  csoup: { name: '蘿蔔雞湯', need: { meat_chicken: 1, radish: 1 }, sell: 340, stam: 60 },
  mush: { name: '香菇雞湯', need: { meat_chicken: 1, mushroom: 2 }, sell: 420, stam: 70 },
  pearp: { name: '蜂蜜梨膏', need: { pear: 2, honey: 1 }, sell: 330, stam: 45 },
  chick2: { name: '栗子燉雞', need: { meat_chicken: 1, chestnut: 2 }, sell: 380, stam: 65 },
  jam: { name: '野莓果醬', need: { berry: 3, honey: 1 }, sell: 300, stam: 35 },
  htea: { name: '蜂蜜茶', need: { tea: 1, honey: 1 }, sell: 270, stam: 30 },
  roastc: { name: '糖炒栗子', need: { chestnut: 3 }, sell: 180, stam: 25 },
  rduck: { name: '蜜汁烤鴨', need: { meat_duck: 2, honey: 1 }, sell: 520, stam: 75 },
  gduck: { name: '薑母鴨', need: { meat_duck: 1, herb: 2 }, sell: 380, stam: 60 },
  dcong: { name: '鴨肉粥', need: { meat_duck: 1, rice: 1 }, sell: 300, stam: 50 },
  salte: { name: '鹹鴨蛋', need: { duck_egg: 2, salt: 1 }, sell: 290, stam: 30 },
  saltchick: { name: '鹽焗雞', need: { meat_chicken: 1, salt: 2 }, sell: 430, stam: 70 },
  pickle: { name: '醃蘿蔔', need: { radish: 2, salt: 1 }, sell: 260, stam: 25 },
  saltfish: { name: '鹹魚乾', need: { fish_crucian: 2, salt: 1 }, sell: 200, stam: 30 },
  crab: { name: '清蒸螃蟹', need: { crab: 1 }, sell: 260, stam: 45 },
  kelpsoup: { name: '海帶蛋花湯', need: { seaweed: 1, egg: 1 }, sell: 150, stam: 35 },
  cocochick: { name: '椰子雞湯', need: { meat_chicken: 1, coconut: 1 }, sell: 400, stam: 65 },
  cocoshrimp: { name: '椰香蝦', need: { shrimp: 1, coconut: 1 }, sell: 320, stam: 45 },
  cococake: { name: '椰汁糕', need: { coconut: 2, rice: 1 }, sell: 280, stam: 40 },
  hongshao: { name: '紅燒肉', need: { meat_pork: 2, radish: 1 }, sell: 420, stam: 65 },
  dongpo: { name: '東坡肉', need: { meat_pork: 3, tea: 1 }, sell: 620, stam: 85 },
  beefnoodle: { name: '牛肉湯麵', need: { meat_beef: 1, flour: 1, cabbage: 1 }, sell: 470, stam: 70 },
  mutpot: { name: '羊肉爐', need: { meat_mutton: 2, herb: 1, radish: 1 }, sell: 560, stam: 80 },
  truffchick: { name: '松露燉雞', need: { meat_chicken: 1, truffle: 1 }, sell: 1100, stam: 95 },
  bun: { name: '菜包子', need: { flour: 1, cabbage: 1 }, sell: 260, stam: 35 },
  noodle: { name: '雞蛋麵', need: { flour: 1, egg: 1 }, sell: 260, stam: 40 },
  shuangpi: { name: '雙皮奶', need: { milk: 2, egg: 1 }, sell: 380, stam: 45 },
  hcake: { name: '蜂蜜蛋糕', need: { flour: 1, egg: 1, honey: 1 }, sell: 420, stam: 50 },
  dumpling: { name: '豬肉水餃', need: { flour: 1, meat_pork: 1, cabbage: 1 }, sell: 420, stam: 60 },
  xlb: { name: '小籠包', need: { flour: 1, meat_pork: 1 }, sell: 360, stam: 50 },
  lobtonic: { name: '龍蝦養生湯', need: { lobster: 1, herb: 2 }, sell: 2200, stam: 100, tonic: 1 },
  truftonic: { name: '人參雞湯', need: { meat_chicken: 1, ginseng: 1, herb: 1 }, sell: 1200, stam: 100, tonic: 1 },
  coraltonic: { name: '珊瑚養顏膏', need: { coral: 2, honey: 1, herb: 1 }, sell: 1500, stam: 80, tonic: 1 },
  dragontonic: { name: '龍鬚鯉補湯', need: { fish_dragon: 1, herb: 3 }, sell: 6740, stam: 150, tonic: 1 },
  /* 12-16 大整理：讓芋頭、胡瓜、金瓜、海魚這些原本只能賣的材料也能下鍋 */
  tarocake: { name: '芋頭糕', need: { taro: 2, rice: 1 }, sell: 340, stam: 45 },
  cuke: { name: '涼拌胡瓜', need: { cucumber: 2, salt: 1 }, sell: 210, stam: 25 },
  melonpie: { name: '金瓜餅', need: { melon: 1, flour: 1, honey: 1 }, sell: 1200, stam: 70 },
  shrimp: { name: '白灼蝦', need: { shrimp: 2 }, sell: 240, stam: 35 },
  croaknoodle: { name: '黃魚麵', need: { fish_croaker: 1, flour: 1 }, sell: 370, stam: 55 },
  hairtail: { name: '糖醋帶魚', need: { fish_hairtail: 1, berry: 1 }, sell: 260, stam: 45 },
  squid: { name: '烤墨魚', need: { squid: 1, salt: 1 }, sell: 300, stam: 45 },
  breamsoup: { name: '鯛魚海帶湯', need: { fish_bream: 1, seaweed: 1 }, sell: 380, stam: 55 },
  grasscong: { name: '草魚粥', need: { fish_grass: 1, rice: 1 }, sell: 210, stam: 40 },
  /* 12-17 她要的鰻魚料理 */
  eelsalt: { name: '鹽烤鰻魚', need: { fish_eel: 1, salt: 1 }, sell: 420, stam: 55 },
  eelrice: { name: '蜜汁鰻魚飯', need: { fish_eel: 1, rice: 1, honey: 1 }, sell: 680, stam: 85 },
  eelstew: { name: '藥燉鰻魚', need: { fish_eel: 1, herb: 2 }, sell: 560, stam: 80 },
  chilichick: { name: '辣子雞', need: { meat_chicken: 1, chili: 2 }, sell: 400, stam: 60 },
  /* 12-18 後山大瀑布特產料理 */
  springtea: { name: '山泉清茶', need: { tea: 1, spring_water: 2 }, sell: 200, stam: 40 },
  earchick: { name: '石耳燉雞', need: { meat_chicken: 1, stone_ear: 1, spring_water: 1 }, sell: 560, stam: 85 },
  ayusalt: { name: '鹽烤香魚', need: { fish_ayu: 1, salt: 1 }, sell: 380, stam: 50 },
  /* 12-18 魚蟲擴充（她點名要炸溪哥） */
  zaccofry: { name: '酥炸溪哥', need: { fish_zacco: 3, flour: 1, salt: 1 }, sell: 430, stam: 45 },
  crabsteam: { name: '清蒸大閘蟹', need: { fish_hairycrab: 1, salt: 1 }, sell: 820, stam: 60 },
  takoyaki: { name: '章魚燒', need: { octopus: 1, flour: 1, egg: 1 }, sell: 600, stam: 50 },
  /* 12-19 她：海灘加蟶子 */
  razorboil: { name: '川燙蟶子', need: { razor: 2 }, sell: 200, stam: 30 },
  razorchili: { name: '辣炒蟶子', need: { razor: 2, chili: 1 }, sell: 300, stam: 45 },
  razorcong: { name: '蟶子粥', need: { razor: 1, rice: 1 }, sell: 220, stam: 40 },
  /* 12-19 趕海 */
  oysteromelet: { name: '蚵仔煎', need: { oyster: 2, egg: 1, flour: 1 }, sell: 520, stam: 55 },
  laversoup: { name: '紫菜蛋花湯', need: { laver: 1, egg: 1 }, sell: 160, stam: 30 },
  abalonecong: { name: '鮑魚粥', need: { abalone: 1, rice: 1 }, sell: 1300, stam: 90 },
  /* 12-18 果園、酒窖、西域旅商的新菜（她點名紅酒燉牛肉） */
  redbeef: { name: '紅酒燉牛肉', need: { wine_red: 1, meat_beef: 1, radish: 1 }, sell: 1500, stam: 95 },
  mulled: { name: '熱紅酒', need: { wine_red: 1, orange: 1, honey: 1 }, sell: 1140, stam: 50 },
  pepsteak: { name: '黑胡椒牛排', need: { meat_beef: 1, pepper: 1, salt: 1 }, sell: 560, stam: 75 },
  applepie: { name: '蘋果派', need: { apple: 2, flour: 1, egg: 1 }, sell: 500, stam: 55 },
  cherrycake: { name: '櫻桃乳酪蛋糕', need: { cherry: 2, cheese: 1, flour: 1, egg: 1 }, sell: 700, stam: 60 },
  peachsoup: { name: '蜜桃甜湯', need: { peach: 2, honey: 1 }, sell: 390, stam: 40 },
  orangeduck: { name: '橙香烤鴨', need: { meat_duck: 1, orange: 2 }, sell: 620, stam: 75 },
  fruitplate: { name: '鮮果拼盤', need: { grape: 2, apple: 1, peach: 1 }, sell: 420, stam: 45 },
  /* 12-19 秋冬料理（她要加強四季變化） */
  roastsp: { name: '烤番薯', need: { sweetpotato: 1 }, sell: 130, stam: 25 },
  peanutsoup: { name: '花生甜湯', need: { peanut: 2, honey: 1 }, sell: 360, stam: 40 },
  driedpers: { name: '柿餅', need: { persimmon: 2 }, sell: 260, stam: 30 },
  osmcake: { name: '桂花糕', need: { osmanthus: 2, rice: 1, honey: 1 }, sell: 380, stam: 45 },
  chrystea: { name: '菊花茶', need: { chrysanth: 2, tea: 1 }, sell: 200, stam: 30 },
  jasminetea: { name: '茉莉花茶', need: { fl_jasmine: 2, tea: 1 }, sell: 360, stam: 35 },   /* 12-19 溫室種的茉莉 */
  napaball: { name: '白菜獅子頭', need: { napa: 1, meat_pork: 1 }, sell: 300, stam: 50 },
  shootpork: { name: '冬筍炒肉', need: { winter_shoot: 1, meat_pork: 1 }, sell: 320, stam: 50 },
  /* 12-19 夏日海邊小屋：冰品要冰塊（研發製冰法、夏天海邊小屋做），醬油料理要黃豆醬油 */
  honeyice: { name: '蜂蜜剉冰', need: { ice: 1, honey: 1 }, sell: 200, stam: 25 },
  berryice: { name: '野莓剉冰', need: { ice: 1, berry: 2 }, sell: 140, stam: 20 },
  peachice: { name: '蜜桃冰沙', need: { ice: 1, peach: 2 }, sell: 280, stam: 30 },
  icecream: { name: '牛奶冰淇淋', need: { ice: 2, milk: 1, egg: 1 }, sell: 320, stam: 35 },
  douhua: { name: '冰豆花', need: { soybean: 2, ice: 1, honey: 1 }, sell: 380, stam: 40 },
  soymilk: { name: '冰豆漿', need: { soybean: 2, ice: 1 }, sell: 230, stam: 30 },
  okonomi: { name: '大阪燒', need: { flour: 1, cabbage: 1, egg: 1, soy: 1 }, sell: 580, stam: 60 },
  luroufan: { name: '滷肉飯', need: { meat_pork: 1, rice: 1, soy: 1 }, sell: 500, stam: 65 },
  teriyaki: { name: '照燒雞', need: { meat_chicken: 1, soy: 1, honey: 1 }, sell: 620, stam: 70 },
  /* 12-19 她：黃豆要有後續（豆漿豆腐）→ 豆腐在灶台磨，下面這幾道四季都能做 */
  hotsoy: { name: '熱豆漿', need: { soybean: 2 }, sell: 190, stam: 30 },
  friedtofu: { name: '香煎豆腐', need: { tofu: 1, salt: 1 }, sell: 250, stam: 35 },
  tofusoup: { name: '豆腐湯', need: { tofu: 1, cabbage: 1 }, sell: 260, stam: 40 },
  dougan: { name: '滷豆乾', need: { tofu: 1, soy: 1 }, sell: 450, stam: 45 },
  mapo: { name: '麻婆豆腐', need: { tofu: 1, meat_pork: 1, chili: 1 }, sell: 460, stam: 60 }
};
/* 手工：成品代號 k_<key> */
export const HANDCRAFTS: Record<string, { name: string; need: Record<string, number>; sell: number }> = {
  basket: { name: '竹籃', need: { bamboo: 3 }, sell: 120 },
  flute: { name: '竹笛', need: { bamboo: 2, resin: 1 }, sell: 260 },
  fan: { name: '竹骨絲扇', need: { bamboo: 2, silk: 1 }, sell: 520 },
  bowl: { name: '陶碗', need: { clay: 2, coal: 1 }, sell: 150 },
  teapot: { name: '陶茶壺', need: { clay: 3, coal: 1 }, sell: 260 },
  candle: { name: '松脂蠟燭', need: { resin: 2, reed: 1 }, sell: 160 },
  lantern: { name: '竹紙燈籠', need: { bamboo: 2, reed: 2, resin: 1 }, sell: 280 },
  wreath: { name: '野花花環', need: { flower: 3 }, sell: 80 },
  sachet: { name: '香包', need: { flower: 2, cloth: 1 }, sell: 430 },
  hanky: { name: '繡花絲帕', need: { silk: 2 }, sell: 520 },
  sandal: { name: '蘆葦草鞋', need: { reed: 3 }, sell: 70 },
  rouge: { name: '胭脂', need: { flower: 3, honey: 1 }, sell: 360 },
  chime: { name: '貝殼風鈴', need: { shell: 4, reed: 1 }, sell: 260 },
  hairpin: { name: '珊瑚髮簪', need: { coral: 1, silk: 1 }, sell: 900 },
  quilt: { name: '蠶絲被', need: { silk: 2, cotton: 2 }, sell: 980 },
  jade: { name: '玉佩', need: { ore_jade: 1, silk: 1 }, sell: 1000 },
  plumvase: { name: '梅花插瓶', need: { plum: 2, clay: 1 }, sell: 200 },
  bouquet: { name: '四季花束', need: { fl_peony: 1, fl_jasmine: 1, fl_hibiscus: 1, fl_narcissus: 1 }, sell: 600 }   /* 12-19 溫室四季的花各一朵 */
};
/* 合成材料：做出來的是材料本身（麵粉、布料），給別的配方用 */
/* 自己做蜂箱（12-18 她問「不能自己做？」）：做好收進布置，跟商行買的一樣，沒有上限 */
export const HIVE_CRAFT: Record<string, number> = { wood: 5, bamboo: 4, flower: 2 };
export const MAT_CRAFTS: Record<string, { name: string; out: string; need: Record<string, number> }> = {
  flour: { name: '麵粉', out: 'flour', need: { wheat: 2 } },
  cloth_cotton: { name: '萬能布料（棉）', out: 'cloth', need: { cotton: 2 } },
  cloth_wool: { name: '萬能布料（羊毛）', out: 'cloth', need: { wool: 1 } },
  soy: { name: '黃豆醬油', out: 'soy', need: { soybean: 2, salt: 1 } },   /* 12-19：灶台做，大阪燒、滷肉飯、照燒雞用 */
  tofu: { name: '豆腐', out: 'tofu', need: { soybean: 2 } },   /* 12-19：灶台磨，豆腐湯、麻婆豆腐、滷豆乾用 */
  fert_tree: { name: '果樹肥', out: 'fert_tree', need: { grass: 5 } }   /* 施在果樹上，那一季不當季也每天結 */
};
/* 穿越者筆記：現代料理（跟懂行的人學）；成品代號 m_<key> */
export interface Modern { name: string; kind: string; sell: number; out: number; need: Record<string, number>; by: string; aff: number; cost: number; say: string; }
export const RECIPES: Record<string, Modern> = {
  popcorn: { name: '爆米花', kind: 'dish', sell: 260, out: 1, need: { corn: 2 }, by: 'ranch', aff: 0, cost: 500, say: '這、這玉米怎麼會開花？！' },
  pickle: { name: '韓式泡菜', kind: 'dish', sell: 280, out: 2, need: { cabbage: 3, chili: 1 }, by: 'tavern', aff: 10, cost: 1000, say: '酸酸辣辣的，配飯一絕！' },
  milktea: { name: '珍珠奶茶', kind: 'drink', sell: 380, out: 2, need: { milk: 1, tea: 1 }, by: 'xiaotao', aff: 15, cost: 2000, say: '姑娘這是什麼神仙飲品！' },
  eggtart: { name: '葡式蛋塔', kind: 'dish', sell: 260, out: 3, need: { egg: 2, milk: 1 }, by: 'mayor', aff: 10, cost: 2000, say: '外酥內嫩，入口即化……' },
  hotpot: { name: '麻辣火鍋', kind: 'dish', sell: 900, out: 1, need: { chili: 2, meat_pork: 1, cabbage: 1 }, by: 'smith', aff: 20, cost: 3000, say: '大家圍著一鍋吃？好熱鬧！' },
  soap: { name: '香皂', kind: 'craft', sell: 300, out: 3, need: { flower: 2, salt: 1 }, by: 'doctor', aff: 20, cost: 3000, say: '洗完手香香的，貴婦人都搶著要。' },
  sweater: { name: '毛衣', kind: 'craft', sell: 900, out: 1, need: { wool: 2 }, by: 'casino', aff: 25, cost: 4000, say: '用兩根針就能織？太神奇了！' },
  sushi: { name: '壽司拼盤', kind: 'dish', sell: 1200, out: 2, need: { rice: 2, fish_mandarin: 1 }, by: 'black', aff: 35, cost: 6000, say: '生魚配米飯？……咦，好吃！' }
};
export interface Tech { name: string; by: string; aff: number; cost: number; mat?: Record<string, number>; desc: string; }
export const TECHS: Record<string, Tech> = {
  salt: { name: '曬鹽法', by: 'cuiwei', aff: 10, cost: 1500, desc: '海邊沙灘挖出三口曬鹽池：倒海水曬一天就收鹽（下雨天曬不乾）' },
  ice: { name: '製冰法', by: 'doctor', aff: 10, cost: 2000, desc: '用硝石製冰：家裡灶台（四季）或夏天海邊小屋都能做，一次 30 塊、一天 5 次；冰塊做剉冰、冰淇淋、冰豆花，夏天拿到小屋賣給玩水的人' },
  compost: { name: '堆肥法', by: 'seed', aff: 20, cost: 3000, desc: '澆過水的作物有三成機會一晚長兩天' },
  abacus: { name: '複式記帳', by: 'casino', aff: 30, cost: 6000, desc: '所有店鋪收入 +10%、賣價 +5%' },
  waterwheel: { name: '水車', by: 'carpenter', aff: 40, cost: 8000, mat: { wood: 15, stone: 20 }, desc: '每天早上整片田都澆濕，種不種都一樣' },
  greenhouse: { name: '暖房育苗法', by: 'seed', aff: 30, cost: 8000, mat: { wood: 10, bamboo: 10 }, desc: '田邊搭起竹架暖棚：所有作物四季都能種，不用等季節' },
  ad: { name: '招牌與傳單', by: 'tavern', aff: 40, cost: 10000, desc: '所有店鋪客人 +25%' }
};
export const RESEARCH_SCENE: Record<string, { who: string; t: string }[]> = {
  salt: [ { who: 'cuiwei', t: '鹽都是架大鍋煮海水煮出來的，燒掉半座山的柴才得一小罐。妳說不用火？' }, { who: 'narr', t: '妳在沙灘上挖了三口淺池，倒進海水，就這樣放著給太陽曬。隔天池底結了一層白花花的。' }, { who: 'cuiwei', t: '（沾了一點放進嘴裡，愣住）……是鹽。一根柴都沒燒。' }, { who: 'crowd', t: '曬一天就有？那鹽商還賣那麼貴！姑娘，這池子怎麼挖的？' } ],
  ice: [ { who: 'doctor', t: '硝石是藥，清熱的。妳說把它倒進水裡，旁邊的水就會結冰？大暑天的，哪來的冰。' }, { who: 'narr', t: '妳在大桶裡化開一包硝石，把裝了井水的小陶罐埋進去。過了一陣子，罐子外頭結了一層白霜。' }, { who: 'doctor', t: '（摸了一下罐子，手縮回來）……冰的。這是夏天。' }, { who: 'crowd', t: '冰！夏天的冰！姑娘，海邊那麼多人玩水，妳在那裡賣冰，一定排長龍！' } ],
  compost: [ { who: 'seed', t: '爛菜葉和雞糞堆在一起？姑娘，這會把苗燒死的。' }, { who: 'narr', t: '妳把堆了半個月的黑土鋪進田裡。隔天一早，那一畦的苗高出旁邊半個頭。' }, { who: 'seed', t: '（蹲在田邊看了很久）……我從小賣種子，沒見過一晚長這麼多的。' }, { who: 'seed', t: '這個堆法教教我好不好？我泡最好的茶等妳。' } ],
  abacus: [ { who: 'casino', t: '記帳誰不會？進多少寫多少。一筆帳寫兩遍，姑娘是嫌墨太多？' }, { who: 'me', t: '上個月的帳借我看一晚。' }, { who: 'narr', t: '第二天妳把帳本還回去，中間夾了一張紙條。' }, { who: 'casino', t: '（臉色變了）……少了三貫，是後廚採買那一筆。我查了半個月沒查出來。' }, { who: 'casino', t: '這個記法我要學。學費妳開。' } ],
  waterwheel: [ { who: 'carpenter', t: '讓水自己爬上岸？（敲了敲妳畫的圖）我做了這麼多年木工，水明明只會往低處流啊。' }, { who: 'narr', t: '輪子架進河裡。水流推著它轉，竹筒一個接一個把水倒進水渠，流進妳的田。' }, { who: 'carpenter', t: '……它真的自己在轉。' }, { who: 'crowd', t: '以後不用挑水了？姑娘，我家那塊地也能裝一個嗎？' }, { who: 'carpenter', t: '（已經拿出尺在量輪子）排隊。我先。' } ],
  greenhouse: [ { who: 'seed', t: '冬天種茄子？姑娘，地都凍硬了，種子下去只會睡死呀。' }, { who: 'narr', t: '妳用竹子搭架、蒙上浸過桐油的紙，棚子底下還鋪了一層發熱的堆肥。半個月後，蘇青禾蹲在棚子裡，看著雪地中間那一排綠油油的苗。' }, { who: 'seed', t: '……長出來了呢。外面在下雪，裡面像春天一樣。妳到底是從哪裡學來這些的呀？' } ],
  ad: [ { who: 'tavern', t: '好酒不怕巷子深。在紙上畫幾個字到處發，誰會理？' }, { who: 'narr', t: '妳把傳單貼滿了十字路口，又掛上一塊新招牌。' }, { who: 'crowd', t: '就是這個！紙上畫的那個！（一群人擠在招牌前面）' }, { who: 'tavern', t: '（捏著一張傳單站在人群後面）……姑娘，幫我的酒館也畫一張。價錢好說。' } ],
  popcorn: [ { who: 'ranch', t: '乾玉米粒丟進鍋裡乾炒？那是餵雞的，會炒焦啦。' }, { who: 'narr', t: '鍋蓋底下劈啪亂響。妳掀開蓋子，滿鍋白花花的。' }, { who: 'ranch', t: '開、開花了？！（抓了一把塞進嘴裡）……再給我一把。' } ],
  pickle: [ { who: 'tavern', t: '白菜抹了辣椒再放到發酸？酸掉的菜我向來是倒掉的。' }, { who: 'narr', t: '妳夾了一筷子放在她的飯上。' }, { who: 'tavern', t: '（吃完一碗，又添了一碗）……這罈賣我。下酒正好。' } ],
  milktea: [ { who: 'courtesan', t: '茶裡倒牛奶？還放黑黑的圓子……姑娘，這個真的能喝嗎？' }, { who: 'narr', t: '他閉著眼喝了一小口。然後一口氣喝到見底。' }, { who: 'courtesan', t: '圓、圓子會彈牙！可以再給我一杯嗎？我想帶回閣裡。' } ],
  eggtart: [ { who: 'mayor', t: '蛋和牛奶拿去烤？聽起來像沒蒸好的蛋羹。' }, { who: 'narr', t: '出爐的時候，香味飄出了院子。' }, { who: 'mayor', t: '（咬了一口，停住）……還有幾個？府裡的人一人一個，我自己要兩個。' } ],
  hotpot: [ { who: 'smith', t: '生的菜、生的魚端上桌，叫客人自己煮？那還要廚子做什麼！' }, { who: 'narr', t: '紅湯滾了起來。她涮了一片魚，辣得直吸氣，筷子卻沒停。' }, { who: 'smith', t: '（滿頭大汗）痛快！比打一天鐵還痛快。下次我帶酒來。' } ],
  soap: [ { who: 'doctor', t: '用這一小塊洗手，比皂角乾淨？我不信。' }, { who: 'narr', t: '她洗了一遍，把手湊到鼻子前聞了聞，又洗了一遍。' }, { who: 'doctor', t: '……醫館每個月要二十塊。摸過病人的手，洗這個我才放心。' } ],
  sweater: [ { who: 'casino', t: '兩根竹針、一團羊毛？織布是要織機的。我賭妳織不出來。' }, { who: 'narr', t: '三天後，妳把毛衣套在她身上。' }, { who: 'casino', t: '（摸著袖子）暖的……好，算我輸。這件我穿走，再訂兩件。' } ],
  sushi: [ { who: 'black', t: '……生魚，放在冷飯上。這種東西妳敢賣？' }, { who: 'narr', t: '他盯著那一塊看了很久，放進嘴裡。' }, { who: 'black', t: '（沉默了一會兒）……每天留一盤給我。價錢妳說。' } ]
};
export const TECH_PROPS: Record<string, { map: string; x: number; y: number; w: number; sc: number; dy: number; k: string; ic: string; say: string }> = {
  waterwheel: { map: 'farm', x: 10, y: 26, w: 2, sc: 2.6, dy: 0.8, k: 'r_waterwheel', ic: '🎡', say: '🎡 水車轉個不停，每天早上把整片田澆濕' },
  compost: { map: 'farm', x: 20, y: 10, w: 1, sc: 1.25, dy: 0, k: 'r_compost', ic: '🍂', say: '🍂 堆肥堆冒著熱氣。澆過水的作物有時一晚長兩天' },
  abacus: { map: 'farm', x: 12, y: 7, w: 1, sc: 1.15, dy: 0, k: 'r_abacus', ic: '🧮', say: '🧮 帳桌上擺著算盤和兩本帳，賣東西、開店都多賺一點' },
  ad: { map: 'village', x: 30, y: 16, w: 1, sc: 1.5, dy: 0, k: 'r_ad', ic: '📣', say: '📣 妳立的招牌。路過的人都會停下來看，店裡客人變多了' }
};
export const HAGGLE_MOVES = [ { k: 'plead', name: '誠懇求情', base: 0.55, gain: 0.08, say: '老闆～我剛來鎮上，手頭真的很緊……' }, { k: 'friend', name: '搬出交情', base: 0.25, gain: 0.12, aff: true, say: '我們都這麼熟了，算便宜點嘛？' }, { k: 'praise', name: '誇她的店', base: 0.6, gain: 0.07, say: '整條街就妳家的東西最好！' }, { k: 'walk', name: '假裝要走', base: 0.38, gain: 0.14, say: '那……我去別家看看好了。' }, { k: 'modern', name: '現代話術', base: 0.32, gain: 0.18, lv: 4, say: '老闆，薄利多銷，回頭客才是王道啊！' } ];
export const HAGGLE_OK: string[] = [ '……好吧好吧，算妳會說話。', '唉，誰叫我心軟呢。', '妳這張嘴喔……行，再便宜一點。', '哈哈，有意思，就依妳。' ];
export const HAGGLE_NO: string[] = [ '這價錢我可虧大了！', '不行不行，小本生意。', '妳當我傻呀？', '……再說我可要漲價了。' ];

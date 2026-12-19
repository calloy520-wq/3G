/* 由舊版 Farm.html 原樣搬過來的資料（2026-12-15）。數值照舊，要調再改這裡。 */
/* 12-18 魚蟲擴充：wx＝只在這種天氣、rain＝雨天權重倍數、hours＝幾點到幾點（6～26，過午夜算 24 以上）。
   boss＝傳說神獸（青龍、鯨王、玄龜）：不進一般抽籤，條件全對時每次上鉤有 bite 機率是牠；每年最多一次，自動釣拉不上來；拉上來給 drop */
export interface FishDef { k: string; seasons: number[]; w: number; diff: number; lv?: number; legend?: boolean; duck?: boolean; at?: Water[]; rod?: number; wx?: Weather; rain?: number; hours?: [number, number]; boss?: { name: string; drop: string; rod: number; need?: string; bite: number; omen: string; got: string; rumor: string }; }
export type Water = 'river' | 'lake' | 'sea' | 'cave';
import type { Weather } from '../core/calendar';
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
  { k: 'fish_dragon', seasons: [ 0, 1, 2, 3 ], w: 0.2, diff: 2.2, lv: 10, legend: true, at: [ 'lake' ] },
  /* 12-18 新增（她選「照清單全做」）：越值錢條件越多、權重越小 */
  { k: 'fish_loach', seasons: [ 0, 1, 2 ], w: 30, diff: 0.6, at: [ 'river' ] },
  { k: 'fish_catfish', seasons: [ 0, 1, 2, 3 ], w: 6, diff: 1.1, rain: 3, at: [ 'river' ] },
  { k: 'fish_turtle', seasons: [ 1 ], w: 2.5, diff: 1.5, lv: 4, at: [ 'river' ] },
  { k: 'fish_hairycrab', seasons: [ 2 ], w: 2.5, diff: 1.55, lv: 5, at: [ 'river' ] },
  { k: 'fish_sturgeon', seasons: [ 3 ], w: 1.2, diff: 1.85, lv: 7, at: [ 'river' ] },
  { k: 'fish_zacco', seasons: [ 0, 1, 2 ], w: 28, diff: 0.65, at: [ 'lake' ] },
  { k: 'fish_icefish', seasons: [ 3 ], w: 3, diff: 1.7, lv: 5, wx: 'snow', at: [ 'lake' ] },
  /* 12-19 冬天後山潭結冰：冰釣才有的魚 */
  { k: 'fish_bighead', seasons: [ 3 ], w: 22, diff: 0.8, at: [ 'lake' ] },
  { k: 'fish_icewhite', seasons: [ 3 ], w: 9, diff: 1.3, lv: 3, at: [ 'lake' ] },
  { k: 'fish_salamander', seasons: [ 1, 2 ], w: 2, diff: 1.75, lv: 6, hours: [ 19, 26 ], at: [ 'lake' ] },
  /* 礦坑第 5 層地下暗河（她 12-18：暗河要加，也要有稀有的）。rod＝要幾級竿 */
  { k: 'fish_blind', seasons: [ 0, 1, 2, 3 ], w: 30, diff: 1.1, at: [ 'cave' ] },
  { k: 'fish_whitecrab', seasons: [ 0, 1, 2, 3 ], w: 10, diff: 1.4, lv: 4, at: [ 'cave' ] },
  { k: 'fish_glow', seasons: [ 0, 1, 2, 3 ], w: 3.5, diff: 1.75, lv: 6, at: [ 'cave' ] },
  { k: 'fish_ancient', seasons: [ 0, 1, 2, 3 ], w: 0.6, diff: 2.1, lv: 8, rod: 3, at: [ 'cave' ] },
  /* 12-18 第二波（她：更多魚蟲） */
  { k: 'fish_silver', seasons: [ 1, 2 ], w: 22, diff: 0.6, at: [ 'river' ] },
  { k: 'fish_ricefield', seasons: [ 1 ], w: 5, diff: 1.2, rain: 3, at: [ 'river' ] },
  { k: 'fish_black', seasons: [ 2 ], w: 4, diff: 1.35, lv: 3, at: [ 'river' ] },
  { k: 'fish_whitebait', seasons: [ 0, 3 ], w: 22, diff: 0.65, at: [ 'lake' ] },
  { k: 'fish_jelly', seasons: [ 1 ], w: 3, diff: 1.5, lv: 4, wx: 'sun', at: [ 'lake' ] },
  { k: 'fish_lenok', seasons: [ 3 ], w: 2.5, diff: 1.7, lv: 6, hours: [ 6, 10 ], at: [ 'lake' ] },
  /* 12-19 第三波（她：「更多蟲~動物~魚」）：補春天、冬天 */
  { k: 'fish_bitterling', seasons: [ 0 ], w: 18, diff: 0.6, at: [ 'river' ] },
  { k: 'fish_snakehead', seasons: [ 2, 3 ], w: 6, diff: 1.3, lv: 2, at: [ 'river' ] },
  { k: 'fish_burbot', seasons: [ 3 ], w: 5, diff: 1.45, lv: 4, at: [ 'river' ] },
  { k: 'fish_rivershrimp', seasons: [ 0, 1, 2 ], w: 16, diff: 0.55, at: [ 'lake' ] },
  /* 12-18 她：「每季給不同的」→ 春天也有水裡的傳說（春：金鯉王＋梁祝雙蝶、夏：青龍＋金蟬、秋：玄龜＋促織大將軍、冬：鯨王＋冰魄鳳蝶） */
  { k: 'leg_carp', seasons: [ 0 ], w: 0, diff: 2.3, lv: 8, wx: 'sun', hours: [ 6, 10 ], at: [ 'river' ], boss: { name: '龍門金鯉王', drop: 'golden_scale', rod: 3, bite: 0.06, rumor: '老人家說，春天放晴的清晨（6～10 點），農場的河裡會有一尾金光閃閃的大鯉魚逆流而上，說是要去跳龍門。釣技要 8 級、竿子至少是鐵的才拉得住。', omen: '🐟 一大早，農場的河面上金光一閃，好像有什麼大東西逆流游過……', got: '🐟 一尾比人還長的金鯉衝出水面——牠在空中翻了個身，金鱗灑了妳一身，又一頭鑽回河裡往上游去了，只留下一片龍門金鱗。' } },
  { k: 'leg_turtle', seasons: [ 2 ], w: 0, diff: 2.3, lv: 9, wx: 'rain', at: [ 'river' ], boss: { name: '千年玄龜', drop: 'turtle_shell', rod: 3, bite: 0.05, rumor: '聽村裡的老人說，秋天下雨的日子，河裡有隻活了上千年的玄龜會浮上來透氣。釣技要有九成火候（9 級），竿子至少得是鐵的，不然牠一扯就斷。', omen: '🐢 下雨了。農場的河面上，好像有塊大石頭在慢慢移動……', got: '🐢 千年玄龜慢吞吞爬上岸，看了妳好久好久，留下一片玄龜甲，又慢慢游走了。' } },
  { k: 'leg_dragon', seasons: [ 1 ], w: 0, diff: 2.5, lv: 10, wx: 'rain', hours: [ 19, 26 ], at: [ 'lake' ], boss: { name: '潭底青龍', drop: 'dragon_scale', rod: 4, need: 'fish_dragon', bite: 0.06, rumor: '傳聞夏天下大雨的夜裡（晚上 7 點後），瀑布潭底會傳出龍吟。只有釣技登峰造極（10 級）、握著玉竿、而且先從潭裡釣起過龍鬚鯉的人，才可能把牠引上來。', omen: '🐉 後山傳來悶雷般的龍吟……今晚的瀑布潭，好像不太平靜。', got: '🐉 潭水炸開——一條青龍竄出水面！牠甩了妳一身水，長嘯一聲飛回雲裡，只留下一片閃著青光的龍鱗。' } }
];
export const SEA_FISH: FishDef[] = [ { k: 'fish_croaker', seasons: [ 0, 1, 2, 3 ], w: 40, diff: 0.75 }, { k: 'fish_hairtail', seasons: [ 2, 3 ], w: 25, diff: 1 }, { k: 'fish_bream', seasons: [ 0, 1 ], w: 14, diff: 1.3 }, { k: 'squid', seasons: [ 1, 2 ], w: 14, diff: 1.2 }, { k: 'shrimp', seasons: [ 0, 1, 2, 3 ], w: 18, diff: 0.6 }, { k: 'lobster', seasons: [ 0, 1, 2, 3 ], w: 1.2, diff: 2, lv: 5 },
  { k: 'fish_mackerel', seasons: [ 0, 2 ], w: 30, diff: 0.7 },
  { k: 'fish_seabass', seasons: [ 2, 3 ], w: 10, diff: 1.2 },
  { k: 'octopus', seasons: [ 1 ], w: 7, diff: 1.35, lv: 3 },
  { k: 'fish_ray', seasons: [ 1, 2 ], w: 2.5, diff: 1.6, lv: 5 },
  { k: 'fish_tuna', seasons: [ 3 ], w: 1.2, diff: 1.9, lv: 7 },
  { k: 'fish_shark', seasons: [ 1 ], w: 0.6, diff: 2.1, lv: 8 },
  { k: 'fish_flying', seasons: [ 1 ], w: 20, diff: 0.8, hours: [ 6, 18 ] },
  { k: 'fish_flounder', seasons: [ 3 ], w: 12, diff: 1.15 },
  { k: 'fish_grouper', seasons: [ 1, 2 ], w: 4, diff: 1.45, lv: 4 },
  { k: 'urchin', seasons: [ 0, 3 ], w: 5, diff: 1.25, lv: 3 },
  { k: 'fish_marlin', seasons: [ 2 ], w: 0.6, diff: 2.15, lv: 8, wx: 'sun' },
  /* 12-19 第三波：補春天、冬天的海 */
  { k: 'fish_anchovy', seasons: [ 0, 3 ], w: 28, diff: 0.6 },
  { k: 'fish_cuttle', seasons: [ 0 ], w: 10, diff: 1.2 },
  { k: 'fish_saury', seasons: [ 2 ], w: 26, diff: 0.7 },
  { k: 'fish_mullet', seasons: [ 3 ], w: 14, diff: 1.1 },
  { k: 'seacucumber', seasons: [ 3, 0 ], w: 5, diff: 1.3, lv: 3 },
  { k: 'fish_oarfish', seasons: [ 0 ], w: 0.8, diff: 2.0, lv: 7, hours: [ 6, 10 ] },
  { k: 'leg_whale', seasons: [ 3 ], w: 0, diff: 2.6, lv: 10, wx: 'sun', hours: [ 6, 9 ], boss: { name: '東海鯨王', drop: 'ambergris', rod: 4, bite: 0.06, rumor: '漁夫們都在傳：冬天放晴的清晨（6～9 點），東海鯨王會游到近海換氣。據說要釣技 10 級、玉竿才撐得住……就算撐住了，也會被拖著跑。', omen: '🐋 一大早，海面上遠遠噴起一道好高的水柱！', got: '🐋 竿子一沉——妳整個人被拖著跑了半個海灘！海面翻起一座小山，是鯨王！牠甩甩尾巴潛回深海，浪頭上漂來一塊龍涎香。' } } ];
/* 蟲（12-18 擴充）：at＝在哪個地圖出現、hours＝幾點到幾點、wx＝天氣、w＝權重、odds＝一網抓到的機率（越稀有越會逃）、net＝捕蟲網要幾級。
   legend＝傳說（每年一次，抓到給 drop）、glow＝晚上會發光 */
export type BugAt = 'farm' | 'hill' | 'beach';
export interface BugDef { k: string; seasons: number[]; at: BugAt[]; hours: [number, number]; wx?: Weather; w: number; odds: number; net?: number; legend?: { name: string; drop: string; got: string; omen: string; rumor: string }; glow?: boolean; }
const DAY: [number, number] = [ 6, 18 ], NIGHT: [number, number] = [ 19, 26 ];
export const BUGS: BugDef[] = [
  { k: 'bug_butterfly', seasons: [ 0, 1 ], at: [ 'farm', 'hill' ], hours: DAY, w: 10, odds: 0.85 },
  { k: 'bug_dragonfly', seasons: [ 1, 2 ], at: [ 'farm', 'hill' ], hours: DAY, w: 10, odds: 0.85 },
  { k: 'bug_cricket', seasons: [ 2 ], at: [ 'farm', 'hill' ], hours: DAY, w: 10, odds: 0.85 },
  { k: 'bug_firefly', seasons: [ 1 ], at: [ 'farm', 'hill' ], hours: NIGHT, w: 10, odds: 0.85, glow: true },
  { k: 'bug_ladybug', seasons: [ 0, 1 ], at: [ 'farm' ], hours: DAY, w: 9, odds: 0.85 },
  { k: 'bug_grasshopper', seasons: [ 1, 2 ], at: [ 'farm', 'hill' ], hours: DAY, w: 9, odds: 0.85 },
  { k: 'bug_snail', seasons: [ 0, 1, 2 ], at: [ 'farm', 'hill' ], hours: DAY, wx: 'rain', w: 12, odds: 0.9 },
  { k: 'bug_redfly', seasons: [ 2 ], at: [ 'farm' ], hours: [ 16, 19 ], w: 8, odds: 0.8 },
  { k: 'bug_cicada', seasons: [ 1 ], at: [ 'hill' ], hours: DAY, w: 8, odds: 0.8 },
  { k: 'bug_swallowtail', seasons: [ 0, 1 ], at: [ 'hill' ], hours: DAY, wx: 'sun', w: 5, odds: 0.75 },
  { k: 'bug_mantis', seasons: [ 1, 2 ], at: [ 'hill' ], hours: DAY, w: 5, odds: 0.75 },
  { k: 'bug_katydid', seasons: [ 2 ], at: [ 'hill' ], hours: NIGHT, w: 7, odds: 0.8 },
  { k: 'bug_beetle', seasons: [ 1 ], at: [ 'hill' ], hours: NIGHT, w: 2.5, odds: 0.7, net: 2 },
  { k: 'bug_stag', seasons: [ 1 ], at: [ 'hill' ], hours: NIGHT, w: 1.2, odds: 0.55, net: 2 },
  { k: 'bug_moth', seasons: [ 1 ], at: [ 'hill' ], hours: NIGHT, w: 1, odds: 0.5, net: 3 },
  { k: 'bug_leafwing', seasons: [ 3 ], at: [ 'hill' ], hours: DAY, wx: 'sun', w: 3, odds: 0.7 },
  { k: 'bug_icesilk', seasons: [ 3 ], at: [ 'hill' ], hours: DAY, wx: 'snow', w: 0.8, odds: 0.45, net: 3, glow: true },
  { k: 'bug_hermit', seasons: [ 0, 1, 2, 3 ], at: [ 'beach' ], hours: DAY, w: 8, odds: 0.8 },
  { k: 'bug_fiddler', seasons: [ 1, 2 ], at: [ 'beach' ], hours: DAY, w: 6, odds: 0.75 },
  { k: 'bug_seafirefly', seasons: [ 1, 2 ], at: [ 'beach' ], hours: NIGHT, w: 2.5, odds: 0.65, glow: true },
  /* 12-18 第二波 */
  { k: 'bug_cabbagewhite', seasons: [ 0, 2 ], at: [ 'farm' ], hours: DAY, w: 9, odds: 0.85 },
  { k: 'bug_damsel', seasons: [ 0, 1 ], at: [ 'farm' ], hours: DAY, w: 6, odds: 0.8 },
  { k: 'bug_strider', seasons: [ 1 ], at: [ 'farm' ], hours: DAY, w: 5, odds: 0.8 },
  { k: 'bug_chafer', seasons: [ 1 ], at: [ 'farm', 'hill' ], hours: DAY, w: 6, odds: 0.85 },
  { k: 'bug_longhorn', seasons: [ 1 ], at: [ 'hill' ], hours: DAY, w: 5, odds: 0.75 },
  { k: 'bug_stick', seasons: [ 1, 2 ], at: [ 'hill' ], hours: DAY, w: 2.5, odds: 0.7, net: 2 },
  { k: 'bug_jewel', seasons: [ 1 ], at: [ 'hill' ], hours: [ 10, 14 ], wx: 'sun', w: 1, odds: 0.5, net: 3 },
  { k: 'bug_snowmoth', seasons: [ 3 ], at: [ 'hill' ], hours: NIGHT, w: 4, odds: 0.75, glow: true },
  { k: 'bug_ghostcrab', seasons: [ 0, 1, 2 ], at: [ 'beach' ], hours: NIGHT, w: 5, odds: 0.7 },
  { k: 'bug_horseshoe', seasons: [ 1 ], at: [ 'beach' ], hours: NIGHT, w: 1, odds: 0.5, net: 3 },
  /* 12-19 第三波（她：「更多蟲」）：春天、冬天原本太少 */
  { k: 'bug_bumblebee', seasons: [ 0, 1 ], at: [ 'farm', 'hill' ], hours: DAY, w: 9, odds: 0.85 },
  { k: 'bug_inchworm', seasons: [ 0 ], at: [ 'hill' ], hours: DAY, w: 7, odds: 0.85 },
  { k: 'bug_tigerbeetle', seasons: [ 0, 1 ], at: [ 'hill' ], hours: DAY, wx: 'sun', w: 2.5, odds: 0.65, net: 2 },
  { k: 'bug_mayfly', seasons: [ 0 ], at: [ 'farm' ], hours: [ 16, 19 ], w: 6, odds: 0.8 },
  { k: 'bug_shieldbug', seasons: [ 2 ], at: [ 'farm' ], hours: DAY, w: 9, odds: 0.85 },
  { k: 'bug_bellcricket', seasons: [ 2 ], at: [ 'farm', 'hill' ], hours: NIGHT, w: 6, odds: 0.8 },
  { k: 'bug_bagworm', seasons: [ 2, 3 ], at: [ 'hill' ], hours: DAY, w: 6, odds: 0.9 },
  { k: 'bug_winterlady', seasons: [ 3 ], at: [ 'farm', 'hill' ], hours: DAY, w: 9, odds: 0.85 },
  { k: 'bug_springtail', seasons: [ 3 ], at: [ 'hill' ], hours: DAY, wx: 'snow', w: 5, odds: 0.75 },
  { k: 'bug_snowfly', seasons: [ 3 ], at: [ 'hill' ], hours: DAY, w: 2, odds: 0.6, net: 2 },
  { k: 'bug_sandhopper', seasons: [ 3, 0 ], at: [ 'beach' ], hours: DAY, w: 7, odds: 0.8 },
  { k: 'bug_seaangel', seasons: [ 3 ], at: [ 'beach' ], hours: NIGHT, w: 1, odds: 0.5, net: 3, glow: true },
  { k: 'bug_goldcicada', seasons: [ 1 ], at: [ 'hill' ], hours: [ 11, 14 ], wx: 'sun', w: 0.15, odds: 0.3, net: 4, glow: true, legend: { name: '金蟬', drop: 'cicada_shell', got: '✨ 網子罩住了金光——金蟬脫殼！牠溜了，網裡只剩一副金燦燦的蟬殼。', rumor: '聽說夏天大晴天的正午（11～14 點），後山樹上有一隻金光閃閃的蟬，叫聲特別清亮。網子要升到玉網才罩得住，而且牠很會溜。', omen: '✨ 今天好熱。後山的蟬叫聲裡，好像混著一聲特別清亮的……' } },
  { k: 'bug_general', seasons: [ 2 ], at: [ 'hill' ], hours: [ 19, 26 ], wx: 'sun', w: 0.15, odds: 0.3, net: 3, glow: true, legend: { name: '促織大將軍', drop: 'cricket_cage', got: '🦗 網子一罩——一隻披著金甲的大蟋蟀！牠振翅叫了三聲，聲音像在擂鼓，然後蹦進妳帶的竹籠裡不走了……原來竹籠早就變成一只金籠。', rumor: '鬥蟲的老行家說，秋天晴朗的晚上（7 點以後），後山草叢裡有一隻「促織大將軍」，叫聲像打鼓。網子要鐵網以上，而且牠跳得飛快。', omen: '🦗 秋夜要晴了。有人說昨晚後山的蟲叫聲裡，有一聲特別響，像在擂鼓……' } },
  { k: 'bug_frost', seasons: [ 3 ], at: [ 'hill' ], hours: [ 8, 16 ], wx: 'snow', w: 0.15, odds: 0.3, net: 4, glow: true, legend: { name: '冰魄鳳蝶', drop: 'frost_wings', got: '❄ 網子罩住一團冰藍色的光——是冰魄鳳蝶！牠停在妳指尖一下，翅膀上的霜花亮了亮，就化成雪片飛走了，網裡留下一對透明的冰魄蝶翼。', rumor: '傳說冬天下雪的白天（8～4 點），後山的雪地上會有一隻翅膀像冰晶的鳳蝶。要玉網才罩得住，雪一停牠就不見了。', omen: '❄ 下雪了。後山的雪地裡，好像有一點藍光在飄……' } },
  { k: 'bug_lovers', seasons: [ 0 ], at: [ 'hill' ], hours: [ 16, 19 ], wx: 'sun', w: 0.15, odds: 0.3, net: 3, glow: true, legend: { name: '梁祝雙蝶', drop: 'lover_wings', got: '🦋 一網罩住了那一對彩蝶！牠們繞著妳飛了三圈才肯走，網裡落下兩片相疊的蝶翼。', rumor: '說書人講過：春天晴朗的傍晚（4～7 點），後山野花叢會有一對形影不離的彩蝶。要鐵網以上才罩得住，一不小心就飛走了。', omen: '🦋 春天的傍晚。聽說有人在後山野花叢看到一對形影不離的彩蝶……' } }
];
/* 一般、白天、不用升級網子的蟲：委託、行腳商、同伴「去抓蟲」用（螢火蟲另外加） */
export const BUGS_BY_SEASON: Record<number, string[]> = Object.fromEntries([ 0, 1, 2, 3 ].map((s) => [ s, BUGS.filter((b) => b.seasons.includes(s) && b.hours === DAY && !b.wx && !b.net && !b.legend && b.w >= 8 && b.at.includes('farm')).map((b) => b.k) ]));
export type AnimalKind = 'chicken' | 'cow' | 'sheep' | 'duck' | 'pig' | 'silkworm' | 'bee' | 'goose' | 'rabbit' | 'pigeon';
export interface AnimalDef { name: string; price: number; home: 'coop' | 'barn' | 'silk' | 'hive'; product: string; every: number; size: number; still?: string; nofeed?: boolean; seasons?: number[]; }
export const ANIMALS: Record<AnimalKind, AnimalDef> = {
  chicken: { name: '雞', price: 600, home: 'coop', product: 'egg', every: 1, size: 42 },
/* 12-19 她：布莊一直缺貨、布料太少 → 羊 3→2 天、蠶 2→1 天出一次（棉花也改夏秋都能種，見 crops.ts） */
  cow: { name: '牛', price: 1500, home: 'barn', product: 'milk', every: 1, size: 72 },
  sheep: { name: '羊', price: 1100, home: 'barn', product: 'wool', every: 2, size: 62 },
  duck: { name: '鴨', price: 800, home: 'coop', product: 'duck_egg', every: 1, size: 40 },
  pig: { name: '豬', price: 1200, home: 'barn', product: 'mushroom', every: 1, size: 58 },
  silkworm: { name: '蠶', price: 1200, home: 'silk', product: 'silk', every: 1, size: 40, still: 'silkroom' },
  bee: { name: '蜂箱', price: 1000, home: 'hive', product: 'honey', every: 2, size: 46, still: 'farm', nofeed: true, seasons: [ 0, 1, 2 ] },
  /* 12-19 她：「更多動物」→ 鵝、兔、鴿都住雞舍（跟雞鴨共用格數），吃草料 */
  goose: { name: '鵝', price: 900, home: 'coop', product: 'goose_egg', every: 2, size: 50 },
  rabbit: { name: '兔', price: 1000, home: 'coop', product: 'rabbit_fur', every: 2, size: 38 },
  pigeon: { name: '鴿', price: 500, home: 'coop', product: 'pigeon_egg', every: 1, size: 34 }
};
export const HOME_CAP: Record<string, number> = { coop: 8, barn: 4, silk: 3, hive: Infinity };
/* 大穀倉（12-17 她定：牛棚、羊圈、豬圈合成一間，裡面分牛欄、羊欄、豬欄）：
   牛欄本來就有；羊欄、豬欄到木匠鋪蓋（設施代號沿用舊的 fold、sty，舊存檔蓋好的直接算開好）；
   大穀倉升級 barn2、barn3：每一欄 4→6→8 隻 */
export const BARN_KINDS = ['cow', 'sheep', 'pig'] as const;
export const PEN_NAME: Record<string, string> = { cow: '牛欄', sheep: '羊欄', pig: '豬欄' };
export const BARN_CAP = [0, 4, 6, 8];
/* 雞舍升級（12-17 她要）：木匠鋪蓋 coop2、coop3，雞鴨鵝兔鴿各自算（12-19 起每種 10→16→24 隻），屋裡也跟著變大 */
export const COOP_CAP = [0, 10, 16, 24];   /* 12-19 加了鵝兔鴿：從雞鴨共用 8／12／16 改成每種各自這麼多 */
/* 蠶房升級（12-19 她：「蠶太少了，要可以增加」）：木匠鋪蓋 silkroom2、silkroom3，3→6→10 箱 */
export const SILK_CAP = [0, 3, 6, 10];
/* 要先到木匠鋪蓋才能養的：羊欄、豬欄、蠶房 */
export const KIND_BUILD: Record<string, string> = { sheep: 'fold', pig: 'sty', silkworm: 'silkroom' };
export const HOME_NAME: Record<string, string> = { coop: '雞舍', barn: '大穀倉', silk: '蠶房', hive: '農場（自己擺）' };
/* 吃什麼：蠶吃桑葉（12-17 她說蠶吃草料很怪），其他吃草料 */
export const FOOD_OF = (kind: string) => (kind === 'silkworm' ? 'mulberry_leaf' : 'grass');
export const ANIMAL_SELL: Record<string, number> = { chicken: 380, chick: 200, cow: 900, sheep: 650, duck: 450, pig: 700, silkworm: 700, bee: 600, goose: 500, rabbit: 550, pigeon: 300 };
export const PRODUCT_EMOJI: Record<string, string> = { egg: '🥚', milk: '🥛', wool: '🧶', duck_egg: '🥚', mushroom: '🍄', silk: '🪡', honey: '🍯', goose_egg: '🥚', rabbit_fur: '🐇', pigeon_egg: '🥚' };
/* 雞舍 1～3 級的窩數；孵蛋一窩 2 顆（12-19 她：4 個窩只能放 2 顆）→ 一次 6／8／10 顆 */
export const COOP_NESTS = [0, 3, 4, 5], EGGS_PER_NEST = 2;
export const NEST_MAX = 12, HATCH_DAYS = 3, CHICK_DAYS = 5, CAN_MAX = 30;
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
  farm: { '2': '播種不花體力', '3': '收成有機會豐收（多收一個）', '4': '熟手：每株作物固定多收 1 個', '5': '鋤地只要 1 體力；體力上限 +10', '6': '有機會收到極品（多收兩個）', '8': '澆水不花體力；每株作物固定多收 2 個', '9': '果樹不當季也每天結果', '10': '神農再世：豐收機率大增；體力上限 +10' },
  fish: { '2': '農場河裡釣得到鰻魚（夏秋冬，280 文）', '3': '春夏河裡釣得到鰣魚（320 文）', '5': '拋竿只要 1 體力', '6': '夏秋河裡釣得到河豚（680 文）', '8': '後山潭裡釣得到錦鯉（1 貫 500 文）', '10': '傳說中的龍鬚鯉（5 貫）在後山潭出沒！' },
  talk: { '2': '殺價成功率提升', '4': '解鎖殺價招式「現代話術」', '5': '聊天好感多 +1', '7': '殺價最多砍到四成', '10': '舌燦蓮花：殺價幾乎必成' },
  trade: { '2': '賣價 +3%', '4': '賣價 +9%', '6': '賣價 +15%', '8': '賣價 +21%', '10': '富甲一方：賣價 +27%' },
  craft: { '2': '巧手：做東西更熟練', '5': '做東西更快更省材料', '10': '天工開物' }
};
export interface GatherDef { name: string; ic: string; tool?: ToolId; toolName?: string; times: number; cost: number; seasons: number[]; give: string; alt?: string; n: [number, number]; img?: string; sc?: number; bonus?: [string, number]; by?: Record<number, { give: string; n: [number, number] }>; plus?: { s: number; give: string; n: [number, number] }; }
export const GATHER: Record<string, GatherDef> = {
  bamboo: { name: '竹叢', ic: '🎋', tool: 'axe', toolName: '斧頭', times: 1, cost: 3, seasons: [ 0, 1, 2, 3 ], give: 'bamboo', n: [ 2, 3 ], plus: { s: 3, give: 'winter_shoot', n: [ 1, 2 ] } },   /* 冬天順手挖到冬筍 */
  clay: { name: '陶土坑', ic: '🟫', tool: 'pick', toolName: '十字鎬', times: 3, cost: 3, seasons: [ 0, 1, 2, 3 ], give: 'clay', n: [ 1, 2 ] },
  hive: { name: '蜂巢', ic: '🐝', tool: 'net', toolName: '捕蟲網', times: 1, cost: 2, seasons: [ 0, 1, 2 ], give: 'honey', n: [ 1, 2 ] },
  mulberry: { name: '桑樹', ic: '🌳', times: 1, cost: 2, seasons: [ 0, 1, 2 ], give: 'mulberry_leaf', n: [ 3, 5 ], bonus: [ 'silk', 0.25 ] },
  berry: { name: '野莓叢', ic: '🫐', times: 1, cost: 1, seasons: [ 1, 2 ], give: 'berry', n: [ 2, 4 ] },
  chestnut: { name: '栗子樹', ic: '🌰', times: 1, cost: 2, seasons: [ 2 ], give: 'chestnut', n: [ 2, 3 ] },
  reed: { name: '蘆葦叢', ic: '🌾', times: 1, cost: 1, seasons: [ 0, 1, 2 ], give: 'reed', n: [ 2, 3 ] },
  pool: { name: '潮池', ic: '🦀', tool: 'net', toolName: '捕蟲網', times: 2, cost: 1, seasons: [ 0, 1, 2, 3 ], give: 'crab', alt: 'shrimp', n: [ 1, 1 ], img: 'b_pool' },
  palm: { name: '椰子樹', ic: '🥥', times: 1, cost: 1, seasons: [ 0, 1, 2 ], give: 'coconut', n: [ 1, 2 ], img: 'b_palm', sc: 1.8 },
  pan: { name: '曬鹽池', ic: '🧂', times: 99, cost: 0, seasons: [ 0, 1, 2, 3 ], give: 'salt', n: [ 0, 0 ], img: 'b_pan' },
  /* 瀑布特產（12-18）：山泉石盆每天接一次山泉水（12-19 她嫌太少：2～3 → 8～12）、偶爾在石縫撿到水晶；右岸濕岩夏秋長石耳（12-19 她嫌太少：1～2 → 4～6） */
  spring: { name: '山泉石盆', ic: '💧', times: 1, cost: 1, seasons: [ 0, 1, 2, 3 ], give: 'spring_water', n: [ 8, 12 ], bonus: [ 'crystal', 0.08 ], sc: 1.5 },
  stoneear: { name: '濕岩石耳', ic: '🍄', times: 1, cost: 2, seasons: [ 1, 2 ], give: 'stone_ear', n: [ 4, 6 ], sc: 1.5 },
  wildflower: { name: '野花', ic: '🌼', times: 1, cost: 1, seasons: [ 0, 1, 2 ], give: 'flower', n: [ 1, 2 ], by: { 2: { give: 'chrysanth', n: [ 1, 2 ] } } },   /* 12-19 秋天開野菊 */
  /* 12-19 四季變化：秋天桂花樹、冬天梅樹（後山新點，放在隨機樹之後，舊地圖的樹不會移動） */
  osmanthus: { name: '桂花樹', ic: '🌼', times: 1, cost: 1, seasons: [ 2 ], give: 'osmanthus', n: [ 2, 3 ], sc: 2 },
  plum: { name: '梅樹', ic: '🌺', times: 1, cost: 1, seasons: [ 3 ], give: 'plum', n: [ 1, 2 ], sc: 2 },
  /* 12-19 她：海邊要有趕海人的採法（九孔、鮑魚）→ 水邊礁石，退潮時（早上 6～10、傍晚 16～20 點）翻，每塊每天 2 次，抽到什麼看 REEF_POOL */
  reef: { name: '礁石', ic: '🪨', times: 2, cost: 2, seasons: [ 0, 1, 2, 3 ], give: 'jiukong', n: [ 1, 1 ], img: 'b_rock', sc: 1.5 }
};
/* 12-19 後山新採集點（她要加強四季變化）：隨機樹之後才放，原本的樹不會跑位 */
export const HILL_LATE_SPOTS: [string, number, number][] = [ [ 'osmanthus', 24, 18 ], [ 'osmanthus', 27, 14 ], [ 'plum', 9, 17 ], [ 'plum', 20, 21 ] ];
export const HILL_SPOTS: [string, number, number][] = [ [ 'bamboo', 2, 6 ], [ 'bamboo', 3, 17 ], [ 'bamboo', 7, 22 ], [ 'bamboo', 12, 9 ], [ 'clay', 8, 3 ], [ 'clay', 12, 3 ], [ 'clay', 6, 9 ], [ 'hive', 17, 6 ], [ 'hive', 31, 15 ], [ 'mulberry', 6, 15 ], [ 'mulberry', 11, 19 ], [ 'berry', 13, 6 ], [ 'berry', 17, 10 ], [ 'berry', 18, 21 ], [ 'chestnut', 4, 4 ], [ 'chestnut', 29, 22 ], [ 'reed', 18, 9 ], [ 'reed', 21, 11 ], [ 'reed', 30, 11 ], [ 'wildflower', 7, 10 ], [ 'wildflower', 14, 15 ], [ 'wildflower', 31, 12 ], [ 'spring', 20, 6 ], [ 'stoneear', 32, 6 ] ];
export const BEACH_SPOTS: [string, number, number][] = [ [ 'pan', 12, 8 ], [ 'pan', 15, 8 ], [ 'pan', 18, 8 ], [ 'pool', 26, 15 ], [ 'pool', 31, 14 ], [ 'palm', 6, 7 ], [ 'palm', 23, 7 ], [ 'palm', 33, 9 ] ];
/* 12-19 趕海：沙灘最下排水邊的礁石（原本三塊擺設石頭改成能翻的礁石，再多一塊；擺設本來就不存檔） */
export const BEACH_REEFS: [string, number, number][] = [ [ 'reef', 9, 16 ], [ 'reef', 21, 16 ], [ 'reef', 29, 16 ], [ 'reef', 4, 16 ] ];
export const LOW_TIDE: [number, number][] = [ [ 6, 10 ], [ 16, 20 ] ];
/* 翻礁石抽到什麼（w＝權重、s＝哪幾季有）；牡蠣有 3% 順便開出珍珠 */
export const REEF_POOL: { k: string; w: number; s: number[] }[] = [
  { k: 'jiukong', w: 40, s: [ 0, 1, 2, 3 ] }, { k: 'oyster', w: 35, s: [ 2, 3, 0 ] }, { k: 'conch', w: 30, s: [ 0, 1, 2 ] },
  { k: 'laver', w: 30, s: [ 3, 0 ] }, { k: 'urchin', w: 8, s: [ 0, 3 ] }, { k: 'abalone', w: 5, s: [ 0, 1, 2, 3 ] }
];
export const PEARL_ODDS = 0.03;
export const BEACH_DECO: { k: string; x: number; y: number; sc: number }[] = [];
export const HILL_DEB_W: [string, number][] = [ [ 'branch', 30 ], [ 'weed', 18 ], [ 'stone', 27 ], [ 'stump', 10 ], [ 'rock', 15 ] ];
export const ORE_ODDS: Record<string, [string, number][]> = { rock: [ [ 'ore_copper', 34 ], [ 'coal', 25 ], [ 'ore_iron', 22 ], [ 'ore_jade', 2 ] ], stone: [ [ 'ore_copper', 20 ], [ 'coal', 15 ], [ 'ore_iron', 5 ] ] };
export const SMITH_Q: { mat?: string; ore?: string; n: number; ask: string; done: string }[] = [ { mat: 'stone', n: 10, ask: '爐子冷了好幾年，裂了好幾道縫……能幫我找 10 塊石料補爐子嗎？', done: '好石頭！爐子補好了！' }, { mat: 'wood', n: 8, ask: '爐子補好了，可是沒柴燒呀。8 塊木料，拜託啦！', done: '柴火夠了！今晚就生火！' }, { ore: 'ore_copper', n: 3, ask: '最後一步！給我 3 塊銅礦，我試打一把，看看手藝生疏了沒。', done: '' } ];
export interface HouseDef { name: string; w: number; h: number; door: number; wood?: number; stone?: number; money?: number; ore?: string; oreN?: number; desc: string; }
export const HOUSES: Record<number, HouseDef> = {
  '1': { name: '小木屋', w: 3, h: 3, door: 3, desc: '遮風避雨的單間小屋。' },
  '2': { name: '加蓋小屋', w: 4, h: 3, door: 4, wood: 15, stone: 20, money: 800, desc: '右邊加蓋一間、門口多了小門廊，屋內變大，多開一扇窗。' },
  '3': { name: '雙翼小屋', w: 5, h: 3, door: 4, wood: 30, stone: 50, money: 8000, desc: '左右各加蓋一間，還開了閣樓窗，屋內寬敞很多。體力上限 +10。' },
  '4': { name: '兩層小樓', w: 6, h: 4, door: 5, wood: 50, stone: 80, money: 30000, ore: 'ore_iron', oreN: 5, desc: '中間蓋上二樓、多了小陽台，佔地更大。體力上限再 +10、聲望 +5。' },
  '5': { name: '花園小宅', w: 7, h: 4, door: 5, wood: 80, stone: 120, money: 100000, ore: 'ore_jade', oreN: 3, desc: '加了小圓塔和玻璃花房，桃源鎮最漂亮的房子。體力上限再 +10、聲望 +10、人口 +50。' }
};
export const SPRING_COST: Record<number, { stone: number; wood: number; pick: number; bag?: Record<string, number> }> = { '1': { stone: 15, wood: 5, pick: 1 }, '2': { stone: 30, wood: 20, pick: 1 }, '3': { stone: 80, wood: 40, pick: 2, bag: { clay: 20, bamboo: 20 } } };
export interface DecorDef { name: string; price: number; ic: string; where: string; place: 'in' | 'out' | 'any'; elegance: number; flat?: boolean; sc?: number; }  /* sc：畫在地圖上的寬（格），沒寫＝平的 1.05、立的 1.3 */
export const DECOR: Record<string, DecorDef> = {
  bonsai: { name: '松樹盆栽', price: 300, ic: '🪴', where: 'seed', place: 'any', elegance: 2, sc: 1.1 },
  vase: { name: '青花梅瓶', price: 600, ic: '🏺', where: 'carpenter', place: 'in', elegance: 3, sc: 1.0 },
  screen: { name: '山水屏風', price: 1200, ic: '🖼', where: 'carpenter', place: 'in', elegance: 5, sc: 1.5 },
  shelf: { name: '竹簡書架', price: 900, ic: '📚', where: 'carpenter', place: 'in', elegance: 4, sc: 1.25 },
  guqin: { name: '古琴', price: 2500, ic: '🎵', where: 'carpenter', place: 'in', elegance: 8, sc: 1.4 },
  lamp: { name: '紙燈籠', price: 400, ic: '🏮', where: 'carpenter', place: 'any', elegance: 2, sc: 0.75 },
  incense: { name: '青銅香爐', price: 1500, ic: '🏺', where: 'carpenter', place: 'in', elegance: 6, sc: 1.05 },
  rug: { name: '團花地毯', price: 800, ic: '🧶', where: 'carpenter', place: 'in', elegance: 3, flat: true, sc: 1.3 },
  stonelamp: { name: '石燈籠', price: 700, ic: '🏮', where: 'carpenter', place: 'out', elegance: 3, sc: 1.1 },
  peach: { name: '桃花樹', price: 1000, ic: '🌸', where: 'seed', place: 'out', elegance: 5 },
  pond: { name: '錦鯉池', price: 3000, ic: '🐟', where: 'carpenter', place: 'out', elegance: 8, flat: true, sc: 1.3 },
  swing: { name: '庭院鞦韆', price: 1800, ic: '🪵', where: 'carpenter', place: 'out', elegance: 6, sc: 1.4 },
  bench: { name: '石桌石凳', price: 1200, ic: '🍵', where: 'carpenter', place: 'out', elegance: 4, sc: 1.35 },
  /* 蜂箱（12-18 她要變擺設、自己擺、沒有上限）：在牧歌商行買蜜蜂，擺在農場哪裡都行，擺好才會釀蜜；不在店裡的擺設清單賣 */
  beehive: { name: '蜂箱', price: 0, ic: '🐝', where: '', place: 'out', elegance: 0 },
  /* 12-19 四季標本全部集齊的獎品（不在店裡賣） */
  specframe: { name: '四季標本框', price: 0, ic: '🍁', where: '', place: 'in', elegance: 6 }
};

/* 12-19 四季標本（圖鑑新類）：後山地上每天冒出 3 樣這季的標本，走過去撿。w＝權重；snow＝下雪天才有 */
export const SPECIMENS: Record<number, { k: string; w: number; snow?: boolean }[]> = {
  0: [ { k: 'spec_peach', w: 10 }, { k: 'spec_dandelion', w: 10 }, { k: 'spec_clover', w: 2 } ],
  1: [ { k: 'spec_cicada', w: 10 }, { k: 'spec_lotus', w: 8 }, { k: 'spec_flame', w: 6 } ],
  2: [ { k: 'spec_maple', w: 10 }, { k: 'spec_ginkgo', w: 10 }, { k: 'spec_pinecone', w: 8 } ],
  3: [ { k: 'spec_frost', w: 10 }, { k: 'spec_icicle', w: 8 }, { k: 'spec_snow', w: 4, snow: true } ]
};
export const SPEC_PER_DAY = 3, SPEC_SEASON_PRIZE = 2000;

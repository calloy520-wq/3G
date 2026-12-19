import { rng } from '../core/rng';
import { SITE_KEEP } from '../core/spend';
import { withBldAt, type Building, type Home, type MapData, type Warp } from './types';

/* 桃源鎮 58×30：東西大街＋南北大街交叉，十字路口是節慶廣場；北排、南排是店家，南邊有小河。
   格子代號：g 草地、p 石板路、q 廣場、o 屋後（不能走）、r 白牆、Q 店家、w 河、b 橋、t 樹、y 柳樹、n 告示牌、L 水井、E 出口 */
export const VW = 58, VH = 30, AX = 28;
export const PLAZA_SIGN = { x: AX + 2, y: 12 };
export const PLAZA = { x0: 22, x1: 35, y0: 9, y1: 15 };

const SHOPS: Omit<Building, 'img' | 'front'>[] = [
  { id: 'seed', x: 1, y: 8, w: 5, h: 4, label: '青禾種子鋪' },
  { id: 'ranch', x: 9, y: 8, w: 5, h: 4, label: '牧歌商行' },
  { id: 'mayor', x: 25, y: 1, w: 7, h: 5, label: '鎮長府' },
  { id: 'smith', x: 36, y: 8, w: 4, h: 4, label: '鐵匠鋪' },
  { id: 'carpenter', x: 43, y: 8, w: 5, h: 4, label: '公輸木匠鋪' },
  { id: 'tavern', x: 1, y: 17, w: 6, h: 4, label: '醉月酒館' },
  { id: 'doctor', x: 10, y: 17, w: 4, h: 4, label: '白芷醫館' },
  { id: 'casino', x: 16, y: 17, w: 6, h: 4, label: '金骰坊' },
  { id: 'courtesan', x: 43, y: 16, w: 9, h: 5, label: '香凝閣' },
  { id: 'black', x: 52, y: 18, w: 5, h: 3, label: '黑街' },
  { id: 'gold', x: 33, y: 6, w: 3, h: 3, label: '黃金樓' },   /* 12-19 錢金鈴的店（錢莊櫃台）；第五章查封、重新開張後兩人住這裡 */
  /* 待售的鋪面：買下來開自己的店 */
  { id: 'lotA', x: 17, y: 8, w: 4, h: 4, label: '西街小鋪' },
  { id: 'lotB', x: 22, y: 6, w: 3, h: 3, label: '廣場攤位' },
  { id: 'lotC', x: 51, y: 8, w: 4, h: 4, label: '東街鋪面' },
  { id: 'lotD', x: 36, y: 17, w: 4, h: 4, label: '南街大鋪' }
];
export const isLot = (id: string) => id.startsWith('lot');
const HOMES: [number, number, number, number, number][] = [
  [6, 8, 3, 4, 0], [14, 8, 3, 4, 1], [40, 8, 3, 4, 2], [48, 8, 3, 4, 0], [55, 8, 2, 4, 1],
  [1, 2, 4, 4, 1], [5, 2, 3, 4, 0], [8, 2, 4, 4, 2], [12, 2, 3, 4, 3], [15, 2, 4, 4, 0], [19, 2, 4, 4, 2],
  [33, 2, 4, 4, 0], [37, 2, 3, 4, 1], [40, 2, 4, 4, 2], [44, 2, 3, 4, 0], [47, 2, 4, 4, 3], [51, 2, 3, 4, 2], [54, 2, 3, 4, 1],
  [7, 17, 3, 4, 3], [14, 17, 2, 4, 0], [40, 17, 3, 4, 3],
  [23, 18, 3, 3, 0], [32, 18, 3, 3, 1],
  [3, 25, 4, 3, 2], [15, 25, 3, 3, 0], [37, 25, 3, 3, 3], [50, 25, 4, 3, 0]
];

/* 街燈、長椅、花圃、木桶、花車、噴水池：避開角色站位（core/people.ts）、建設空地（SITE_KEEP）和店門口 */
const DECO_SC: Record<string, number> = { v_lamp: 0.85, v_bench: 1.3, v_flowerbed: 1.25, v_barrels: 1.15, v_cart: 1.5, v_fountain: 1.5 };
export const TOWN_DECO: [string, number, number][] = [
  ['v_barrels', 7, 22], ['v_lamp', 16, 22], ['v_bench', 17, 22], ['v_lamp', 22, 22], ['v_flowerbed', 24, 22], ['v_cart', 31, 22],
  ['v_bench', 35, 22], ['v_lamp', 36, 22], ['v_flowerbed', 40, 22], ['v_lamp', 41, 22], ['v_bench', 49, 22], ['v_lamp', 53, 22],
  ['v_fountain', 22, 17], ['v_bench', 35, 17], ['v_lamp', 27, 17], ['v_lamp', 30, 17], ['v_flowerbed', 27, 19], ['v_flowerbed', 30, 19],
  ['v_flowerbed', 25, 8], ['v_flowerbed', 32, 8],
  ['v_bench', 8, 26], ['v_barrels', 12, 26], ['v_barrels', 13, 25], ['v_lamp', 27, 26], ['v_lamp', 30, 26], ['v_bench', 48, 25], ['v_flowerbed', 49, 26]
];
/* 三座橋：兩邊是木橋；中間那座捐了「石拱橋」才換成石橋 */
export const WOOD_BRIDGES = [10, AX, 46];

export function buildVillage(): MapData {
  const W = VW, H = VH, t: string[] = new Array(W * H).fill('g');
  const signs: Record<number, string> = {}, warps: Record<number, Warp> = {};
  const set = (x: number, y: number, v: string) => { t[y * W + x] = v; };
  const box = (x0: number, y0: number, x1: number, y1: number, v: string) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
  const P = PLAZA;
  box(1, 1, W - 2, 7, 'o');
  box(1, 14, 21, 16, 'o'); box(36, 14, W - 2, 16, 'o');
  for (let x = 1; x <= W - 2; x++) if (x < P.x0 || x > P.x1) set(x, 14, 'r');
  box(1, 12, W - 2, 13, 'p');
  box(AX, 1, AX + 1, H - 1, 'p');
  box(P.x0, 6, P.x1, 8, 'g'); box(AX, 6, AX + 1, 8, 'p');
  box(P.x0, P.y0, P.x1, P.y1, 'q');
  box(P.x0, 16, P.x1, 20, 'g'); box(AX, 16, AX + 1, 20, 'p');
  box(1, 21, W - 2, 21, 'p');
  box(1, 23, W - 2, 24, 'w');
  for (const [a, b] of [[AX, AX + 1], [10, 11], [46, 47]]) box(a, 23, b, 24, 'b');
  box(AX, 25, AX + 1, H - 2, 'p');
  for (let x = 0; x < W; x++) { set(x, 0, 't'); set(x, H - 1, 't'); }
  for (let y = 0; y < H; y++) { set(0, y, 't'); set(W - 1, y, 't'); }
  set(AX, H - 1, 'E'); set(AX + 1, H - 1, 'E');
  warps[(H - 1) * W + AX] = { to: 'farm', x: 14, y: 1, name: '自家農場' };
  warps[(H - 1) * W + AX + 1] = { to: 'farm', x: 15, y: 1, name: '自家農場' };
  set(W - 1, 12, 'E'); set(W - 1, 13, 'E');
  warps[12 * W + W - 1] = warps[13 * W + W - 1] = { to: 'beach', x: 1, y: 11, name: '海邊' };
  const homes: Home[] = HOMES.map(([x, y, w, h, v]) => { box(x, y, x + w - 1, y + h - 1, 'o'); return { x, y, w, h, img: v === 3 ? 'props/town_gate.webp' : 'props/town_house' + (v + 1) + '.webp' }; });
  /* 12-19 她：「看起來是拱門但不能穿過」→ 走得到的拱門房子中間開一條通道。南街兩棟順便打通到大街（矮籬開口），南岸那棟直接穿過 */
  for (const [x, y, w, h, v] of HOMES) if (v === 3 && y >= 17) box(x + (w >> 1), y === 17 ? 14 : y, x + (w >> 1), y + h - 1, 'p');
  const buildings: Building[] = SHOPS.map((b) => {
    box(b.x, b.y, b.x + b.w - 1, b.y + b.h - 1, 'Q');
    return { ...b, img: isLot(b.id) ? 'bld/lot_empty.webp' : 'bld/' + b.id + '.webp', front: { x: b.x + Math.floor(b.w / 2), y: b.y + b.h } };
  });
  set(P.x1, 15, 'L');
  set(P.x0, 15, 'n'); signs[15 * W + P.x0] = '桃源鎮：北街有種子鋪、牧歌商行、鐵匠鋪、木匠鋪，正北是鎮長府（每天有委託）；南街有醉月酒館、白芷醫館、金骰坊、香凝閣，最東邊是黑街。掛「待售」的鋪面買下來就能開店。廣場白天有攤子。';
  set(W - 2, 11, 'n'); signs[11 * W + W - 2] = '往東：海邊';
  for (const x of [3, 9, 15, 20, 38, 42, 49, 55]) set(x, 15, x % 3 ? 'y' : 't');
  for (const x of [3, 8, 14, 19, 33, 38, 43, 51, 55]) set(x, 22, 'y');
  /* 路標（一直顯示）：鎮口過橋、南街路口、廣場、往海邊 */
  const posts: Record<number, string[]> = {};
  const post = (x: number, y: number, lines: string[], text?: string) => { set(x, y, 'n'); posts[y * W + x] = lines; if (text || !signs[y * W + x]) signs[y * W + x] = text || lines.join('\n'); };
  post(P.x0, 15, ['← 西街：種子鋪・牧歌商行', '↑ 鎮長府（每天有委託）', '→ 東街：鐵匠・木匠・海邊']);
  post(W - 2, 11, ['→ 海邊']);
  post(AX + 2, 20, ['← 南街：酒館・醫館・金骰坊', '→ 南街：香凝閣・黑街', '↑ 廣場・北街']);
  post(AX - 3, 25, ['↑ 過橋就是桃源鎮', '↓ 回農場；後山在農場東邊', '選單「鎮上地圖」看全鎮']);
  post(PLAZA_SIGN.x, PLAZA_SIGN.y, ['📋 廣場說明（點我）', '古董攤・西域旅商 →'], '@plaza');   /* 12-18 立牌放廣場正中間大路旁（她：手機小，放邊邊看不到） */
  const r = rng(31);
  set(26, 7, 'V'); set(31, 7, 'V');   /* 鎮長府前兩棵桃花樹 */
  for (const [x, y] of [[23, 16], [34, 16], [26, 19], [31, 19], [1, 26], [9, 26], [20, 26], [25, 27], [33, 27], [44, 26], [55, 26]]) if (t[y * W + x] === 'g') set(x, y, y >= 25 && x % 2 ? 't' : 'y');
  for (let y = 25; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (t[y * W + x] === 'g' && r() < 0.08) set(x, y, 't');
  /* 南岸留給建設（戲台、書院、廟、鎮門樓）的空地不長樹（core/spend.ts SITE_KEEP） */
  for (const [x0, y0, x1, y1] of SITE_KEEP) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (t[y * W + x] === 't' || t[y * W + x] === 'y') set(x, y, 'g');
  /* 街上的小擺設（12-19）：只放在空草地上，放了那格就不能走。排在長樹之後，樹的位置才不會變 */
  const deco: Record<number, number> = {}, decoList: NonNullable<MapData['decoList']> = [];
  for (const [k, x, y] of TOWN_DECO) if (t[y * W + x] === 'g') { deco[y * W + x] = decoList.length; decoList.push({ k, x, y, sc: DECO_SC[k] }); set(x, y, 'o'); }
  return withBldAt({ id: 'village', name: '桃源鎮', w: W, h: H, tiles: t, signs, posts, warps, buildings, homes, bldAt: {}, deco, decoList, outdoor: true });
}

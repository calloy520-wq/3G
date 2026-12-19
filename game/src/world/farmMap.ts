import { rng } from '../core/rng';

/* 自家農場 60×42（12-17 她選大擴建；以前是 40×30，舊存檔在 migrate 換算格子編號）：
   北邊是家和往鎮上的路，中間是田，東北是牧場，東南是樹林和溫泉，河在 y27-28；
   東邊新牧區（羊豬白天在這吃草，晚上回大穀倉；蠶房 12-18 搬到家和雞舍中間），過橋往南是第二塊田（南田，到木匠鋪開墾）。
   12-19 她：田的籬笆不用了（北田、南田都拿掉）；往南田要再一座橋 → 北田下緣正中間直直往南一座（SOUTH_BRIDGE）。
   格子代號：g 草地、p 路、s 田、f 籬笆、G 牧草、t 松樹、y 柳樹、P 老梨樹、w 水、b 橋、
   H 房子、K 雞舍大穀倉、D 門、E 出口、n 告示牌、L 水井 */
export const FW = 60, FH = 42, OLD_FW = 40;
export const FIELD = { x0: 3, y0: 9, x1: 18, y1: 20 };
export const FIELD2 = { x0: 3, y0: 30, x1: 18, y1: 40 };   /* 南田：3 排 × 4 塊，開墾後才有 */
export const FIELDS = [FIELD, FIELD2];
export const EAST = { x0: 41, y0: 1, x1: 58, y1: 26 };     /* 東牧區 */
export const PASTURE2 = { x0: 42, y0: 9, x1: 57, y1: 19 };
/* 12-19 她：「雞舍的動物放一起有點擠…看要不要雞舍可以連過去」→ 大穀倉右邊那塊空地（以前羊圈豬圈的位置）變成雞舍動物的北牧場，
   沿大穀倉前面那排牧草（y5）跟原本的牧場接起來；雞鴨鵝鴿白天可以走過去 */
export const PASTURE3 = { x0: 39, y0: 1, x1: 57, y1: 5 };
/* 溫泉預留地 9×6（場景小圖串 12-17 要溫泉每升一階變大）：不長樹、不放擺設 */
export const SPRING_LOT = { x0: 31, y0: 15, x1: 39, y1: 20 };
/* 院子不能放擺設、不長雜物的預留地：房子、溫泉、南田（含籬笆）、東牧區三棟和門口 */
/* 12-18 她：去鎮上的路上要有指路牌，知道後山在哪（手機小也看得到）。這幾格不放擺設 */
/* 12-19 往南田的第二座橋（x8-9，從北田下緣 y21 一路到南田上緣 y29）：路和橋上不能放擺設，舊存檔放在那的擺設讀檔時收回 */
export const SOUTH_BRIDGE = { x0: 8, x1: 9, y0: 21, y1: 29 };
export const inSouthBridge = (x: number, y: number) => x >= SOUTH_BRIDGE.x0 && x <= SOUTH_BRIDGE.x1 && y >= SOUTH_BRIDGE.y0 && y <= SOUTH_BRIDGE.y1;
export const FARM_POSTS = { home: { x: 7, y: 7 }, east: { x: 41, y: 7 } };   /* home＝家門口原本的田地告示牌，出門就看得到 */
export function reservedLot(x: number, y: number): boolean {
  if (inHomeLot(x, y) || inSpringLot(x, y)) return true;
  if (inSouthBridge(x, y)) return true;
  if (Object.values(FARM_POSTS).some((p) => p.x === x && p.y === y)) return true;
  { const R = springRect(SPRING_MAX); if (x >= R.x0 && x <= R.x1 && y >= R.y0 && y <= R.y1) return true; }   /* 溫泉 4、5 級往西長（12-18 她問擴充預留都要禁止放） */
  if (x >= 1 && x <= 20 && y >= 29 && y <= FH - 2) return true;
  if (inLot(COOP_LOT, x, y) || inLot(BARN_LOT, x, y) || inLot(SILK_LOT, x, y) || inLot(ORCH_LOT, x, y)) return true;   /* 雞舍、大穀倉升到最大的那塊地和門口 */
  return EAST_BLD.some(({ B }) => x >= B.x && x < B.x + B.w && y >= B.y && y <= B.y + B.h);
}
/* 溫泉每階寬 +2、高 +1（3×3→5×4→7×5→9×6），在預留地裡置中、貼著下緣；
   12-18 她要 5 級、要大：第 4、5 級往西邊樹林長（15×7、17×8，水面佔大半），右下角對齊預留地右下角。舊存檔等級原樣、位置不動 */
const SPRING_BIG: Record<number, { w: number; h: number }> = { 1: { w: 9, h: 6 }, 2: { w: 13, h: 8 }, 3: { w: 16, h: 8 }, 4: { w: 15, h: 7 }, 5: { w: 17, h: 8 } };
/* 12-18 她要溫泉再大、10 人泡著也能游來游去：1～3 級換成俯視、水面佔大半的新圖（Gemini 透明圖），池子跟著放大。
   ART＝圖的高寬比、水面在圖裡的左右上下比例（量新圖的藍綠色範圍），用來算人能坐的水面格子 */
export const SPRING_ART: Record<number, { a: number; x0: number; x1: number; y0: number; y1: number }> = {
  1: { a: 504 / 746, x0: 0.135, x1: 0.854, y0: 0.246, y1: 0.804 },
  2: { a: 496 / 784, x0: 0.18, x1: 0.835, y0: 0.28, y1: 0.81 },
  3: { a: 399 / 784, x0: 0.15, x1: 0.87, y0: 0.28, y1: 0.807 }
};
export const SPRING_MAX = 5;
export function springRect(lv = 0) {
  const l = Math.max(0, Math.min(SPRING_MAX, lv || 0)), big = SPRING_BIG[l];
  const w = big ? big.w : 3 + 2 * l, h = big ? big.h : 3 + l, x0 = big ? SPRING_LOT.x1 - w + 1 : SPRING_LOT.x0 + (9 - w) / 2;
  return { x0, y0: SPRING_LOT.y1 - h + 1, x1: x0 + w - 1, y1: SPRING_LOT.y1, w, h };
}
/* 池子裡真正有水的那塊（人坐的位置、算不算在泡）：1～3 級整塊都是水；4、5 級的圖四周是石邊、木平台、竹籬，水在中間大半（13×4、15×5） */
const SPRING_WATER: Record<number, { x0: number; y0: number; x1: number; y1: number }> = { 4: { x0: 26, y0: 15, x1: 38, y1: 18 }, 5: { x0: 24, y0: 14, x1: 38, y1: 18 } };
/* 1～3 級：圖寬＝池子寬、貼著池子下緣畫，格子落在水面裡的才算水 */
function artWater(lv: number) {
  const R = springRect(lv), A = SPRING_ART[lv], top = R.y1 + 1 - R.w * A.a;
  return { x0: Math.ceil(R.x0 + A.x0 * R.w - 0.5), x1: Math.floor(R.x0 + A.x1 * R.w - 0.5), y0: Math.ceil(top + A.y0 * R.w * A.a - 0.4), y1: Math.floor(top + A.y1 * R.w * A.a - 0.85) };   /* 人畫在格子下緣：腳要在水裡 */
}
export function springWater(lv = 0) { const l = Math.max(0, Math.min(SPRING_MAX, lv || 0)), W = SPRING_WATER[l] || (SPRING_ART[l] ? artWater(l) : null); return W ? { ...W, w: W.x1 - W.x0 + 1, h: W.y1 - W.y0 + 1 } : springRect(lv); }
export const inSpringLot = (x: number, y: number) => x >= SPRING_LOT.x0 && x <= SPRING_LOT.x1 && y >= SPRING_LOT.y0 && y <= SPRING_LOT.y1;
export const PASTURE = { x0: 24, y0: 1, x1: 38, y1: 12 };
export const FOREST = { x0: 24, y0: 15, x1: 38, y1: 25 };
/* 房子五個等級佔地不同：每級寬一格（3～7），門永遠在 y=4，往右、往上長。
   HOME_LOT 是府邸的大小，一開始就留空（她 12-17）：不長樹、不能放擺設 */
export const HOME_LOT = { x0: 2, y0: 1, x1: 8, y1: 5 };
export const inHomeLot = (x: number, y: number) => x >= HOME_LOT.x0 && x <= HOME_LOT.x1 && y >= HOME_LOT.y0 && y <= HOME_LOT.y1;
export function houseRect(lv: number) {
  const H = HOUSES[Math.max(1, Math.min(5, lv || 1))], y = H.h >= 4 ? 1 : 2;
  return { x: 2, y, w: H.w, h: 5 - y, door: { x: H.door, y: 4 } };
}
export const COOP = { x: 27, y: 2, w: 3, h: 3, door: { x: 28, y: 4 } };
/* 大穀倉（12-17 牛棚、羊圈、豬圈合成一間，比以前的牛棚寬 2 格） */
export const BARN = { x: 32, y: 2, w: 6, h: 3, door: { x: 34, y: 4 } };
/* 12-18 她要雞舍、大穀倉升級外觀也變大（像住宅）：右下角不動、往左往上長，門永遠在 y=4。
   雞舍 3×3 → 4×3 → 5×4；大穀倉 6×3 → 7×4 → 9×4（往右長到 x39，3 級再往左一格到 x31）。
   最大那塊地（含門口一排）一開始就留空：不長雜物、不能放擺設 */
type Bld = { x: number; y: number; w: number; h: number; door: { x: number; y: number } };
const COOPS: Record<number, Bld> = { 1: COOP, 2: { x: 26, y: 2, w: 4, h: 3, door: { x: 27, y: 4 } }, 3: { x: 25, y: 1, w: 5, h: 4, door: { x: 27, y: 4 } } };
const BARNS: Record<number, Bld> = { 1: BARN, 2: { x: 32, y: 1, w: 7, h: 4, door: { x: 35, y: 4 } }, 3: { x: 31, y: 1, w: 9, h: 4, door: { x: 35, y: 4 } } };
const lv3 = (lv: number) => Math.max(1, Math.min(3, lv || 1));
export const coopRect = (lv = 1) => COOPS[lv3(lv)];
export const barnRect = (lv = 1) => BARNS[lv3(lv)];
export const coopLvOf = (b: Record<string, 1> = {}) => (b.coop3 ? 3 : b.coop2 ? 2 : 1);
export const barnLvOf = (b: Record<string, 1> = {}) => (b.barn3 ? 3 : b.barn2 ? 2 : 1);
const COOP_LOT = { x0: 25, y0: 1, x1: 29, y1: 5 }, BARN_LOT = { x0: 31, y0: 1, x1: 39, y1: 5 };
const inLot = (L: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number) => x >= L.x0 && x <= L.x1 && y >= L.y0 && y <= L.y1;
/* 蠶房（木匠鋪蓋了才出現）：12-18 她嫌東牧區太遠，搬到家和雞舍中間（北邊那條路上，出門走幾步就到）。
   舊存檔蓋過的直接出現在新位置；這塊地上原本的擺設在 migrate 收回背簍，人站在上面移到門口 */
export const SILKROOM = { x: 18, y: 2, w: 3, h: 3, door: { x: 19, y: 4 } };
/* 12-19 她：農場上的房子升級要有佔地變化。蠶房 3×3 → 4×3 → 5×4（門永遠在 19,4）；酒窖 3×3 → 4×3 → 5×3、溫室 3×3 → 5×3（左上角不動，往右長；圖比較寬扁）。
   最大那塊地（含門口一排）一開始就留空，舊存檔在上面的擺設讀檔時收回 */
const SILKS: Record<number, Bld> = { 1: SILKROOM, 2: { x: 18, y: 2, w: 4, h: 3, door: { x: 19, y: 4 } }, 3: { x: 17, y: 1, w: 5, h: 4, door: { x: 19, y: 4 } } };
export const silkLvOf = (b: Record<string, 1> = {}) => (b.silkroom3 ? 3 : b.silkroom2 ? 2 : 1);
export const silkRect = (lv = 1) => SILKS[lv3(lv)];
const CELLARS: Record<number, Bld> = { 1: { ...CELLAR_B, door: CELLAR_B.front }, 2: { x: 23, y: 31, w: 4, h: 3, door: { x: 24, y: 34 } }, 3: { x: 23, y: 31, w: 5, h: 3, door: { x: 24, y: 34 } } };
export const cellarLvOf = (b: Record<string, 1> = {}) => (b.cellar3 ? 3 : b.cellar2 ? 2 : 1);
export const cellarRect = (lv = 1) => CELLARS[lv3(lv)];
const GREENS: Record<number, Bld> = { 1: { ...GREEN_B, door: GREEN_B.front }, 2: { x: 23, y: 36, w: 5, h: 3, door: { x: 24, y: 39 } } };
export const greenLvOf = (b: Record<string, 1> = {}) => (b.greenhouse2 ? 2 : 1);
export const greenRect = (lv = 1) => GREENS[Math.max(1, Math.min(2, lv || 1))];
const SILK_LOT = { x0: 17, y0: 1, x1: 21, y1: 5 }, ORCH_LOT = { x0: 22, y0: 31, x1: 27, y1: 39 };   /* 酒窖、溫室最大那塊（含果園立牌） */
const bldImg = (base: string, lv: number) => 'bld/' + base + (lv > 1 ? lv : '') + '.webp';
export const EAST_BLD = [
  { id: 'silkroom', B: SILKROOM, label: '蠶房', img: 'bld/silkroom.webp' }
] as const;
/* 舊存檔（40 寬）的格子編號換成新的 */
export const remapOld = (k: number) => Math.floor(k / OLD_FW) * FW + (k % OLD_FW);
export const START = { x: 3, y: 5 };

import { withBldAt, type MapData, type Warp } from './types';
import { HOUSES } from '../data/nature';
import { BRIDGE_Y0, GREENHOUSE as GREEN_B, CELLAR as CELLAR_B, ORCHARD, ORCHARD_SIGN, ORCHARD_BRIDGES, ORCHARD_PATH_Y, TREE_SPOTS } from '../data/orchard';
export { SOLID } from './types';
export const idx = (x: number, y: number) => y * FW + x;

export function buildFarm(houseLv = 1, builds: Record<string, 1> = {}, springLv = 0): MapData {
  const HO = houseRect(houseLv), CO = coopRect(coopLvOf(builds)), BA = barnRect(barnLvOf(builds));
  const CE = cellarRect(cellarLvOf(builds)), GR = greenRect(greenLvOf(builds));
  const t: string[] = new Array(FW * FH).fill('g');
  const signs: Record<number, string> = {}, warps: Record<number, Warp> = {}, posts: Record<number, string[]> = {};
  const set = (x: number, y: number, v: string) => { t[idx(x, y)] = v; };
  const get = (x: number, y: number) => t[idx(x, y)];
  let x: number, y: number;
  for (x = 0; x < FW; x++) { set(x, 0, 't'); set(x, FH - 1, 't'); set(x, 27, 'w'); set(x, 28, 'w'); }
  for (y = 0; y < FH; y++) { set(0, y, 't'); set(FW - 1, y, 't'); }
  set(21, 27, 'b'); set(22, 27, 'b'); set(21, 28, 'b'); set(22, 28, 'b');
  for (y = HO.y; y < HO.y + HO.h; y++) for (x = HO.x; x < HO.x + HO.w; x++) set(x, y, 'H');
  set(HO.door.x, HO.door.y, 'D'); warps[idx(HO.door.x, HO.door.y)] = { to: 'house', x: 0, y: 0, name: '家' };
  const pearX = HOME_LOT.x1 + 2; set(pearX, 3, 'P');
  for (x = 2; x <= 23; x++) set(x, 6, 'p');
  for (y = 1; y <= 5; y++) { set(14, y, 'p'); set(15, y, 'p'); }
  set(HO.door.x, 5, 'p');
  set(14, 0, 'E'); set(15, 0, 'E');
  warps[idx(14, 0)] = { to: 'village', x: 28, y: 28, name: '桃源鎮' }; warps[idx(15, 0)] = { to: 'village', x: 29, y: 28, name: '桃源鎮' };
  for (y = 7; y <= 8; y++) { set(8, y, 'p'); set(9, y, 'p'); }
  for (y = 7; y <= 26; y++) set(21, y, 'p');
  for (y = 29; y <= FH - 2; y++) set(21, y, 'p');   /* 過橋往南田 */
  /* 12-19 她：田的籬笆不用了。原本上、下、右三個開口的路留著當小徑 */
  set(8, 8, 'p'); set(9, 8, 'p');
  for (y = 14; y <= 15; y++) { set(19, y, 'p'); set(20, y, 'p'); }   /* 右邊小徑接到東邊的路 */
  for (y = FIELD.y0; y <= FIELD.y1; y++) for (x = FIELD.x0; x <= FIELD.x1; x++) set(x, y, isField(x, y) ? 's' : 'p');
  set(5, 7, 'L');
  for (y = PASTURE.y0; y <= PASTURE.y1; y++) for (x = PASTURE.x0; x <= PASTURE.x1; x++) {
    set(x, y, 'G');   /* 12-17 她說牧場不用籬笆（動物只在牧草上走，不會亂跑） */
  }
  set(PASTURE.x0, 6, 'p'); set(PASTURE.x0, 7, 'p'); set(23, 7, 'p');
  for (const B of [CO, BA]) {
    for (y = B.y; y < B.y + B.h; y++) for (x = B.x; x < B.x + B.w; x++) set(x, y, 'K');
    set(B.door.x, B.door.y, 'D');
  }
  warps[idx(CO.door.x, CO.door.y)] = { to: 'coop', x: 0, y: 0, name: '雞舍' };
  warps[idx(BA.door.x, BA.door.y)] = { to: 'barn', x: 0, y: 0, name: '大穀倉' };
  set(13, 1, 'n'); signs[idx(13, 1)] = '往桃源鎮'; posts[idx(13, 1)] = ['↑ 桃源鎮'];
  { const P = FARM_POSTS.home; set(P.x, P.y, 'n'); posts[idx(P.x, P.y)] = ['↗ 桃源鎮（往右上）', '→ 往東再往南：後山・礦坑', ...(builds.orchard ? ['↘ 過河往東南：果園'] : []), '選單「🧭 前往」一鍵到']; signs[idx(P.x, P.y)] = posts[idx(P.x, P.y)].join('\n') + '\n\n田地：清掉雜草、石頭、樹枝，翻土、播種、澆水。下雨天會自動澆好。'; }
  { const P = FARM_POSTS.east; set(P.x, P.y, 'n'); posts[idx(P.x, P.y)] = ['↓ 後山・礦坑（走到底往東）', '← 家・往桃源鎮']; signs[idx(P.x, P.y)] = posts[idx(P.x, P.y)].join('\n'); }
  set(20, 25, 'n'); signs[idx(20, 25)] = '@river'; posts[idx(20, 25)] = ['🎣 這裡釣什麼（點我）'];   /* 12-18 河邊告示牌：這季釣得到什麼（scenes/wildsign.ts） */
  set(22, 14, 'n'); signs[idx(22, 14)] = '樹林：撿樹枝、敲石頭';   /* 12-18 溫泉山莊擴到 x23，告示牌往西挪一格 */
  set(23, 5, 'n'); signs[idx(23, 5)] = '牧場';
  set(37, 23, 'n'); signs[idx(37, 23)] = '往後山：礦脈、藥草、山中小潭'; posts[idx(37, 23)] = ['→ 後山（礦坑・藥草・瀑布）'];
  for (const [px, py] of [[6, 1], [11, 1], [17, 2], [20, 3], [3, 7], [22, 1], [12, 5]]) if (get(px, py) === 'g' && !reservedLot(px, py) && !(Math.abs(px - pearX) <= 1 && py <= 4)) set(px, py, 't');
  for (const px of [4, 11, 14, 17, 26, 31, 36]) set(px, 24, 'y');   /* 9 那棵柳樹 12-19 讓給往南田的橋，挪到 11 */
  const r = rng(77);
  for (y = FOREST.y0; y <= FOREST.y1; y++) for (x = FOREST.x0; x <= FOREST.x1; x++) if (get(x, y) === 'g' && r() < 0.16) set(x, y, 't');
  for (y = 15; y <= 21; y++) for (x = 31; x <= 37; x++) if (get(x, y) === 't') set(x, y, 'g');
  { const R = springRect(springLv); for (y = Math.min(SPRING_LOT.y0, R.y0); y <= SPRING_LOT.y1; y++) for (x = Math.min(SPRING_LOT.x0, R.x0); x <= SPRING_LOT.x1; x++) if (get(x, y) === 't') set(x, y, 'g'); }
  { const R = springRect(springLv); for (y = R.y0; y <= R.y1; y++) for (x = R.x0; x <= R.x1; x++) set(x, y, 'A'); }   /* 溫泉（還沒挖是冒熱氣的石縫） */
  for (x = 36; x <= FW - 2; x++) { set(x, 21, 'p'); set(x, 22, 'p'); }
  set(FW - 1, 21, 'E'); set(FW - 1, 22, 'E');
  warps[idx(FW - 1, 21)] = { to: 'hill', x: 1, y: 12, name: '後山' }; warps[idx(FW - 1, 22)] = { to: 'hill', x: 1, y: 13, name: '後山' };
  /* 舊東邊界 x39 打開：牧場北邊的路一路往東通到東牧區 */
  set(PASTURE.x1, 6, 'p');   /* 牧場東邊開個口，往東牧區 */
  for (x = 24; x <= EAST.x0 + 1; x++) if (get(x, 6) === 'g' || get(x, 6) === 't') set(x, 6, 'p');
  for (x = 39; x <= 40; x++) for (y = 1; y <= 26; y++) if (get(x, y) === 't') set(x, y, 'g');
  for (x = PASTURE.x1 + 1; x <= EAST.x1; x++) set(x, 6, 'p');
  for (y = 6; y <= 20; y++) set(EAST.x0 - 1, y, 'p');   /* 東牧區西側小路，連到往後山的路 */
  for (y = PASTURE2.y0; y <= PASTURE2.y1; y++) for (x = PASTURE2.x0; x <= PASTURE2.x1; x++) {
    set(x, y, 'G');
  }
  set(PASTURE2.x0, 12, 'p'); set(PASTURE2.x0, 13, 'p');
  for (y = PASTURE3.y0; y <= PASTURE3.y1; y++) for (x = PASTURE3.x0; x <= PASTURE3.x1; x++) if (get(x, y) === 'g' || get(x, y) === 't') set(x, y, 'G');
  for (const E of EAST_BLD) {
    const B = E.id === 'silkroom' ? silkRect(silkLvOf(builds)) : E.B;
    if (!builds[E.id]) { set(B.door.x, B.door.y, 'n'); signs[idx(B.door.x, B.door.y)] = E.label + '預定地：到桃源鎮公輸木匠鋪請她蓋'; continue; }
    for (y = B.y; y < B.y + B.h; y++) for (x = B.x; x < B.x + B.w; x++) set(x, y, 'K');
    set(B.door.x, B.door.y, 'D'); set(B.door.x, B.door.y + 1, 'p');
    warps[idx(B.door.x, B.door.y)] = { to: E.id, x: 0, y: 0, name: E.label };
  }
  for (const [px, py] of [[44, 22], [48, 24], [53, 23], [57, 20], [42, 25], [56, 10], [44, 20], [52, 21], [58, 24]]) if (get(px, py) === 'g') set(px, py, 't');
  /* 南田：開墾前是長滿雜樹的荒地 */
  const r2 = rng(91);
  for (y = 29; y <= FH - 2; y++) for (x = 1; x <= 19; x++) {
    if (builds.field2) {
      if (x >= FIELD2.x0 && x <= FIELD2.x1 && y >= FIELD2.y0 && y <= FIELD2.y1) set(x, y, isField(x, y) ? 's' : 'p');
    } else if (r2() < 0.18) set(x, y, 't');
  }
  if (builds.field2) { set(19, 34, 'p'); set(19, 35, 'p'); set(20, 34, 'p'); set(20, 35, 'p'); }
  else { set(20, 31, 'n'); signs[idx(20, 31)] = '南邊荒地：到桃源鎮公輸木匠鋪「開墾南田」，就多 12 塊田'; }
  /* 往南田的第二座橋（12-19）：北田下緣直直往南，過河接到南田上緣；開墾前橋那頭先清出一條路 */
  for (y = SOUTH_BRIDGE.y0; y <= SOUTH_BRIDGE.y1; y++) for (x = SOUTH_BRIDGE.x0; x <= SOUTH_BRIDGE.x1; x++) set(x, y, y === 27 || y === 28 ? 'b' : 'p');
  for (const px of [26, 31, 36, 41, 47, 53, 57]) if (get(px, 30) === 'g') set(px, 30, 'y');
  for (y = 29; y <= FH - 2; y++) for (x = 23; x <= FW - 2; x++) if (get(x, y) === 'g' && r2() < 0.08) set(x, y, 't');
  /* 12-18 果園（木匠鋪開墾）：雜樹清掉，北邊一條路從橋頭往東，3 排果樹位 X、西北角酒窖；沒開墾前立塊牌子 */
  if (builds.orchard) {
    for (y = ORCHARD.y0; y <= ORCHARD.y1; y++) for (x = ORCHARD.x0; x <= ORCHARD.x1; x++) if (get(x, y) === 't' || get(x, y) === 'y') set(x, y, 'g');
    for (x = 22; x <= ORCHARD.x1; x++) set(x, ORCHARD_PATH_Y, 'p');
    for (const [tx, ty] of TREE_SPOTS) set(tx, ty, 'X');
    for (const bx of ORCHARD_BRIDGES) for (const xx of [bx, bx + 1]) for (y = BRIDGE_Y0; y <= ORCHARD_PATH_Y; y++) set(xx, y, y === 27 || y === 28 ? 'b' : 'p');
    for (y = CE.y; y < CE.y + CE.h; y++) for (x = CE.x; x < CE.x + CE.w; x++) set(x, y, 'K');
    set(ORCHARD_SIGN.x, ORCHARD_SIGN.y, 'n'); signs[idx(ORCHARD_SIGN.x, ORCHARD_SIGN.y)] = '@orchard'; posts[idx(ORCHARD_SIGN.x, ORCHARD_SIGN.y)] = ['📋 果園說明（點我）'];   /* 12-18 果園立牌（scenes/guidesign.ts） */
    if (builds.greenhouse) for (y = GR.y; y < GR.y + GR.h; y++) for (x = GR.x; x < GR.x + GR.w; x++) set(x, y, 'K');
  } else { set(23, 30, 'n'); signs[idx(23, 30)] = '東南邊的雜樹林：到桃源鎮公輸木匠鋪「開墾果園」，就能種葡萄、蘋果這些果樹，還附一間釀酒的酒窖'; }
  const buildings = [
    { id: 'home', ...HO, label: '家', img: 'bld/home' + Math.max(1, Math.min(5, houseLv)) + '.webp', front: { x: HO.door.x, y: HO.door.y + 1 } },
    { id: 'coop', ...CO, label: '雞舍', img: 'bld/coop' + (CO === COOP ? '' : coopLvOf(builds)) + '.webp', front: { x: CO.door.x, y: CO.door.y + 1 } },
    { id: 'barn', ...BA, label: '大穀倉', img: 'bld/barn' + (BA === BARN ? '' : barnLvOf(builds)) + '.webp', front: { x: BA.door.x, y: BA.door.y + 1 } },
    ...(builds.orchard ? [{ id: 'cellar', ...CE, label: '酒窖', img: bldImg('cellar', cellarLvOf(builds)), front: CE.door }] : []),
    ...(builds.orchard && builds.greenhouse ? [{ id: 'greenhouse', ...GR, label: '溫室', img: bldImg('greenhouse', greenLvOf(builds)), front: GR.door }] : []),
    ...EAST_BLD.filter((E) => builds[E.id]).map((E) => { const B = E.id === 'silkroom' ? silkRect(silkLvOf(builds)) : E.B; return { id: E.id, ...B, label: E.label, img: E.id === 'silkroom' ? bldImg('silkroom', silkLvOf(builds)) : E.img, front: { x: B.door.x, y: B.door.y + 1 } }; })
  ].map(({ door: _d, ...b }) => b);
  return withBldAt({ id: 'farm', name: '自家農場', w: FW, h: FH, tiles: t, signs, posts, warps, buildings, homes: [], bldAt: {}, outdoor: true });
}

/* 田分成 12 塊固定的 3×3（她 12-15），塊和塊中間是走道，不能翻土 */
const rectOf = (x: number, y: number) => FIELDS.find((F) => x >= F.x0 && x <= F.x1 && y >= F.y0 && y <= F.y1);
export const inFieldRect = (x: number, y: number) => !!rectOf(x, y);
export const isFieldPath = (x: number, y: number) => { const F = rectOf(x, y); return !!F && ((x - F.x0) % 4 === 3 || (y - F.y0) % 4 === 3); };
/* 田的所有格子（走道也算），南田開墾了才算進去 */
export function fieldCells(south: boolean): [number, number][] {
  const out: [number, number][] = [];
  for (const F of south ? FIELDS : [FIELD]) for (let y = F.y0; y <= F.y1; y++) for (let x = F.x0; x <= F.x1; x++) out.push([x, y]);
  return out;
}
export const isField = (x: number, y: number) => inFieldRect(x, y) && !isFieldPath(x, y);

import { NEW_GAME_MAIL, deliverSystemMail } from './mail';
import { refundHands } from './shophand';
import { LAKE_SIGN, SEA_SIGN } from '../world/wildMaps';
import { CAVE_SIGN, MINE_MAX, MH, MW, RIVER_Y, type MineState } from './mine';
import type { CropId } from '../data/crops';
import { isLook, type LookId } from '../data/looks';
import { DAY_START } from './calendar';
import { rng } from './rng';
import { openField2 } from './idle';
import { orchardBusy } from './orchard';
import { buildHouse } from '../world/interiors';
import { BARN, FIELD, barnLvOf, cellarLvOf, cellarRect, greenLvOf, greenRect, silkLvOf, silkRect, barnRect, coopLvOf, coopRect, FW, springRect, START, idx, inFieldRect, isField, inHomeLot, remapOld, reservedLot } from '../world/farmMap';
import type { AnimalKind, ToolId } from '../data/nature';

export const SAVE_VERSION = 7;
export type Dir = 'up' | 'down' | 'left' | 'right';
export type DebrisKind = 'weed' | 'branch' | 'stone' | 'stump' | 'rock';
/* AI 聊天的記憶（scenes/aichat.ts）：最近幾句＋還沒濃縮的句子＋回憶筆記 */
export interface AiMsg { me: boolean; t: string; }
export interface AiMem { log: AiMsg[]; pend: AiMsg[]; note: string; }
export interface NpcState { aff: number; met: boolean; talkDay: number; giftDay: number; seen: string[]; joined?: boolean; married?: boolean;
  know?: string[]; hint?: string[]; ai?: AiMem; aix?: AiMem; work?: import('../data/bonds').WorkMode; used?: number; wedDay?: number; evDay?: number; }
export interface Plot { till: boolean; wet: boolean; crop?: CropId; grown: number; }
export interface Animal { id: string; kind: AnimalKind; name: string; love: number; fed: boolean; petted: boolean; ready: boolean; days: number; baby: number; bag?: boolean; }   /* bag：蜂箱收在布置裡還沒擺（12-18） */
/* 後山、海邊每天重生的東西（換日就整份重來） */
export interface WildDay { day: number; gat: Record<number, number>; mine: Record<number, number>; herb: Record<number, 1>; deb: Record<number, DebrisKind>; finds: Record<number, string>; ice?: number; sold?: number; }   /* ice、sold：海邊小屋今天製冰幾次、賣了幾份（12-19，選填） */
export interface Quest { k: string; n: number; reward: number; done: boolean; who: string; }
export interface PlayerShop { type: import('../data/town').ShopType; price: import('../data/town').PriceLine; stock: Record<string, number>; mgr: string; opened: number; last: { sold: number; income: number; day: number } | null; ext?: number; hand?: { lv: number; menu: string[]; pantry: Record<string, number>; off?: Record<string, 1> }; }   /* hand：12-19 短暫上線的店鋪夥計，已拿掉，讀檔時退費刪除（core/shophand.ts）；ext：鋪面擴建幾次（12-19，0～2） */
export interface Placed { m: 'house' | 'farm'; x: number; y: number; k: string; id?: string; }   /* id：擺出去的蜂箱對應哪一箱蜜蜂 */
/* 擺設收回：一般擺設回布置的收納；蜂箱是活的蜜蜂，標成「收著」（12-18 她要蜂箱變擺設、自己擺） */
export function stowDecor(S: GameState, d: Placed) {
  if (d.k === 'beehive') { const a = S.animals.find((x) => x.id === d.id); if (a) a.bag = true; return; }
  S.decorBag[d.k] = (S.decorBag[d.k] || 0) + 1;
}
export type MapId = 'farm' | 'village' | 'hill' | 'beach' | 'house' | 'coop' | 'barn' | 'silkroom' | 'mine' | 'greenhouse';

export interface GameState {
  v: number;
  mail?: import('./mail').Mail[]; mailSent?: string[];   /* 信箱（core/mail.ts） */
  cloud?: string;   /* 雲端存檔鑰匙（core/cloud.ts，12-19）：有的話睡覺換天、手動存檔時自動上傳 */
  name: string;
  look: LookId;
  day: number;
  minutes: number;
  energy: number;
  maxEnergy: number;
  money: number;
  map: MapId;
  x: number; y: number; dir: Dir;
  debt: number;
  npc: Record<string, NpcState>;
  story: Record<string, number>;
  storyLog?: string[];
  bag: Record<string, number>;
  seed: CropId;
  plots: Record<number, Plot>;
  debris: Record<number, DebrisKind>;
  stats: Record<string, number>;
  tools: Record<ToolId, number>;
  toolSend: { k: ToolId; lv: number; day: number } | null;
  smithQ: number;          /* 鐵匠鋪委託做到第幾個；3＝爐子重新開了 */
  water: number;
  skills: Record<string, number>;
  animals: Animal[];
  farmW?: number;   /* 農場地圖寬度（12-17 擴建 40→60）；舊存檔沒有＝40，migrate 換算格子編號 */
  nest: number; duckNest?: number; hatch: number[]; animalsIn: number;
  houseLv: number; upgradeDay: number;   /* upgradeDay：哪天早上蓋好（0＝沒在蓋） */
  hill: WildDay | null; beach: WildDay | null; saltpans: Record<number, number>;
  iceMade?: { day: number; n: number };   /* 12-19 選填：今天製冰幾次（家裡灶台和海邊小屋共用） */
  mine?: MineState;   /* 後山礦坑：現在在第幾層、這層的石頭（12-16 新增，舊存檔沒有也沒關係） */
  tonic: string[];
  keep: Record<string, number>;
  rep: number;
  quests: { day: number; list: Quest[] } | null;
  deals: Record<string, { day: number; rate: number }>;
  loan: { amt: number; owe: number; day: number; late?: number } | null;   /* 舊版借錢（12-18 改成投資，只留給還沒還完的舊存檔） */
  venture?: { amt: number; route: string; day: number; back?: number; tier?: string; tale?: number } | null;   /* 12-18 錢家投資跑商：day＝哪天出發；back 有值＝已回來、等玩家收 */
  stock?: import('./stock').StockState;   /* 12-19 黃金樓錢莊的股票（選填，第一次打開才建立） */
  shops: Record<string, PlayerShop>;
  deeds: Record<string, number>;
  decor: Placed[]; decorBag: Record<string, number>;
  furn: { t: string; x: number; y: number }[] | null;   /* 屋裡家具擺哪（null＝預設擺法） */
  recipes: string[]; tech: string[];
  /* 後期放置：出貨箱、給掌櫃賣的標記、農場設施、草料倉、收集箱 */
  ship: Record<string, number>; forSale: Record<string, 1>; builds: Record<string, 1>; silo: number; leafSilo: number; collect: Record<string, number>;
  vigor: number;
  tips: Record<string, 1>;
  diary: { day: number; text: string }[];
  /* 節慶（都是選填，舊存檔沒有也能讀）：fest＝今年做過的事、festGo＝今年參加過、festUp＝第一次參加過（體力上限 +5）、festLog＝回憶、festInv＝邀約 */
  fest?: Record<string, number>;
  festGo?: Record<string, number>;
  festUp?: Record<string, 1>;
  festLog?: { y: number; k: string; t: string }[];
  festInv?: { key: string; id: string; yr: number } | null;
  /* 同伴與成親（選填）：ring＝同心結、love＝成親後日常的紀錄 */
  ring?: number;
  /* 心願支線、戀人劇情、香凝閣、溫泉、睡前時光（選填） */
  side?: Record<string, { on: number; b?: number; done?: number }>;
  coupleH?: Record<string, { 60?: number; 80?: number; side?: number }>;
  hall?: Record<string, number>;
  spring?: number; spaDay?: number; spaN?: number; spaPals?: string[];
  bedWith?: string[];
  diarySnap?: Record<string, number>;   /* 日記：今天開始時的統計 */
  today?: string[];                       /* 日記：今天發生的劇情（睡覺時寫進日記） */
  limit?: { day: number; got: Record<string, number> };   /* 今天限量的東西買過沒（市集稀有貨、醫館人參） */
  barter?: { day: number; n: number[] };   /* 廣場以物易物：今天每張單換了幾次 */
  me?: { text: string; fields?: Record<string, string>; tags?: { look: string; outfit: string; body: string }; zh?: string; hero: string; chibi: string; poses?: Record<string, string>; on: boolean; made: number; face?: 'L' | 'R' };   /* 自訂外觀（裁縫台當場畫的立繪＋Q 版，dataURL；12-17）。face：走路、釣魚側面圖臉朝哪邊，沒寫＝朝左（Anima 幾乎都畫朝左，12-18） */
  dex?: Record<string, 1>;
  wildDay?: Record<string, number>;   /* 12-19 野外小動物：每種今天摸過／餵過是哪一天（一天一次） */
  orchard?: import('./orchard').OrchardState;   /* 12-18 果園的樹、酒窖的酒桶（開墾果園才有） */
  blooms?: (import('./flowers').Bloom | null)[];   /* 12-19 溫室花盆（照編號；選填，沒蓋溫室或舊存檔沒有＝全空） */
  snowmen?: import('./seasons').Snowman[];   /* 12-19 農場上堆的雪人（冬天結束就化，選填） */
  legendYear?: Record<string, number>;   /* 12-18 傳說神獸／傳說蟲：哪一年拿過（每年最多一次） */              /* 圖鑑：拿過的東西 */
  love?: { jeal?: string; jealDay?: number; made?: number; gift?: Record<string, number>; bfDay?: number; with?: string; withDay?: number };
}

export function newGame(name: string, look: LookId, seed = Date.now()): GameState {
  const S: GameState = {
    v: SAVE_VERSION, name: cleanName(name), look,
    day: 1, minutes: DAY_START, energy: 100, maxEnergy: 100, money: 500,
    map: 'farm', x: START.x, y: START.y, dir: 'down', debt: 10000, npc: {}, story: {},
    bag: { seed_cabbage: 9, seed_radish: 3 }, seed: 'cabbage',
    plots: {}, debris: {}, farmW: FW, stats: {}, tips: {}, diary: [], mail: [], mailSent: [...NEW_GAME_MAIL], ...defaults()
  };
  const r = rng(seed >>> 0);
  for (let y = FIELD.y0; y <= FIELD.y1; y++) for (let x = FIELD.x0; x <= FIELD.x1; x++) {
    S.plots[idx(x, y)] = { till: false, wet: false, grown: 0 };
    const v = r();
    if (!isField(x, y)) continue;
    if (v < 0.22) S.debris[idx(x, y)] = 'weed';
    else if (v < 0.3) S.debris[idx(x, y)] = 'branch';
    else if (v < 0.37) S.debris[idx(x, y)] = 'stone';
    else if (v < 0.4) S.debris[idx(x, y)] = r() < 0.5 ? 'stump' : 'rock';
  }
  deliverSystemMail(S);   /* 新遊戲也要拿的禮物信（all）直接放進信箱 */
  return S;
}

export function cleanName(n: string): string {
  const s = String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 8);
  return s || '阿禾';
}

/* 第 3 段加的欄位：新遊戲與舊存檔共用 */
function defaults() {
  return {
    tools: { hoe: 1, can: 1, axe: 1, pick: 1, rod: 1, net: 1 } as Record<ToolId, number>, toolSend: null, smithQ: 0, water: 30,
    skills: {}, animals: [] as Animal[], nest: 0, hatch: [] as number[], animalsIn: 0, houseLv: 1, upgradeDay: 0,
    hill: null, beach: null, saltpans: {}, tonic: [] as string[], keep: {},
    rep: 0, quests: null, deals: {}, loan: null, shops: {}, deeds: {}, decor: [] as Placed[], decorBag: {}, furn: null, recipes: [] as string[], tech: [] as string[], vigor: 0,
    ship: {}, forSale: {}, builds: {}, silo: 0, leafSilo: 0, collect: {}
  };
}

/* 存檔升級：之後改版一律在這裡補欄位，不讓玩家重來 */
export function migrate(raw: unknown): GameState {
  if (!raw || typeof raw !== 'object') throw new Error('存檔格式不對');
  const S = raw as GameState;
  if (typeof S.v !== 'number' || S.v > SAVE_VERSION) throw new Error('這份存檔來自比較新的版本');
  S.bag ||= {}; S.plots ||= {}; S.npc ||= {}; S.story ||= {}; S.map ||= 'farm';
  if (typeof S.debt !== 'number') S.debt = 10000; S.debris ||= {}; S.tips ||= {}; S.diary ||= [];
  S.stats ||= {};
  const D = defaults() as Record<string, unknown>, R = S as unknown as Record<string, unknown>;
  for (const k of Object.keys(D)) if (R[k] === undefined) R[k] = D[k];
  /* 12-18 她：工具第一天就全部給齊（原本第 3、4 天才送）。舊存檔還沒拿到的直接補上 */
  for (const k of ['hoe', 'can', 'axe', 'pick', 'rod', 'net'] as ToolId[]) S.tools[k] ||= 1;
  /* 農場擴建（12-17）：舊存檔 40 寬的格子編號換成 60 寬；先養的羊、豬、蠶直接送一棟新圈 */
  if (S.farmW !== FW) {
    const re = <T>(o: Record<number, T>) => { const n: Record<number, T> = {}; for (const k of Object.keys(o)) n[remapOld(Number(k))] = o[Number(k)]; return n; };
    S.plots = re(S.plots); S.debris = re(S.debris); S.farmW = FW;
    S.builds ||= {};
    if (S.animals.some((a) => a.kind === 'sheep')) S.builds.fold = 1;
    if (S.animals.some((a) => a.kind === 'pig')) S.builds.sty = 1;
    if (S.animals.some((a) => a.kind === 'silkworm')) S.builds.silkroom = 1;
    if (S.map === 'farm' && reservedLot(S.x, S.y) && !inHomeLot(S.x, S.y)) { S.x = START.x; S.y = START.y; }
  }
  if (S.builds?.field2) openField2(S);   /* 南田的格子補齊（已經有的不動） */
  for (const k of Object.keys(S.debris)) { const n = Number(k), x = n % FW, y = Math.floor(n / FW); if (reservedLot(x, y) && !inFieldRect(x, y)) delete S.debris[n]; }
  /* 田改成 3×3 一塊：走道上的作物退回種子、雜物清掉 */
  for (let y = FIELD.y0; y <= FIELD.y1; y++) for (let x = FIELD.x0; x <= FIELD.x1; x++) {
    if (isField(x, y)) continue;
    const k = idx(x, y), p = S.plots[k];
    if (p?.crop) S.bag['seed_' + p.crop] = (S.bag['seed_' + p.crop] || 0) + 1;
    S.plots[k] = { till: false, wet: false, grown: 0 }; delete S.debris[k];
  }
  /* 房子預留地（12-17）：院子擺設在那塊的收回背包，免得擋住升級後的房子 */
  S.decor = (S.decor || []).filter((d) => {
    if (d.m !== 'farm' || !reservedLot(d.x, d.y)) return true;
    stowDecor(S, d); return false;
  });
  /* 12-19 屋裡預設擺法改了（灶台右上、桌子右下）：擺設剛好壓在家具底下的收回背包；人站在家具格就移到門口 */
  { const HM = buildHouse(S.houseLv, S.furn), onFurn = (x: number, y: number) => (HM.furn || []).some((f) => x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h);
    S.decor = S.decor.filter((d) => { if (d.m !== 'house' || !onFurn(d.x, d.y)) return true; stowDecor(S, d); return false; });
    if (S.map === 'house' && onFurn(S.x, S.y) && HM.entry) { S.x = HM.entry.x; S.y = HM.entry.y; } }
  /* 蜂箱擺設對不到蜜蜂（賣掉了）就拿掉 */
  S.decor = S.decor.filter((d) => d.k !== 'beehive' || S.animals.some((a) => a.id === d.id && a.kind === 'bee' && !a.bag));
  /* 12-18 雞舍、大穀倉照等級變大：人剛好站在變大的房子底下，就移到門口 */
  if (S.map === 'farm') for (const B of [coopRect(coopLvOf(S.builds)), barnRect(barnLvOf(S.builds)), ...(S.builds.silkroom ? [silkRect(silkLvOf(S.builds))] : []), ...(S.builds.orchard ? [cellarRect(cellarLvOf(S.builds))] : []), ...(S.builds.greenhouse ? [greenRect(greenLvOf(S.builds))] : [])]) {
    if (S.x >= B.x && S.x < B.x + B.w && S.y >= B.y && S.y < B.y + B.h && !(S.x === B.door.x && S.y === B.door.y)) { S.x = B.door.x; S.y = B.door.y + 1; }
  }
  /* 12-18 溫泉 1～3 級池子變大（水面大的新圖）：舊存檔新池子蓋到的雜物清掉、擺設收回擺設背包（每次讀檔都檢查，沒東西就不動） */
  if (S.spring) {
    const R = springRect(S.spring);
    for (let y = R.y0 - 1; y <= R.y1 + 1; y++) for (let x = R.x0 - 1; x <= R.x1 + 1; x++) delete S.debris[idx(x, y)];
    S.decor = (S.decor || []).filter((d) => { if (d.m !== 'farm' || d.x < R.x0 || d.x > R.x1 || d.y < R.y0 || d.y > R.y1) return true; stowDecor(S, d); return false; });   /* 12-19 只收池子裡的：池邊一圈本來就能擺，以前連池邊也收，害玩家擺好每次讀檔又回背包 */
  }
  if (!isLook(S.look)) S.look = 'player';
  if (S.v < 5) {
    /* 12-17 大穀倉：羊圈、豬圈併進大穀倉（羊欄、豬欄，設施代號不變，動物資料原樣）；人站在舊羊圈豬圈裡就移到大穀倉門口 */
    if ((S.map as string) === 'fold' || (S.map as string) === 'sty') { S.map = 'farm'; S.x = BARN.door.x; S.y = BARN.door.y + 1; }
    /* 蠶改吃桑葉：已經在養的，每隻先送 7 天份（有自動飼料槽就直接放進桑葉格，晚上照常自動餵）；草料照舊留給其他動物 */
    const worms = S.animals.filter((a) => a.kind === 'silkworm').length;
    if (worms) { if (S.builds?.feeder) S.leafSilo = (S.leafSilo || 0) + worms * 7; else S.bag.mulberry_leaf = (S.bag.mulberry_leaf || 0) + worms * 7; }
  }
  /* 12-19 她：曬鹽要研發才有（保留穿越者的力量）、不影響已經在玩的存檔 → 舊存檔一律當作已經會曬鹽，鹽池照舊 */
  if (S.v < 6 && !S.tech.includes('salt')) S.tech.push('salt');
  /* 12-19 她：新玩家預設沒有 CP、自己牽紅線；「舊存檔那三對就這樣」→ 舊存檔原本的每一對（一般版 3 對、全女版 4 對）都記成已經是一對 */
  if (S.v < 7) for (const c of [['smith', 'carpenter'], ['lengyue', 'meier'], ['tavern', 'casino'], ['doctor', 'cuiwei'], ['smith', 'scar'], ['casino', 'ranch'], ['black', 'xiaotao']]) S.story['cp_' + c.join('+')] ||= 1;
  /* 礦坑改成 5 層（12-18）：到過更深的算到底；人在第 6 層以下就送回後山洞口 */
  if (S.mine && (S.mine.best > MINE_MAX || S.mine.floor > MINE_MAX)) {
    if (S.map === 'mine' && S.mine.floor > MINE_MAX) { S.map = 'hill'; S.x = 2; S.y = 2; }
    S.mine.best = Math.min(S.mine.best, MINE_MAX); S.mine.floor = Math.min(S.mine.floor, MINE_MAX);
    S.mine.deb = {}; S.mine.dirt = {}; S.mine.open = false; S.mine.got = false; S.mine.chest = -1;   /* 那層的石頭位置是舊地圖的，清掉；下次進來重新長 */
  }
  /* 第 5 層地下暗河（12-18）：水上的石頭、鬆土、寶箱拿掉；人站在水上就送回這層洞口 */
  if (S.mine?.stairs) delete S.mine.stairs[MINE_MAX];
  if (S.mine?.floor === MINE_MAX) {
    const wet = (k: number) => (Math.floor(k / MW) >= RIVER_Y && Math.floor(k / MW) < MH - 1) || k === CAVE_SIGN.y * MW + CAVE_SIGN.x;
    for (const k of Object.keys(S.mine.deb || {})) if (wet(+k)) delete S.mine.deb[+k];
    for (const k of Object.keys(S.mine.dirt || {})) if (wet(+k)) delete S.mine.dirt![+k];
    if (wet(S.mine.chest)) S.mine.chest = -1;
    S.mine.ladder = -1; S.mine.open = false;   /* 第 5 層是底：舊存檔挖出來的往下梯子拿掉 */
    if (S.map === 'mine' && (S.y >= RIVER_Y || (S.x === CAVE_SIGN.x && S.y === CAVE_SIGN.y))) { S.x = 1; S.y = 2; }
  }
  /* 12-18 潭邊、海邊多了釣魚告示牌：當天剛好落在那格的雜物、撿拾物拿掉 */
  if (S.hill?.deb) delete S.hill.deb[LAKE_SIGN.y * 34 + LAKE_SIGN.x];
  if (S.beach?.finds) delete S.beach.finds[SEA_SIGN.y * 36 + SEA_SIGN.x];
  /* 12-18 果園多了兩座橋：開墾過的存檔，橋和橋頭路上的擺設收回布置 */
  if (S.builds?.orchard) S.decor = S.decor.filter((d) => { if (d.m !== 'farm' || !orchardBusy(d.x, d.y)) return true; stowDecor(S, d); return false; });
  deliverSystemMail(S);   /* 舊存檔補發系統信（補償等），發過不再發 */
  refundHands(S);   /* 12-19 店鋪夥計拿掉：請過的退費、原料櫃退回（寄信領） */
  S.v = SAVE_VERSION;
  return S;
}

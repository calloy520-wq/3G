/* 地圖共用格式。格子代號見各地圖檔開頭。 */
export interface Warp { to: string; x: number; y: number; name: string; }
export interface Building { id: string; x: number; y: number; w: number; h: number; label: string; img: string; front: { x: number; y: number }; }
export interface Home { x: number; y: number; w: number; h: number; img: string; }
export interface Furn { t: string; x: number; y: number; w: number; h: number; }
export interface MapData {
  id: string; name: string; w: number; h: number; tiles: string[];
  signs: Record<number, string>; warps: Record<number, Warp>;
  posts?: Record<number, string[]>;              /* 路標：一直顯示在牌子上的短字（她 12-17：新手不知道哪裡是哪裡） */
  buildings: Building[]; homes: Home[]; bldAt: Record<number, string>;
  outdoor: boolean;
  spots?: Record<number, string>;                 /* 採集點：格子 → GATHER 種類 */
  deco?: Record<number, number>; decoList?: { k: string; x: number; y: number; sc: number }[];
  entry?: { x: number; y: number };               /* 從別張地圖進來站哪 */
  pens?: Record<string, { x0: number; x1: number; y0: number; y1: number }>;
  slots?: [number, number][];   /* 蠶房：蠶箱位置（空的也畫） */   /* 大穀倉、雞舍：每種動物只在自己的欄裡走 */
  furn?: Furn[];                                  /* 屋裡可搬動的家具（床、灶、箱、桌），一件一塊 */
}
/* 走不過去的格子 */
export const SOLID = new Set(['t', 'y', 'P', 'w', 'f', 'H', 'K', 'n', 'L', 'o', 'r', 'Q', 'J',
  'c', 'I', 'Y', 'Z', 'W', 'U', 'M', 'B', 'k', 'C', 'T', 'N', 'R', 'h', 'A', 'V', 'X', 'v']);   /* A 溫泉、V 桃樹、X 果園的果樹位、v 溫室花盆 */
export const at = (M: MapData, x: number, y: number) => (x < 0 || y < 0 || x >= M.w || y >= M.h) ? 't' : M.tiles[y * M.w + x];
export function withBldAt(M: MapData): MapData {
  for (const b of M.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) M.bldAt[y * M.w + x] = b.id;
  return M;
}

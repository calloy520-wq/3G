import { CROPS, isCrop } from './crops';

/* 背簍裡的東西：作物用作物代號；種子是 seed_<作物>；材料另列 */
export const MATERIALS: Record<string, { name: string; sell: number; icon?: string }> = {
  wood: { name: '木料', sell: 5 },
  stone: { name: '石料', sell: 5 }
};
export function itemName(k: string): string {
  if (k.startsWith('seed_')) { const c = k.slice(5); return isCrop(c) ? CROPS[c].name + '種子' : k; }
  if (isCrop(k)) return CROPS[k].name;
  return MATERIALS[k]?.name ?? k;
}
/* 圖示：作物用 assets/icons/i_<作物>.webp；種子沒有專屬圖就用作物的圖 */
export function itemIcon(k: string): string | null {
  const c = k.startsWith('seed_') ? k.slice(5) : k;
  if (isCrop(c)) return c === 'melon' ? 'icons/i_melon.webp' : 'icons/i_' + c + '.webp';
  return null;
}

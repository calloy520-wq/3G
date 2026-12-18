import { CROPS, isCrop } from './crops';
import { EMOJI, GOODS } from './goods';
import { ICONS } from './icons';

/* 背簍裡的東西：GOODS 的代號；種子是 seed_<作物> */
export function itemName(k: string): string {
  if (k.startsWith('seed_')) { const c = k.slice(5); return isCrop(c) ? CROPS[c].name + '種子' : k; }
  return GOODS[k]?.name ?? k;
}
/* 圖示：有畫好的圖用 assets/icons/i_<物品>.webp；種子用作物的圖；沒圖回傳 null（改用表情符號） */
export function itemIcon(k: string): string | null {
  const c = k.startsWith('seed_') ? k.slice(5) : k.startsWith('sap_') ? k.slice(4) : k;   /* 樹苗用水果的圖 */
  return ICONS.has(c) ? 'icons/i_' + c + '.webp' : null;
}
export const itemEmoji = (k: string) => EMOJI[k.startsWith('seed_') ? k.slice(5) : k] || (k.startsWith('h_') ? '🍲' : k.startsWith('k_') ? '🧺' : k.startsWith('m_') ? '✨' : '📦');
export const sellOf = (k: string) => GOODS[k]?.sell ?? 0;

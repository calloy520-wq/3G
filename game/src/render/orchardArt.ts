/* 12-18 果園的樹畫哪張圖（農場地圖上的 props）：樹苗、長大沒結果、掛著果子、冬天光禿；葡萄是葡萄架 */
import { seasonOf } from '../core/calendar';
import type { Tree } from '../core/orchard';
import { FRUITS, TREE_DAYS } from '../data/orchard';
import { EMOJI } from '../data/goods';

export const ORCHARD_IMGS = ['o_sapling', 'o_tree', 'o_tree_bare', 'o_vine', 'o_vine_bare', 'o_vine_fruit', 'o_cherry_fruit', 'o_peach_fruit', 'o_apple_fruit', 'o_orange_fruit', 'o_persimmon_fruit'];
export function orchardImg(t: Tree, day: number): string {
  if (t.age < TREE_DAYS) return 'o_sapling';
  const winter = seasonOf(day) === 3, vine = !!FRUITS[t.k].vine;
  if (t.fruit) return vine ? 'o_vine_fruit' : 'o_' + t.k + '_fruit';
  if (vine) return winter ? 'o_vine_bare' : 'o_vine';
  return winter && t.k !== 'orange' ? 'o_tree_bare' : 'o_tree';
}
export function orchardProp(t: Tree, day: number, x: number, y: number) {
  const im = orchardImg(t, day), small = im === 'o_sapling';
  return { img: 'props/' + im + '.webp', x, y, sc: small ? 1 : im.startsWith('o_vine') ? 1.9 : 2.2, ic: small ? '🌱' : t.fruit ? EMOJI[t.k] || '🌳' : '🌳' };
}

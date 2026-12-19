/* 東西哪幾季拿得到（12-19 玩家回報：委託、心願要的東西不是當季拿得到）。
   只看「自己採、種、釣、抓」的來源；礦坑、市集、行腳商、蠶房、蜂箱、海灘這些一年四季都有的，算四季。
   料理、手工：每樣材料都拿得到的季節才算（材料可以先存，但任務提示要講清楚）。 */
import { CROPS } from '../data/crops';
import { BUGS, FISH, GATHER, SEA_FISH } from '../data/nature';
import { HANDCRAFTS, HOME_DISHES, MAT_CRAFTS, RECIPES } from '../data/recipes';
import { seasonOf, dateOf } from './calendar';
import type { GameState } from './state';

const ALL = [0, 1, 2, 3];
/* 季節性來源之外、四季都另有門路的：蜂蜜（礦坑、市集、蜂箱）、蠶絲（蠶房、市集） */
const ANYTIME = new Set(['honey', 'silk']);
const RAW: Record<string, number[]> = {};
const add = (k: string, s: number[]) => { RAW[k] = [...new Set([...(RAW[k] || []), ...s])].sort(); };
for (const c of Object.keys(CROPS)) add(c, CROPS[c as keyof typeof CROPS].seasons as number[]);
for (const g of Object.values(GATHER)) { add(g.give, g.seasons); if (g.alt) add(g.alt, g.seasons); if (g.bonus) add(g.bonus[0], g.seasons); }
for (const f of [...FISH, ...SEA_FISH]) add(f.k, f.seasons);
for (const b of BUGS) add(b.k, b.seasons);
add('pear', [2]);   /* 屋旁的老梨樹：秋天才搖得下來 */
for (const k of ANYTIME) delete RAW[k];

const recipeOf = (k: string): Record<string, number> | null => {
  if (k.startsWith('h_')) return HOME_DISHES[k.slice(2)]?.need || null;
  if (k.startsWith('k_')) return HANDCRAFTS[k.slice(2)]?.need || null;
  if (k.startsWith('m_')) return RECIPES[k.slice(2)]?.need || null;
  const m = Object.values(MAT_CRAFTS).find((x) => x.out === k); return m ? m.need : null;
};
const memo: Record<string, number[]> = {};
/* 這樣東西哪幾季拿得到（0 春 1 夏 2 秋 3 冬） */
export function seasonsOf(k: string, depth = 0): number[] {
  if (memo[k]) return memo[k];
  let out = ALL;
  if (RAW[k]) out = RAW[k];
  else if (depth < 4) { const need = recipeOf(k); if (need) for (const m of Object.keys(need)) { const s = seasonsOf(m, depth + 1); out = out.filter((x) => s.includes(x)); } }
  return (memo[k] = out);
}
const SEASON = '春夏秋冬';
export const availNow = (S: GameState, k: string) => seasonsOf(k).includes(seasonOf(S.day));
/* 現在拿不到的話，回傳「梨子秋天才有」之類的提醒；拿得到或身上已經夠了回空字串 */
export function seasonNote(S: GameState, k: string, name: string, need = 1): string {
  if ((S.bag[k] || 0) >= need || availNow(S, k)) return '';
  if (k === 'melon' && seasonOf(S.day) === 3) return name + '冬天種不了，到市集買（每 7 天一次）';   /* core/daily.ts 的 MELON_WINTER */
  const s = seasonsOf(k);
  const when = s.map((x) => SEASON[x]).join('、') + '天';
  if (!s.length) return name + '現在拿不到';
  return RAW[k] ? name + when + '才有' : name + '的材料' + when + '才採得齊';
}
/* 每日委託用：今天收得到嗎（作物要這季開始夠久、或上一季就能種，才來得及長熟） */
export function questable(S: GameState, k: string): boolean {
  if (!availNow(S, k)) return false;
  const c = CROPS[k as keyof typeof CROPS];
  if (!c) return true;
  const s = seasonOf(S.day), prev = (s + 3) % 4;
  return (c.seasons as number[]).includes(prev) || dateOf(S.day) > c.days + 1;
}

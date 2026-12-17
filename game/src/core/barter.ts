/* 廣場行腳商「以物易物」：每天換三張單（同一天永遠一樣），每張單一天最多換 3 次。完全單機。 */
import { CROPS, isCrop } from '../data/crops';
import { GOODS } from '../data/goods';
import { MEAT_STALL } from '../data/town';
import { seasonOf } from './calendar';
import { addItem } from './farm';
import { rng } from './rng';
import { addStat, gainXp } from './skills';
import type { GameState } from './state';

export interface Barter { give: string; n: number; get: string; m: number; }
export const BARTER_TIMES = 3;

/* 商人要的：玩家平常自己種、養、釣、撿得到的東西 */
const WANT_ALWAYS = ['egg', 'milk', 'wool', 'fish_crucian', 'fish_carp', 'fish_grass', 'ore_copper', 'ore_iron', 'coal', 'bamboo', 'clay', 'flower', 'reed',
  'resin', 'salt', 'shell', 'seaweed', 'herb', 'mushroom', 'shrimp', 'fish_croaker'];
const WANT_SEASON: Record<number, string[]> = { 0: ['berry', 'bug_butterfly'], 1: ['bug_dragonfly', 'bug_firefly', 'berry'], 2: ['chestnut', 'pear', 'bug_cricket'], 3: ['chestnut'] };
/* 商人給的：比較難拿、或要花錢買的東西 */
const OFFER = ['meat_pork', 'meat_beef', 'meat_mutton', 'meat_chicken', 'meat_duck', 'ginseng', 'honey', 'silk', 'duck_egg', 'ore_jade', 'coral', 'truffle',
  'fish_mandarin', 'fish_shad', 'crab', 'squid', 'cloth', 'flour', 'seed_melon'];
const RARE: Record<string, number> = { ore_jade: 3, coral: 3, truffle: 4, ginseng: 3, seed_melon: 2, fish_shad: 2 };   /* 數字越大越少出現 */

/* 東西「值多少」：買得到的照買價，其他照收購價 */
function worth(k: string): number {
  const meat = MEAT_STALL.find(([m]) => m === k);
  if (meat) return meat[1];
  if (k.startsWith('seed_')) { const c = k.slice(5); return isCrop(c) ? CROPS[c].seed : 0; }
  return GOODS[k]?.sell ?? 0;
}
function wants(S: GameState): string[] {
  const s = seasonOf(S.day);
  const crops = Object.keys(CROPS).filter((c) => c !== 'melon' && (CROPS[c as keyof typeof CROPS].seasons as number[]).includes(s));
  return [...crops, ...WANT_ALWAYS, ...(WANT_SEASON[s] || [])];
}

export function barterOffers(S: GameState): Barter[] {
  const r = rng(S.day * 2654435761 + 97), W = wants(S), out: Barter[] = [], used = new Set<string>();
  let guard = 0;
  while (out.length < 3 && guard++ < 60) {
    const get = OFFER[Math.floor(r() * OFFER.length)];
    if (used.has(get) || (RARE[get] && r() * RARE[get] > 1)) continue;
    const give = W[Math.floor(r() * W.length)];
    if (used.has(give) || !GOODS[give]) continue;
    const gv = worth(get), m = gv >= 400 ? 1 : gv >= 150 ? 1 : 2;
    /* 給的東西照收購價大約是拿到的 0.8～0.95 倍：拿來換比直接賣划算一點 */
    const n = Math.max(1, Math.min(30, Math.round((gv * m * (0.8 + r() * 0.15) * (RARE[get] ? 1.4 : 1)) / GOODS[give].sell)));   /* 稀有貨要多給一點才換得到 */
    used.add(get); used.add(give);
    out.push({ give, n, get, m });
  }
  return out;
}

export function barterLeft(S: GameState, i: number): number {
  const b = S.barter;
  return BARTER_TIMES - (b && b.day === S.day ? b.n[i] || 0 : 0);
}

/* 換一次；不夠或今天換完了回傳錯誤訊息 */
export function doBarter(S: GameState, i: number): string | null {
  const o = barterOffers(S)[i];
  if (!o) return '沒有這張單';
  if (barterLeft(S, i) <= 0) return '這張單今天換完了';
  const have = Math.max(0, (S.bag[o.give] || 0) - (S.keep[o.give] || 0));
  if (have < o.n) return '不夠（要 ' + o.n + '，能拿出 ' + have + '）';
  addItem(S, o.give, -o.n); addItem(S, o.get, o.m);
  if (!S.barter || S.barter.day !== S.day) S.barter = { day: S.day, n: [] };
  S.barter.n[i] = (S.barter.n[i] || 0) + 1;
  addStat(S, 'barter'); gainXp(S, 'trade', 2);
  return null;
}

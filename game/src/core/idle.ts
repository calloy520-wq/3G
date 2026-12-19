/* 後期放置（她 12-16）：出貨箱、掌櫃自動補貨、自動飼料槽＋產物收集箱（後兩個要到木匠鋪蓋） */
import { LOTS, SHOP_TYPES } from '../data/town';
import { openOrchard } from './orchard';
import { ANIMALS, FOOD_OF } from '../data/nature';
import { GOODS } from '../data/goods';
import { addItem } from './farm';
import { loveBonus, prodOf } from './animals';
import { sellPrice } from './shop';
import { fits, shopCap, stockCount } from './business';
import { addStat, gainXp } from './skills';
import type { GameState } from './state';
import { rng } from './rng';
import { FIELD2, idx, isField } from '../world/farmMap';

/* ---------- 出貨箱：農場門口，放進去的東西隔天早上照收購價換成錢 ---------- */
export const SHIP_AT = { x: 16, y: 5 };
export const COLLECT_AT = { x: 22, y: 5 };
export const canShip = (k: string) => !!GOODS[k] && GOODS[k].sell > 0;
export function shipPut(S: GameState, k: string, n: number): number {
  const q = Math.min(n, S.bag[k] || 0); if (q <= 0 || !canShip(k)) return 0;
  addItem(S, k, -q); S.ship[k] = (S.ship[k] || 0) + q; return q;
}
export function shipTake(S: GameState, k: string): number {
  const q = S.ship[k] || 0; if (!q) return 0;
  delete S.ship[k]; addItem(S, k, q); return q;
}
export const shipValue = (S: GameState) => Object.keys(S.ship).reduce((a, k) => a + sellPrice(S, k) * S.ship[k], 0);
export function shipMorning(S: GameState): string[] {
  const n = Object.values(S.ship).reduce((a, b) => a + b, 0); if (!n) return [];
  const got = shipValue(S); S.money += got; S.ship = {}; addStat(S, 'shipped', n);
  gainXp(S, 'trade', Math.max(1, Math.floor(got / 150)));   /* 她 12-18 選：出貨箱也加經商經驗，跟店裡賣一樣算 */
  return ['📦 出貨箱的 ' + n + ' 件貨，商隊一早收走了：+' + got + ' 文。'];
}

/* ---------- 掌櫃自動補貨：只拿背簍裡標了「給掌櫃賣」的東西，扣掉「留」的數量 ---------- */
export function restockMorning(S: GameState): string[] {
  const out: string[] = [];
  for (const id of Object.keys(S.shops)) {
    const sh = S.shops[id]; if (!sh.mgr) continue;
    let room = shopCap(id, sh) - stockCount(sh), moved = 0;
    for (const k of Object.keys(S.forSale)) {
      if (room <= 0) break;
      if (!S.forSale[k] || !fits(sh, k)) continue;
      const q = Math.min((S.bag[k] || 0) - Math.min(S.bag[k] || 0, S.keep[k] || 0), room); if (q <= 0) continue;
      addItem(S, k, -q); sh.stock[k] = (sh.stock[k] || 0) + q; room -= q; moved += q;
    }
    if (moved) out.push('🏷 ' + LOTS[id].name + SHOP_TYPES[sh.type].name + '：掌櫃從家裡搬了 ' + moved + ' 件貨上架。');
  }
  return out;
}

/* ---------- 農場設施：到公輸木匠鋪蓋 ---------- */
export interface Facility { name: string; ic: string; wood: number; stone: number; money: number; desc: string; ore?: string; oreN?: number; need?: string; }
export const FACILITIES: Record<string, Facility> = {
  feeder: { name: '大草料倉＋自動飼料槽', ic: '🌾', wood: 20, stone: 30, money: 5000, desc: '點任何一間的飼料槽，把草料、桑葉存進倉裡（草料最多 ' + 200 + ' 份、桑葉最多 ' + 100 + ' 片，各間共用），每晚自動餵還沒吃的動物：雞鴨牛羊豬吃草料，蠶吃桑葉。' },
  fold: { name: '大穀倉・羊欄', ic: '🐑', wood: 25, stone: 30, money: 4000, desc: '在大穀倉裡隔出羊欄，羊住這裡，白天到東邊牧場吃草。蓋好才能到牧歌商行買羊。' },
  sty: { name: '大穀倉・豬欄', ic: '🐷', wood: 25, stone: 30, money: 4000, desc: '在大穀倉裡隔出豬欄，豬住這裡，白天到東邊牧場拱土找香菇。蓋好才能到牧歌商行買豬。' },
  barn2: { name: '擴建大穀倉', ic: '🐄', wood: 30, stone: 40, money: 6000, desc: '牛欄、羊欄、豬欄每一欄從 4 隻加到 6 隻。' },
  barn3: { name: '大穀倉再擴建', ic: '🐄', wood: 50, stone: 80, money: 15000, ore: 'ore_iron', oreN: 5, need: 'barn2', desc: '每一欄再加到 8 隻。' },
  coop2: { name: '擴建雞舍', ic: '🐔', wood: 20, stone: 30, money: 4000, desc: '雞舍變大，雞、鴨、鵝、兔、鴿每種從 10 隻加到 16 隻，屋裡也更寬。' },
  coop3: { name: '雞舍再擴建', ic: '🐔', wood: 40, stone: 60, money: 10000, ore: 'ore_iron', oreN: 3, need: 'coop2', desc: '每種再加到 24 隻，屋裡更寬敞。' },
  feeder2: { name: '擴建草料倉', ic: '🌾', wood: 25, stone: 40, money: 6000, need: 'feeder', desc: '草料倉加大：草料最多 1500 份、桑葉最多 200 片，出門幾天也不怕動物餓著。' },
  silkroom: { name: '蠶房', ic: '🐛', wood: 20, stone: 20, money: 3500, desc: '蓋在家和雞舍中間的小屋，蠶架放這裡（最多 3 箱，之後可以擴建），蠶吃桑葉。蓋好才能到牧歌商行買蠶。' },
  silkroom2: { name: '擴建蠶房', ic: '🐛', wood: 15, stone: 20, money: 4000, need: 'silkroom', desc: '多放幾層蠶架，蠶從 3 箱加到 6 箱。' },
  silkroom3: { name: '蠶房再擴建', ic: '🐛', wood: 25, stone: 40, money: 8000, ore: 'ore_iron', oreN: 3, need: 'silkroom2', desc: '蠶架擺滿整間，再加到 10 箱。' },
  field2: { name: '開墾南田', ic: '🌾', wood: 30, stone: 60, money: 8000, desc: '過橋往南那片荒地整成田：多 12 塊 3×3 的田，蓋好有些雜草石頭要自己清。' },
  orchard: { name: '開墾果園＋酒窖', ic: '🍇', wood: 30, stone: 30, money: 8000, desc: '過橋往東南那片雜樹林整成果園：24 個種果樹的位置（葡萄、蘋果、櫻桃樹苗跟西域旅商買，桃樹、柑橘樹苗在種子鋪），果樹不用澆水，10 天長大，當季每天結一顆、最多掛 3 顆。附一間酒窖（6 個酒桶），把水果、稻米、蜂蜜釀成酒。' },
  greenhouse: { name: '果園溫室', ic: '🏡', wood: 30, stone: 20, money: 10000, need: 'orchard', desc: '果樹不是當季時結果減半（兩天一顆）；蓋了溫室，四季都照常每天結一顆。裡面還有 12 個花盆能進去種花。蓋在酒窖南邊。' },
  greenhouse2: { name: '溫室加蓋', ic: '🏡', wood: 40, stone: 30, money: 15000, ore: 'ore_iron', oreN: 3, need: 'greenhouse', desc: '溫室往兩邊加蓋、架高棚架：每棵果樹最多掛 5 顆（原本 3 顆），幾天沒收也不浪費；裡面的花盆從 12 個變 30 個。' },
  cellar2: { name: '擴建酒窖', ic: '🍷', wood: 25, stone: 40, money: 10000, need: 'orchard', desc: '酒窖從 6 個酒桶加到 12 個。' },
  cellar3: { name: '酒窖再擴建', ic: '🍷', wood: 40, stone: 60, money: 15000, ore: 'ore_iron', oreN: 3, need: 'cellar2', desc: '往地下再挖一層，酒桶從 12 個加到 20 個。' },
  collector: { name: '產物收集箱', ic: '📥', wood: 15, stone: 20, money: 3000, desc: '每天早上動物的產物、雞窩的蛋自動收進箱子，箱子放在牧場門口，點一下全部拿走。' },
  collector2: { name: '收集箱加果園', ic: '📥', wood: 20, stone: 20, money: 6000, need: 'collector', desc: '果園也拉一條收集線：每天早上樹上掛的果子也自動收進牧場門口的收集箱（要先開墾果園才有果子）。' }
};
export const SILO_MAX = 600, LEAF_MAX = 100, SILO_MAX2 = 1500, LEAF_MAX2 = 200;   /* 12-19 雞舍變成最多 120 隻，她問牧草夠不夠：草料倉 200／400 → 600／1500（養滿 144 隻也撐 10 天） */
/* 草料倉擴建（12-19 她：能蓋的都要能升級）：feeder2 加大一倍 */
export const siloMax = (S: GameState) => (S.builds.feeder2 ? SILO_MAX2 : SILO_MAX);
export const leafMax = (S: GameState) => (S.builds.feeder2 ? LEAF_MAX2 : LEAF_MAX);
/* 南田開墾好：每塊田一格一格建好，撒一些雜物讓玩家自己清 */
export function openField2(S: GameState) {
  const r = rng(S.day * 7 + 3);
  for (let y = FIELD2.y0; y <= FIELD2.y1; y++) for (let x = FIELD2.x0; x <= FIELD2.x1; x++) {
    const k = idx(x, y); if (S.plots[k]) continue;
    S.plots[k] = { till: false, wet: false, grown: 0 };
    if (!isField(x, y)) continue;
    const v = r(); if (v < 0.15) S.debris[k] = 'weed'; else if (v < 0.22) S.debris[k] = 'stone'; else if (v < 0.27) S.debris[k] = 'branch';
  }
}
export const built = (S: GameState, k: string) => !!S.builds[k];
export function buildFacility(S: GameState, k: string): string | null {
  const F = FACILITIES[k]; if (!F) return '沒有這個';
  if (S.builds[k]) return '已經蓋好了';
  if (F.need && !S.builds[F.need]) return '要先蓋好' + FACILITIES[F.need].name;
  if ((S.bag.wood || 0) < F.wood || (S.bag.stone || 0) < F.stone) return '木料或石料不夠';
  if (F.ore && (S.bag[F.ore] || 0) < (F.oreN || 0)) return GOODS[F.ore].name + '不夠';
  if (S.money < F.money) return '錢不夠';
  addItem(S, 'wood', -F.wood); addItem(S, 'stone', -F.stone); if (F.ore) addItem(S, F.ore, -(F.oreN || 0)); S.money -= F.money; S.builds[k] = 1;
  if (k === 'field2') openField2(S);
  if (k === 'orchard' || k === 'greenhouse') openOrchard(S);
  return null;
}
export function siloPut(S: GameState, n: number): number {
  const q = Math.min(n, S.bag.grass || 0, siloMax(S) - S.silo); if (q <= 0) return 0;
  addItem(S, 'grass', -q); S.silo += q; return q;
}
export function leafPut(S: GameState, n: number): number {
  const q = Math.min(n, S.bag.mulberry_leaf || 0, leafMax(S) - (S.leafSilo || 0)); if (q <= 0) return 0;
  addItem(S, 'mulberry_leaf', -q); S.leafSilo = (S.leafSilo || 0) + q; return q;
}
/* 晚上（換日前）：飼料槽自動餵還沒吃的；草料倉餵雞鴨牛羊豬，桑葉格餵蠶 */
export function feederNight(S: GameState): string[] {
  if (!built(S, 'feeder')) return [];
  const out: string[] = [];
  const hungry = S.animals.filter((a) => !a.fed && !ANIMALS[a.kind].nofeed);
  for (const food of ['grass', 'mulberry_leaf'] as const) {
    const list = hungry.filter((a) => FOOD_OF(a.kind) === food); if (!list.length) continue;
    const have = food === 'grass' ? S.silo : S.leafSilo || 0, n = Math.min(list.length, have), nm = GOODS[food].name;
    for (let i = 0; i < n; i++) list[i].fed = true;
    if (food === 'grass') S.silo -= n; else S.leafSilo = have - n;
    const left = have - n;
    if (n < list.length) out.push((food === 'grass' ? '🌾 草料倉' : '🍃 桑葉') + '空了，還有 ' + (list.length - n) + ' 隻沒吃到。記得存' + nm + '。');
    else if (left < 10) out.push((food === 'grass' ? '🌾 飼料槽餵了 ' : '🍃 飼料槽餵了 ') + n + ' 隻，' + (food === 'grass' ? '草料倉' : '桑葉') + '只剩 ' + left + ' 份。');
  }
  return out;
}
/* 早上（產物出來之後）：收集箱自動收 */
export function collectMorning(S: GameState): string[] {
  if (!built(S, 'collector')) return [];
  let n = 0;
  for (const a of S.animals) if (a.ready) { const p = prodOf(a), k = 1 + loveBonus(a); S.collect[p] = (S.collect[p] || 0) + k; a.ready = false; n += k; for (let i = 0; i < k; i++) addStat(S, 'animalGoods'); }
  if (S.nest) { S.collect.egg = (S.collect.egg || 0) + S.nest; n += S.nest; S.nest = 0; }
  if (S.duckNest) { S.collect.duck_egg = (S.collect.duck_egg || 0) + S.duckNest; n += S.duckNest; S.duckNest = 0; }
  return n ? ['📥 收集箱收了 ' + n + ' 份產物，到牧場門口拿。'] : [];
}
export function collectTake(S: GameState): number {
  let n = 0; for (const k of Object.keys(S.collect)) { addItem(S, k, S.collect[k]); n += S.collect[k]; }
  S.collect = {}; return n;
}

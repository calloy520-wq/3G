/* 後期放置（她 12-16）：出貨箱、掌櫃自動補貨、自動飼料槽＋產物收集箱（後兩個要到木匠鋪蓋） */
import { ANIMALS } from '../data/nature';
import { GOODS } from '../data/goods';
import { addItem } from './farm';
import { sellPrice } from './shop';
import { fits, shopCap, stockCount } from './business';
import { addStat } from './skills';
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
  return ['📦 出貨箱的 ' + n + ' 件貨，商隊一早收走了：+' + got + ' 文。'];
}

/* ---------- 掌櫃自動補貨：只拿背簍裡標了「給掌櫃賣」的東西，扣掉「留」的數量 ---------- */
export function restockMorning(S: GameState): string[] {
  const out: string[] = [];
  for (const id of Object.keys(S.shops)) {
    const sh = S.shops[id]; if (!sh.mgr) continue;
    let room = shopCap(id) - stockCount(sh), moved = 0;
    for (const k of Object.keys(S.forSale)) {
      if (room <= 0) break;
      if (!S.forSale[k] || !fits(sh, k)) continue;
      const q = Math.min((S.bag[k] || 0) - Math.min(S.bag[k] || 0, S.keep[k] || 0), room); if (q <= 0) continue;
      addItem(S, k, -q); sh.stock[k] = (sh.stock[k] || 0) + q; room -= q; moved += q;
    }
    if (moved) out.push('🏷 掌櫃從家裡搬了 ' + moved + ' 件貨上架。');
  }
  return out;
}

/* ---------- 農場設施：到公輸木匠鋪蓋 ---------- */
export interface Facility { name: string; ic: string; wood: number; stone: number; money: number; desc: string; }
export const FACILITIES: Record<string, Facility> = {
  feeder: { name: '大草料倉＋自動飼料槽', ic: '🌾', wood: 40, stone: 30, money: 5000, desc: '草料先存進倉裡（最多 ' + 200 + ' 份），每晚自動餵還沒吃的動物。在雞舍、牛棚的飼料槽存草料。' },
  fold: { name: '羊圈', ic: '🐑', wood: 50, stone: 30, money: 4000, desc: '蓋在農場東牧區，羊住這裡（最多 4 隻），白天在東邊牧場吃草。蓋好才能到牧歌商行買羊。' },
  sty: { name: '豬圈', ic: '🐷', wood: 50, stone: 30, money: 4000, desc: '蓋在農場東牧區，豬住這裡（最多 4 隻），白天在東邊牧場拱土找香菇。蓋好才能到牧歌商行買豬。' },
  silkroom: { name: '蠶房', ic: '🐛', wood: 40, stone: 20, money: 3500, desc: '蓋在農場東牧區的小屋，蠶架放這裡（最多 3 箱）。蓋好才能到牧歌商行買蠶。' },
  field2: { name: '開墾南田', ic: '🌾', wood: 60, stone: 60, money: 8000, desc: '過橋往南那片荒地整成田：多 12 塊 3×3 的田，蓋好有些雜草石頭要自己清。' },
  collector: { name: '產物收集箱', ic: '📥', wood: 30, stone: 20, money: 3000, desc: '每天早上動物的產物、雞窩的蛋自動收進箱子，箱子放在牧場門口，點一下全部拿走。' }
};
export const SILO_MAX = 200;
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
  if ((S.bag.wood || 0) < F.wood || (S.bag.stone || 0) < F.stone) return '木料或石料不夠';
  if (S.money < F.money) return '錢不夠';
  addItem(S, 'wood', -F.wood); addItem(S, 'stone', -F.stone); S.money -= F.money; S.builds[k] = 1;
  if (k === 'field2') openField2(S);
  return null;
}
export function siloPut(S: GameState, n: number): number {
  const q = Math.min(n, S.bag.grass || 0, SILO_MAX - S.silo); if (q <= 0) return 0;
  addItem(S, 'grass', -q); S.silo += q; return q;
}
/* 晚上（換日前）：飼料槽自動餵還沒吃的 */
export function feederNight(S: GameState): string[] {
  if (!built(S, 'feeder')) return [];
  const hungry = S.animals.filter((a) => !a.fed && !ANIMALS[a.kind].nofeed);
  const n = Math.min(hungry.length, S.silo); if (!hungry.length) return [];
  for (let i = 0; i < n; i++) hungry[i].fed = true;
  S.silo -= n;
  if (n < hungry.length) return ['🌾 草料倉空了，還有 ' + (hungry.length - n) + ' 隻沒吃到。記得存草料。'];
  return S.silo < 10 ? ['🌾 飼料槽餵了 ' + n + ' 隻，草料倉只剩 ' + S.silo + ' 份。'] : [];
}
/* 早上（產物出來之後）：收集箱自動收 */
export function collectMorning(S: GameState): string[] {
  if (!built(S, 'collector')) return [];
  let n = 0;
  for (const a of S.animals) if (a.ready) { const p = ANIMALS[a.kind].product; S.collect[p] = (S.collect[p] || 0) + 1; a.ready = false; n++; addStat(S, 'animalGoods'); }
  if (S.nest) { S.collect.egg = (S.collect.egg || 0) + S.nest; n += S.nest; S.nest = 0; }
  if (S.duckNest) { S.collect.duck_egg = (S.collect.duck_egg || 0) + S.duckNest; n += S.duckNest; S.duckNest = 0; }
  return n ? ['📥 收集箱收了 ' + n + ' 份產物，到牧場門口拿。'] : [];
}
export function collectTake(S: GameState): number {
  let n = 0; for (const k of Object.keys(S.collect)) { addItem(S, k, S.collect[k]); n += S.collect[k]; }
  S.collect = {}; return n;
}

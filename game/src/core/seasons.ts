/* 12-19 四季變化（她：「全做吧，目前就是加強四季變化」）：積雪、堆雪人、後山潭結冰、四季標本集滿的獎勵。
   存檔只多一個選填欄位 S.snowmen（舊存檔沒有也能跑）；標本獎勵記在 S.story['spec_<季>']。 */
import { GOODS } from '../data/goods';
import { SPECIMENS, SPEC_SEASON_PRIZE } from '../data/nature';
import { hash } from './rng';
import { SEASONS, dateOf, seasonOf, weatherOf } from './calendar';
import { addStat } from './skills';
import type { GameState } from './state';
import type { MapData } from '../world/types';

/* ---------- 積雪：冬天下雪那天和之後兩天，地上、屋頂都是白的 ---------- */
export function snowCover(day: number): boolean {
  if (seasonOf(day) !== 3) return false;
  for (let d = day; d >= day - 2 && d >= 1; d--) { if (seasonOf(d) !== 3) break; if (weatherOf(d) === 'snow') return true; }
  return false;
}
/* 後山潭冬天結冰（瀑布底下 y6-7 水流太急不結冰） */
export const ICE_Y0 = 8;
export const lakeFrozen = (day: number, y: number) => seasonOf(day) === 3 && y >= ICE_Y0;

/* ---------- 雪人：積雪的日子農場家門口附近冒出雪堆，點了堆一個雪人，擺到冬天結束 ---------- */
export interface Snowman { k: number; v: number; d: number; }
export const SNOWMAN_MAX = 6, SNOWMAN_KINDS = 3;
const SNOWMAN_NAME = ['戴紅帽的雪人', '圍著圍巾的雪人', '插著竹掃帚的雪人'];
/* 今天的雪堆（最多 3 個）：家門口一圈草地上挑，避開雜物、擺設、已經堆好的雪人 */
export function snowPiles(S: GameState, M: MapData, near: { x0: number; x1: number; y0: number; y1: number }, busy: (k: number) => boolean): number[] {
  if (M.id !== 'farm' || !snowCover(S.day)) return [];
  const cand: number[] = [];
  for (let y = Math.max(1, near.y0); y <= Math.min(M.h - 2, near.y1); y++) for (let x = Math.max(1, near.x0); x <= Math.min(M.w - 2, near.x1); x++) {
    const k = y * M.w + x, t = M.tiles[k];
    if ((t === 'g' || t === 'G') && !busy(k) && !(S.snowmen || []).some((s) => s.k === k)) cand.push(k);
  }
  cand.sort((a, b) => hash(a, S.day) - hash(b, S.day));
  const made = (S.snowmen || []).filter((s) => s.d === S.day).length;
  return cand.slice(0, Math.max(0, 3 - made));
}
export function buildSnowman(S: GameState, k: number): string {
  if (!snowCover(S.day)) return '雪化了，堆不起來';
  const L = (S.snowmen ||= []);
  if (L.some((s) => s.k === k)) return '';
  if (S.energy < 2) return '累壞了，回家睡一覺吧';
  S.energy -= 2;
  const v = Math.floor(hash(k, S.day + L.length) * SNOWMAN_KINDS);
  L.push({ k, v, d: S.day }); if (L.length > SNOWMAN_MAX) L.shift();
  addStat(S, 'snowman');
  return '⛄ 滾了兩顆大雪球疊起來……堆好一個' + SNOWMAN_NAME[v] + '！會站到冬天結束（體力 -2）';
}

/* ---------- 早上：雪人在春天融化、四季標本集滿一季給獎勵、換季的景色 ---------- */
export const specOf = (s: number) => SPECIMENS[s].map((x) => x.k);
export const SPEC_ALL = [0, 1, 2, 3].flatMap(specOf);
export function seasonMorning(S: GameState): string[] {
  const out: string[] = [], s = seasonOf(S.day);
  if (S.snowmen?.length && s !== 3) { S.snowmen = []; out.push('☀️ 天氣回暖，門口的雪人都化成一攤水了。明年冬天再堆吧。'); }
  for (let i = 0; i < 4; i++) {
    if (S.story['spec_' + i] || !specOf(i).every((k) => S.dex?.[k])) continue;
    S.story['spec_' + i] = S.day; S.money += SPEC_SEASON_PRIZE; S.rep = (S.rep || 0) + 2;
    out.push('📚 ' + SEASONS[i] + '天的標本集齊了！（' + specOf(i).map((k) => GOODS[k].name).join('、') + '）鎮長府聽說後送來 2 貫獎勵，聲望 +2。');
  }
  if (!S.story.spec_all && SPEC_ALL.every((k) => S.dex?.[k])) {
    S.story.spec_all = S.day; (S.decorBag ||= {}).specframe = (S.decorBag.specframe || 0) + 1;
    out.push('🖼 四季的標本全部集齊了！司徒霽替妳裱了一個「四季標本框」，放在布置的背簍裡，可以掛在家裡。');
  }
  if (dateOf(S.day) === 1 && s === 2) out.push('🍁 秋天的後山落了一地紅葉，地上常有楓葉、銀杏葉可以撿；野花開成了野菊，桂花樹也開了。');
  if (dateOf(S.day) === 1 && s === 3) out.push('❄️ 冬天了：後山潭結了冰，可以鑿冰洞冰釣；竹叢底下挖得到冬筍、梅樹開花了；下雪的日子家門口能堆雪人。');
  return out;
}

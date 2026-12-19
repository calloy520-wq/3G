/* 後山「四季飄飄」點泡泡小遊戲（她要倒數計時、點小氣泡；有稀有度；不用天天玩，隔幾天能玩一次，不玩也沒差）
   後山入口旁的牌子點了開始：20 秒內畫面飄上來的泡泡點破就拿。泡泡裡裝當季的東西（春 花瓣、夏 螢火蟲、秋 楓葉、冬 雪花）。
   普通泡泡＝文錢，稀有＝當季標本，珍稀＝這季最少見的標本＋賞錢。玩過要等 DRIFT_GAP 天，只記 S.story.drift（玩的那天）。 */
import { SPECIMENS } from '../data/nature';
import { GOODS } from '../data/goods';
import { seasonOf } from './calendar';
import { addItem } from './farm';
import { addStat } from './skills';
import type { GameState } from './state';

export const DRIFT_GAP = 4, DRIFT_SEC = 20;
export const DRIFT_COIN = 10, DRIFT_EPIC_COIN = 300;
export type Tier = 'common' | 'rare' | 'epic';
/* 冒出來時抽稀有度：普通 72%、稀有 23%、珍稀 5% */
export const TIER_ODDS: [Tier, number][] = [['common', 0.72], ['rare', 0.23], ['epic', 0.05]];
export const TIER_NAME: Record<Tier, string> = { common: '普通', rare: '稀有', epic: '珍稀' };
export const DRIFT_ICON = ['🌸', '✨', '🍁', '❄️'];
export const DRIFT_THEME = ['春風吹落的花瓣', '夏夜的螢火蟲', '秋風捲起的楓葉', '冬天飄下的雪花'];

export function pickTier(r: number): Tier { let w = r; for (const [t, p] of TIER_ODDS) { if (w < p) return t; w -= p; } return 'common'; }
/* 這季最少見的標本（珍稀泡泡給的）；雪晶平常只有下雪天撿得到，泡泡裡也能拿 */
export function epicSpec(s: number): string { return SPECIMENS[s].slice().sort((a, b) => a.w - b.w)[0].k; }
export function rareSpec(s: number, r: number): string {
  const pool = SPECIMENS[s].filter((x) => x.k !== epicSpec(s)), tot = pool.reduce((a, x) => a + x.w, 0);
  let w = r * tot; for (const p of pool) { if (w < p.w) return p.k; w -= p.w; } return pool[0].k;
}

export const driftLast = (S: GameState) => S.story.drift || 0;
export const driftReady = (S: GameState) => !driftLast(S) || S.day - driftLast(S) >= DRIFT_GAP;
export const driftNext = (S: GameState) => driftLast(S) + DRIFT_GAP;

/* 開始一局：記下今天玩過（中途關掉也算玩過，免得重開刷獎） */
export function driftStart(S: GameState): boolean { if (!driftReady(S)) return false; S.story.drift = S.day; addStat(S, 'drift'); return true; }

/* 點破一顆泡泡：當場給東西，回一句短字（泡泡上飄字用） */
export function driftPop(S: GameState, tier: Tier, r = Math.random()): string {
  const s = seasonOf(S.day);
  if (tier === 'common') { S.money += DRIFT_COIN; return '+' + DRIFT_COIN + ' 文'; }
  const k = tier === 'rare' ? rareSpec(s, r) : epicSpec(s);
  addItem(S, k, 1);
  if (tier === 'epic') { S.money += DRIFT_EPIC_COIN; addStat(S, 'driftEpic'); }
  return GOODS[k].name + (tier === 'epic' ? '＋' + DRIFT_EPIC_COIN + ' 文' : '');
}

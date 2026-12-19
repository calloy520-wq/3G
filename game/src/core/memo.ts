/* 日記（每天自動記一則）、圖鑑（拿過的東西）、角色間小劇情 */
import { CATS, catItems, type Cat } from '../data/cats';
import { DUO, type Duo } from '../data/duo';
import { GOODS } from '../data/goods';
import { CAST } from '../data/cast';
import { castOf, isOut, npc } from './people';
import { hash } from './rng';
import type { GameState } from './state';

const nm = (id: string) => castOf(id).name;

/* ---------- 日記：睡覺時把今天寫下來（最多留 120 天） ---------- */
const DIARY_STATS: [string, string, string][] = [['harvest', '收成', '株'], ['fish', '釣到', '條魚'], ['bugs', '抓到', '隻蟲'], ['cleared', '清了', '處雜物'], ['forage', '採集', '次'], ['cooked', '做了', '道菜'], ['quests', '交了', '件委託'], ['diceWins', '骰坊贏了', '把'], ['relic', '挖到', '件古物']];
/* 今天發生的劇情：記一筆，睡覺時寫進日記（試玩 12-15：有劇情那天也寫「平平靜靜」） */
export function memoNote(S: GameState, t: string) { const T = (S.today ||= []); if (!T.includes(t)) T.push(t); }
export function diaryWrite(S: GameState, passedOut: boolean) {
  const parts: string[] = [], base = S.diarySnap || {};
  const ev = S.today || []; S.today = [];
  for (const [k, verb, unit] of DIARY_STATS) { const d = (S.stats[k] || 0) - (base[k] || 0); if (d > 0) parts.push(verb + ' ' + d + ' ' + unit); }
  const earn = (S.stats.shipped || 0) + (S.stats.shopIncome || 0) - (base.shipped || 0) - (base.shopIncome || 0);
  if (earn > 0) parts.push('進帳 ' + earn + ' 文');
  const talked = CAST.filter((c) => S.npc[c.id]?.talkDay === S.day).map((c) => c.name);
  if (talked.length) parts.push('和' + talked.slice(0, 4).join('、') + (talked.length > 4 ? '等人' : '') + '說了話');
  const text = (ev.length ? ev.join('；') + '。' : '') + (parts.length ? parts.join('，') + '。' : ev.length ? '' : '平平靜靜的一天。');
  S.diary = (S.diary || []).concat([{ day: S.day, text: text + (passedOut ? '（在外面睡著了）' : '') }]).slice(-120);
  S.diarySnap = { ...S.stats };
}

/* ---------- 圖鑑：背簍裡出現過的東西都記下來 ---------- */
/* 圖鑑分類＝data/cats.ts 的 14 類（材料不列） */
/* 四季標本（秋冬串，她要的新圖鑑）另外一頁：分類上算寶物（珍寶閣收），圖鑑裡獨立列，不跟寶物重複算 */
const isSpec = (k: string) => GOODS[k]?.kind === 'specimen';
export const DEX_KINDS: [string, string][] = [...CATS.filter(([c]) => c !== 'mat'), ['specimen', '🍂 四季標本']];
export function dexScan(S: GameState): number {
  const D = (S.dex ||= {}); let n = 0;
  for (const k of Object.keys(S.bag)) if (S.bag[k] > 0 && GOODS[k] && !D[k]) { D[k] = 1; n++; }
  return n;
}
export const dexHas = (S: GameState, k: string) => !!S.dex?.[k];
export const dexOf = (kind: string) => (kind === 'specimen' ? Object.keys(GOODS).filter(isSpec) : catItems(kind as Cat).filter((k) => !isSpec(k)));

/* ---------- 角色間小劇情：進鎮上時偶爾碰到（一天最多一段） ---------- */
export function duoToday(S: GameState): Duo | null {
  if (S.story.duoDay === S.day || hash(S.day, 71) < 0.4) return null;
  return DUO.find((d) => !S.story['duo_' + d.key] && d.ids.every((id) => npc(S, id).met && npc(S, id).aff >= 20 && isOut(S, id))) || null;
}
export function duoDone(S: GameState, d: Duo) { S.story.duoDay = S.day; S.story['duo_' + d.key] = S.day; (S.storyLog ||= []).push('小劇情　' + d.title + '（' + d.ids.map(nm).join('、') + '）'); }

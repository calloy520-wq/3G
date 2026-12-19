/* 第二部：桃源縣（她 12-16 大更新 B）。成為桃源鎮主之後接著走的四章：
   第七章 天下物產會 → 第八章 商路上的山賊 → 第九章 大旱 → 終章 桃源縣。
   進度存在 S.story.p2（雙數 0/2/4/6＝等第 n/2 章開頭劇情；單數＝要交東西；8＝全部完成），等待天數在 S.story.p2at。到鎮長府交差。 */
import { itemName } from '../data/items';
import { STORY2 } from '../data/story2';
import { moneyText } from './calendar';
import { addAff, npc } from './people';
import type { GameState } from './state';
import type { StoryEv } from './story';
import { addRep } from './town';
import { isRipe } from './farm';
import { seasonNote } from './avail';

interface Need { items: [string, number][]; money?: number; mine?: number; rep?: number; aff?: [string, number]; }
interface Chap { key: string; title: string; need: (S: GameState) => Need; goal: string; reward: (S: GameState) => string; wait: number; }

export const CHAPS: Chap[] = [
  { key: 'fair', title: '第七章　天下物產會', wait: 3, goal: '州府物產會：交給鎮長府玉石 2、金瓜 3、補品 1',
    need: () => ({ items: [['ore_jade', 2], ['melon', 3], ['tonic', 1]] }),
    reward: (S) => { S.money += 10000; addRep(S, 15); addAff(S, 'mayor', 10); return '物產會頭名：賞金 ' + moneyText(10000) + '・聲望 +15・程硯之好感 +10'; } },
  { key: 'road', title: '第八章　商路上的山賊', wait: 4, goal: '商路被山賊截了：交給鎮長府鐵礦 10、煤炭 5，讓鐵英姊打兵器',
    need: () => ({ items: [['ore_iron', 10], ['coal', 5]] }),
    reward: (S) => { S.money += 8000; addRep(S, 15); addAff(S, 'smith', 10); addAff(S, 'scar', 10); return '商路通了：商隊謝禮 ' + moneyText(8000) + '・聲望 +15・鐵英、三郎好感 +10'; } },
  { key: 'drought', title: '第九章　大旱', wait: 4, goal: '大旱：下到礦坑最深的第 5 層找地下水脈，再出 20 貫修水渠',
    need: () => ({ items: [], money: 20000, mine: 5 }),
    reward: (S) => { addRep(S, 20); addAff(S, 'seed', 10); addAff(S, 'doctor', 10); S.story.canal = 1; return '水渠通了：聲望 +20・青禾、白芷好感 +10・以後田裡每天早上都有人幫忙澆一半'; } },
  { key: 'county', title: '第二部終章　桃源縣', wait: 5, goal: '州府要升格桃源鎮：聲望再加 30、程硯之好感 80',
    need: (S) => ({ items: [], rep: (S.story.p2rep || 0) + 30, aff: ['mayor', 80] }),
    reward: (S) => { S.money += 30000; addRep(S, 30); S.story.county = 1; return '桃源縣成立！妳成了「桃源縣主」・賞金 ' + moneyText(30000) + '・聲望 +30'; } }
];

const isTonic = (k: string) => /^h_(lob|truf|coral|dragon)tonic$/.test(k) || k === 'h_truffchick';
const have = (S: GameState, k: string) => k === 'tonic' ? Object.keys(S.bag).filter(isTonic).reduce((n, x) => n + S.bag[x], 0) : S.bag[k] || 0;
const name = (k: string) => k === 'tonic' ? '補品' : itemName(k);
export const p2 = (S: GameState) => S.story.p2 || 0;
export const p2Chap = (S: GameState) => CHAPS[Math.floor((p2(S) - 1) / 2)];
export const p2Open = (S: GameState) => p2(S) % 2 === 1 && p2(S) < CHAPS.length * 2;

/* 上方條的目標 */
export function p2Goal(S: GameState): string {
  if (!S.story.lord) return '';
  const n = p2(S);
  if (n >= CHAPS.length * 2) return '';
  if (n % 2 === 0) { const d = Math.max(1, (S.story.p2at || S.day + 3) - S.day); return n === 0 ? '桃源鎮越來越熱鬧了（約 ' + d + ' 天後州府來信）' : '休息一下，好好過日子（約 ' + d + ' 天後鎮上有事）'; }
  const c = p2Chap(S); return c ? c.goal + '（' + needText(S) + '）' : '';
}
export function needText(S: GameState): string {
  const c = p2Chap(S); if (!c) return ''; const N = c.need(S), out: string[] = [];
  for (const [k, n] of N.items) { const sn = have(S, k) >= n ? '' : seasonNote(S, k, name(k), n); out.push(name(k) + ' ' + Math.min(n, have(S, k)) + '／' + n + (sn ? '（⏳ ' + sn + '）' : '')); }
  if (N.money) out.push('錢 ' + moneyText(Math.min(S.money, N.money)) + '／' + moneyText(N.money));
  if (N.mine) out.push('礦坑最深 ' + Math.min(N.mine, S.mine?.best || 0) + '／' + N.mine + ' 層');
  if (N.rep) out.push('聲望 ' + Math.min(N.rep, Math.round(S.rep || 0)) + '／' + N.rep);
  if (N.aff) out.push('好感 ' + Math.min(N.aff[1], npc(S, N.aff[0]).aff) + '／' + N.aff[1]);
  return out.join('、');
}
export function p2Ok(S: GameState): boolean {
  if (!p2Open(S)) return false;
  const N = p2Chap(S).need(S);
  return N.items.every(([k, n]) => have(S, k) >= n) && (!N.money || S.money >= N.money) && (!N.mine || (S.mine?.best || 0) >= N.mine)
    && (!N.rep || (S.rep || 0) >= N.rep) && (!N.aff || npc(S, N.aff[0]).aff >= N.aff[1]);
}

/* 早上：開頭劇情（終章結束 3 天後開始，之後每章交差後隔幾天） */
export function p2Morning(S: GameState): StoryEv | null {
  if (!S.story.lord) return null;
  const n = p2(S);
  if (n === 0 && !S.story.p2at) { S.story.p2at = S.day + 3; return null; }
  if (n % 2 === 0) {
    if (n >= CHAPS.length * 2 || S.day < (S.story.p2at || 0)) return null;
    const c = CHAPS[n / 2];
    return { key: 'p2_' + c.key, lines: STORY2[c.key], banner: '📜 ' + c.title + '：' + c.goal,
      done: () => { S.story.p2 = n + 1; if (c.key === 'county') S.story.p2rep = Math.round(S.rep || 0); log(S, c.title + '開始'); } };
  }
  return null;
}
/* 鎮長府交差 */
export function p2Deliver(S: GameState): StoryEv | null {
  if (!p2Ok(S)) return null;
  const c = p2Chap(S), N = c.need(S);
  for (const [k, n] of N.items) take(S, k, n);
  if (N.money) S.money -= N.money;
  const msg = c.reward(S), n = p2(S);
  return { key: 'p2_' + c.key + '_win', lines: STORY2[c.key + '_win'], banner: '📜 ' + c.title + '完成：' + msg,
    done: () => { S.story.p2 = n + 1; S.story.p2at = S.day + (CHAPS[Math.floor((n + 1) / 2)]?.wait || 0); log(S, c.title + '：' + msg); } };
}
function take(S: GameState, k: string, n: number) {
  const keys = k === 'tonic' ? Object.keys(S.bag).filter(isTonic) : [k];
  for (const x of keys) { if (n <= 0) break; const q = Math.min(n, S.bag[x] || 0); S.bag[x] -= q; n -= q; if (!S.bag[x]) delete S.bag[x]; }
}
function log(S: GameState, t: string) { S.storyLog = (S.storyLog || []).concat([t]).slice(-30); }

/* 第九章修好水渠：每天早上田裡一半的格子自動澆好 */
export function canalMorning(S: GameState): string[] {
  if (!S.story.canal) return [];
  const ks = Object.keys(S.plots).map(Number).filter((k) => S.plots[k].crop && !S.plots[k].wet && !isRipe(S.plots[k]));   /* 熟了的不用澆（12-18：原本一半水澆到能收的田上） */
  ks.slice(0, Math.ceil(ks.length / 2)).forEach((k) => { S.plots[k].wet = true; });
  return ks.length ? ['💧 水渠的水流進田裡，澆好了 ' + Math.ceil(ks.length / 2) + ' 格。'] : [];
}

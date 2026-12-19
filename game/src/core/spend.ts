/* 花錢的地方（12-19 她：「要有個地方讓玩家可以爽爽花錢」、四種都做、不要太亂 → 全收在鎮長府的「🏮 建設與請客」一個面板）
   ① 捐錢建設桃源鎮：一項一項照順序蓋，蓋好加聲望、人口（客人和租金跟著多）
   ② 包場請客：在醉月酒館擺席請全鎮，一天一次，認識的人好感一起加
   只記在 S.story（pj_<代號>＝哪天蓋的、feastDay＝上次請客那天、feasts＝請過幾次），不加存檔欄位。 */
import { CAST } from '../data/cast';
import { addAff, npc } from './people';
import { addStat } from './skills';
import type { GameState } from './state';
import { addRep } from './town';

export interface Project { k: string; name: string; ic: string; cost: number; rep: number; pop: number; desc: string; done: string; }
export const PROJECTS: Project[] = [
  { k: 'bridge', name: '重修鎮口石橋', ic: '🌉', cost: 30000, rep: 2, pop: 8, desc: '木橋換成石橋，牛車也過得去', done: '石橋落成那天，趕集的牛車排到了鎮外。' },
  { k: 'lantern', name: '沿街掛紅燈籠', ic: '🏮', cost: 50000, rep: 2, pop: 10, desc: '入夜整條街都亮著，晚上也有人逛', done: '天一黑，整條街的燈籠一盞一盞亮起來，孩子們追著燈影跑。' },
  { k: 'well', name: '廣場打一口新井', ic: '⛲', cost: 80000, rep: 3, pop: 12, desc: '街坊不用再到河邊挑水', done: '第一桶井水打上來，清得見底。街坊排隊來嚐一口。' },
  { k: 'stage', name: '蓋戲台', ic: '🎭', cost: 150000, rep: 4, pop: 18, desc: '逢年過節有戲班子來唱戲', done: '戲台開鑼，鑼鼓聲傳到鎮外，鄰村的人都趕來看。' },
  { k: 'school', name: '辦書院', ic: '📚', cost: 300000, rep: 6, pop: 25, desc: '鎮上的孩子有地方念書', done: '書院掛匾那天，朗朗讀書聲從窗子裡飄出來。' },
  { k: 'temple', name: '翻修土地廟', ic: '⛩', cost: 500000, rep: 8, pop: 35, desc: '香火鼎盛，外地香客都來拜', done: '新廟落成，香客把廟口擠得水洩不通。' },
  { k: 'gate', name: '起造鎮門樓', ic: '🏯', cost: 1000000, rep: 12, pop: 50, desc: '桃源鎮有了像樣的門面，商隊都願意繞過來', done: '三層高的門樓立在鎮口，「桃源」兩個大字是鎮長親手寫的。' }
];
export const projectDone = (S: GameState, k: string) => !!S.story['pj_' + k];
export const projectsDone = (S: GameState) => PROJECTS.filter((p) => projectDone(S, p.k)).length;
export const nextProject = (S: GameState): Project | null => PROJECTS.find((p) => !projectDone(S, p.k)) || null;
/* 捐錢蓋下一項：回傳錯誤訊息，成功回 null */
export function fundProject(S: GameState): string | null {
  const p = nextProject(S); if (!p) return '都蓋好了';
  if (S.money < p.cost) return '錢不夠';
  S.money -= p.cost; S.story['pj_' + p.k] = S.day; S.story.pop = (S.story.pop || 0) + p.pop;
  addRep(S, p.rep); addAff(S, 'mayor', 3); addStat(S, 'donated', p.cost);
  return null;
}

export interface Feast { k: string; name: string; ic: string; cost: number; aff: number; rep: number; desc: string; }
export const FEASTS: Feast[] = [
  { k: 'small', name: '請街坊吃頓便飯', ic: '🍚', cost: 3000, aff: 1, rep: 0, desc: '幾桌家常菜' },
  { k: 'big', name: '包下酒館擺宴', ic: '🍶', cost: 12000, aff: 2, rep: 1, desc: '十桌好酒好菜' },
  { k: 'grand', name: '全鎮流水席', ic: '🎉', cost: 40000, aff: 3, rep: 2, desc: '從街頭擺到街尾，來的都是客' }
];
export const feastToday = (S: GameState) => S.story.feastDay === S.day;
/* 請客：一天一次；認識的人好感都加。回傳來了幾位，失敗回錯誤訊息 */
export function holdFeast(S: GameState, k: string): number | string {
  const f = FEASTS.find((x) => x.k === k); if (!f) return '沒有這種席';
  if (feastToday(S)) return '今天已經請過了，明天再請';
  if (S.money < f.cost) return '錢不夠';
  S.money -= f.cost; S.story.feastDay = S.day; S.story.feasts = (S.story.feasts || 0) + 1;
  let n = 0;
  for (const c of CAST) if (S.npc[c.id]?.met) { addAff(S, c.id, f.aff); n++; }
  if (f.rep) addRep(S, f.rep);
  addStat(S, 'feastSpent', f.cost);
  return n;
}
export const metCount = (S: GameState) => CAST.filter((c) => npc(S, c.id).met).length;

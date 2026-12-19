/* 花錢的地方（12-19 她：「要有個地方讓玩家可以爽爽花錢」、四種都做、不要太亂 → 全收在鎮長府的「🏮 建設與請客」一個面板）
   ① 捐錢建設桃源鎮：一項一項照順序蓋，蓋好加聲望、人口（客人和租金跟著多）
   ② 包場請客：在醉月酒館擺席請全鎮，一天一次，認識的人好感一起加
   只記在 S.story（pj_<代號>＝哪天蓋的、feastDay＝上次請客那天、feasts＝請過幾次），不加存檔欄位。 */
import { CAST } from '../data/cast';
import { addAff, npc } from './people';
import { addStat } from './skills';
import type { GameState } from './state';
import { addRep } from './town';

export interface Project { k: string; name: string; ic: string; cost: number; rep: number; pop: number; desc: string; done: string; scene: string; }
export const PROJECTS: Project[] = [
  { k: 'bridge', name: '重修鎮口石橋', ic: '🌉', cost: 30000, rep: 2, pop: 8, desc: '木橋換成石橋，牛車也過得去', done: '石橋落成那天，趕集的牛車排到了鎮外。', scene: '公輸妍把木槌往橋欄上一擱，兩手叉腰：「石頭是我一塊一塊量的，牛車來十輛也壓不垮。」橋頭繫著的大紅花，被河風吹得一晃一晃。' },
  { k: 'lantern', name: '沿街掛紅燈籠', ic: '🏮', cost: 50000, rep: 2, pop: 10, desc: '入夜整條街都亮著，晚上也有人逛', done: '天一黑，整條街的燈籠一盞一盞亮起來，孩子們追著燈影跑。', scene: '天快黑了，柳如煙踮起腳，把最後一盞燈籠掛上屋簷。整條街一盞接一盞亮起來，她回頭一笑：「這下晚上也有客人上門了。」' },
  { k: 'well', name: '廣場打一口新井', ic: '⛲', cost: 80000, rep: 3, pop: 12, desc: '街坊不用再到河邊挑水', done: '第一桶井水打上來，清得見底。街坊排隊來嚐一口。', scene: '林翠微捧著第一桶井水，清得見底。「不用再跑河邊挑水了！」街坊排著隊，等著嚐一口。' },
  { k: 'stage', name: '蓋戲台', ic: '🎭', cost: 150000, rep: 4, pop: 18, desc: '逢年過節有戲班子來唱戲', done: '戲台開鑼，鑼鼓聲傳到鎮外，鄰村的人都趕來看。', scene: '戲台開鑼第一天，蘇媚兒上去跳了開場舞。綵帶在紅柱子之間飛，台下叫好的聲音傳到了鎮外。' },
  { k: 'school', name: '辦書院', ic: '📚', cost: 300000, rep: 6, pop: 25, desc: '鎮上的孩子有地方念書', done: '書院掛匾那天，朗朗讀書聲從窗子裡飄出來。', scene: '書院開課的第一個早上，司徒霽捧著書站在窗邊，銀杏的影子落在一排排新書桌上。朗朗讀書聲，從窗子裡飄了出去。' },
  { k: 'temple', name: '翻修土地廟', ic: '⛩', cost: 500000, rep: 8, pop: 35, desc: '香火鼎盛，外地香客都來拜', done: '新廟落成，香客把廟口擠得水洩不通。', scene: '新廟落成那天，白芷在香爐前合起雙手，替全鎮的人求了一句平安。香煙慢慢繞上了新鋪的黃瓦。' },
  { k: 'gate', name: '起造鎮門樓', ic: '🏯', cost: 1000000, rep: 12, pop: 50, desc: '桃源鎮有了像樣的門面，商隊都願意繞過來', done: '三層高的門樓立在鎮口，商隊遠遠就看得見。', scene: '三層高的門樓立在鎮口。程硯之站在底下抬頭看了很久，才輕聲說：「桃源鎮，總算有個像樣的門面了。」' }
];
/* 完工大圖（12-19 她：每項完工要有劇情大圖、每張一位相關角色）：assets/cg/pj_<代號>.webp */
export const projectCg = (k: string) => 'cg/pj_' + k + '.webp';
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

/* 蓋好的建設長在鎮上地圖（12-19 她要）：圖 assets/props/pj_<代號>.webp（Gemini 直接出透明，歐陸童話風，跟鎮上房子同一套）。
   只看 S.story.pj_*，所以舊存檔已經蓋好的進鎮上就看得到。solid＝擋路的格子 [x0,y0,x1,y1]；石橋是平貼的、可以走。
   南岸這幾塊（戲台、書院、廟、門樓）在 world/villageMap.ts 留空不長樹，之後別放別的東西。 */
export interface SiteProp { x: number; y: number; w: number; sc: number; flat?: boolean; }
export const PROJECT_SITES: Record<string, { props: SiteProp[]; solid: [number, number, number, number][] }> = {
  bridge: { props: [{ x: 28, y: 25, w: 2, sc: 2.2, flat: true }], solid: [] },
  lantern: { props: [4, 11, 18, 39, 46, 53].map((x) => ({ x, y: 14, w: 1, sc: 1 })), solid: [] },
  well: { props: [{ x: 22, y: 10, w: 1, sc: 1.5 }], solid: [[22, 10, 22, 10]] },
  stage: { props: [{ x: 41, y: 27, w: 4, sc: 4.3 }], solid: [[41, 26, 44, 27]] },
  school: { props: [{ x: 32, y: 27, w: 4, sc: 4.3 }], solid: [[32, 26, 35, 27]] },
  temple: { props: [{ x: 20, y: 27, w: 3, sc: 3.5 }], solid: [[20, 26, 22, 27]] },
  gate: { props: [{ x: 27, y: 28, w: 4, sc: 5 }], solid: [[26, 28, 27, 28], [30, 28, 31, 28]] }
};
export const SITE_KEEP: [number, number, number, number][] = [[40, 25, 45, 27], [31, 25, 36, 27], [19, 25, 23, 27], [25, 25, 32, 28]];
export function projectProps(S: GameState): (SiteProp & { img: string; ic: string })[] {
  const out: (SiteProp & { img: string; ic: string })[] = [];
  for (const p of PROJECTS) if (projectDone(S, p.k)) for (const q of PROJECT_SITES[p.k].props) out.push({ ...q, img: 'props/pj_' + p.k + '.webp', ic: p.ic });
  return out;
}
/* 這一格是不是蓋好的建設（擋路、點了會說是什麼） */
export function projectAt(S: GameState, x: number, y: number): Project | null {
  for (const p of PROJECTS) if (projectDone(S, p.k) && PROJECT_SITES[p.k].solid.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) return p;
  return null;
}

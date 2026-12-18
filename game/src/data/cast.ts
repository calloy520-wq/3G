import { FEM } from '../core/allf';
/* 角色登場規劃（單機版，2026-12-11 Alsea 交給我們決定：一開始不要太多人，有些人晚點來、也可以完全沒戲份）。
   main＝有完整台詞、選項、個人劇情、可以結婚；minor＝店家或路人，只有短台詞；later＝第二批，晚一點才登場（debut 天數；0＝跟著主線出場：狄三郎第一章後、錢家兩人第三章後）。
   debut＝第幾天第一次見到（新手期一天介紹一位，不會一次湧進來）。 */
export type CastTier = 'main' | 'minor' | 'later';
export interface CastEntry { id: string; name: string; role: string; tier: CastTier; debut: number; male?: boolean; }

/* male：12-17 她定把這 10 位永久改成男生（情侶 8 位、錢家 2 位不動） */
/* 全女版（設定開關）時 20 位都是女生 */
const M = !FEM;
/* 一般版是男生的 10 位（不管全女版開關）：給「舊規則」這類要跟著存檔、不能因切換開關而變的判斷用 */
export const MALE_IN_M = new Set(['hongling', 'seed', 'xue', 'mayor', 'ranch', 'xiangning', 'xiaotao', 'madam', 'black', 'scar']);
export const ta = (id: string) => (CAST.find((c) => c.id === id)?.male ? '他' : '她');   /* 他／她 */
export const CAST: CastEntry[] = [
  { id: 'hongling', name: '燕長纓', role: '剛下山的少俠，幫妳開墾田地', tier: 'main', debut: 2, male: M },
  { id: 'seed', name: '蘇青禾', role: '種子鋪老闆', tier: 'main', debut: 1, male: M },
  { id: 'cuiwei', name: '林翠微', role: '後山獵戶，教妳釣魚', tier: 'main', debut: 4 },
  { id: 'doctor', name: '白芷', role: '醫館大夫', tier: 'main', debut: 6 },
  { id: 'xue', name: '司徒霽', role: '會算帳的帳房書生', tier: 'main', debut: 9, male: M },
  { id: 'mayor', name: '程硯之', role: '年輕鎮長，主線的委託人', tier: 'minor', debut: 1, male: M },
  { id: 'carpenter', name: '公輸妍', role: '木匠，蓋房子', tier: 'minor', debut: 3 },
  { id: 'smith', name: '劉鐵英', role: '鐵匠，升級工具', tier: 'minor', debut: 3 },
  { id: 'ranch', name: '秦牧歌', role: '牧歌商行，賣動物', tier: 'minor', debut: 7, male: M },
  { id: 'tavern', name: '柳如煙', role: '醉月酒館老闆娘', tier: 'minor', debut: 5 },
  { id: 'xiangning', name: '沈清弦', role: '琵琶琴師', tier: 'later', debut: 16, male: M },
  { id: 'meier', name: '蘇媚兒', role: '舞姬', tier: 'later', debut: 18 },
  { id: 'lengyue', name: '冷月', role: '劍客', tier: 'later', debut: 20 },
  { id: 'xiaotao', name: '小松', role: '勤快的小廝', tier: 'later', debut: 14, male: M },
  { id: 'madam', name: '溫晚舟', role: '香凝閣閣主（隱藏角色）', tier: 'later', debut: 0, male: M },
  { id: 'casino', name: '尹玲瓏', role: '金骰坊莊家', tier: 'later', debut: 10 },
  { id: 'black', name: '影七', role: '黑街商人，話很少', tier: 'later', debut: 12, male: M },
  { id: 'scar', name: '狄三郎', role: '護院，以前是鏢師', tier: 'later', debut: 0, male: M },
  { id: 'qianmom', name: '錢金鈴', role: '黃金樓老闆娘，把姐夫家的寶兒帶回家', tier: 'later', debut: 0 },
  { id: 'qiandau', name: '錢寶兒', role: '錢金鈴帶回家的大小姐，愛做點心', tier: 'later', debut: 0 }
];

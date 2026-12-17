/* 角色登場規劃（單機版，2026-12-11 Alsea 交給我們決定：一開始不要太多人，有些人晚點來、也可以完全沒戲份）。
   main＝有完整台詞、選項、個人劇情、可以結婚；minor＝店家或路人，只有短台詞；later＝第二批，晚一點才登場（debut 天數；0＝跟著主線出場：狄三娘第一章後、錢家兩人第三章後）。
   debut＝第幾天第一次見到（新手期一天介紹一位，不會一次湧進來）。 */
export type CastTier = 'main' | 'minor' | 'later';
export interface CastEntry { id: string; name: string; role: string; tier: CastTier; debut: number; }

export const CAST: CastEntry[] = [
  { id: 'hongling', name: '燕紅綾', role: '剛下山的俠女，幫妳開墾田地', tier: 'main', debut: 2 },
  { id: 'seed', name: '蘇青禾', role: '種子鋪老闆娘', tier: 'main', debut: 1 },
  { id: 'cuiwei', name: '林翠微', role: '後山獵戶，教妳釣魚', tier: 'main', debut: 4 },
  { id: 'doctor', name: '白芷', role: '醫館大夫', tier: 'main', debut: 6 },
  { id: 'xue', name: '司徒雪', role: '會算帳的小掌櫃', tier: 'main', debut: 9 },
  { id: 'mayor', name: '程婉', role: '鎮長，主線的委託人', tier: 'minor', debut: 1 },
  { id: 'carpenter', name: '公輸妍', role: '木匠，蓋房子', tier: 'minor', debut: 3 },
  { id: 'smith', name: '劉鐵英', role: '鐵匠，升級工具', tier: 'minor', debut: 3 },
  { id: 'ranch', name: '秦牧歌', role: '牧歌商行，賣動物', tier: 'minor', debut: 7 },
  { id: 'tavern', name: '柳如煙', role: '醉月酒館老闆娘', tier: 'minor', debut: 5 },
  { id: 'xiangning', name: '沈香凝', role: '琵琶名手', tier: 'later', debut: 16 },
  { id: 'meier', name: '蘇媚兒', role: '舞姬', tier: 'later', debut: 18 },
  { id: 'lengyue', name: '冷月', role: '劍客', tier: 'later', debut: 20 },
  { id: 'xiaotao', name: '小桃', role: '勤快的侍女', tier: 'later', debut: 14 },
  { id: 'madam', name: '溫晚棠', role: '香凝閣老闆娘（隱藏角色）', tier: 'later', debut: 0 },
  { id: 'casino', name: '尹玲瓏', role: '金骰坊莊家', tier: 'later', debut: 10 },
  { id: 'black', name: '影娘', role: '黑街商人，話很少', tier: 'later', debut: 12 },
  { id: 'scar', name: '狄三娘', role: '護院，以前是鏢師', tier: 'later', debut: 0 },
  { id: 'qianmom', name: '錢金鈴', role: '黃金樓老闆娘，把姐夫家的寶兒帶回家', tier: 'later', debut: 0 },
  { id: 'qiandau', name: '錢寶兒', role: '錢金鈴帶回家的大小姐，愛做點心', tier: 'later', debut: 0 }
];

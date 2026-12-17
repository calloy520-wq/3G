/* 主角的 Q 版（assets/chibi/<資料夾>/walk|hoe|water….webp）與立繪（assets/hero/<hero>.webp）。
   g：女主角 f、男主角 m（12-17 她加回男主角）。性別跟著外形走，衣櫃只列同性別的外形。 */
export const LOOKS = [
  { id: 'player', name: '黑短髮・淺藍', g: 'f', hero: 'a' },
  { id: 'look_b', name: '棕辮子・淺綠', g: 'f', hero: 'b' },
  { id: 'look_c', name: '銀長髮・淺藍', g: 'f', hero: 'c' },
  { id: 'look_d', name: '棕馬尾・紅衣', g: 'f', hero: 'd' },
  { id: 'look_e', name: '粉長髮・粉衣', g: 'f', hero: 'e' },
  { id: 'look_f', name: '黑長髮・紫衣', g: 'f', hero: 'f' },
  { id: 'male_m1', name: '壯碩・褐衣', g: 'm', hero: 'm1' },
  { id: 'male_m2', name: '微胖・灰衣', g: 'm', hero: 'm2' },
  { id: 'male_m3', name: '清瘦・藍衣', g: 'm', hero: 'm3' }
] as const;
export type LookId = (typeof LOOKS)[number]['id'];
export type Gender = 'f' | 'm';
export const isLook = (k: string): k is LookId => LOOKS.some((l) => l.id === k);
export const lookOf = (k: string) => LOOKS.find((l) => l.id === k) || LOOKS[0];
export const genderOf = (k: string): Gender => lookOf(k).g;
export const heroOf = (k: string) => 'hero/' + lookOf(k).hero + '.webp';
/* 畫好的姿勢（<資料夾>/<姿勢>）：hoe 鋤地、water 澆水、fish＝拿竿釣魚、show＝釣到東西舉在頭上…。沒畫的照舊用 walk
   男主角目前只有走路圖，其他姿勢等她電腦開機補畫 */
const DRAWN: Record<string, string[]> = {};
for (const l of LOOKS) DRAWN[l.id] = l.g === 'f' ? ['hoe', 'water', 'fish', 'fish_up', 'fish_down', 'show', 'net', 'crouch'] : [];
export const POSES = new Set<string>(LOOKS.flatMap((l) => DRAWN[l.id].map((p) => l.id + '/' + p)));

/* 女主角的 6 套 Q 版（assets/chibi/<資料夾>/walk|hoe|water.webp）。只有女主角。 */
export const LOOKS = [
  { id: 'player', name: '黑短髮・淺藍' },
  { id: 'look_b', name: '棕辮子・淺綠' },
  { id: 'look_c', name: '銀長髮・淺藍' },
  { id: 'look_d', name: '棕馬尾・紅衣' },
  { id: 'look_e', name: '粉長髮・粉衣' },
  { id: 'look_f', name: '黑長髮・紫衣' }
] as const;
export type LookId = (typeof LOOKS)[number]['id'];
export const isLook = (k: string): k is LookId => LOOKS.some((l) => l.id === k);
/* 畫好的特殊姿勢（<資料夾>/<姿勢>）：fish＝拿竿釣魚、show＝釣到東西舉在頭上。沒畫的照舊用 walk */
export const POSES = new Set<string>(LOOKS.flatMap((l) => ['fish', 'fish_up', 'fish_down', 'show', 'net', 'crouch'].map((p) => l.id + '/' + p)));

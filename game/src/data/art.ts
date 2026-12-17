import type { Mood } from './talk/types';
import { FEM } from '../core/allf';

/* 角色的圖：地圖上的 Q 版、對話時的立繪（有表情就用表情） */
const MOODS: Record<string, { dir: string; moods: Mood[] }> = {
  hongling: { dir: FEM ? 'portraits/general01/' : 'portraits/hongling_m/', moods: ['smile', 'angry', 'shy', 'cry', 'surprised', 'laugh'] },
  xue: { dir: FEM ? 'portraits/xue/' : 'portraits/xue_m/', moods: ['smile', 'shy', 'laugh'] },
  cuiwei: { dir: 'portraits/cuiwei/', moods: ['smile', 'shy', 'angry'] }
};
export function portrait(id: string, mood?: Mood): string {
  const m = MOODS[id];
  if (m) return m.dir + (mood && m.moods.includes(mood) ? mood : 'smile') + '.webp';
  return fa('npc/' + id + '.webp');
}
export function chibi(id: string): string { return FEM && id === 'hongling' ? 'chibi/general01/walk.webp' : fa('chibi/cast/' + id + '.webp'); }

/* 全女版的圖：12-17 改成男生之前的原圖放在 assets/f/ 同樣的路徑 */
const F_ART = new Set([
  ...['black', 'madam', 'mayor', 'ranch', 'scar', 'seed', 'xiangning', 'xiaotao'].map((id) => 'npc/' + id + '.webp'),
  ...['black', 'madam', 'mayor', 'ranch', 'scar', 'seed', 'xiangning', 'xiaotao', 'xue'].map((id) => 'chibi/cast/' + id + '.webp'),
  ...['black', 'hongling', 'madam', 'mayor', 'ranch', 'scar', 'seed', 'xiangning', 'xiaotao', 'xue'].map((id) => 'chibi/bath/' + id + '.webp'),
  ...['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ending', 'feast'].map((k) => 'cg/' + k + '.webp'), 'cg/ch5.webm'
]);
/* 改成男生之後才畫、畫面裡有男版角色的大圖（開場鎮長、天下物產會、山賊三郎）：全女版先不放圖，只顯示文字，之後補畫女版 */
const F_NONE = new Set(['cg/opening.webp', 'cg/ch7.webp', 'cg/ch8.webp']);
export const fa = (path: string) => (!FEM ? path : F_NONE.has(path) ? '' : F_ART.has(path) ? 'f/' + path : path);
/* 第五章大圖：女版有 Flow 做的小動畫（男版換圖時拿掉） */
export const faVideo = (still: string, video?: string) => (video ? fa(video) : FEM && still === 'cg/ch5.webp' ? 'f/cg/ch5.webm' : undefined);

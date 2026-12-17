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
  if (m) return fa(m.dir + (mood && m.moods.includes(mood) ? mood : 'smile') + '.webp');
  return fa('npc/' + id + '.webp');
}
export function chibi(id: string): string { return FEM && id === 'hongling' ? fa('chibi/general01/walk.webp') : fa('chibi/cast/' + id + '.webp'); }

/* 全女版的圖（她 12-17）：20 位角色的立繪、Q 版、泡湯圖、牽手圖、劇情大圖全部另存一份在 assets/f/ 同樣的路徑，
   換全女版的圖只要換 f/ 底下的檔案，一般版完全不受影響（反過來也一樣）。主角自己的圖（look_*、hero/）不分。 */
const CAST_IDS = new Set(['hongling', 'seed', 'cuiwei', 'doctor', 'xue', 'mayor', 'carpenter', 'smith', 'ranch', 'tavern', 'xiangning', 'meier', 'lengyue', 'xiaotao', 'madam', 'casino', 'black', 'scar', 'qianmom', 'qiandau']);
const F_DIRS = ['npc/', 'portraits/', 'chibi/cast/', 'chibi/pair/', 'chibi/general01/', 'cg/'];
const isCastArt = (p: string) => F_DIRS.some((d) => p.startsWith(d)) || (p.startsWith('chibi/bath/') && CAST_IDS.has(p.slice(11, -5)));
/* 改成男生之後才畫、畫面裡有男版角色的大圖（開場鎮長、天下物產會、山賊三郎）：全女版先不放圖，只顯示文字，之後補畫女版 */
const F_NONE = new Set(['cg/opening.webp', 'cg/ch7.webp', 'cg/ch8.webp']);
export const fa = (path: string) => (!FEM || !path ? path : F_NONE.has(path) ? '' : isCastArt(path) ? 'f/' + path : path);
/* 第五章大圖：女版有 Flow 做的小動畫（男版換圖時拿掉） */
export const faVideo = (still: string, video?: string) => (video ? fa(video) : FEM && still === 'cg/ch5.webp' ? 'f/cg/ch5.webm' : undefined);

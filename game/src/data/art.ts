import type { Mood } from './talk/types';

/* 角色的圖：地圖上的 Q 版、對話時的立繪（有表情就用表情） */
const MOODS: Record<string, { dir: string; moods: Mood[] }> = {
  hongling: { dir: 'portraits/hongling_m/', moods: ['smile', 'angry', 'shy', 'cry', 'surprised', 'laugh'] },
  xue: { dir: 'portraits/xue_m/', moods: ['smile', 'shy', 'laugh'] },
  cuiwei: { dir: 'portraits/cuiwei/', moods: ['smile', 'shy', 'angry'] }
};
export function portrait(id: string, mood?: Mood): string {
  const m = MOODS[id];
  if (m) return m.dir + (mood && m.moods.includes(mood) ? mood : 'smile') + '.webp';
  return 'npc/' + id + '.webp';
}
export function chibi(id: string): string { return id === 'hongling' ? 'chibi/general01/walk.webp' : 'chibi/cast/' + id + '.webp'; }

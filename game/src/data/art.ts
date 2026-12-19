import type { Mood } from './talk/types';

/* 角色的圖：地圖上的 Q 版、對話時的立繪（有表情就用表情） */
const MOODS: Record<string, { dir: string; moods: Mood[] }> = {
  hongling: { dir: 'portraits/hongling_m/', moods: ['smile', 'angry', 'shy', 'cry', 'surprised', 'laugh'] },
  xue: { dir: 'portraits/xue_m/', moods: ['smile', 'shy', 'laugh'] },
  cuiwei: { dir: 'portraits/cuiwei/', moods: ['smile', 'shy', 'angry', 'laugh', 'surprised'] }
};
/* 其他角色的表情差分（12-19）：原本的立繪當「平常」，只重畫臉，依個性每人 3 種，放 portraits/<id>/<表情>.webp。
   台詞標的表情這人沒有：哭改用害羞，其他用原本立繪。 */
const EXPR: Record<string, Mood[]> = {
  seed: ['shy', 'surprised', 'cry'],            /* 說話輕、怕蟲 */
  doctor: ['shy', 'angry', 'surprised'],        /* 看到人不愛惜身體就變兇 */
  mayor: ['shy', 'surprised'],
  carpenter: ['shy', 'angry', 'laugh'],         /* 嘴硬、得意 */
  smith: ['laugh', 'shy', 'angry'],             /* 愛哈哈大笑 */
  ranch: ['laugh', 'shy', 'surprised'],         /* 元氣大嗓門 */
  tavern: ['laugh', 'shy', 'surprised'],
  xiangning: ['shy', 'surprised', 'laugh'],
  meier: ['laugh', 'shy', 'angry'],             /* 生氣是鼓臉撒嬌 */
  lengyue: ['shy', 'angry', 'surprised'],       /* 表情都很淡 */
  xiaotao: ['shy', 'surprised', 'cry'],         /* 容易緊張 */
  madam: ['shy', 'surprised', 'angry'],         /* 害羞也是嫌棄臉 */
  casino: ['laugh', 'shy', 'surprised'],
  black: ['shy', 'surprised', 'angry'],         /* 怕生、容易臉紅 */
  scar: ['shy', 'angry', 'surprised'],          /* 被誇就臉紅 */
  qianmom: ['shy', 'surprised', 'laugh'],
  qiandau: ['shy', 'angry', 'cry']              /* 傲嬌 */
};
const NEAR: Partial<Record<Mood, Mood>> = { cry: 'shy' };
export function portrait(id: string, mood?: Mood): string {
  const m = MOODS[id];
  if (m) return m.dir + (mood && m.moods.includes(mood) ? mood : 'smile') + '.webp';
  const e = EXPR[id];
  if (e && mood) {
    const pick = e.includes(mood) ? mood : NEAR[mood] && e.includes(NEAR[mood]!) ? NEAR[mood]! : null;
    if (pick) return 'portraits/' + id + '/' + pick + '.webp';
  }
  return 'npc/' + id + '.webp';
}
export function chibi(id: string): string { return 'chibi/cast/' + id + '.webp'; }

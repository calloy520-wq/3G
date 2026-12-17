/* 成人模式的劇情（設定裡打開成人模式＋按過「我已滿 18 歲」才會出現；全員成年、兩情相悅）。
   入口：床 → 睡前時光只選一位妻子時，多一顆「💗 共度良宵」。之後要加的成人劇情都放這裡。 */
import type { Line } from './talk/types';

export interface AdultScene { id: string; title: string; lines: Line[]; }
/* 她 12-16 看過樣本：不要我們寫，先留空（入口照留，有內容才會出現按鈕） */
export const ADULT: Record<string, AdultScene[]> = {};
export const adultFor = (id: string) => ADULT[id] || [];

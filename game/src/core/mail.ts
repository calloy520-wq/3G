/* 信箱（她 12-17）：系統來信，可以附錢或東西，領一次。舊存檔的補償信在 migrate 裡補發一次（mailSent 記發過的代號，新遊戲一開始就標成發過）。 */
import { moneyText } from './calendar';
import { addItem } from './farm';
import { itemName } from '../data/items';
import type { GameState } from './state';

export interface Mail { id: string; day: number; title: string; body: string; money?: number; items?: Record<string, number>; got?: boolean; read?: boolean; }
/* 要發給舊存檔的信：代號固定，發過就不再發 */
export const SYSTEM_MAIL: Omit<Mail, 'day'>[] = [
  { id: 'comp1217', title: '鎮長府的賠禮', body: '前陣子鎮長府的還錢窗口出了差錯，一按就把姑娘身上的錢全收走了，真是對不住。窗口已經修好，現在只會收妳按的數目。\n這 10 貫是一點賠禮，請收下。\n——桃源鎮鎮長 程硯之', money: 10000 }
];
export const NEW_GAME_MAIL = SYSTEM_MAIL.map((m) => m.id);
export function deliverSystemMail(S: GameState) {
  S.mail ||= []; S.mailSent ||= [];
  for (const m of SYSTEM_MAIL) if (!S.mailSent.includes(m.id)) { S.mail.push({ ...m, day: S.day }); S.mailSent.push(m.id); }
}
export const unread = (S: GameState) => (S.mail || []).filter((m) => !m.read || (!m.got && (m.money || m.items))).length;
export const gift = (m: Mail) => [m.money ? moneyText(m.money) : '', ...Object.entries(m.items || {}).map(([k, n]) => itemName(k) + ' ×' + n)].filter(Boolean).join('、');
export function claimMail(S: GameState, id: string): string {
  const m = (S.mail || []).find((x) => x.id === id); if (!m) return '';
  m.read = true;
  if (m.got || (!m.money && !m.items)) return '';
  m.got = true;
  if (m.money) S.money += m.money;
  for (const [k, n] of Object.entries(m.items || {})) addItem(S, k, n);
  return '領到了：' + gift(m);
}

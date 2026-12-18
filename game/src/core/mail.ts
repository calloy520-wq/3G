/* 信箱（她 12-17）：系統來信，可以附錢或東西，領一次；領完（或沒附件）的信可以刪（12-18）。舊存檔的補償信在 migrate 裡補發一次（mailSent 記發過的代號，新遊戲一開始就標成發過）。 */
import { moneyText } from './calendar';
import { addItem } from './farm';
import { itemName } from '../data/items';
import type { GameState } from './state';

export interface Mail { id: string; day: number; title: string; body: string; money?: number; items?: Record<string, number>; got?: boolean; read?: boolean; all?: boolean; }
/* 要發給舊存檔的信：代號固定，發過就不再發 */
export const SYSTEM_MAIL: Omit<Mail, 'day'>[] = [
  { id: 'comp1217', title: '鎮長府的賠禮', body: '前陣子鎮長府的還錢窗口出了差錯，一按就把姑娘身上的錢全收走了，真是對不住。窗口已經修好，現在只會收妳按的數目。\n這 10 貫是一點賠禮，請收下。\n——桃源鎮鎮長 程硯之', money: 10000 },
  /* 12-18 她：信箱送木料 300、石料 100（all＝新開的存檔也收得到） */
  { id: 'gift1218', all: true, title: '鎮長府送來建材', body: '鎮上最近大興土木，府裡的木料石料多到堆不下了。\n分一些給妳，拿去蓋房子、修設施吧，不用客氣。\n——桃源鎮鎮長 程硯之', items: { wood: 300, stone: 100 } }
];
export const NEW_GAME_MAIL = SYSTEM_MAIL.filter((m) => !m.all).map((m) => m.id);
export function deliverSystemMail(S: GameState) {
  S.mail ||= []; S.mailSent ||= [];
  for (const m of SYSTEM_MAIL) if (!S.mailSent.includes(m.id)) { { const { all: _a, ...rest } = m; S.mail.push({ ...rest, day: S.day }); }; S.mailSent.push(m.id); }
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
/* 刪信：附件還沒領的不准刪（避免誤刪拿不到東西）；系統信靠 mailSent 記著，刪了也不會再寄一次 */
export const canDelete = (m: Mail) => !!m.got || (!m.money && !m.items);
export function deleteMail(S: GameState, id: string): boolean {
  const i = (S.mail || []).findIndex((x) => x.id === id);
  if (i < 0 || !canDelete(S.mail![i])) return false;
  S.mail!.splice(i, 1); return true;
}
export function deleteDoneMail(S: GameState): number {
  const before = (S.mail || []).length;
  S.mail = (S.mail || []).filter((m) => !canDelete(m));
  return before - S.mail.length;
}

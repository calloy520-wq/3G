/* 店鋪夥計（12-19 上線過一版，同一天她說「店鋪的自動料理可以不要了」→ 整個拿掉）。
   這裡只留退款：舊存檔有請夥計的，花掉的夥計費、研發費全退，原料櫃裡的東西退回；寄一封信讓玩家領。 */
import { GOODS } from '../data/goods';
import { LOTS } from '../data/town';
import type { GameState } from './state';

const HAND_COST = [0, 2000, 6000, 15000, 40000];   /* 當時請夥計、研發產量各級的價錢 */
const menuCost = (out: string) => Math.max(400, Math.round((GOODS[out]?.sell || 0) * 4));
export function refundHands(S: GameState) {
  for (const id of Object.keys(S.shops || {})) {
    const hd = S.shops[id].hand; if (!hd) continue;
    let money = 0;
    for (let i = 1; i <= Math.min(hd.lv || 0, HAND_COST.length - 1); i++) money += HAND_COST[i];
    for (const o of hd.menu || []) money += menuCost(o);
    const items: Record<string, number> = {};
    for (const k of Object.keys(hd.pantry || {})) if (hd.pantry[k] > 0) items[k] = hd.pantry[k];
    delete S.shops[id].hand;
    if (!money && !Object.keys(items).length) continue;
    (S.mail ||= []).push({ id: 'hand1219_' + id, day: S.day, title: (LOTS[id]?.name || '店裡') + '夥計的退款', body: '店裡的夥計這項安排取消了，先前付的夥計費、研發費全數退還，原料櫃裡的東西也一併送回來。\n——帳房', ...(money ? { money } : {}), ...(Object.keys(items).length ? { items } : {}) });
  }
}

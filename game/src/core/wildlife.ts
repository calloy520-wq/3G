/* 12-19 野外小動物：摸摸、餵食（資料在 data/wildlife.ts） */
import { GOODS } from '../data/goods';
import { wildDef, WILD } from '../data/wildlife';
import { inWindow } from './craft';
import { addItem } from './farm';
import type { GameState } from './state';

export const wildMet = (S: GameState, k: string) => !!S.dex?.['wild_' + k];
export const wildDone = (S: GameState, k: string) => S.wildDay?.[k] === S.day;
/* 這張地圖現在會出現哪些 */
export const wildHere = (S: GameState, map: string) => WILD.filter((w) => (w.at as string[]).includes(map) && inWindow(S, w));
/* 點一下：第一次見到記圖鑑；今天還沒互動過→有愛吃的就餵（回送小禮物），沒有就摸摸 */
export function touchWild(S: GameState, k: string): string {
  const d = wildDef(k); if (!d) return '';
  const first = !wildMet(S, k);
  (S.dex ||= {})['wild_' + k] = 1;
  const head = first ? '📚 第一次遇到' + d.name + '，記進圖鑑了！' : '';
  if (wildDone(S, k)) return head + d.name + '今天已經跟妳玩過了，在旁邊悠哉晃著';
  (S.wildDay ||= {})[k] = S.day;
  if ((S.bag[d.likes] || 0) > 0) {
    addItem(S, d.likes, -1); addItem(S, d.gift[0], d.gift[1]);
    return head + '🐾 ' + d.fed + '（餵了 ' + GOODS[d.likes].name + '，收到' + GOODS[d.gift[0]].name + '×' + d.gift[1] + '）';
  }
  return head + '🐾 ' + d.pet[Math.floor(Math.random() * d.pet.length)] + '（牠好像喜歡' + GOODS[d.likes].name + '）';
}

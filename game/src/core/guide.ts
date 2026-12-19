/* 新功能引導（12-18 她：「當初劇情就是想做這樣」）：功能第一次能用的那天早上，由相關角色上門講兩三句。
   詳細規則不塞在台詞裡，放場景的立牌（scenes/guidesign.ts）。
   一天最多一段；新手上門劇情（debut）那天先讓給它。已經用過的功能（例如果園早就開了）就默默記成看過、不打擾。
   只記在 S.story['gd_<key>']，不加存檔欄位；舊存檔走同一套，條件到了的早上來一次。 */
import { GOODS } from '../data/goods';
import { westDay } from '../data/orchard';
import { helpers } from './bonds';
import { castOf, npc } from './people';
import type { GameState } from './state';

export interface Guide { key: string; who: (S: GameState) => string; when: (S: GameState) => boolean; used?: (S: GameState) => boolean; lines: (who: string) => [string, string][]; }

const met = (S: GameState, id: string) => !!S.npc[id]?.met;
const hasRelic = (S: GameState) => Object.keys(S.bag).some((k) => GOODS[k]?.kind === 'relic' && S.bag[k] > 0) || Object.keys(S.dex || {}).some((k) => GOODS[k]?.kind === 'relic');

export const GUIDES: Guide[] = [
  { key: 'mail', who: () => 'mayor', when: (S) => S.day >= 2 && (S.mail || []).some((m) => !m.got && (m.money || m.items)),
    lines: () => [['narr', '鎮長府的差役在門口探頭。'], ['mayor', '鎮長府寄了東西給妳，放在信箱裡了。選單點「信箱」就能領。']] },
  { key: 'travel', who: () => 'hongling', when: (S) => S.day >= 4 && met(S, 'hongling'),
    lines: () => [['narr', '燕長纓扛著槍從田埂走過，回頭喊了一聲。'], ['hongling', '妳每天跑鎮上不累啊？選單裡有「🧭 前往」，鎮上、後山、海邊，點一下就到。']] },
  { key: 'west', who: () => 'tavern', when: (S) => westDay(S.day) && met(S, 'tavern'),
    lines: () => [['narr', '柳如煙一早就提著空酒罈出門，路過妳家。'], ['tavern', '廣場東邊來了西域旅商，賣果樹苗、洋酒，也高價收酒。只待兩天，想逛要趁早。']] },
  { key: 'orchard', who: () => 'carpenter', when: (S) => S.day >= 10 && met(S, 'carpenter'), used: (S) => !!S.builds.orchard,
    lines: () => [['narr', '公輸妍背著墨斗，站在東南邊的雜樹林前比劃。'], ['carpenter', '這片林子整一整能種果樹，西北角還能挖個酒窖釀酒。想弄就來鋪子找我。']] },
  { key: 'hive', who: () => 'ranch', when: (S) => S.day >= 9 && met(S, 'ranch'), used: (S) => S.animals.some((a) => a.kind === 'bee'),
    lines: () => [['narr', '秦牧歌牽著馬車經過，車上疊著幾個木箱。'], ['ranch', '新到的蜂箱，店裡有賣，合成書也能自己做。擺在農場草地上就釀蜜，想擺幾箱都行。']] },
  { key: 'find', who: () => 'cuiwei', when: (S) => S.day >= 12 && met(S, 'cuiwei'),
    lines: () => [['narr', '林翠微在門口放下一串野莓。'], ['cuiwei', '鎮上人多了不好找吧？選單「家人與同伴」裡有「大家現在在哪」，按「傳送過去」就到人家旁邊。']] },
  { key: 'crew', who: (S) => helpers(S)[0] || '', when: (S) => helpers(S).length > 0,
    lines: (w) => [['narr', castOf(w).name + '一早就在田邊捲好袖子。'], [w, '田裡的事分我一點吧。在選單「家人與同伴」幫我排工作，要我顧店也行。']] },
  { key: 'venture', who: () => 'qianmom', when: (S) => met(S, 'qianmom'), used: (S) => !!S.venture || !!S.stock,
    lines: () => [['narr', '錢金鈴的轎子停在門口，她掀開簾子。'], ['qianmom', '手上有閒錢就交給我跑一趟商，保證不讓妳賠。想刺激一點，也能買鎮上鋪子的股份，有漲有跌。廣場北邊的黃金樓就是我的錢莊。']] },
  { key: 'relic', who: (S) => (met(S, 'black') ? 'black' : 'mayor'), when: (S) => hasRelic(S),
    lines: (w) => [['narr', '聽說妳在礦坑挖到了老東西，消息傳得比風還快。'], [w, '廣場東邊的古董攤當場收。自己開珍寶閣擺著賣得更貴，只是要慢慢等識貨的客人。']] }
];

export function guideToday(S: GameState): { g: Guide; who: string } | null {
  for (const g of GUIDES) {
    if (S.story['gd_' + g.key]) continue;
    if (g.used?.(S)) { S.story['gd_' + g.key] = S.day; continue; }   /* 已經會用了：記成看過，不打擾 */
    if (!g.when(S)) continue;
    const who = g.who(S);
    if (!who || !npc(S, who).met) continue;
    return { g, who };
  }
  return null;
}
export function guideDone(S: GameState, key: string) { S.story['gd_' + key] = S.day; }

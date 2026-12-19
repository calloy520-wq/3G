/* 新功能引導（12-18 她：「當初劇情就是想做這樣」）：功能第一次能用的那天早上，由相關角色上門講兩三句。
   詳細規則不塞在台詞裡，放場景的立牌（scenes/guidesign.ts）。
   一天最多一段；新手上門劇情（debut）那天先讓給它。已經用過的功能（例如果園早就開了）就默默記成看過、不打擾。
   只記在 S.story['gd_<key>']，不加存檔欄位；舊存檔走同一套，條件到了的早上來一次。 */
import { GOODS } from '../data/goods';
import { westDay } from '../data/orchard';
import { helpers } from './bonds';
import { seasonOf } from './calendar';
import { castOf, npc } from './people';
import { snowCover } from './seasons';
import type { GameState } from './state';

export interface Guide { key: string; who: (S: GameState) => string; when: (S: GameState) => boolean; used?: (S: GameState) => boolean; lines: (who: string, S?: GameState) => [string, string][]; }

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
  /* 12-19 她以為蠶沒辦法多養：蠶房住滿那天，公輸妍上門說可以擴建 */
  { key: 'silkmore', who: () => 'carpenter', when: (S) => !!S.builds.silkroom && S.animals.filter((a) => a.kind === 'silkworm').length >= 3 && met(S, 'carpenter'), used: (S) => !!S.builds.silkroom2,
    lines: () => [['narr', '公輸妍探頭看了看蠶房，敲敲牆板。'], ['carpenter', '蠶架擠滿了吧？這間還能加幾層架子，3 箱變 6 箱，再擴一次能放 10 箱。來鋪子找我，「房子・設施」那頁就有。']] },
  { key: 'hive', who: () => 'ranch', when: (S) => S.day >= 9 && met(S, 'ranch'), used: (S) => S.animals.some((a) => a.kind === 'bee'),
    lines: () => [['narr', '秦牧歌牽著馬車經過，車上疊著幾個木箱。'], ['ranch', '新到的蜂箱，店裡有賣，合成書也能自己做。擺在農場草地上就釀蜜，想擺幾箱都行。']] },
  { key: 'find', who: () => 'cuiwei', when: (S) => S.day >= 12 && met(S, 'cuiwei'),
    lines: () => [['narr', '林翠微在門口放下一串野莓。'], ['cuiwei', '鎮上人多了不好找吧？選單「家人與同伴」裡有「大家現在在哪」，按「傳送過去」就到人家旁邊。']] },
  { key: 'crew', who: (S) => helpers(S)[0] || '', when: (S) => helpers(S).length > 0,
    lines: (w) => [['narr', castOf(w).name + '一早就在田邊捲好袖子。'], [w, '田裡的事分我一點吧。在選單「家人與同伴」幫我排工作，要我顧店也行。']] },
  { key: 'venture', who: () => 'qianmom', when: (S) => met(S, 'qianmom'), used: (S) => !!S.venture || !!S.stock,
    lines: () => [['narr', '錢金鈴的轎子停在門口，她掀開簾子。'], ['qianmom', '手上有閒錢就交給我跑一趟商，保證不讓妳賠。想刺激一點，也能買鎮上鋪子的股份，有漲有跌。廣場北邊的黃金樓就是我的錢莊。']] },
  /* 12-19 四季變化 */
  { key: 'specimen', who: () => 'xue', when: (S) => S.day >= 6 && met(S, 'xue'), used: (S) => Object.keys(S.dex || {}).some((k) => k.startsWith('spec_')),
    lines: () => [['narr', '司徒霽夾著一本厚厚的冊子路過，冊子裡夾滿了花瓣葉子。'], ['xue', '後山草地上，每季都會掉些好看的花瓣葉子，閃閃的那種就是。撿齊一季的，鎮長府有賞。圖鑑裡會多一類「四季標本」。']] },
  { key: 'snowman', who: () => 'cuiwei', when: (S) => snowCover(S.day) && met(S, 'cuiwei'), used: (S) => !!S.snowmen?.length,
    lines: () => [['narr', '林翠微頂著一頭雪跑過來，手裡捏著一顆雪球。'], ['cuiwei', '積雪了積雪了！妳家門口那幾堆雪，點一下就能堆雪人喔！我要看妳堆的！還有，後山潭結冰了，可以鑿洞釣魚！']] },
  { key: 'greenhouse', who: () => 'seed', when: (S) => seasonOf(S.day) === 3 && met(S, 'seed') && !S.tech.includes('greenhouse'), used: (S) => S.tech.includes('greenhouse'),
    lines: () => [['narr', '蘇青禾搓著手站在田邊，看著光禿禿的田。'], ['seed', '冬天大半的種子都種不活呢……妳點子多，要是想得出讓田過冬的法子，到研究台找我一起試試好不好？']] },
  { key: 'hut', who: () => 'hongling', when: (S) => seasonOf(S.day) === 1 && met(S, 'hongling'),
    lines: (_w, S?: GameState) => [['narr', '燕長纓曬得一身黑，從海邊那條路跑過來。'], ['hongling', '海邊開了一間夏天才有的小屋！玩水的人多，章魚燒、冰品拿去那裡叫賣，比平常賣得貴。'], ...(S && S.tech.includes('ice') ? [] : [['hongling', '就是沒有冰……大家一直問。白芷好像說過什麼硝石能讓水變涼？'] as [string, string]])] },
  /* 12-19 夏日海邊小屋：夏天白芷提醒硝石能製冰（穿越者自己想到要研發）；研發好的夏天，燕長纓來說小屋開了 */
  { key: 'ice', who: () => 'doctor', when: (S) => seasonOf(S.day) === 1 && S.day >= 8 && met(S, 'doctor'), used: (S) => S.tech.includes('ice'),
    lines: () => [['narr', '白芷提著藥箱經過，額頭上全是汗。'], ['doctor', '這幾天好多人中暑。藥櫃裡的硝石化進水裡，那盆水會變得冰涼……可惜也就涼一下。'], ['me', '（硝石製冰！海邊小屋或研究台都能研發「製冰法」，學會了家裡灶台也能做冰。）']] },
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

/* 第一次到新地方（12-19 她：第一次到後山、海邊也要有人引導能幹嘛）：走進去當下有人講兩三句，細節看入口的說明牌。
   只記 S.story['ar_<地圖>']；舊存檔去過的（S.hill、S.beach、S.mine 已經有資料）默默記成看過。 */
export const ARRIVE: Record<string, (S: GameState) => [string, string][]> = {
  hill: () => [['narr', castOf('cuiwei').name + '背著弓從林子裡走出來，看見妳，停下腳步。'], ['cuiwei', '第一次上後山？樹枝石頭隨便撿，竹子、野莓、草藥點一下就採。東北角瀑布能釣魚，西北角是礦坑。'], ['cuiwei', '入口那塊牌子寫了這季有什麼。天黑前下山。']],
  beach: (S) => [['narr', castOf('hongling').name + '在沙灘上練槍，看見妳就收了架式。'], ['hongling', '這裡是海邊！沙灘上的貝殼海帶直接撿，冒泡的小孔底下有蟶子能挖，椰子樹搖一搖，潮池能撈蝦蟹，有釣竿還能海釣。詳細的看入口那塊牌子。'],
    ...(S.tech.includes('salt') ? [] : [['me', '（這片沙灘又平又曬得到太陽……要是挖幾口池子曬海水，不就有鹽了？回家到研究台試試。）'] as [string, string]])],
  mine: () => [['narr', castOf('smith').name + '揹著一簍礦石正要出洞，跟妳打了個照面。'], ['smith', '頭一回下礦？石頭用十字鎬敲，鬆土用鋤頭挖，找到梯子就能往下，一共五層，越深礦越好。'], ['smith', '挖到的梯子會一直留著，累了就回家，別硬撐。']]
};
export function arriveGuide(S: GameState, map: string, fresh = true): [string, string][] | null {
  const mk = ARRIVE[map]; if (!mk || S.story['ar_' + map]) return null;
  const been = map === 'hill' ? !!S.hill : map === 'beach' ? !!S.beach : !fresh;
  S.story['ar_' + map] = S.day;
  return been ? null : mk(S);
}

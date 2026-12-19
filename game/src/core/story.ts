/* 主線：第一章不速之客 → 第二章第一桶金 → 第三章大小姐的醋意 → 第四章夜襲 → 第五章縣令的算盤 → 第六章收地契 → 終章桃源鎮主。
   這裡只管「現在走到哪、該觸發什麼、做完給什麼」；台詞在 data/story.ts，播放交給 game。 */
import { GOODS } from '../data/goods';
import { CROPS } from '../data/crops';
import { C4_STYLE, STORY, type SL } from '../data/story';
import { DEEDS, LOTS } from '../data/town';
import { castOf, npc, addAff } from './people';
import type { GameState } from './state';
import { deedCount, addRep } from './town';
import { p2Goal, p2Morning, p2Open } from './story2';

export const STEPS = ['c1_wait', 'c1_find', 'c1_food', 'c2_debt', 'c2_shop', 'c3_wait', 'c3_tasting', 'c4_wait', 'c4_fight', 'c5_wait', 'c5_case', 'c6_deeds', 'end'] as const;
export type Step = (typeof STEPS)[number];
export const DEBT_C2 = 3000;
export const stepOf = (S: GameState): Step => STEPS[S.story.step || 0];
const at = (S: GameState, s: Step) => STEPS.indexOf(stepOf(S)) >= STEPS.indexOf(s);
function go(S: GameState, s: Step) { S.story.step = STEPS.indexOf(s); }
function log(S: GameState, t: string) { S.storyLog = (S.storyLog || []).concat([t]).slice(-30); }

export interface StoryEv { key: string; lines: SL[]; done: () => void; banner?: string; cg?: { img: string; video?: string; title: string; text: string }; next?: 'c4choose'; }

export const fishCount = (S: GameState) => Object.keys(S.bag).filter((k) => GOODS[k]?.kind === 'fish').reduce((n, k) => n + S.bag[k], 0);
export const modernFood = (S: GameState) => Object.keys(S.bag).filter((k) => k.startsWith('m_') && (GOODS[k]?.kind === 'dish' || GOODS[k]?.kind === 'drink')).reduce((n, k) => n + S.bag[k], 0);
function take(S: GameState, test: (k: string) => boolean, n: number) {
  for (const k of Object.keys(S.bag)) { if (n <= 0) break; if (!test(k)) continue; const q = Math.min(n, S.bag[k]); S.bag[k] -= q; n -= q; if (!S.bag[k]) delete S.bag[k]; }
}
const left = (S: GameState) => Math.max(1, (S.story.at || 0) - S.day);
const left6 = (S: GameState) => Math.max(1, (S.story.c6at || 0) - S.day);

/* 第一天要打招呼的人（鎮長、種子鋪、黃金樓） */
export const DAY1_HI = ['mayor', 'seed', 'qianmom'];
/* 畫面上方的 📜 目標 */
export function storyGoal(S: GameState): string {
  switch (stepOf(S)) {
    case 'c1_wait':   /* 她 12-19：第一天玩家不知道要幹嘛 → 先給一件具體的事 */
      if (S.day === 1) {   /* 她 12-19：第一天＝領紅包 → 跟大家打招呼 → 回家睡覺 */
        const todo = DAY1_HI.filter((id) => !npc(S, id).met || npc(S, id).talkDay !== 1);
        if (todo.length) return '新春第一天：到鎮上跟大家打招呼（' + (DAY1_HI.length - todo.length) + '／' + DAY1_HI.length + '：還有' + todo.map((id) => castOf(id).name).join('、') + '）';
        return '第一天的事都做完了：回家，點屋裡的床睡覺（明天開始種田）';
      }
      if (S.day <= 3 && !Object.values(S.plots).some((p) => p.crop) && !Object.keys(S.bag).some((k) => k in CROPS)) return '回田裡種菜：點雜草清掉 → 點泥土翻土、播種、澆水（種子在背簍）';
      return S.debt > 0 ? '種田賺錢，到鎮長府還安家錢（還欠 ' + S.debt + ' 文，不急）' : '';
    case 'c1_find': return '去醉月酒館打聽消息';
    case 'c1_food': return '燕長纓要的：魚 ' + Math.min(3, fishCount(S)) + '／3、青菜 ' + Math.min(2, S.bag.cabbage || 0) + '／2（交到醉月酒館）';
    case 'c2_debt': return '到鎮長府先還 3 貫安家錢，表示妳想留下（已還 ' + Math.min(DEBT_C2, 10000 - S.debt) + '／' + DEBT_C2 + ' 文）';
    case 'c2_shop': return '到鎮上掛「待售」的鋪面開第一家店（鋪面錢可以先賒）';
    case 'c3_wait': return '店開張了！把貨上架，看看鎮上的反應（約 ' + left(S) + ' 天後）';
    case 'c3_tasting': return '做 5 份現代料理或飲品，到鎮長府辦試吃會（' + Math.min(5, modernFood(S)) + '／5；灶台旁的研究台學做法，學會在灶台做）';
    case 'c4_wait': return '試吃會後生意變好了，好好經營（約 ' + left(S) + ' 天後鎮上有事）';
    case 'c4_fight': return '三郎一個人擋在店門口！到鎮長府跟燕長纓去守店';
    case 'c5_wait': return '三郎成了自己人，去找他聊聊吧（約 ' + left(S) + ' 天後縣衙有動靜）';
    case 'c5_case': return '到鎮長府：繳 5 貫保證金（身上 ' + S.money + ' 文），鎮長好感 40 以上（' + npc(S, 'mayor').aff + '／40）';
    case 'c6_deeds': return '到鎮長府收購鎮上的地契（' + deedCount(S) + '／' + Object.keys(DEEDS).length + '）' + (S.story.qianFell ? '' : S.day >= (S.story.c6at || 0) ? '・聽說酒館來了熟面孔' : deedCount(S) >= Object.keys(DEEDS).length - 1 ? '・最後一張先等錢家的事（約 ' + left6(S) + ' 天後）' : '');
    default: if (p2Open(S) || !S.debt) return p2Goal(S);   /* 第二部的章節優先（12-19 試玩：還欠著帳時第七章的目標被蓋掉，玩家不知道要幹嘛） */
      return '還清鎮長府的帳（還欠 ' + S.debt + ' 文' + (S.story.credit ? '：安家錢＋賒的鋪面錢' : '') + '）';
  }
}

/* 劇情觸發點：morning 早上、village 進鎮、npc:<id> 找人或進店、debt 還錢後 */
export function storyCheck(S: GameState, where: string): StoryEv | null {
  const st = stepOf(S);
  if (st === 'c1_wait' && (where === 'village' || where === 'morning') && S.day >= 6) return ev(S, 'c1', () => { go(S, 'c1_find'); npc(S, 'tavern').met = true; npc(S, 'scar').met = true; }, '📜 去醉月酒館找燕長纓');
  if (st === 'c1_find' && where === 'npc:tavern') return ev(S, 'c1b', () => { go(S, 'c1_food'); npc(S, 'hongling').met = true; }, '📜 燕長纓要魚 3 條、青菜 2 把，帶到醉月酒館');
  if (st === 'c2_debt' && S.debt <= 10000 - DEBT_C2 && (where === 'debt' || where === 'morning' || where === 'village')) return ev(S, 'c2', () => go(S, 'c2_shop'), '📜 到鎮上的空鋪面開店，鋪面錢可以先賒');
  if (st === 'c2_shop' && Object.keys(S.shops).length && (where === 'morning' || where === 'village')) return shopOpened(S);   /* 買了鋪面卻沒選店種就關掉（12-19 試玩卡關；舊存檔也接得上） */
  if (st === 'c3_wait' && where === 'morning' && S.day >= (S.story.at || 0) && Object.keys(S.shops).length) return ev(S, 'c3', () => go(S, 'c3_tasting'), '📜 做 5 份現代料理或飲品，到鎮長府辦試吃會（謠言期間店裡客人變少）');
  if (st === 'c4_wait' && where === 'morning' && S.day >= (S.story.at || 0)) { const e = ev(S, 'c4', () => go(S, 'c4_fight')); e.next = 'c4choose'; return e; }
  if (st === 'c5_wait' && where === 'morning' && S.day >= (S.story.at || 0)) return ev(S, 'c5', () => go(S, 'c5_case'), '📜 繳 5 貫保證金，讓鎮長好感 40 以上');
  if (S.story.qianFell && !S.story.qianHome && (where === 'morning' || where === 'village') && S.day >= (S.story.qianAt || 0)) return qianHome(S);
  if (at(S, 'c6_deeds') && !S.story.qianFell && where === 'npc:tavern' && S.day >= (S.story.c6at || 0)) return qian(S);
  if (where === 'morning') return p2Morning(S);   /* 第二部：桃源縣 */
  return null;
}
function ev(S: GameState, key: string, done: () => void, banner?: string): StoryEv { void S; return { key, lines: STORY[key], done, banner }; }

/* 第一章：把吃的交給燕長纓 */
export const c1FeedOk = (S: GameState) => stepOf(S) === 'c1_food' && fishCount(S) >= 3 && (S.bag.cabbage || 0) >= 2;
export function c1Feed(S: GameState): StoryEv | null {
  if (!c1FeedOk(S)) return null;
  take(S, (k) => GOODS[k]?.kind === 'fish', 3); take(S, (k) => k === 'cabbage', 2);
  return { key: 'c1feed', lines: STORY.c1feed, banner: '📜 第一章完成：鎮上聲望 +10・燕長纓好感 +20',
    done: () => { go(S, 'c2_debt'); addRep(S, 10); addAff(S, 'hongling', 20); addAff(S, 'seed', 10); npc(S, 'scar').met = true; log(S, '第一章　不速之客：縣令想收走妳的地，狄三郎和燕長纓並肩打退差役；錢夫人只託妳顧好梨樹'); },
    cg: { img: 'cg/ch1.webp', title: '紅衣少俠', text: '鎮上都在傳，那個種田的姑娘請得動那位紅衣少俠。\n\n下一步：到鎮長府先還 3 貫安家錢。' } };
}
/* 第二章：第一間店可以跟鎮長府賒鋪面（只限 20 貫以內、錢不夠才賒） */
export const lotCredit = (S: GameState, id: string) => stepOf(S) === 'c2_shop' && !Object.keys(S.shops).length && !!LOTS[id] && LOTS[id].price <= 20000 && S.money < LOTS[id].price;
export const firstShopOk = (S: GameState, id: string) => stepOf(S) === 'c2_shop' && !Object.keys(S.shops).length && !!LOTS[id] && LOTS[id].price <= 20000;
export function shopOpened(S: GameState): StoryEv | null {
  if (stepOf(S) !== 'c2_shop') return null;
  go(S, 'c3_wait'); S.story.at = S.day + 2; log(S, '第二章　第一桶金：開了第一家店');
  return { key: 'c2done', lines: [], done: () => {}, banner: '📜 第二章完成：開了第一家店！', cg: { img: 'cg/ch2.webp', title: '開張大吉', text: '妳的店門口掛起了紅燈籠。程硯之第一個來道賀，青禾抱來一盆開得正好的花：「開張賀禮！以後菜也要跟我買喔。」\n\n把背簍裡的東西上架，每天早上會結算收入。' } };
}
/* 第三章：試吃會 */
export const feastOk = (S: GameState) => stepOf(S) === 'c3_tasting' && modernFood(S) >= 5;
export function feast(S: GameState): StoryEv | null {
  if (!feastOk(S)) return null;
  take(S, (k) => k.startsWith('m_') && (GOODS[k]?.kind === 'dish' || GOODS[k]?.kind === 'drink'), 5);
  return { key: 'c3feast', lines: STORY.c3feast, banner: '📜 第三章完成：聲望 +10',
    done: () => { go(S, 'c4_wait'); S.story.at = S.day + 4; S.story.fame = 1; addRep(S, 10); addAff(S, 'mayor', 10); npc(S, 'qiandau').met = true; log(S, '第三章　大小姐的醋意：試吃會收服了吃醋的錢寶兒'); },
    cg: { img: 'cg/ch3.webp', title: '試吃會大成功', text: '人群裡有人喊：「老闆娘，明天還有嗎？」全場都笑了。\n\n店裡客人永久 +20%。' } };
}
/* 第四章：帶誰去守店（同伴＋燕長纓） */
export function c4Ids(S: GameState): string[] {
  const ids = Object.keys(S.npc).filter((k) => npc(S, k).joined || npc(S, k).married);
  if (!ids.includes('hongling')) ids.unshift('hongling');
  return ids;
}
export function c4Fight(S: GameState, pick: string): StoryEv | null {
  if (stepOf(S) !== 'c4_fight') return null;
  const ids = c4Ids(S), pal = ids.includes(pick) ? pick : ids[0], nm = castOf(pal).name;
  const sty = C4_STYLE[pal] || ['那這些打手，就讓我陪他們活動活動筋骨。', '月光下，' + nm + '的身影快得看不清。一盞茶的功夫，打手們全躺在地上哀嚎。'];
  const L = STORY.c4fight.slice();
  L.splice(2, 0, { who: pal, mood: 'angry', t: sty[0] }, { who: 'narr', t: sty[1] });
  return { key: 'c4fight', lines: L, banner: '📜 第四章完成：聲望 +10・' + nm + '好感 +15',
    done: () => { go(S, 'c5_wait'); S.story.at = S.day + 3; S.story.guards = 1; addRep(S, 10); addAff(S, pal, 15); const N = npc(S, 'scar'); N.met = true; if (N.aff < 25) N.aff = 25; log(S, '第四章　夜襲：帶' + nm + '守店擊退錢莊的打手，狄三郎成了自己人'); },
    cg: { img: 'cg/ch4.webp', title: '月下一戰', text: nm + '收起兵器，回頭對妳笑了笑：「沒受傷吧？」三郎扛著木棍站在門邊，假裝在看月亮。' } };
}
/* 第五章：繳保證金、鎮長寫信給州府 */
export const caseOk = (S: GameState) => stepOf(S) === 'c5_case' && S.money >= 5000 && npc(S, 'mayor').aff >= 40;
export function caseWin(S: GameState): StoryEv | null {
  if (!caseOk(S)) return null;
  S.money -= 5000;
  return { key: 'c5win', lines: STORY.c5win, banner: '📜 第五章完成：保證金 5 貫退回・聲望 +15・程硯之好感 +15',
    done: () => { S.money += 5000; go(S, 'c6_deeds'); S.story.c6at = S.day + 2; S.story.deeds = 1; addRep(S, 15); addAff(S, 'mayor', 15); log(S, '第五章　縣令的算盤：州府撤了縣令，准許收購地契'); },
    cg: { img: 'cg/ch5.webp', title: '州府的批文', text: '程硯之把蓋著大紅官印的批文交到妳手上：「收好。這是妳一步一步拚來的。」\n\n到鎮長府可以收購地契，每天收租。買下全部，就是桃源鎮主。' } };
}
/* 支線：黃金樓查封後，錢家兩人在酒館重新開始 */
function qian(S: GameState): StoryEv {
  return { key: 'qian', lines: STORY.qian, banner: '📜 支線完成：錢夫人、錢寶兒好感 +10',
    done: () => { S.story.qianFell = 1; S.story.qianAt = S.day + 3; npc(S, 'qianmom').met = true; npc(S, 'qiandau').met = true; addAff(S, 'qianmom', 10); addAff(S, 'qiandau', 10); log(S, '支線　梨樹下的錢家：賠上黃金樓的錢家兩人，在醉月酒館重新開始'); },
    cg: { img: 'cg/qian.webp', title: '梨樹下的錢家', text: '黃金樓沒了，錢家兩人在醉月酒館重新開始。' } };
}
/* 黃金樓查封中：第五章完成後，到重新開張前 */
export const goldSealed = (S: GameState) => STEPS.indexOf(stepOf(S)) >= STEPS.indexOf('c6_deeds') && !S.story.qianHome;
/* 支線後續（12-19 她：「給她一個店鋪，劇情封鎖、結束再開張一次」）：酒館那段過後 3 天，黃金樓發還、重新開張，兩人搬回去住 */
function qianHome(S: GameState): StoryEv {
  return { key: 'qianHome', lines: STORY.qianHome, banner: '🏦 黃金樓重新開張：錢莊櫃台可以跑商、買股票',
    done: () => { S.story.qianHome = S.day; addAff(S, 'qianmom', 5); addAff(S, 'qiandau', 5); log(S, '支線　黃金樓重新開張：樓契發還，錢家搬回黃金樓，開起了錢莊'); } };
}
/* 第六章：最後一張地契要等錢家的事了結；第 3 張、最後一張前各有一場短戲；買齊就是結局 */
export const deedWait = (S: GameState) => deedCount(S) === Object.keys(DEEDS).length - 1 && !S.story.qianFell;
export function afterDeed(S: GameState): StoryEv | null {
  const n = deedCount(S), all = Object.keys(DEEDS).length;
  if (n >= all) {
    const sp = Object.keys(S.npc).find((k) => npc(S, k).married);
    const lines = STORY.ending.filter((l) => sp ? !(l.who === 'hongling') : l.who !== 'spouse').map((l) => l.who === 'spouse' ? { ...l, who: sp! } : l);
    return { key: 'ending', lines, banner: '👑 桃源鎮主：恭喜！買下了整個桃源鎮',
      done: () => { go(S, 'end'); S.story.lord = 1; addRep(S, 30); log(S, '第一部終章　桃源鎮主：買下了整個桃源鎮'); },
      cg: { img: 'cg/ending.webp', title: '桃源鎮主', text: '全鎮張燈結綵，為妳辦了三天三夜的宴席。\n\n（這是第一部的結局。往後的日子，就在桃源鎮慢慢過吧。回憶錄的「劇情回看」多了一段「大家的後來」。）' } };
  }
  if (n === 3) return { key: 'deed3', lines: STORY.deed3, done: () => {} };
  if (n === all - 1) return { key: 'deedLast', lines: STORY.deedLast, banner: '街坊湊的錢：2 貫・三郎好感 +5', done: () => { S.money += 2000; addAff(S, 'scar', 5); } };
  return null;
}
export const storyLogOf = (S: GameState) => S.storyLog || [];
/* 謠言期間客人少、試吃會後客人多 */
export const storyShopRate = (S: GameState) => (stepOf(S) === 'c3_tasting' ? 0.6 : 1) * (S.story.fame ? 1.2 : 1);

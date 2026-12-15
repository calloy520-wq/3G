import { DAY_START, DAYS_PER_SEASON, SEASONS, dateOf, seasonOf, weatherOf } from './calendar';
import { CROPS } from '../data/crops';
import { animalsMorning, homeCount } from './animals';
import { craftMorning } from './craft';
import { fieldMorning, maxEnergy } from './farm';
import { shopsMorning } from './business';
import { loanMorning, rentMorning } from './town';
import { eleganceBonus } from './workshop';
import { crewMorning, married, wedMorning } from './bonds';
import { bedMorning } from './side';
import { dexScan, diaryWrite } from './memo';
import type { GameState } from './state';
import { houseRect } from '../world/farmMap';

export interface MorningReport { lines: string[]; houseChanged: boolean; }

/* 鎮上的人第一次上門時順手送的東西（照舊版：第 3 天鋤斧鎬、第 4 天釣竿網子、牧歌商行開張送一隻母雞） */
function gifts(S: GameState): string[] {
  const out: string[] = [];
  if (S.day >= 3 && !S.story.giftTools) { S.story.giftTools = 1; S.tools.axe ||= 1; S.tools.pick ||= 1; out.push('🪓 公輸妍和鐵英姊送來斧頭、十字鎬：樹樁、大石頭清得掉了。'); }
  if (S.day >= 4 && !S.story.giftRod) { S.story.giftRod = 1; S.tools.rod ||= 1; S.tools.net ||= 1; out.push('🎣 林翠微送妳釣竿和捕蟲網：在河邊點水面釣魚，看到蟲點一下就能抓。'); }
  if (S.day >= 7 && !S.story.giftHen) {
    S.story.giftHen = 1;
    if (homeCount(S, 'coop') < 8) { S.animals.push({ id: 'a_hen1', kind: 'chicken', name: '小花', love: 0, fed: false, petted: false, ready: false, days: 0, baby: 0 }); out.push('🐔 牧歌商行的秦牧歌送來一隻母雞「小花」，住進雞舍了。到雞舍的飼料槽放草料，牠每天會下蛋。'); }
  }
  return out;
}

/* 換日：田、動物、工具、房子都在這裡過一天 */
export function nextDay(S: GameState, passedOut: boolean): MorningReport {
  const lines: string[] = [];
  const before = seasonOf(S.day), lvBefore = S.houseLv;
  diaryWrite(S, passedOut); dexScan(S);
  const animalLines = animalsMorning(S);
  S.day++;
  const season = seasonOf(S.day), weather = weatherOf(S.day);
  const f = fieldMorning(S, weather === 'rain', season !== before);
  lines.push(...craftMorning(S));
  if (season !== before) lines.push(SEASONS[season] + '天到了' + (season === 3 ? '，冬天地凍不能種田' : '，到種子鋪看看這季的種子') + (f.withered ? '。' + f.withered + ' 株不合季節的作物枯了' : '') + '。');
  /* 換季前三天先提醒：下一季種不活的作物會枯（試玩 12-15：換季那天一次枯掉三十幾株，事前沒有任何提示） */
  if (dateOf(S.day) === DAYS_PER_SEASON - 2) {
    const nx = (season + 1) % 4, die = Object.values(S.plots).filter((p) => p.crop && !(CROPS[p.crop].seasons as number[]).includes(nx)).length;
    if (die) lines.push('🍂 再 3 天就是' + SEASONS[nx] + '天：田裡有 ' + die + ' 株到時候會枯掉，來不及收的就別再種這季的了。');
  }
  if (weather === 'rain') lines.push('今天下雨，田都澆透了。');
  else if (S.tech.includes('waterwheel') && Object.values(S.plots).some((p) => p.crop)) lines.push('🎡 水車轉了一整晚，田都澆好了。');
  if (weather === 'snow') lines.push('外面下雪了。');
  if (f.ripe) lines.push('🧺 田裡有 ' + f.ripe + ' 株可以收成。');
  lines.push(...animalLines, ...gifts(S), ...shopsMorning(S), ...rentMorning(S), ...loanMorning(S), ...crewMorning(S));
  S.maxEnergy = maxEnergy(S);
  const el = eleganceBonus(S);
  const doc = passedOut && married(S, 'doctor');   /* 娶了白芷：在外面睡著也有人扛回家 */
  S.energy = passedOut && !doc ? Math.ceil(S.maxEnergy / 2) : S.maxEnergy + (passedOut ? 0 : el);
  if (el && !passedOut) lines.push('🏮 家裡布置得雅致，睡得特別好（體力 +' + el + '）。');
  if (doc) lines.unshift('昨晚熬太晚，在外面睡著了……白芷把妳扛回家，一邊唸一邊替妳蓋好被子。體力照樣回滿。');
  else if (passedOut) lines.unshift('昨晚熬太晚，在外面睡著了……體力只回了一半。');
  lines.push(...bedMorning(S, passedOut), ...wedMorning(S, passedOut));
  S.minutes = DAY_START;
  const H = houseRect(S.houseLv);
  S.map = 'farm'; S.x = H.door.x; S.y = H.door.y + 1; S.dir = 'down';
  return { lines, houseChanged: S.houseLv !== lvBefore };
}

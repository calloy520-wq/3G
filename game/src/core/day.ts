import { DAY_START, SEASONS, seasonOf, weatherOf } from './calendar';
import { animalsMorning, homeCount } from './animals';
import { craftMorning } from './craft';
import { fieldMorning, maxEnergy } from './farm';
import { shopsMorning } from './business';
import { loanMorning, rentMorning } from './town';
import { eleganceBonus } from './workshop';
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
  const animalLines = animalsMorning(S);
  S.day++;
  const season = seasonOf(S.day), weather = weatherOf(S.day);
  const f = fieldMorning(S, weather === 'rain', season !== before);
  lines.push(...craftMorning(S));
  if (season !== before) lines.push(SEASONS[season] + '天到了' + (season === 3 ? '，冬天地凍不能種田' : '，到種子鋪看看這季的種子') + (f.withered ? '。' + f.withered + ' 株不合季節的作物枯了' : '') + '。');
  if (weather === 'rain') lines.push('今天下雨，田都澆透了。');
  else if (S.tech.includes('waterwheel') && Object.values(S.plots).some((p) => p.crop)) lines.push('🎡 水車轉了一整晚，田都澆好了。');
  if (weather === 'snow') lines.push('外面下雪了。');
  if (f.ripe) lines.push('🧺 田裡有 ' + f.ripe + ' 株可以收成。');
  lines.push(...animalLines, ...gifts(S), ...shopsMorning(S), ...rentMorning(S), ...loanMorning(S));
  S.maxEnergy = maxEnergy(S);
  const el = eleganceBonus(S);
  S.energy = passedOut ? Math.ceil(S.maxEnergy / 2) : S.maxEnergy + el;
  if (el && !passedOut) lines.push('🏮 家裡布置得雅致，睡得特別好（體力 +' + el + '）。');
  if (passedOut) lines.unshift('昨晚熬太晚，在外面睡著了……體力只回了一半。');
  S.minutes = DAY_START;
  const H = houseRect(S.houseLv);
  S.map = 'farm'; S.x = H.door.x; S.y = H.door.y + 1; S.dir = 'down';
  return { lines, houseChanged: S.houseLv !== lvBefore };
}

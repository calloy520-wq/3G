import { off } from './town';
import { GOODS } from '../data/goods';
import { ANIMALS, ANIMAL_SELL, BARN_CAP, COOP_CAP, CHICK_DAYS, FOOD_OF, HATCH_DAYS, COOP_NESTS, EGGS_PER_NEST, HOME_CAP, SILK_CAP, HOME_NAME, KIND_BUILD, PEN_NAME, type AnimalKind } from '../data/nature';
export type PenId = 'coop' | 'barn' | 'silkroom';
import { seasonOf } from './calendar';
import { addItem } from './farm';
import { addStat } from './skills';
import type { Animal, GameState } from './state';
import { ANIMAL_HARVEST, ANIMAL_HUNGRY, ANIMAL_PET, ANIMAL_SOUND, LOVE_TIER, TIER_NAME, fill, pick } from '../data/animalTalk';

/* 白天 7～18 點動物都跑到牧場散步，晚上回雞舍、大穀倉；「叫回家」當天就待在屋裡 */
export const animalsOutside = (S: GameState) => S.minutes >= 420 && S.minutes < 1080 && S.animalsIn !== S.day;
export const isChick = (a: Animal) => a.kind === 'chicken' && a.baby > 0;
export function homeCount(S: GameState, home: string): number {
  return S.animals.filter((a) => ANIMALS[a.kind].home === home).length + (home === 'coop' ? S.hatch.length : 0);
}
/* 這張地圖上看得到哪些動物 */
export function animalsOn(S: GameState, map: string): Animal[] {
  const out = animalsOutside(S);
  return S.animals.filter((a) => {
    const d = ANIMALS[a.kind];
    if (d.still) return d.still === map && !a.bag;
    return map === 'farm' ? out : !out && d.home === map;
  });
}
/* 大穀倉等級（木匠鋪升級 barn2、barn3），每一欄住得下幾隻 */
export const barnLv = (S: GameState) => (S.builds?.barn3 ? 3 : S.builds?.barn2 ? 2 : 1);
/* 雞舍等級（木匠鋪升級 coop2、coop3）與住得下幾隻；舊存檔沒蓋過就是 1 級 8 隻，跟以前一樣 */
export const coopLv = (S: GameState) => (S.builds?.coop3 ? 3 : S.builds?.coop2 ? 2 : 1);
export const coopCap = (S: GameState) => COOP_CAP[coopLv(S)];
/* 雞窩最多放幾顆蛋：跟著雞舍擴建變大（22、34、50），不然雞鴨各 24 隻雞每天收也會少 4 顆 */
/* 12-19 雞舍分類（雞、鴨各自算上限）→ 雞窩也加大：雞 24＋鴨 24 每天收不會少蛋（只增不減：12／16／20 → 22／34／50） */
export const hatchSlots = (S: GameState) => COOP_NESTS[coopLv(S)] * EGGS_PER_NEST;
export const nestMax = (S: GameState) => 2 * coopCap(S) + 2;
/* 蠶房等級（木匠鋪升級 silkroom2、silkroom3）與住得下幾隻；舊存檔沒升級就是 3 隻，跟以前一樣 */
export const silkLv = (S: GameState) => (S.builds?.silkroom3 ? 3 : S.builds?.silkroom2 ? 2 : 1);
export const silkCap = (S: GameState) => SILK_CAP[silkLv(S)];
export const isBarnKind = (k: string) => k === 'cow' || k === 'sheep' || k === 'pig';
/* 這種動物最多養幾隻、現在養幾隻：大穀倉每一欄分開算，其他看整間 */
export const kindCap = (S: GameState, k: AnimalKind) => (isBarnKind(k) ? BARN_CAP[barnLv(S)] : ANIMALS[k].home === 'coop' ? coopCap(S) : ANIMALS[k].home === 'silk' ? silkCap(S) : HOME_CAP[ANIMALS[k].home]);
/* 12-19 她：「雞舍也分類加大」→ 雞舍跟大穀倉一樣每種分開算（雞、鴨、鵝、兔、鴿各自最多 10／16／24），孵蛋箱的蛋算雞 */
export const coopKindCount = (S: GameState, k: string) => S.animals.filter((a) => a.kind === k).length + (k === 'chicken' ? S.hatch.length : 0);
export const kindCount = (S: GameState, k: AnimalKind) => (isBarnKind(k) ? S.animals.filter((a) => a.kind === k).length : ANIMALS[k].home === 'coop' ? coopKindCount(S, k) : homeCount(S, ANIMALS[k].home));
/* 住哪：大穀倉的寫到哪一欄 */
export const kindHome = (k: AnimalKind) => (isBarnKind(k) ? HOME_NAME.barn + '的' + PEN_NAME[k] : HOME_NAME[ANIMALS[k].home]);
let seq = 0;
export function newAnimal(kind: AnimalKind, name: string, baby = 0): Animal {
  return { id: 'a' + Date.now().toString(36) + (seq++), kind, name, love: 10, fed: false, petted: false, ready: false, days: 0, baby };
}
export function nextName(S: GameState, kind: AnimalKind): string {
  return ANIMALS[kind].name + (S.animals.filter((a) => a.kind === kind).length + 1);
}
export function buyAnimal(S: GameState, kind: AnimalKind): string | null {
  const d = ANIMALS[kind];
  const need = KIND_BUILD[kind];
  if (need && !S.builds?.[need]) return '要先到桃源鎮公輸木匠鋪蓋' + (PEN_NAME[kind] || HOME_NAME[d.home]);
  if (kindCount(S, kind) >= kindCap(S, kind)) return '住不下了（' + (PEN_NAME[kind] || HOME_NAME[d.home]) + (d.home === 'coop' ? '的' + d.name : '') + '最多 ' + kindCap(S, kind) + (isBarnKind(kind) && barnLv(S) < 3 ? '，可以到公輸木匠鋪擴建大穀倉' : d.home === 'coop' && coopLv(S) < 3 ? '，可以到公輸木匠鋪擴建雞舍' : '') + '）';
  const price = off(S, 'ranch', d.price);
  if (S.money < price) return '錢不夠';
  S.money -= price; const a = newAnimal(kind, nextName(S, kind)); if (kind === 'bee') a.bag = true; S.animals.push(a);
  return null;
}
export const adultHens = (S: GameState) => S.animals.filter((a) => a.kind === 'chicken' && !a.baby).length;
/* 越親的動物賣越好（好感每 20 點 +10%） */
export const animalPrice = (a: Animal) => Math.round((ANIMAL_SELL[isChick(a) ? 'chick' : a.kind] || 0) * (1 + 0.1 * Math.floor(a.love / 20)));
export function sellAnimal(S: GameState, id: string): number {
  const a = S.animals.find((x) => x.id === id); if (!a || isGift(a)) return 0;
  const p = animalPrice(a);
  S.animals = S.animals.filter((x) => x !== a); S.decor = S.decor.filter((d) => d.id !== a.id); S.money += p; return p;
}
/* 秦牧歌送的見面禮「小花」：不能賣（試玩 12-15）。12-16 她定：動物不做成肉，肉一律去肉攤買 */
export const isGift = (a: { id: string }) => a.id === 'a_hen1';
/* 釣到的胖鴨放進雞舍養：背簍裡的一次全放（雞舍放得下的話），回傳要顯示的話（試玩 12-17：一次只放一隻，背簍還有鴨，像沒放進去） */
export function releaseDuck(S: GameState): string {
  const have = S.bag.duck_fat || 0; if (!have) return '背簍裡沒有胖鴨';
  const room = coopCap(S) - coopKindCount(S, 'duck');
  if (room <= 0) return '雞舍的鴨住滿了（' + coopCap(S) + ' 隻），胖鴨還在背簍裡';
  const n = Math.min(have, room);
  addItem(S, 'duck_fat', -n);
  for (let i = 0; i < n; i++) S.animals.push(newAnimal('duck', '胖鴨' + (S.animals.filter((a) => a.kind === 'duck').length + 1)));
  return n + ' 隻胖鴨住進雞舍了！' + (have > n ? '鴨住滿了，背簍還剩 ' + (have - n) + ' 隻' : '');
}
/* 放養的胖鴨收回背簍（她 12-17：放到農場就不在背簍，收回背簍才能拿去賣或送人）；釣來的鴨名字都叫「胖鴨N」 */
export const fatDucks = (S: GameState) => S.animals.filter((a) => a.kind === 'duck' && a.name.startsWith('胖鴨'));
export function takeDucks(S: GameState): string {
  const list = fatDucks(S); if (!list.length) return '農場上沒有放養的胖鴨';
  S.animals = S.animals.filter((a) => !list.includes(a));
  addItem(S, 'duck_fat', list.length);
  return list.length + ' 隻胖鴨收回背簍了：可以拿去賣、送人，或再放回雞舍';
}
/* 收產物拿到什麼：豬有時拱出松露（手收、收集箱自動收都一樣） */
export const prodOf = (a: Animal, roll = Math.random()) => (a.kind === 'pig' && roll < 0.08 ? 'truffle' : ANIMALS[a.kind].product);
/* 好感多收一份（她 12-18 選）：好感 50 以上有機會，越親越高，滿 100 每次都多一份。手收、收集箱、下蛋都算 */
export const bonusChance = (love: number) => Math.max(0, Math.min(1, (love - 40) / 60));
export const loveBonus = (a: Animal, roll = Math.random()) => (a.love >= 50 && roll < bonusChance(a.love) ? 1 : 0);
/* 點動物頭上冒的叫聲（依好感） */
export const talkKind = (a: Animal) => (isChick(a) ? 'chick' : a.kind);
export const animalSound = (a: Animal) => pick(ANIMAL_SOUND[talkKind(a)][LOVE_TIER(a.love)]);
/* 有沒有東西吃：今天餵過，或蓋了自動飼料槽而且草料倉／桑葉格有存糧（晚上會自己吃）。
   她 12-18 回報：飼料槽放了料，點動物還說牠盯著空飼料槽（自動飼料槽要到晚上才餵，白天 fed 還是 false） */
export const feederStock = (S: GameState, kind: AnimalKind) => (S.builds?.feeder ? (FOOD_OF(kind) === 'grass' ? S.silo || 0 : S.leafSilo || 0) : 0);
/* 存糧不夠全部吃時，照晚上自動餵的順序（feederNight）算：排得到的才不算餓 */
export const hasFeed = (S: GameState, a: Animal) => a.fed || !!ANIMALS[a.kind].nofeed || S.animals.filter((x) => !x.fed && !ANIMALS[x.kind].nofeed && FOOD_OF(x.kind) === FOOD_OF(a.kind)).indexOf(a) < feederStock(S, a.kind);
/* 頭上愛心＝點了有東西拿或會加好感（她 12-18）：有產物，或今天還沒摸、好感還沒滿 100 */
export const canTouch = (a: Animal) => a.ready || (!a.petted && a.love < 100);
/* 摸摸、收產物：回傳要顯示的話（她 12-18：各種動物各自的反應，擠奶、剪毛、拱香菇…，親的會撒嬌、生疏的會躲） */
export function touchAnimal(S: GameState, a: Animal): string {
  const d = ANIMALS[a.kind], tier = LOVE_TIER(a.love);
  if (a.ready) {
    const prod = prodOf(a), n = 1 + loveBonus(a);
    a.ready = false; addItem(S, prod, n); for (let i = 0; i < n; i++) addStat(S, 'animalGoods');
    const nm = GOODS[prod].name + (n > 1 ? '×' + n : '');
    return fill(pick(ANIMAL_HARVEST[a.kind][tier]), a.name, nm) + (n > 1 ? '（' + a.name + '跟妳很親，多給了一份）' : '');
  }
  const pet = !a.petted; a.petted = true;
  if (a.kind === 'bee') return d.seasons && !d.seasons.includes(seasonOf(S.day)) ? '🐝 冬天蜜蜂縮在箱子裡休息，春天再釀蜜' : fill(pick(ANIMAL_PET.bee[tier]), a.name);
  if (pet) return fill(pick(ANIMAL_PET[talkKind(a)][tier]), a.name) + '（好感 ' + a.love + '，' + TIER_NAME[tier] + '）';
  if (!hasFeed(S, a)) return fill(ANIMAL_HUNGRY[talkKind(a)], a.name) + '，在飼料槽放' + GOODS[FOOD_OF(a.kind)].name + '吧';
  if (!a.fed) return a.name + '看著飼料槽裡的' + GOODS[FOOD_OF(a.kind)].name + '，晚上會吃飽飽，今天也' + (a.kind === 'silkworm' ? '看' : '摸') + '過了，' + fill(pick(ANIMAL_SOUND[talkKind(a)][tier]), a.name);
  return a.name + '吃飽了，今天也' + (a.kind === 'silkworm' ? '看' : '摸') + '過了，' + fill(pick(ANIMAL_SOUND[talkKind(a)][tier]), a.name);
}
/* 飼料槽：雞舍（雞鴨）、大穀倉（牛羊豬）吃草料，蠶房吃桑葉；一次餵飽整間 */
const FOOD_WHERE: Record<string, string> = { grass: '拔雜草、收稻子，或到牧歌商行買', mulberry_leaf: '後山桑樹採（春夏秋），或到牧歌商行買' };
export function feedHome(S: GameState, home: PenId): string {
  const all = S.animals.filter((a) => { const d = ANIMALS[a.kind]; return (d.home === home || d.still === home) && !d.nofeed; });
  if (!all.length) return ({ coop: '雞舍還沒有雞', barn: '大穀倉還沒有動物', silkroom: '蠶房還沒有蠶' })[home] + '，到鎮上牧歌商行買';
  const hungry = all.filter((a) => !a.fed);
  if (!hungry.length) return '今天都餵過了';
  const food = FOOD_OF(hungry[0].kind), nm = GOODS[food].name;
  const n = Math.min(hungry.length, S.bag[food] || 0);
  if (!n) return nm + '不夠：' + FOOD_WHERE[food];
  for (let i = 0; i < n; i++) hungry[i].fed = true;
  addItem(S, food, -n);
  return '放了 ' + n + ' 份' + nm + (n < hungry.length ? '，還有 ' + (hungry.length - n) + ' 隻沒吃到' : '，大家都吃到了');
}
/* 雞窩：收蛋，或留幾顆孵小雞 */
export function nestText(S: GameState): string {
  const p: string[] = []; if (S.nest) p.push('雞蛋 ' + S.nest + ' 顆'); if (S.duckNest) p.push('鴨蛋 ' + S.duckNest + ' 顆');
  return p.join('、') || '沒有蛋';
}
export function nestEggs(S: GameState): number { return S.nest + (S.duckNest || 0); }
/* 收雞窩：雞蛋和鴨蛋一起收，回傳收到的說明 */
export function takeEggs(S: GameState): number {
  const n = S.nest, d = S.duckNest || 0; S.nest = 0; S.duckNest = 0;
  addItem(S, 'egg', n); if (d) addItem(S, 'duck_egg', d);
  for (let i = 0; i < d; i++) addStat(S, 'animalGoods');
  return n + d;
}
export function hatchEgg(S: GameState): string | null {
  if (adultHens(S) < 2) return '至少要兩隻大雞才孵得出小雞';
  if (!((S.bag.egg || 0) > 0)) return '背簍裡沒有雞蛋';
  if (S.hatch.length >= hatchSlots(S)) return '窩都孵滿了（一次 ' + hatchSlots(S) + ' 顆' + (coopLv(S) < 3 ? '，擴建雞舍會多幾個窩' : '') + '）';
  if (coopKindCount(S, 'chicken') >= coopCap(S)) return '雞舍的雞住滿了（' + coopCap(S) + ' 隻）';
  addItem(S, 'egg', -1); S.hatch.push(HATCH_DAYS); return null;
}
/* 一次放滿：窩有空、背簍有蛋、雞舍還住得下就一直放；回傳放了幾顆和停下的原因 */
export function hatchMany(S: GameState): { n: number; why: string | null } {
  let n = 0, why: string | null = null;
  while (!(why = hatchEgg(S))) n++;
  return { n, why };
}
/* 牧歌商行賣草料、桑葉 */
export function buyGrass(S: GameState, n: number): boolean { const c = off(S, 'ranch', 8 * n); if (S.money < c) return false; S.money -= c; addItem(S, 'grass', n); return true; }
export const LEAF_PRICE = 12;
export function buyLeaf(S: GameState, n: number): boolean { const c = off(S, 'ranch', LEAF_PRICE * n); if (S.money < c) return false; S.money -= c; addItem(S, 'mulberry_leaf', n); return true; }

/* 換日：吃飽的動物長大、出產物；雞下蛋到雞窩；孵蛋 */
export function animalsMorning(S: GameState): string[] {
  const lines: string[] = [], prods: string[] = [], grown: string[] = [];
  let products = 0, laid = 0, dlaid = 0, hatched = 0;
  const season = seasonOf(S.day);
  for (const a of S.animals) {
    const d = ANIMALS[a.kind];
    if (d.nofeed) a.fed = !a.bag && (!d.seasons || d.seasons.includes(season));   /* 收著沒擺的蜂箱不釀蜜 */
    if (a.kind === 'chicken') {
      if (a.baby > 0) { if (a.fed) { a.baby--; if (!a.baby) { a.name = a.name.replace('小雞', '雞'); grown.push(a.name); } } }
      else if (a.fed || Math.random() < 0.3) laid += 1 + loveBonus(a);
    } else if (a.kind === 'duck') {
      /* 鴨蛋也下到雞窩，跟雞蛋一起收（她 12-17）；舊存檔頭上冒蛋的也搬進雞窩 */
      if (a.ready) { a.ready = false; dlaid++; }
      else if (a.fed) { a.days++; if (a.days >= d.every) { a.days = 0; dlaid += 1 + loveBonus(a); } }
    } else if (a.fed) { a.days++; if (a.days >= d.every && !a.ready) { a.ready = true; a.days = 0; } }
    a.love = a.fed ? Math.min(100, a.love + 1) : d.nofeed ? a.love : Math.max(0, a.love - 3);
    if (a.petted) a.love = Math.min(100, a.love + 2);
    a.fed = false; a.petted = false;
    if (a.ready) { products++; const nm = GOODS[d.product].name; if (!prods.includes(nm)) prods.push(nm); }
  }
  const dn = S.duckNest || 0, full = S.nest + dn + laid + dlaid > nestMax(S);
  const room = Math.max(0, nestMax(S) - S.nest - dn), addC = Math.min(laid, room), addD = Math.min(dlaid, room - addC);
  S.nest += addC; S.duckNest = dn + addD;
  S.hatch = S.hatch.map((d) => d - 1);
  for (const d of S.hatch) if (d <= 0) { S.animals.push(newAnimal('chicken', '小雞' + (S.animals.filter((x) => x.kind === 'chicken').length + 1), CHICK_DAYS)); hatched++; }
  S.hatch = S.hatch.filter((d) => d > 0);
  if (products) lines.push('🐾 動物有 ' + products + ' 份產物可以收：' + prods.join('、') + '。');
  if (S.nest || S.duckNest) lines.push('🥚 雞窩有 ' + nestText(S) + '（' + (S.nest + (S.duckNest || 0)) + '／' + nestMax(S) + '）' + (full ? '，滿了，快去收！' : '，到雞舍點雞窩收') + '。');
  if (hatched) lines.push('🐣 孵出了 ' + hatched + ' 隻小雞！記得餵牠們長大。');
  if (grown.length) lines.push('🐔 ' + grown.join('、') + ' 長成大雞了，開始會下蛋！');
  return lines;
}

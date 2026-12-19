import { describe, expect, it } from 'vitest';
import { newGame, migrate, SAVE_VERSION } from '../src/core/state';
import { buyAnimal, feedHome } from '../src/core/animals';
import { buildFacility } from '../src/core/idle';
import { nextDay } from '../src/core/day';
import { buildFarm, SOUTH_BRIDGE, FIELD2, FW, START, idx, isField, EAST_BLD } from '../src/world/farmMap';
import { buildPen } from '../src/world/interiors';
import { buildHill } from '../src/world/wildMaps';
import { findPath } from '../src/world/path';
import { SOLID, type MapData } from '../src/world/types';

const walk = (M: MapData) => (x: number, y: number) => x >= 0 && y >= 0 && x < M.w && y < M.h && !SOLID.has(M.tiles[y * M.w + x]) && M.tiles[y * M.w + x] !== 'D';
const goal = (x: number, y: number) => (a: number, b: number) => Math.abs(a - x) + Math.abs(b - y) <= 1;
const ALL = { fold: 1, sty: 1, silkroom: 1, field2: 1 } as Record<string, 1>;

describe('農場擴建（12-17）', () => {
  it('蓋好以後：三棟門口、南田、東牧區、後山出口都從起點走得到', () => {
    const M = buildFarm(1, ALL), ok = walk(M);
    for (const E of EAST_BLD) expect(findPath(M.w, M.h, ok, START.x, START.y, goal(E.B.door.x, E.B.door.y + 1)), E.id).not.toBeNull();
    for (let y = FIELD2.y0; y <= FIELD2.y1; y++) for (let x = FIELD2.x0; x <= FIELD2.x1; x++) if (isField(x, y)) expect(findPath(M.w, M.h, ok, START.x, START.y, goal(x, y)), x + ',' + y).not.toBeNull();
    expect(findPath(M.w, M.h, ok, START.x, START.y, goal(FW - 1, 21))).not.toBeNull();
    expect(findPath(M.w, M.h, ok, START.x, START.y, goal(49, 14))).not.toBeNull();   /* 東牧區裡面 */
    for (const E of EAST_BLD) { const w = M.warps[idx(E.B.door.x, E.B.door.y)]; expect(w?.to).toBe(E.id); const P = buildPen(E.id); expect(ok(w.x, w.y) || walk(P)(P.entry!.x, P.entry!.y)).toBe(true); }
    const H = buildHill(); for (const w of Object.values(H.warps)) if (w.to === 'farm') expect(ok(w.x, w.y)).toBe(true);
  });
  it('還沒蓋：沒有門、南田是荒地', () => {
    const M = buildFarm(1);
    for (const E of EAST_BLD) expect(M.warps[idx(E.B.door.x, E.B.door.y)]).toBeUndefined();
    expect(M.tiles.slice(idx(0, FIELD2.y0)).includes('s')).toBe(false);
  });
  it('羊豬要先蓋欄、蠶要先蓋蠶房；蓋好才買得到、餵得到', () => {
    const S = newGame('a', 'player', 3); S.money = 99999; S.bag.wood = 500; S.bag.stone = 500;
    expect(buyAnimal(S, 'sheep')).toContain('羊欄'); expect(buyAnimal(S, 'pig')).toContain('豬欄'); expect(buyAnimal(S, 'silkworm')).toContain('蠶房');
    expect(buyAnimal(S, 'cow')).toBeNull();
    expect(buildFacility(S, 'fold')).toBeNull(); expect(buyAnimal(S, 'sheep')).toBeNull();
    S.bag.grass = 9; expect(feedHome(S, 'barn')).toContain('大家都吃到了'); expect(feedHome(S, 'barn')).toBe('今天都餵過了');
  });
  it('開墾南田：多 12 塊田，可以翻土', () => {
    const S = newGame('a', 'player', 3); S.money = 99999; S.bag.wood = 500; S.bag.stone = 500;
    expect(buildFacility(S, 'field2')).toBeNull();
    let n = 0; for (let y = FIELD2.y0; y <= FIELD2.y1; y++) for (let x = FIELD2.x0; x <= FIELD2.x1; x++) if (isField(x, y)) { expect(S.plots[idx(x, y)]).toBeTruthy(); n++; }
    expect(n).toBe(12 * 9);
    nextDay(S, false);
  });
  it('舊存檔（40 寬）：田和雜物換到同一個位置，已經養的羊豬蠶直接有圈', () => {
    const S = newGame('a', 'player', 5) as unknown as Record<string, unknown>;
    const old = 10 * 40 + 4, plots = { [old]: { till: true, wet: false, grown: 2, crop: 'cabbage' } }, debris = { [10 * 40 + 5]: 'weed' };
    Object.assign(S, { farmW: undefined, plots, debris, v: SAVE_VERSION, animals: [{ id: 'x1', kind: 'sheep', name: '羊1', love: 10, fed: false, petted: false, ready: false, days: 0, baby: 0 }] });
    const M = migrate(JSON.parse(JSON.stringify(S)));
    expect(M.farmW).toBe(FW); expect(M.plots[idx(4, 10)]?.crop).toBe('cabbage'); expect(M.debris[idx(5, 10)]).toBe('weed');
    expect(M.builds.fold).toBe(1); expect(M.builds.sty).toBeUndefined();
    const again = migrate(JSON.parse(JSON.stringify(M)));
    expect(again.plots[idx(4, 10)]?.crop).toBe('cabbage');   /* 不會換算第二次 */
  });
});
import { handHelp } from '../src/core/bonds';
describe('牽手幫忙（12-17）', () => {
  it('妳做一格，牽著的人把旁邊 2 格內的一件事做掉；太遠的不做', () => {
    const S = newGame('a', 'player', 3);
    for (const k of Object.keys(S.debris)) delete S.debris[Number(k)];
    const a = idx(4, 10), b = idx(5, 10), far = idx(16, 18);
    for (const k of [a, b, far]) Object.assign(S.plots[k], { till: true, wet: false, crop: 'cabbage', grown: 0 });
    const r = handHelp(S, ['hongling'], 4, 10);
    expect(r.length).toBe(1); expect(S.plots[b].wet).toBe(true); expect(S.plots[a].wet).toBe(false);
    S.plots[b].wet = true; expect(handHelp(S, ['hongling'], 4, 10).length).toBe(0); expect(S.plots[far].wet).toBe(false);
  });
});
import { handFish } from '../src/core/craft';
describe('牽手一起釣（12-17）', () => {
  it('骰到才多一條，而且不是傳說魚或胖鴨', () => {
    const S = newGame('a', 'player', 3), before = Object.keys(S.bag).filter((k) => k.startsWith('fish_') || k === 'duck_fat').length;
    expect(handFish(S, ['紅綾'], 'river', () => 0.9)).toBe('');
    const m = handFish(S, ['紅綾', '青禾'], 'river', () => 0.1);
    expect(m).toContain('紅綾也釣到'); expect(m).toContain('青禾也釣到');
    expect(S.bag.fish_dragon || 0).toBe(0); expect(S.bag.duck_fat || 0).toBe(0); expect(before).toBe(0);
  });
});
import { outingHaul, crewMorning } from '../src/core/bonds';
describe('夥伴去釣魚、抓蟲（12-17）', () => {
  const mk = () => { const S = newGame('a', 'player', 3); S.npc.hongling = { ...(S.npc.hongling || {}), met: true, aff: 60, joined: true, seen: [], talkDay: 0, giftDay: 0 } as never; return S; };
  it('派去釣魚：早上有文字和魚，沒有傳說魚和胖鴨，值錢的最多 1 條', () => {
    const S = mk(); S.npc.hongling.work = 'fish';
    const cnt = () => Object.values(S.bag).reduce((a, v) => a + (v as number), 0), before = cnt();
    const lines = crewMorning(S);
    expect(lines.join()).toContain('釣魚');
    expect(cnt() - before).toBeGreaterThanOrEqual(3);   /* 海邊也會釣到不是 fish_ 開頭的（蝦蟹之類），所以算背簍總數 */
    expect(S.bag.fish_dragon || 0).toBe(0); expect(S.bag.duck_fat || 0).toBe(0);
    for (let i = 0; i < 50; i++) { const r = outingHaul(S, 'hongling', Math.random)!; expect(Object.keys(r.got).filter((k) => ['fish_gold', 'fish_mandarin', 'fish_koi'].includes(k)).reduce((a, k) => a + r.got[k], 0)).toBeLessThanOrEqual(1); }
  });
  it('派去抓蟲：冬天沒蟲就照常下田', () => {
    const S = mk(); S.npc.hongling.work = 'bug';
    expect(outingHaul(S, 'hongling')?.kind).toBe('bug');
    S.day = 1 + 30 * 3; expect(outingHaul(S, 'hongling')).toBeNull();
  });
  it('派去砍柴、採石（12-18）：砍柴、採石都是力氣×1.6 份（採石 12-19 加倍）、擅長開墾多 25%、冬天照去、白天不在農場', () => {
    const S = mk(); S.npc.hongling.work = 'wood';   /* 紅綾力氣 14、擅長開墾：14×1.6×1.25＝28 */
    const lines = crewMorning(S);
    expect(lines.join()).toContain('砍'); expect(S.bag.wood).toBe(28); expect(S.npc.hongling.used).toBe(0);
    S.minutes = 10 * 60; expect(away(S, 'hongling')).toBe(true);
    S.npc.hongling.work = 'stone'; S.day = 1 + 30 * 3;
    const r = outingHaul(S, 'hongling', () => 0.1)!;   /* 0.1 < 0.2：順手敲出 1 塊銅礦 */
    expect(r.kind).toBe('stone'); expect(r.got.stone).toBe(28); expect(r.got.ore_copper).toBe(1);
    S.npc.doctor = { ...(S.npc.doctor || {}), met: true, aff: 60, joined: true, work: 'wood', seen: [], talkDay: 0, giftDay: 0 } as never;   /* 力氣 7、不擅長：7×1.6＝11 份 */
    expect(outingHaul(S, 'doctor', () => 0.9)!.got).toEqual({ wood: 11 });
  });
});

/* 12-17 全面測試後她選全做的 8 條 */
import { marketBuy, marketGoods, marketSoldOut, MARKET_SEEDS } from '../src/core/daily';
import { clinic, ginsengSold } from '../src/core/town';
import { eventWait, npc } from '../src/core/people';
import { setWork, away } from '../src/core/bonds';
import { cropYield } from '../src/core/farm';
import { SIDE_Q } from '../src/data/side';
import { TALK } from '../src/core/people';
describe('全面測試後的平衡修正', () => {
  it('市集稀有貨每次每樣只賣 1 個，隔次市集又能買；金瓜種子一次 2 包', () => {
    const S = newGame('a', 'player', 1); S.money = 1e7;
    let day = 1; while (!marketGoods(day).some(([k]) => k === 'ore_jade') || !marketGoods(day).some(([k]) => k === 'seed_melon')) day++;
    S.day = day; const i = marketGoods(day).findIndex(([k]) => k === 'ore_jade'), j = marketGoods(day).findIndex(([k]) => k === 'seed_melon');
    expect(marketBuy(S, i)).toBe(''); expect(marketSoldOut(S, 'ore_jade')).toBe(true); expect(marketBuy(S, i)).toContain('賣完'); expect(S.bag.ore_jade).toBe(1);
    const m0 = S.bag.seed_melon || 0; marketBuy(S, j); marketBuy(S, j); expect((S.bag.seed_melon || 0) - m0).toBe(MARKET_SEEDS * 2);
    S.day = day + 7; expect(marketSoldOut(S, 'ore_jade')).toBe(false);
  });
  it('醫館人參一天一根', () => {
    const S = newGame('a', 'player', 1); S.money = 1e6;
    clinic(S, 'ginseng'); expect(ginsengSold(S)).toBe(true); expect(clinic(S, 'ginseng')).toContain('明天'); expect(S.bag.ginseng).toBe(1);
    S.day++; clinic(S, 'ginseng'); expect(S.bag.ginseng).toBe(2);
  });
  it('一株收 2 個、金瓜 1 個；夥伴釣魚抓蟲不算進自己的次數', () => {
    expect(cropYield('cabbage')).toBe(2); expect(cropYield('melon')).toBe(1);
    const S = newGame('a', 'player', 1); const N = npc(S, 'hongling'); N.met = true; N.joined = true; setWork(S, 'hongling', 'fish');
    crewMorning(S); expect(S.stats.fish || 0).toBe(0); expect(Object.keys(S.bag).some((k) => k.startsWith('fish_'))).toBe(true);
  });
  it('去釣魚的同伴白天不在鎮上，傍晚回來', () => {
    const S = newGame('a', 'player', 1); const N = npc(S, 'hongling'); N.met = true; N.joined = true; setWork(S, 'hongling', 'fish');
    S.minutes = 10 * 60; expect(away(S, 'hongling')).toBe(true); S.minutes = 18 * 60; expect(away(S, 'hongling')).toBe(false);
  });
  it('任務簿提示：夜裡的心事白天會說「傍晚以後去找」，到了晚上就不提示', () => {
    const S = newGame('a', 'player', 1); S.day = 30; const N = npc(S, 'tavern'); N.met = true; N.aff = 35; S.minutes = 10 * 60;
    expect(eventWait(S, 'tavern')).toContain('傍晚'); S.minutes = 19 * 60; expect(eventWait(S, 'tavern')).toBe('');
  });
  it('心願和心事件不同名', () => {
    for (const k of Object.keys(SIDE_Q)) { const id = k.split('_')[0]; expect(TALK[id].events.map((e) => e.title), k).not.toContain(SIDE_Q[k].name); }
  });
});

/* 12-17 牛棚＋羊圈＋豬圈合成大穀倉、蠶改吃桑葉 */
import { barnLv, kindCap, touchAnimal } from '../src/core/animals';
import { feederNight, leafPut, siloPut } from '../src/core/idle';
import { buildBarn } from '../src/world/interiors';
import { buildCoop } from '../src/world/interiors';
import { coopLv } from '../src/core/animals';
import { BARN, PASTURE, PASTURE2 } from '../src/world/farmMap';
import { stepAnimals } from '../src/scenes/critters';
import { animalSprites } from '../src/scenes/critters';
import { doGather } from '../src/core/wild';
describe('大穀倉與桑葉（12-17）', () => {
  const mkA = (id: string, kind: string, extra: Record<string, unknown> = {}) => ({ id, kind, name: id, love: 10, fed: false, petted: false, ready: false, days: 0, baby: 0, ...extra });
  it('舊存檔（第 4 版，有羊圈豬圈蠶房、人在羊圈裡）：動物原樣、羊欄豬欄直接開好、桑葉補上', () => {
    const S = newGame('a', 'player', 20) as unknown as Record<string, unknown>;
    const animals = [mkA('c1', 'cow', { love: 77, days: 0, ready: true }), mkA('s1', 'sheep', { love: 55, days: 2, name: '小白' }), mkA('p1', 'pig', { love: 40, fed: true }), mkA('w1', 'silkworm', { days: 1 }), mkA('w2', 'silkworm'), mkA('h1', 'chicken')];
    Object.assign(S, { v: 4, animals, builds: { fold: 1, sty: 1, silkroom: 1, feeder: 1 }, silo: 37, map: 'fold', x: 3, y: 3, bag: { grass: 12 } });
    delete S.leafSilo;
    const before = JSON.parse(JSON.stringify(animals));
    const M = migrate(JSON.parse(JSON.stringify(S)));
    expect(M.v).toBe(SAVE_VERSION);
    expect(M.animals).toEqual(before);                  /* 名字、好感、產出進度、吃了沒，全部原樣 */
    expect(M.builds.fold).toBe(1); expect(M.builds.sty).toBe(1); expect(M.builds.silkroom).toBe(1); expect(M.builds.feeder).toBe(1);
    expect(M.silo).toBe(37); expect(M.bag.grass).toBe(12);   /* 草料倉、背簍草料不動 */
    expect(M.leafSilo).toBe(14);                         /* 2 隻蠶 × 7 天，放進自動飼料槽的桑葉格 */
    expect(M.map).toBe('farm'); expect([M.x, M.y]).toEqual([BARN.door.x, BARN.door.y + 1]);
    expect(barnLv(M)).toBe(1); expect(kindCap(M, 'sheep')).toBe(4);
    const again = migrate(JSON.parse(JSON.stringify(M))); expect(again.leafSilo).toBe(14);   /* 不會送第二次 */
  });
  it('沒有自動飼料槽的舊存檔：桑葉放背簍', () => {
    const S = newGame('a', 'player', 20) as unknown as Record<string, unknown>;
    Object.assign(S, { v: 4, animals: [mkA('w1', 'silkworm')], builds: { silkroom: 1 } });
    const M = migrate(JSON.parse(JSON.stringify(S)));
    expect(M.bag.mulberry_leaf).toBe(7); expect(M.leafSilo || 0).toBe(0);
  });
  it('每一欄分開算，擴建 4→6→8；再擴建要先擴建過、要鐵礦', () => {
    const S = newGame('a', 'player', 3); S.money = 1e7; S.bag.wood = 999; S.bag.stone = 999;
    for (let i = 0; i < 4; i++) expect(buyAnimal(S, 'cow')).toBeNull();
    expect(buyAnimal(S, 'cow')).toContain('牛欄最多 4');
    buildFacility(S, 'fold'); expect(buyAnimal(S, 'sheep')).toBeNull();   /* 牛欄滿了不影響羊欄 */
    expect(buildFacility(S, 'barn3')).toContain('先蓋好');
    expect(buildFacility(S, 'barn2')).toBeNull(); expect(kindCap(S, 'cow')).toBe(6);
    expect(buildFacility(S, 'barn3')).toContain('鐵礦'); S.bag.ore_iron = 5;
    expect(buildFacility(S, 'barn3')).toBeNull(); expect(kindCap(S, 'pig')).toBe(8); expect(S.bag.ore_iron || 0).toBe(0);
  });
  it('雞舍擴建 10→16→24（12-19 從 8→12→16 加大，而且雞鴨鵝兔鴿各自算）、屋裡變大', () => {
    const S = newGame('a', 'player', 3); S.money = 1e7; S.bag.wood = 999; S.bag.stone = 999;
    expect(kindCap(S, 'chicken')).toBe(10); expect(buildCoop(coopLv(S)).w).toBe(16); expect(buildCoop(coopLv(S)).h).toBe(7);
    for (let i = 0; i < 10; i++) expect(buyAnimal(S, 'chicken')).toBeNull();
    expect(buyAnimal(S, 'chicken')).toContain('擴建雞舍');
    expect(buyAnimal(S, 'duck')).toBeNull(); S.animals.pop();   /* 12-19 雞舍分類：雞滿了鴨照樣能住 */
    expect(buildFacility(S, 'coop3')).toContain('先蓋好');
    expect(buildFacility(S, 'coop2')).toBeNull(); expect(kindCap(S, 'duck')).toBe(16); expect(buildCoop(coopLv(S)).h).toBe(8);
    expect(buyAnimal(S, 'chicken')).toBeNull();
    expect(buildFacility(S, 'coop3')).toContain('鐵礦'); S.bag.ore_iron = 3;
    expect(buildFacility(S, 'coop3')).toBeNull(); expect(kindCap(S, 'chicken')).toBe(24); expect(S.animals.length).toBe(11);
    const M = buildCoop(3); expect(M.w).toBe(21); expect(M.h).toBe(8); expect(Object.keys(M.warps).length).toBe(1);
    expect(M.tiles.filter((t) => t === 'N').length).toBe(5); expect(M.tiles.filter((t) => t === 'R').length).toBe(3);
  });
  it('蠶吃桑葉：手餵要桑葉，草料餵不了；自動飼料槽分開扣', () => {
    const S = newGame('a', 'player', 3); S.money = 1e7; S.bag.wood = 999; S.bag.stone = 999;
    buildFacility(S, 'silkroom'); buyAnimal(S, 'silkworm'); buyAnimal(S, 'cow');
    S.bag.grass = 10; S.bag.mulberry_leaf = 0;
    expect(feedHome(S, 'silkroom')).toContain('桑葉不夠');
    S.bag.mulberry_leaf = 3; expect(feedHome(S, 'silkroom')).toContain('桑葉'); expect(S.bag.mulberry_leaf).toBe(2); expect(S.bag.grass).toBe(10);
    const w = S.animals.find((a) => a.kind === 'silkworm')!; w.fed = false;
    expect(touchAnimal(S, w)).not.toContain('草料');
    buildFacility(S, 'feeder'); siloPut(S, 5); leafPut(S, 2);
    feederNight(S);
    expect(S.animals.every((a) => a.fed)).toBe(true); expect(S.silo).toBe(4); expect(S.leafSilo).toBe(1);
  });
  it('後山桑樹採到桑葉', () => {
    const S = newGame('a', 'player', 3); const H = buildHill();
    const k = Number(Object.keys(H.spots || {}).find((k) => H.spots![Number(k)] === 'mulberry'));
    const r = doGather(S, H, k); expect(r.ok).toBe(true); expect(S.bag.mulberry_leaf).toBeGreaterThanOrEqual(3);
  });
  it('大穀倉裡牛羊豬只在自己的欄裡走；門口和三欄都走得到', () => {
    const S = newGame('a', 'player', 3); S.minutes = 20 * 60;
    S.animals = [mkA('c1', 'cow'), mkA('s1', 'sheep'), mkA('p1', 'pig')] as never;
    for (const lv of [1, 2, 3]) {
    const B = buildBarn(lv), ok = walk(B);
    for (let t = 0; t < 400; t++) {
      stepAnimals(S, B, 0.25);
      for (const sp of animalSprites(S, B)) { const P = B.pens![sp.kind]; expect(sp.x >= P.x0 - 0.01 && sp.x <= P.x1 + 0.01 && sp.y >= P.y0 - 0.01 && sp.y <= P.y1 + 0.01, sp.kind + ' ' + sp.x + ',' + sp.y).toBe(true); }
    }
      for (const P of Object.values(B.pens!)) expect(findPath(B.w, B.h, ok, B.entry!.x, B.entry!.y, goal(P.x0, P.y0))).not.toBeNull();
    }
    const F = buildFarm(1, ALL), fok = walk(F);
    expect(F.warps[idx(BARN.door.x, BARN.door.y)]?.to).toBe('barn');
    expect(findPath(F.w, F.h, fok, START.x, START.y, goal(BARN.door.x, BARN.door.y + 1))).not.toBeNull();
  });
  it('牧場拿掉籬笆', () => {
    const F = buildFarm(1, ALL);
    for (const P of [PASTURE, PASTURE2]) for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) expect(F.tiles[idx(x, y)], x + ',' + y).not.toBe('f');
  });
  it('12-19 田的籬笆拿掉、往南田多一座橋，舊存檔放在橋路上的擺設收回', () => {
    for (const b of [{}, ALL]) { const F = buildFarm(1, b as never); expect(F.tiles.includes('f')).toBe(false); for (let y = SOUTH_BRIDGE.y0; y <= SOUTH_BRIDGE.y1; y++) for (const x of [8, 9]) expect(F.tiles[idx(x, y)], x + ',' + y).toBe(y === 27 || y === 28 ? 'b' : 'p'); }
    const F = buildFarm(1, ALL), ok = walk(F);
    const path = findPath(F.w, F.h, (x, y) => ok(x, y) && !(x >= 20 && x <= 23 && (y === 27 || y === 28)), 8, 20, goal(8, 30));   /* 不走舊橋也到得了南田 */
    expect(path).not.toBeNull();
    const S = newGame('a', 'player', 3); S.decor = [{ m: 'farm', x: 9, y: 24, k: 'lantern' } as never];
    migrate(S); expect(S.decor.some((d) => d.m === 'farm' && d.x === 9 && d.y === 24)).toBe(false);
  });
});

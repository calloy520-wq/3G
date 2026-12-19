import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { dateOf, seasonOf, yearOf } from '../src/core/calendar';
import { maxEnergy } from '../src/core/farm';
import {
  canDate, datable, dragonRace, eveDinner, festBring, festBringList, festBringTier, festDate, festDone, festInv, festInvAhead, festInviteMorning, festLogLines, festMark,
  festMorning, festSoon, festToday, giveHongbao, hongbaoAmount, laba, newYearGreet, newYearHongbao, riddleAnswer, riddleFinish, riddleOpen, riddleOrder, riddlePick
} from '../src/core/fest';
import { npc, spotOf } from '../src/core/people';
import { rowRoll } from '../src/scenes/fest';
import { migrate, newGame } from '../src/core/state';
import { CAST } from '../src/data/cast';
import { FESTS, FEST_ASK, FEST_AT, FEST_BRING, FEST_KEYS, FEST_PROP, RIDDLES, dayName } from '../src/data/fest';
import { GOODS } from '../src/data/goods';
import { STALLS } from '../src/data/town';
import { SCHEDULE } from '../src/core/people';
import { findPath } from '../src/world/path';
import { SOLID } from '../src/world/types';
import { PLAZA, buildVillage } from '../src/world/villageMap';

const G = (day = 1, minutes = 600) => { const S = newGame('a', 'player', 7); S.day = day; S.minutes = minutes; return S; };
const meet = (S: ReturnType<typeof G>, id: string, aff: number, extra: Partial<ReturnType<typeof npc>> = {}) => Object.assign(npc(S, id), { met: true, aff }, extra);
const DAY: Record<string, number> = { newyear: 1, lantern: 15, dragon: 35, qixi: 50, chongyang: 69, moon: 75, solstice: 112, laba: 98, eve: 120 };

describe('節慶：日子', () => {
  it('九個節慶落在對的日子（12-19 加重陽、冬至），第二年也一樣', () => {
    for (const k of FEST_KEYS) {
      expect(seasonOf(DAY[k]) * 30 + dateOf(DAY[k])).toBe(FESTS[k].si * 30 + FESTS[k].day);
      expect(festToday(G(DAY[k]))?.key).toBe(k);
      expect(festToday(G(DAY[k] + 120))?.key).toBe(k);
    }
    expect(festToday(G(2))).toBeNull(); expect(festToday(G(16))).toBeNull();
    expect(Array.from({ length: 120 }, (_, i) => festToday(G(i + 1))).filter(Boolean).length).toBe(9);
  });
  it('節慶前三天有提醒', () => {
    expect(festSoon(G(12))).toBe('再過 3 天就是元宵燈會（春 15 日）。');
    expect(festSoon(G(14))).toContain('再過 1 天');
    expect(festSoon(G(11))).toBe(''); expect(festSoon(G(15))).toBe('');
    expect(festSoon(G(117))).toBe('再過 3 天就是除夕（冬 30 日）。');
    expect([1, 10, 15, 20, 25, 30].map(dayName).join()).toBe('初一,初十,十五,二十,廿五,三十');
  });
  it('資料齊全：帶去的東西、邀約台詞、擺設圖都對得上', () => {
    for (const k of FEST_KEYS) { for (const b of FEST_BRING[k].best) expect(GOODS[b], b).toBeTruthy(); expect(existsSync('../assets/' + FEST_PROP[k]) || existsSync('public/assets/' + FEST_PROP[k]), FEST_PROP[k]).toBe(true); }
    for (const c of CAST) expect(FEST_ASK[c.id], c.id).toBeTruthy();
    for (const k of Object.keys(FEST_ASK)) expect(FEST_ASK[k]).not.toMatch(/[⁠你]/);
    expect(RIDDLES.length).toBe(6); for (const r of RIDDLES) expect(r.a[r.ok]).toBeTruthy();
  });
});

describe('節慶：第一次參加、紅包', () => {
  it('第一次參加體力上限永久 +5，同一個節慶只給一次；舊存檔沒有欄位也能讀', () => {
    const S = G(1), m0 = maxEnergy(S);
    expect(festMark(S, 'newyear')).toContain('第一次參加新春');
    expect(maxEnergy(S)).toBe(m0 + 5); expect(S.maxEnergy).toBe(m0 + 5);
    expect(festMark(S, 'newyear_give')).toBe(''); expect(maxEnergy(S)).toBe(m0 + 5);
    S.day = 121; expect(festDone(S, 'newyear')).toBe(false);
    expect(festMark(S, 'newyear')).toBe(''); expect(maxEnergy(S)).toBe(m0 + 5);
    S.day = 135; S.minutes = 1100; expect(riddleFinish(S, 1)!.banners[0]).toContain('元宵燈會'); expect(maxEnergy(S)).toBe(m0 + 10);
    const old = JSON.parse(JSON.stringify(G(1))); delete old.fest; delete old.festUp;
    const M = migrate(old); expect(maxEnergy(M)).toBe(m0); expect(festToday(M)?.key).toBe('newyear'); expect(festDone(M, 'newyear')).toBe(false);
  });
  it('鎮長的紅包照名聲算，認識的人好感 +3，一年一次', () => {
    const S = G(1); S.rep = 7; meet(S, 'seed', 10); npc(S, 'xue');
    const m0 = S.money; expect(hongbaoAmount(S)).toBe(440);
    const r = newYearHongbao(S)!;
    expect(S.money).toBe(m0 + 440); expect(S.npc.seed.aff).toBe(13); expect(S.npc.xue.aff).toBe(0);
    expect(r.msg).toContain('程硯之'); expect(r.banners.length).toBe(2);
    expect(newYearHongbao(S)).toBeNull(); expect(S.money).toBe(m0 + 440);
    expect(newYearGreet(S, 'xue')).toContain('司徒霽好感 +3'); expect(S.npc.xue.aff).toBe(3);
    S.day = 2; expect(newYearGreet(S, 'xue')).toBe(''); expect(newYearHongbao(S)).toBeNull();
  });
  it('換妳發紅包：好感 20 以上一人 200 文，錢不夠不能發', () => {
    const S = G(1); meet(S, 'seed', 20); meet(S, 'xue', 50); meet(S, 'cuiwei', 19); meet(S, 'doctor', 0, { married: true });
    expect(datable(S).sort()).toEqual(['doctor', 'seed', 'xue']);
    S.money = 599; expect(giveHongbao(S)).toBeNull();
    S.money = 1000; const r = giveHongbao(S, () => 0)!;
    expect(S.money).toBe(400); expect(S.npc.seed.aff).toBe(23); expect(S.npc.cuiwei.aff).toBe(19); expect(r.msg).toContain('收下紅包');
    expect(giveHongbao(S)).toBeNull(); expect(festDone(S, 'newyear')).toBe(false);
  });
});

describe('節慶：燈謎、龍舟、臘八、除夕', () => {
  it('燈謎晚上 6 點後才有；抽三題不重複，猜中一題 300 文', () => {
    const S = G(15, 1079); expect(riddleOpen(S)).toBe(false); expect(riddleFinish(S, 3)).toBeNull();
    S.minutes = 1080; expect(riddleOpen(S)).toBe(true);
    const l = riddlePick(() => 0.3); expect(new Set(l).size).toBe(3); expect(riddlePick(() => 0.3)).toEqual(l);
    expect(riddleOrder(() => 0.9).slice().sort()).toEqual([0, 1, 2]);
    expect(riddleAnswer(0, 0)).toEqual({ good: true, answer: '高' }); expect(riddleAnswer(2, 1).good).toBe(false);
    const m0 = S.money, r = riddleFinish(S, 3)!;
    expect(S.money).toBe(m0 + 900); expect(r.msg).toContain('兔子燈'); expect(riddleOpen(S)).toBe(false);
    expect(festDone(S, 'lantern')).toBe(false);   /* 猜完燈謎還能約人賞燈 */
  });
  it('龍舟賽：同伴越多名次越好，帶吃的加 2', () => {
    const race = (roll: number, crew: number, bring = false) => {
      const S = G(35); CAST.slice(0, crew).forEach((c) => meet(S, c.id, 30, { joined: true }));
      if (bring) { S.bag.m_zongzi = 1; festBring(S, 'm_zongzi'); }
      const m0 = S.money, rep0 = S.rep, r = dragonRace(S, () => roll)!;
      return { place: r.place, money: S.money - m0, rep: S.rep - rep0, zongzi: S.bag.m_zongzi || 0, again: dragonRace(S, () => roll) };
    };
    expect(race(0, 0)).toEqual({ place: 4, money: 0, rep: 0, zongzi: 5, again: null });
    expect(race(0.5, 0).place).toBe(3); expect(race(0.5, 0).money).toBe(600);
    expect(race(0.99, 0)).toMatchObject({ place: 3 });          /* 2 + 5.94 = 7.94 */
    expect(race(0.99, 0, true)).toMatchObject({ place: 2, money: 1500 });
    expect(race(0.5, 5)).toMatchObject({ place: 1, money: 3000, rep: 5 });   /* 2 + 7.5 + 3 = 12.5 */
    expect(dragonRace(G(36))).toBeNull();
  });
  it('龍舟賽划完就不能再帶吃的去', () => {
    const S = G(35); S.bag.m_zongzi = 0; dragonRace(S, () => 0);
    expect(S.bag.m_zongzi).toBe(5); expect(festBring(S, 'm_zongzi')).toBeNull(); expect(S.bag.m_zongzi).toBe(5);
  });
  it('臘八粥：體力 +50、白芷好感 +3', () => {
    const S = G(98), m0 = maxEnergy(S); S.energy = 10; meet(S, 'doctor', 5);
    expect(laba(S)!.msg).toContain('體力 +50');
    expect(S.energy).toBe(m0 + 50); expect(maxEnergy(S)).toBe(m0 + 5); expect(S.npc.doctor.aff).toBe(8); expect(laba(S)).toBeNull();
  });
  it('臘八幫白芷分粥：多花一小時、聲望 +2、白芷好感 +6', () => {
    const S = G(98, 600); meet(S, 'doctor', 5); const r0 = S.rep || 0;
    expect(laba(S, true)!.msg).toContain('舀給');
    expect(S.minutes).toBe(660); expect(S.rep).toBe(r0 + 2); expect(S.npc.doctor.aff).toBe(11);
  });
  it('龍舟小遊戲：點越多 roll 越高', () => {
    expect(rowRoll(0)).toBe(0); expect(rowRoll(24)).toBe(0.5); expect(rowRoll(999)).toBe(1);
  });
  it('除夕年夜飯：家人和約妳的人好感 +5，赴約再 +4；一個人過鎮長會來', () => {
    const A = G(120); A.energy = 3; const a = eveDinner(A)!;
    expect(a.msg).toContain('程硯之敲門'); expect(a.fam).toEqual([]); expect(A.energy).toBe(maxEnergy(A)); expect(festLogLines(A)[0]).toBe('第一年除夕・程硯之送來餃子，陪妳吃年夜飯');
    const S = G(120); meet(S, 'hongling', 30, { joined: true }); meet(S, 'seed', 30, { married: true, joined: true }); meet(S, 'xue', 50);
    S.festInv = { key: 'eve', id: 'xue', yr: 1 };
    const r = eveDinner(S)!;
    expect(r.fam).toEqual(['seed', 'hongling', 'xue']); expect(S.npc.hongling.aff).toBe(35); expect(S.npc.seed.aff).toBe(35); expect(S.npc.xue.aff).toBe(59);
    expect(r.scene?.who).toBe('xue'); expect(r.msg).toContain('年年有餘'); expect(eveDinner(S)).toBeNull();
  });
});

describe('節慶：帶東西參加', () => {
  it('應景的頭名，其他合格的照價錢分佳作、參加獎，不合格不能帶', () => {
    expect(festBringTier('moon', 'melon')).toBe(3);
    expect(festBringTier('dragon', 'm_zongzi')).toBe(3);
    expect(festBringTier('laba', 'cabbage')).toBe(0); expect(festBringTier('laba', 'taro')).toBeGreaterThan(0);
    expect(festBringTier('nope', 'melon')).toBe(0); expect(festBringTier('moon', 'nope')).toBe(0);
    const dish = Object.keys(GOODS).filter((k) => GOODS[k].kind === 'dish' && !FEST_BRING.eve.best.includes(k));
    const hi = dish.find((k) => GOODS[k].sell >= 300)!, lo = dish.find((k) => GOODS[k].sell < 300)!;
    expect(festBringTier('eve', hi)).toBe(2); expect(festBringTier('eve', lo)).toBe(1);
    const ore = Object.keys(GOODS).find((k) => GOODS[k].kind === 'ore')!; expect(festBringTier('eve', ore)).toBe(0);
  });
  it('頭名賞 800 文、名聲 +2、主辦人好感 +5；一年只能帶一次', () => {
    const S = G(75); meet(S, 'ranch', 10); S.bag.melon = 2; S.bag.cabbage = 1;
    expect(festBringList(S, 'moon')[0]).toBe('melon');
    const m0 = S.money, r = festBring(S, 'melon')!;
    expect(r.tier).toBe(3); expect(S.money).toBe(m0 + 800); expect(S.rep).toBe(2); expect(S.npc.ranch.aff).toBe(15); expect(S.bag.melon).toBe(1);
    expect(r.msg).toContain('頭名'); expect(r.banners[0]).toContain('第一次參加中秋');
    expect(festLogLines(S)[0]).toBe('第一年中秋・帶' + GOODS.melon.name + '去，參加豐收評比拿到頭名');
    expect(festBring(S, 'melon')).toBeNull(); expect(S.bag.melon).toBe(1);
    expect(festDone(S, 'moon')).toBe(false);
  });
  it('參加獎 150 文；元宵參加獎送湯圓、臘八白芷回贈草藥；沒有的東西不能帶', () => {
    const S = G(15); S.bag.flower = 1; const m0 = S.money;
    expect(festBring(S, 'k_lantern')).toBeNull();
    expect(festBring(S, 'flower')!.tier).toBe(1); expect(S.money).toBe(m0 + 150); expect(S.bag.f_tangyuan).toBe(1); expect(S.bag.flower).toBeUndefined(); expect(S.rep).toBe(0);
    const L = G(98); L.bag.chestnut = 1; L.bag.herb = 0; festBring(L, 'chestnut'); expect(L.bag.herb).toBe(3);
    expect(festBring(G(2), 'melon')).toBeNull();
  });
});

describe('節慶：約會', () => {
  it('賞燈、七夕、賞月要晚上 6 點後，而且好感 20 以上', () => {
    for (const [ev, gain] of [['lantern', 8], ['qixi', 12], ['moon', 8]] as const) {
      const S = G(DAY[ev], 1079); meet(S, 'seed', 20); meet(S, 'xue', 19);
      expect(canDate(S, ev, 'seed')).toBe(false); expect(festDate(S, ev, 'seed')).toBeNull();
      S.minutes = 1080;
      expect(festDate(S, ev, 'xue')).toBeNull(); expect(festDate(S, ev, 'nobody')).toBeNull(); expect(festDate(S, ev === 'moon' ? 'qixi' : 'moon', 'seed')).toBeNull();
      const r = festDate(S, ev, 'seed')!;
      expect(r.gain).toBe(gain); expect(S.npc.seed.aff).toBe(20 + gain); expect(r.msg).toContain('蘇青禾'); expect(r.scene?.who).toBe('seed');
      expect(S.bag.m_mooncake || 0).toBe(ev === 'moon' ? 3 : 0);
      expect(festDone(S, ev)).toBe(true); expect(festDate(S, ev, 'seed')).toBeNull();
    }
    const N = G(1, 1200); meet(N, 'seed', 50); expect(festDate(N, 'newyear', 'seed')).toBeNull();
  });
  it('主要角色約會有自己的一句；節慶白天大家在廣場', () => {
    const S = G(DAY.lantern, 1100); meet(S, 'hongling', 30); meet(S, 'tavern', 30);
    expect(festDate(S, 'lantern', 'hongling')!.msg).toContain('師父');
    expect(festDate(G(DAY.lantern, 1100), 'lantern', 'nobody')).toBeNull();
    const P = G(DAY.lantern, 13 * 60); P.map = 'village';
    expect(spotOf(P, 'hongling', 'day')).toEqual({ map: 'village', x: 25, y: 14 });
    expect(spotOf(G(DAY.lantern + 1, 13 * 60), 'hongling', 'day')!.x).toBe(27);
    expect(spotOf(P, 'hongling', 'morning')!.map).toBe('farm');
  });
  it('赴約多 +4', () => {
    const S = G(50, 1100); meet(S, 'seed', 40); S.festInv = { key: 'qixi', id: 'seed', yr: 1 };
    expect(festInv(S)?.id).toBe('seed');
    const r = festDate(S, 'qixi', 'seed')!; expect(r.kept).toBe(true); expect(r.gain).toBe(16); expect(r.msg).toContain('說好的約，妳來了。');
    const T = G(170, 1100); meet(T, 'seed', 40); T.festInv = { key: 'qixi', id: 'seed', yr: 1 };   /* 去年的約不算 */
    expect(festInv(T)).toBeNull(); expect(festDate(T, 'qixi', 'seed')!.gain).toBe(12);
  });
});

describe('節慶：早上的信和邀約', () => {
  const GIFT: Record<string, [string, number]> = { lantern: ['f_tangyuan', 2], dragon: ['m_zongzi', 3], qixi: ['f_qiaoguo', 2], moon: ['m_mooncake', 2], laba: ['f_laba', 1], eve: ['f_niangao', 2] };
  it('錯過節慶，隔天早上收到信和一份節慶食物（新春是紅包 300 文）', () => {
    for (const k of Object.keys(GIFT)) {
      const S = G(DAY[k] + 1), out = festMorning(S, () => 0);
      expect(out[0], k).toContain('✉️ 錯過了' + FESTS[k as keyof typeof FESTS].name);
      expect(out[0]).toContain('附上 ' + GOODS[GIFT[k][0]].name + ' ×' + GIFT[k][1]);
      expect(S.bag[GIFT[k][0]]).toBe(GIFT[k][1]);
      expect(maxEnergy(S)).toBe(maxEnergy(G(1)));
      expect(festMorning(S, () => 0).some((t) => t.includes('✉️'))).toBe(false);   /* 信只寄一次 */
    }
    const N = G(122), m0 = N.money, out = festMorning(N);   /* 第 121 天是第二年的新春 */
    expect(out[0]).toContain('程硯之寄來一封信'); expect(out[0]).toContain('紅包 300 文'); expect(N.money).toBe(m0 + 300);
    expect(festMorning(G(1)).some((t) => t.includes('✉️'))).toBe(false);
  });
  it('有參加就沒有信；除夕跨年也算得對', () => {
    const S = G(98); laba(S); S.day = 99; expect(festMorning(S).join()).not.toContain('✉️');
    const E = G(120); eveDinner(E); E.day = 121; const out = festMorning(E);
    expect(out.join()).not.toContain('錯過了除夕'); expect(out.join()).toContain('今天是新春');
  });
  it('有心上人的話是她寄的；有約沒去是約妳的人寄的', () => {
    const S = G(76); meet(S, 'seed', 70); meet(S, 'xue', 90);
    expect(festMorning(S)[0]).toContain('司徒霽寄來一封信：「昨晚的月亮好圓');
    const T = G(51); meet(T, 'seed', 45); meet(T, 'xue', 90); T.festInv = { key: 'qixi', id: 'seed', yr: 1 };
    const t = festMorning(T)[0]; expect(t).toContain('蘇青禾寄來一封信：「說好的七夕，妳沒來'); expect(T.bag.f_qiaoguo).toBe(2);
    const U = G(51); expect(festMorning(U)[0]).toContain('蘇青禾寄來一封信：「七夕的巧果做多了');
  });
  it('邀約節慶前三天早上，好感 40 以上最熟的人來約；同一個節慶只約一次', () => {
    const S = G(12); meet(S, 'seed', 45); meet(S, 'mayor', 39);
    const out = festMorning(S, () => 0);
    expect(out.find((t) => t.startsWith('💌'))).toBe('💌 蘇青禾來約妳：「元宵燈會那天……要不要一起逛逛？秤、秤又壞了呀，鋪子乾脆休息一天。」（春 15 日晚上 6 點後到鎮上廣場的節慶攤赴約）');
    expect(out[out.length - 1]).toContain('再過 3 天就是元宵燈會');
    expect(S.festInv).toEqual({ key: 'lantern', id: 'seed', yr: 1 });
    expect(festInviteMorning(S, () => 0)).toBe('');
    expect(festInvAhead(S)).toBe('💌 蘇青禾約妳元宵燈會（春 15 日）一起過。');
    S.day = 15; expect(festInv(S)?.id).toBe('seed'); expect(festInvAhead(S)).toBe('');
    expect(festInviteMorning(G(12))).toBe('');                       /* 沒有夠熟的人 */
    const D = G(32); meet(D, 'seed', 90); expect(festInviteMorning(D)).toBe('');   /* 端午不約 */
  });
  it('上次約過的人讓一讓；除夕不約已經住一起的家人', () => {
    const S = G(47); meet(S, 'seed', 90); meet(S, 'mayor', 50); S.festInv = { key: 'lantern', id: 'seed', yr: 1 };
    expect(festInviteMorning(S, () => 0)).toContain('程硯之來約妳'); expect(S.festInv!.key).toBe('qixi');
    const E = G(117); meet(E, 'seed', 90, { married: true }); meet(E, 'hongling', 80, { joined: true }); meet(E, 'mayor', 41);
    expect(festInviteMorning(E, () => 0.99)).toContain('程硯之來約妳：「除夕那天');
    expect(yearOf(E.day)).toBe(1);
  });
});

describe('節慶攤的位置', () => {
  it('在廣場上、沒有壓到攤子和站崗的人，擋住之後南北還是走得通', () => {
    const M = buildVillage(), cells = [[FEST_AT.x, FEST_AT.y], [FEST_AT.x + 1, FEST_AT.y]];
    for (const [x, y] of cells) {
      expect(M.tiles[y * M.w + x]).toBe('q');
      expect(x >= PLAZA.x0 && x <= PLAZA.x1 && y >= PLAZA.y0 && y <= PLAZA.y1).toBe(true);
      expect(STALLS.some((s) => s.y === y && x >= s.x && x < s.x + 2)).toBe(false);
      for (const id of Object.keys(SCHEDULE)) for (const sp of Object.values(SCHEDULE[id])) expect(sp.map === 'village' && sp.x === x && sp.y === y, id).toBe(false);
    }
    const walk = (x: number, y: number) => !SOLID.has(M.tiles[y * M.w + x]) && M.tiles[y * M.w + x] !== 'o' && !cells.some((c) => c[0] === x && c[1] === y)
      && !STALLS.some((s) => s.y === y && x >= s.x && x < s.x + 2);
    expect(findPath(M.w, M.h, walk, 28, 28, (x, y) => x === 28 && y === 6)).toBeTruthy();
    expect(findPath(M.w, M.h, walk, 28, 9, (x, y) => x === 29 && y === 11)).toBeTruthy();
  });
});

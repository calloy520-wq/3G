import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { npc, give, TALK } from '../src/core/people';
import { buyRing, canJoin, canWed, crewMorning, doTask, findTask, heartWed, join, loveDaily, makeUp, propose, walkers, wedMorning } from '../src/core/bonds';
import { seedPrice, sellPrice } from '../src/core/shop';
import { deliverQuest, ensureQuests, rollDice } from '../src/core/town';
import { nextDay } from '../src/core/day';
import { JOIN, WED, COUPLES, LOVE_DAILY } from '../src/data/bonds';
import { CAST } from '../src/data/cast';
import { GOODS } from '../src/data/goods';
import { idx } from '../src/world/farmMap';

const aff = (S: ReturnType<typeof newGame>, id: string, v: number) => { const N = npc(S, id); N.met = true; N.aff = v; };

describe('資料完整', () => {
  it('每個角色都有同伴與成親資料', () => {
    for (const c of CAST) { expect(JOIN[c.id], c.id).toBeTruthy(); expect(WED[c.id], c.id).toBeTruthy(); expect(LOVE_DAILY[c.id], c.id).toBeTruthy(); expect(GOODS[LOVE_DAILY[c.id].gift[0]], c.id).toBeTruthy(); }
  });
});

describe('邀請當同伴', () => {
  it('好感 40＋條件', () => {
    const S = newGame('a', 'player', 1);
    aff(S, 'hongling', 30); expect(canJoin(S, 'hongling').ok).toBe(false);
    aff(S, 'hongling', 45); expect(canJoin(S, 'hongling').ok).toBe(false);   // 聲望不夠
    S.rep = 3; expect(canJoin(S, 'hongling').ok).toBe(true);
    expect(join(S, 'hongling')).toContain('石頭'); expect(npc(S, 'hongling').joined).toBe(true);
    expect(walkers(S)).toContain('hongling');
    aff(S, 'seed', 50); join(S, 'seed'); expect(walkers(S)).not.toContain('seed');   // 開店的人只早上幫忙
    aff(S, 'qiandau', 60); expect(canJoin(S, 'qiandau').ok).toBe(false); S.story.qianFell = 1; expect(canJoin(S, 'qiandau').ok).toBe(true);
  });
});

describe('求婚', () => {
  it('單獨一位：好感 100＋條件＋同心結', () => {
    const S = newGame('a', 'player', 1);
    aff(S, 'mayor', 100); S.rep = 15;
    expect(canWed(S, 'mayor').why).toContain('同心結');
    S.money = 5000; expect(buyRing(S)).toBe(true); expect(S.money).toBe(2000);
    expect(canWed(S, 'mayor').ok).toBe(true);
    const r = propose(S, 'mayor')!; expect(r.lines.some((l) => l.t === WED.mayor.yes)).toBe(true); expect(r.lines.some((l) => l.title === '成親')).toBe(true); expect(npc(S, 'mayor').married).toBe(true); expect(S.ring).toBe(0);
    S.rep = 0; const q = ensureQuests(S)[0]; S.bag[q.k] = q.n; const before = S.money; deliverQuest(S, 0);
    expect(S.money - before).toBe(Math.round(q.reward * 1.5)); expect(S.rep).toBe(2);   // 聲望加倍
  });
  it('男主角也能和男生成親（12-17 她改）', () => {
    const S = newGame('a', 'male_m1', 1);
    aff(S, 'mayor', 100); S.rep = 15; S.ring = 1;
    expect(canWed(S, 'mayor').ok).toBe(true);
  });
  it('情侶要一起娶（一般版 3 對：鐵英＋三郎、玲瓏＋牧歌、影七＋小松）', () => {
    expect(COUPLES).toEqual([['smith', 'scar'], ['casino', 'ranch'], ['black', 'xiaotao']]);
    const S = newGame('a', 'player', 1);
    S.ring = 1; S.smithQ = 99; S.rep = 10; S.story.guards = 1;
    aff(S, 'scar', 100); aff(S, 'smith', 80);
    S.story['cp_smith+scar'] = 1;   /* 12-19：牽了紅線才是一對（舊存檔 migrate 會補） */
    expect(canWed(S, 'scar').ok).toBe(false); expect(canWed(S, 'scar').couple).toBe(true);
    aff(S, 'smith', 100); expect(canWed(S, 'scar').ok).toBe(true);
    const r = propose(S, 'scar')!; expect(r.lines[0].title).toBe('雙喜臨門'); expect(r.lines.some((l) => l.t.includes('兩位新人'))).toBe(true);
    expect(npc(S, 'smith').married && npc(S, 'scar').married).toBe(true);
    const L = wedMorning(S, false, () => 0.99); expect(L.join('')).toContain('鐵礦 1、煤炭 2');
  });
  it('原本 4 對拆開後各自單身；舊存檔已雙人成親的加成照給', () => {
    const S = newGame('a', 'player', 1);
    S.ring = 1; S.houseLv = 2; aff(S, 'carpenter', 100);
    expect(canWed(S, 'carpenter').couple).toBe(false); expect(canWed(S, 'carpenter').ok).toBe(true);
    npc(S, 'tavern').married = true; npc(S, 'casino').married = true;
    const before = S.money; const L = wedMorning(S, false, () => 0.99);
    expect(L.join('')).toContain('分紅'); expect(S.money).toBeGreaterThan(before);
  });
  it('香凝閣的姑娘要看完心事、送過每樣最喜歡的', () => {
    const S = newGame('a', 'player', 1), id = 'xiaotao';
    npc(S, 'black').married = true;   // 另一半已經娶了，就能單獨娶
    aff(S, id, 100); S.ring = 1; expect(heartWed(S, id)).toBe(false);
    npc(S, id).seen.push(...TALK[id].events.map((e) => e.id));
    for (const k of TALK[id].gifts.love) { S.bag[k] = 1; npc(S, id).giftDay = 0; give(S, id, k); }
    expect(heartWed(S, id)).toBe(true); expect(canWed(S, id).ok).toBe(true);
  });
});

describe('婚後加成', () => {
  it('種子 7 折、賣價、骰寶', () => {
    const S = newGame('a', 'player', 1);
    const p0 = seedPrice(S, 'cabbage'), s0 = sellPrice(S, 'egg');
    S.npc.seed = { ...npc(S, 'seed'), married: true }; S.npc.ranch = { ...npc(S, 'ranch'), married: true }; S.npc.tavern = { ...npc(S, 'tavern'), married: true };
    expect(seedPrice(S, 'cabbage')).toBe(Math.round(p0 / 1 * 0.7));
    expect(sellPrice(S, 'egg')).toBeGreaterThan(s0 * 1.3);
    S.npc.casino = { ...npc(S, 'casino'), married: true }; S.money = 1000;
    const seq = [0.99, 0.99, 0.5]; const r = rollDice(S, 'big', 100, () => seq.shift()!)!; expect(r.pay).toBe(100 + 125);
  });
  it('白芷：在外面睡著也回滿', () => {
    const S = newGame('a', 'player', 1); npc(S, 'doctor').married = true;
    nextDay(S, true); expect(S.energy).toBeGreaterThanOrEqual(S.maxEnergy);
    expect(S.maxEnergy).toBeGreaterThanOrEqual(120);
  });
});

describe('同伴下田', () => {
  it('找事、真的做、力氣用完就停；早上補做', () => {
    const S = newGame('a', 'player', 1);
    aff(S, 'hongling', 50); S.rep = 3; join(S, 'hongling');
    for (const k of Object.keys(S.debris)) delete S.debris[+k];
    const k = idx(5, 10); S.plots[k] = { till: true, wet: false, crop: 'cabbage', grown: 0 };
    const t = findTask(S, 'hongling', 5, 10)!; expect(t.kind).toBe('water');
    expect(doTask(S, 'hongling', t)).toBe(true); expect(S.plots[k].wet).toBe(true); expect(npc(S, 'hongling').used).toBe(1);
    S.plots[k].grown = 99; expect(findTask(S, 'hongling', 5, 10)!.kind).toBe('harvest');
    const lines = crewMorning(S); expect(lines.join('')).toContain('收成 1'); expect(S.bag.cabbage).toBe(2); expect(npc(S, 'hongling').used).toBe(0);
    npc(S, 'hongling').work = 'rest'; S.plots[k] = { till: true, wet: false, crop: 'cabbage', grown: 0 }; expect(findTask(S, 'hongling', 5, 10)).toBeNull();
  });
});

describe('成親後的日常', () => {
  it('吃醋：今天去找她就哄好', () => {
    const S = newGame('a', 'player', 1); S.day = 10;
    for (const id of ['hongling', 'xue']) { npc(S, id).married = true; npc(S, id).aff = 90; npc(S, id).wedDay = 1; }
    npc(S, 'hongling').talkDay = 9;
    const L = loveDaily(S, () => 0.1); expect(L[0]).toContain('燕長纓'); expect(S.love!.jeal).toBe('xue');
    expect(makeUp(S, 'hongling')).toBeNull(); expect(makeUp(S, 'xue')).toBe(LOVE_DAILY.xue.make); expect(npc(S, 'xue').aff).toBe(92); expect(makeUp(S, 'xue')).toBeNull();
  });
});

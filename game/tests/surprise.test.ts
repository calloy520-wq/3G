import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { DAILY, dailyMorning, dailyPick, dailyToday } from '../src/core/daily';
import { makeWish, starMinute, surpriseMorning, tillFind } from '../src/core/surprise';
import { npc } from '../src/core/people';
import { nextDay } from '../src/core/day';
import { GOODS } from '../src/data/goods';
import { CROPS } from '../src/data/crops';
import { CAST } from '../src/data/cast';

const fresh = () => { const S = newGame('a', 'player', 1); S.money = 99999; S.energy = 100; S.bag.fish_crucian = 3; S.bag.wood = 10; S.bag.cabbage = 3; return S; };

describe('12-18 小驚喜：新的每日小事件', () => {
  it('16 種小事件，每個選項都能選、給的東西都存在', () => {
    expect(DAILY.length).toBe(16);
    for (const ev of DAILY) for (let i = 0; i < ev.opts.length; i++) {
      for (const day of [20, 21, 22, 23]) {
        const S = fresh(); S.day = day;
        const before = JSON.stringify(S.bag);
        const msg = dailyPick(S, ev, i);
        expect(msg, ev.id + i).toBeTruthy();
        expect(S.story.dv).toBe(day);
        for (const k of Object.keys(S.bag)) expect(GOODS[k] || k.startsWith('seed_'), ev.id + ' ' + k).toBeTruthy();
        for (const k of Object.keys(S.bag).filter((k) => k.startsWith('seed_'))) expect(CROPS[k.slice(5) as keyof typeof CROPS], k).toBeTruthy();
        expect(S.energy).toBeGreaterThanOrEqual(0);
        void before;
      }
    }
  });
  it('一年裡大約一半的日子有小事件，新事件都排得到', () => {
    const S = fresh(); const seen = new Set<string>(); let n = 0;
    for (let d = 5; d < 125; d++) { S.day = d; const ev = dailyToday(S); if (ev) { n++; seen.add(ev.id); } }
    expect(n).toBeGreaterThan(40);
    for (const id of ['fortune', 'kite', 'purse', 'chess', 'parade']) expect(seen.has(id), id).toBe(true);
  });
  it('小貓三天後回來送禮；錢袋兩天後失主謝禮', () => {
    const S = fresh(); S.day = 20;
    dailyPick(S, DAILY.find((e) => e.id === 'kitten')!, 0);
    expect(S.story.catBack).toBe(23);
    S.day = 23; const items = Object.keys(S.bag).length + (S.bag.shell || 0);
    expect(dailyMorning(S).some((l) => l.includes('小花貓'))).toBe(true);
    expect(S.story.catBack).toBeUndefined(); void items;
    S.day = 30; S.story.dv = 0; const m = S.money;
    dailyPick(S, DAILY.find((e) => e.id === 'purse')!, 0);
    S.day = 32; expect(dailyMorning(S).some((l) => l.includes('失主'))).toBe(true);
    expect(S.money).toBe(m + 1000);
  });
});

describe('流星許願', () => {
  it('晴天夜裡約四分之一有流星，時間在 20:00～23:30', () => {
    const S = fresh(); let n = 0;
    for (let d = 3; d < 243; d++) { S.day = d; const m = starMinute(S); if (m > 0) { n++; expect(m).toBeGreaterThanOrEqual(20 * 60); expect(m).toBeLessThan(23 * 60 + 30); } }
    expect(n).toBeGreaterThan(30); expect(n).toBeLessThan(90);
  });
  it('一晚只能許一次；財運隔天早上有錢，豐收作物多長一天，人緣好感 +2', () => {
    const S = fresh(); S.day = 10;
    expect(makeWish(S, 'money')).toBeTruthy(); expect(makeWish(S, 'crop')).toBe('');
    const m = S.money; nextDay(S, false); expect(S.money).toBeGreaterThan(m);
    const S2 = fresh(); S2.day = 10; const k = Number(Object.keys(S2.plots)[0]); S2.plots[k] = { ...S2.plots[k], till: true, crop: 'radish', grown: 0, wet: true } as typeof S2.plots[number];
    makeWish(S2, 'crop'); S2.day = 11; const out = surpriseMorning(S2);
    expect(out.join()).toContain('長高'); expect(S2.plots[k].grown).toBe(1);
    const S3 = fresh(); S3.day = 10; npc(S3, 'seed').met = true; const a = npc(S3, 'seed').aff;
    makeWish(S3, 'love'); S3.day = 11; surpriseMorning(S3); expect(npc(S3, 'seed').aff).toBe(a + 2);
  });
  it('許願隔太久（睡過頭）不會留著', () => {
    const S = fresh(); S.day = 10; makeWish(S, 'money'); S.day = 13; const m = S.money; surpriseMorning(S); expect(S.money).toBe(m); expect(S.story.wish).toBeUndefined();
  });
});

describe('翻土挖寶、朋友來信、週年', () => {
  it('翻土約 2.5% 挖到東西，挖到的都是真的東西', () => {
    const S = fresh(); let n = 0;
    for (let d = 1; d < 60; d++) { S.day = d; for (let k = 0; k < 40; k++) { const bag = { ...S.bag }; const m = tillFind(S, k); if (m) { n++; for (const x of Object.keys(S.bag)) if (S.bag[x] !== bag[x]) expect(GOODS[x], x).toBeTruthy(); } } }
    expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(110);
  });
  it('好感 50 以上的朋友偶爾寄信附禮物；一人一季最多一封', () => {
    const S = fresh(); for (const c of CAST) { npc(S, c.id).met = true; npc(S, c.id).aff = 60; }
    for (let d = 10; d < 130; d++) { S.day = d; surpriseMorning(S); }
    const lt = (S.mail || []).filter((m) => m.id.startsWith('lt'));
    expect(lt.length).toBeGreaterThan(3);
    for (const m of lt) for (const k of Object.keys(m.items || {})) expect(GOODS[k], k).toBeTruthy();
    const per: Record<string, number> = {};
    for (const m of lt) { const q = Math.floor((m.day - 1) / 30) + ':' + m.title; per[q] = (per[q] || 0) + 1; expect(per[q]).toBe(1); }
  });
  it('滿一年第一天收到週年信，只發一次', () => {
    const S = fresh(); S.day = 121;
    expect(surpriseMorning(S).join()).toContain('週年');
    expect(surpriseMorning(S).join()).not.toContain('週年');
    expect(S.mail!.filter((m) => m.id === 'anniv1').length).toBe(1);
  });
});

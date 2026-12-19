import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/world/types';
import { CAST } from '../src/data/cast';
import { TALK, SCHEDULE, talk, answer, give, npc, peopleHere, stageOf, fill, nextEvent, eventFits } from '../src/core/people';
import { buySeed, payDebt, sell, seedStock } from '../src/core/shop';
import { newGame } from '../src/core/state';
import { buildFarm } from '../src/world/farmMap';
import { buildVillage } from '../src/world/villageMap';
import { SOLID, at } from '../src/world/types';
import { findPath } from '../src/world/path';
import { existsSync } from 'node:fs';
import { chibi, portrait } from '../src/data/art';

const maps: Record<string, MapData> = { farm: buildFarm(), village: buildVillage() };
const walk = (M: ReturnType<typeof buildFarm>) => (x: number, y: number) => !SOLID.has(at(M, x, y)) && at(M, x, y) !== 'D';

describe('桃源鎮地圖', () => {
  const V = maps.village;
  it('從農場進鎮的位置走得到每間店門口', () => {
    for (const b of V.buildings) expect(findPath(V.w, V.h, walk(V), 28, 28, (x, y) => x === b.front.x && y === b.front.y), b.label).not.toBeNull();
  });
  it('鎮上出口連回農場、農場出口連到鎮上', () => {
    const toFarm = Object.values(V.warps).filter((w) => w.to === 'farm');
    expect(toFarm.length).toBe(2);
    for (const w of Object.values(maps.farm.warps).filter((w) => w.to === 'village')) expect(walk(V)(w.x, w.y)).toBe(true);
    for (const w of toFarm) expect(walk(maps.farm)(w.x, w.y)).toBe(true);
  });
  it('店家與民宅都有圖', () => {
    for (const b of [...V.buildings, ...maps.farm.buildings]) expect(existsSync('../assets/' + b.img), b.img).toBe(true);
    for (const h of V.homes) expect(existsSync('../assets/' + h.img), h.img).toBe(true);
  });
});

describe('角色', () => {
  it('每個人站的位置都走得到旁邊', () => {
    for (const [id, sch] of Object.entries(SCHEDULE)) for (const sp of Object.values(sch)) {
      const M = maps[sp!.map];
      expect(walk(M)(sp!.x, sp!.y), id + ' ' + JSON.stringify(sp)).toBe(true);
    }
  });
  it('還沒登場的人不會出現', () => {
    const S = newGame('a', 'player', 1); S.map = 'village'; S.minutes = 12 * 60;
    const ids = peopleHere(S).map((p) => p.id);
    expect(ids).toContain('seed'); expect(ids).not.toContain('xue'); expect(ids).not.toContain('lengyue');
    S.day = 9; expect(peopleHere(S).map((p) => p.id)).toContain('xue');
    S.minutes = 24 * 60; expect(peopleHere(S).length).toBe(0);
  });
  it('主要角色和店家都有圖', () => {
    for (const c of CAST.filter((c) => c.tier !== 'later')) {
      expect(existsSync('../assets/' + chibi(c.id)), c.id).toBe(true);
      expect(existsSync('../assets/' + portrait(c.id)), c.id).toBe(true);
      for (const m of ['smile', 'shy', 'angry', 'laugh', 'cry', 'surprised'] as const) expect(existsSync('../assets/' + portrait(c.id, m))).toBe(true);
    }
  });
  it('每位角色每種表情都有圖，而且有表情差分的角色不是全用原圖', () => {
    for (const c of CAST) {
      const ps = (['smile', 'shy', 'angry', 'laugh', 'cry', 'surprised'] as const).map((m) => portrait(c.id, m));
      for (const p of ps) expect(existsSync('../assets/' + p), p).toBe(true);
      expect(new Set(ps).size, c.id).toBeGreaterThanOrEqual(3);
    }
  });
  it('第一次見面播登場、之後每天第一次 +好感、同一天再聊是短句', () => {
    const S = newGame('小禾', 'player', 2);
    const r1 = talk(S, 'hongling'); expect(r1.kind).toBe('lines'); expect(npc(S, 'hongling').met).toBe(true);
    const r2 = talk(S, 'hongling'); expect(r2.kind === 'lines' && r2.gain).toBe(0);
    S.day = 5; const aff = npc(S, 'hongling').aff; const r3 = talk(S, 'hongling');
    if (r3.kind === 'lines') expect(npc(S, 'hongling').aff).toBe(aff + 2);
    else { answer(S, 'hongling', r3.choice, 0); expect(npc(S, 'hongling').seen).toContain(r3.choice.id); }
  });
  it('好感到了會播個人劇情，只播一次', () => {
    const S = newGame('小禾', 'player', 3); talk(S, 'seed'); npc(S, 'seed').aff = 30; npc(S, 'seed').seen.push('caterpillar'); S.day = 4; S.minutes = 18 * 60;
    const r = talk(S, 'seed'); expect(r.kind === 'lines' && r.title).toBe('壞掉的秤');
    S.day = 5; const r2 = talk(S, 'seed'); expect(r2.kind === 'lines' && r2.title).toBeFalsy();
  });
  it('心事件看時間：一早的事件下午不演、打烊後的早上不演', () => {
    const S = newGame('小禾', 'player', 3); talk(S, 'seed'); npc(S, 'seed').aff = 30; npc(S, 'seed').seen.push('caterpillar'); S.day = 4;
    S.minutes = 8 * 60; expect(nextEvent(S, 'seed')).toBeNull();
    S.minutes = 18 * 60; expect(nextEvent(S, 'seed')?.id).toBe('scale');
    expect(eventFits({ ...S, minutes: 15 * 60 }, { lines: [{ t: '一早，青禾拉著妳跑到田邊。' }] })).toBe(false);
    expect(eventFits({ ...S, minutes: 8 * 60 }, { lines: [{ t: '一早，青禾拉著妳跑到田邊。' }] })).toBe(true);
  });
  it('送禮：最愛 +8、一天一次', () => {
    const S = newGame('a', 'player', 4); talk(S, 'hongling'); S.bag.eggplant = 2;
    const g = give(S, 'hongling', 'eggplant'); expect(g.gain).toBe(8); expect(S.bag.eggplant).toBe(1);
    expect(npc(S, 'hongling').giftDay).toBe(S.day);
  });
  it('口才：聊天、答題、送禮都加經驗；5 級起聊天好感多 +1', () => {
    const S = newGame('a', 'player', 6); S.skills.talk = 0;
    talk(S, 'hongling'); expect(S.skills.talk).toBe(2);
    talk(S, 'hongling'); expect(S.skills.talk).toBe(2);   /* 同一天再聊不加 */
    S.bag.eggplant = 1; give(S, 'hongling', 'eggplant'); expect(S.skills.talk).toBe(5);
    const ch = TALK.hongling.choices[0]; answer(S, 'hongling', ch, 0); expect(S.skills.talk).toBe(10);
    answer(S, 'hongling', ch, 0); expect(S.skills.talk).toBe(10);   /* 同一題不重複給 */
    S.skills.talk = 280; S.day = 9; npc(S, 'hongling').seen.push(...TALK.hongling.choices.map((c) => c.id), ...TALK.hongling.events.map((e) => e.id));   /* 心事件也看過了，才會是一般聊天 */
    const aff = npc(S, 'hongling').aff, r = talk(S, 'hongling');
    expect(r.kind === 'lines' && !r.title).toBe(true); expect(r.kind === 'lines' && r.gain).toBe(3); expect(npc(S, 'hongling').aff).toBe(aff + 3);
  });
  it('好感階段與稱呼', () => {
    const S = newGame('小禾', 'player', 5);
    expect(stageOf(0)).toBe('new'); expect(stageOf(30)).toBe('friend'); expect(stageOf(80)).toBe('lover');
    expect(fill(S, 'xue', '{稱}')).toBe('姑娘'); npc(S, 'xue').aff = 35; expect(fill(S, 'xue', '{稱}')).toBe('小禾姑娘');
  });
  it('台詞資料：每位主要角色都齊全，送禮的東西是真的東西', () => {
    for (const id of CAST.filter((c) => c.tier === 'main').map((c) => c.id)) {
      const T = TALK[id]; expect(T, id).toBeTruthy();
      expect(T.intro.length).toBeGreaterThan(2); expect(T.daily.length).toBeGreaterThanOrEqual(12);
      expect(T.choices.length).toBeGreaterThanOrEqual(3); expect(T.events.length).toBeGreaterThanOrEqual(2);
      for (const k of [...T.gifts.love, ...T.gifts.like]) expect(existsSync('../assets/icons/i_' + k + '.webp'), k).toBe(true);
      for (const st of ['new', 'friend', 'close', 'lover']) expect(T.daily.some((l) => !l.stage || l.stage.includes(st as never)), id + ' ' + st).toBe(true);
    }
  });
});

describe('店', () => {
  it('種子鋪只賣當季、買賣算錢', () => {
    const S = newGame('a', 'player', 6);
    expect(seedStock(S)).toContain('cabbage'); expect(seedStock(S)).not.toContain('taro');
    expect(buySeed(S, 'cabbage', 5)).toBe(true); expect(S.money).toBe(400); expect(S.bag.seed_cabbage).toBe(14);
    expect(buySeed(S, 'melon', 5)).toBe(false);
    S.bag.cabbage = 3; expect(sell(S, 'cabbage', 99)).toBe(135); expect(S.bag.cabbage).toBeUndefined();
  });
  it('還安家錢不會還超過手上的錢', () => {
    const S = newGame('a', 'player', 7); S.money = 1500;
    expect(payDebt(S, 3000)).toBe(1500); expect(S.debt).toBe(8500); expect(S.money).toBe(0);
  });
});

describe('挑時間的心事件（12-17 全面測試）', () => {
  it('早上先聊過，晚上再去找照樣會演夜裡的心事；一天最多一段', () => {
    for (const id of Object.keys(TALK)) {
      const S = newGame('a', 'player', 1), N = npc(S, id); N.met = true; N.aff = 100;
      for (let d = 0; d < 40; d++) {
        S.day++; const n0 = N.seen.length;
        S.minutes = 9 * 60; talk(S, id); S.minutes = 13 * 60; talk(S, id); S.minutes = 20 * 60; talk(S, id);
        expect(N.seen.length - n0).toBeLessThanOrEqual(1);
      }
      const left = TALK[id].events.filter((e) => !N.seen.includes(e.id) && !/下起.{0,2}雨|雨下|淋著雨|大熱天/.test(e.lines[0].t));
      expect(left.map((e) => e.title), id).toEqual([]);
    }
  });
  it('不挑時間的心事件還是等隔天第一次聊天', () => {
    const S = newGame('a', 'player', 1), N = npc(S, 'xue'); N.met = true; N.aff = 14; S.minutes = 9 * 60;
    talk(S, 'xue'); N.aff = 20; expect((talk(S, 'xue') as { title?: string }).title).toBeUndefined();
    S.day++; expect((talk(S, 'xue') as { title?: string }).title).toBe('迷路的掌櫃');
  });
});

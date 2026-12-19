import { describe, expect, it } from 'vitest';
import { seasonOf, weatherOf } from '../src/core/calendar';
import { GUIDES } from '../src/core/guide';
import { HUT, HUT_GUESTS, guestsLeft, hutOpen, hutPrice, hutSell, hutSellAll, iceLeft, inHut, makeIce, hutLearnIce, HUT_DISHES } from '../src/core/beachhut';
import { newGame } from '../src/core/state';
import { sellPrice, seedStock } from '../src/core/shop';
import { wildDay } from '../src/core/wild';
import { inventTech, makeMat } from '../src/core/workshop';
import { cook } from '../src/core/craft';
import { CROPS } from '../src/data/crops';
import { GOODS } from '../src/data/goods';
import { ICONS } from '../src/data/icons';
import { HOME_DISHES, RESEARCH_SCENE, TECHS } from '../src/data/recipes';
import { buildBeach } from '../src/world/wildMaps';

/* 12-19 她：海邊有點空虛→夏天限定的海邊小屋，製冰賣冰品、大阪燒、章魚燒、黃豆醬油 */
const summerDay = (rain: boolean) => { let d = 29; while (seasonOf(d) !== 1 || (weatherOf(d) === 'rain') !== rain) d++; return d; };
const ready = (rain = false) => { const S = newGame('a', 'player', 3); S.tech.push('ice'); S.day = summerDay(rain); S.energy = 100; return S; };

describe('夏日海邊小屋', () => {
  it('小屋夏天直接出現；製冰要研發製冰法（白芷、好感 10）', () => {
    const S = newGame('a', 'player', 3); S.money = 9000; S.day = summerDay(false); S.energy = 100;
    expect(hutOpen(S)).toBe(true); const e = S.energy;
    expect(makeIce(S)).toContain('製冰法'); expect(S.bag.ice).toBeUndefined(); expect(S.energy).toBe(e);
    S.bag.h_takoyaki = 1; expect(hutSell(S, 'h_takoyaki', 1)).toBeGreaterThan(0);
    expect(inventTech(S, 'ice')).not.toBeNull();
    S.npc.doctor = { ...(S.npc.doctor || {}), met: true, aff: 10 } as never;
    expect(inventTech(S, 'ice')).toBeNull(); expect(hutOpen(S)).toBe(true);
    expect(RESEARCH_SCENE.ice.length).toBeGreaterThan(2); expect(TECHS.ice.by).toBe('doctor');
    S.day = 2; expect(hutOpen(S)).toBe(false);
  });
  it('製冰：1 體力換 30 塊，一天 5 次，不會洗掉沙灘上的撿拾物', () => {
    const S = ready(), M = buildBeach(), finds = { ...wildDay(S, M).finds }, e = S.energy;
    for (let i = 0; i < 5; i++) expect(makeIce(S)).toContain('冰塊');
    expect(makeIce(S)).toContain('用完'); expect(S.bag.ice).toBe(150); expect(S.energy).toBe(e - 5); expect(iceLeft(S)).toBe(0);
    expect(wildDay(S, M).finds).toEqual(finds);
    S.day++; expect(iceLeft(S)).toBe(5);
    const T = ready(); T.tech = T.tech.filter((x) => x !== 'ice'); T.money = 1000; expect(hutLearnIce(T)).toBe('錢不夠');
    T.money = 5000; expect(hutLearnIce(T)).toBeNull(); expect(T.money).toBe(3000); expect(T.tech).toContain('ice');
    expect(HUT_DISHES).toContain('honeyice'); expect(HUT_DISHES).not.toContain('okonomi');
    S.day += 30; expect(hutOpen(S)).toBe(false); S.energy = 50; expect(makeIce(S)).toContain('冰塊'); expect(iceLeft(S)).toBe(4);   /* 研發後不是夏天在家也能做 */
  });
  it('叫賣：收購價 ×1.5、晴天 30 位客人、下雨沒人', () => {
    const S = ready(); S.bag.h_honeyice = 50; S.bag.h_takoyaki = 1; const m = S.money;
    expect(hutPrice(S, 'h_honeyice')).toBe(Math.round(sellPrice(S, 'h_honeyice') * 1.5));
    const r = hutSellAll(S);
    expect(r.n).toBe(HUT_GUESTS); expect(S.bag.h_takoyaki).toBeUndefined(); expect(S.money - m).toBe(r.got); expect(guestsLeft(S)).toBe(0);
    expect(hutSell(S, 'h_honeyice', 1)).toBe(0);
    const R = ready(true); R.bag.h_honeyice = 5; expect(hutSell(R, 'h_honeyice', 5)).toBe(0); expect(R.bag.h_honeyice).toBe(5);
    S.bag.wood = 5; expect(hutSell(S, 'wood', 1)).toBe(0);
  });
  it('黃豆夏秋能種、灶台做醬油和冰品，新東西都有圖示', () => {
    const S = ready(); expect(seedStock(S)).toContain('soybean'); expect(CROPS.soybean.seasons).toEqual([1, 2]);
    S.bag.soybean = 4; S.bag.salt = 2; expect(makeMat(S, 'soy', true)).toBe(2); expect(S.bag.soy).toBe(2);
    S.bag.ice = 1; S.bag.honey = 1; expect(cook(S, 'honeyice', 1)).toBe(1); expect(S.bag.h_honeyice).toBe(1);
    for (const k of ['soybean', 'ice', 'soy', ...['honeyice', 'berryice', 'peachice', 'icecream', 'douhua', 'soymilk', 'okonomi', 'luroufan', 'teriyaki'].map((x) => 'h_' + x)]) { expect(GOODS[k], k).toBeTruthy(); expect(ICONS.has(k), k).toBe(true); }
    expect(HOME_DISHES.okonomi.need.soy).toBe(1);
  });
  it('黃豆後續：灶台磨豆腐，豆腐料理和熱豆漿四季都能做', () => {
    const S = ready(); S.bag.soybean = 6; expect(makeMat(S, 'tofu', true)).toBe(3); expect(S.bag.tofu).toBe(3);
    S.bag.meat_pork = 1; S.bag.chili = 1; expect(cook(S, 'mapo', 1)).toBe(1); expect(S.bag.h_mapo).toBe(1);
    for (const k of ['tofu', ...['hotsoy', 'friedtofu', 'tofusoup', 'dougan', 'mapo'].map((x) => 'h_' + x)]) { expect(GOODS[k], k).toBeTruthy(); expect(ICONS.has(k), k).toBe(true); }
    for (const k of ['hotsoy', 'friedtofu', 'tofusoup', 'dougan', 'mapo']) expect(HOME_DISHES[k].need.ice, k).toBeUndefined();
  });
  it('小屋擋路、不跟採集點重疊；有上門引導', () => {
    const M = buildBeach();
    for (let x = HUT.x; x < HUT.x + HUT.w; x++) for (const y of [HUT.y - 1, HUT.y]) { expect(inHut(x, y)).toBe(true); expect(M.tiles[y * M.w + x]).toBe('a'); expect(M.spots?.[y * M.w + x]).toBeUndefined(); }
    expect(M.tiles[(HUT.y + 1) * M.w + HUT.x + 1]).toBe('a');
    expect(GUIDES.some((g) => g.key === 'ice')).toBe(true); expect(GUIDES.some((g) => g.key === 'hut')).toBe(true);
  });
});

describe('夏天晴天有人去海邊玩水', () => {
  it('夏天晴天白天三位不用顧店的人在海邊，其他季節、下雨、早上不會', async () => {
    const { beachGoers, spotOf } = await import('../src/core/people');
    const S = newGame('a', 'player', 3); S.day = summerDay(false);
    const g = beachGoers(S); expect(g.length).toBe(3);
    for (const id of g) { expect(spotOf(S, id, 'day')!.map).toBe('beach'); expect(spotOf(S, id, 'morning')?.map).not.toBe('beach'); expect(['seed', 'doctor', 'smith', 'tavern'].includes(id)).toBe(false); }
    S.day = summerDay(true); expect(beachGoers(S)).toEqual([]);
    S.day = 3; expect(beachGoers(S)).toEqual([]);
  });
});

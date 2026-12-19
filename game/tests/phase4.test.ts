import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { SAVE_VERSION, migrate, newGame } from '../src/core/state';
import { nextDay } from '../src/core/day';
import { npc } from '../src/core/people';
import { buySeed, seedPrice, sellPrice } from '../src/core/shop';
import { maxEnergy } from '../src/core/farm';
import { bagFor, buyLot, lotRate, canStock, setType, shopsMorning, stockItem, stockShop, unstockItem, unstockShop } from '../src/core/business';
import {
  blackSell, buyDeed, buyMeat, clinic, deliverQuest, ensureQuests, haggleEnd, haggleMove, loanMorning, repayLoan, invest, ventureMorning, ventureRoll, ventureTale, collectVenture, rentMorning, rollDice, startHaggle, townPop
} from '../src/core/town';
import { buyDecor, elegance, eleganceBonus, inventTech, learnRecipe, makeHand, makeRecipe, pickDecor, placeDecor } from '../src/core/workshop';
import { GOODS } from '../src/data/goods';
import { DECOR } from '../src/data/nature';
import { TECH_PROPS } from '../src/data/recipes';
import { DEEDS, deedBaseRent, LOTS, SHOP_TYPES, STALLS } from '../src/data/town';
import { buildVillage } from '../src/world/villageMap';
import { findPath } from '../src/world/path';
import { SOLID } from '../src/world/types';
import { idx } from '../src/world/farmMap';

const G = () => { const S = newGame('a', 'player', 7); S.money = 200000; S.debt = 0; return S; };
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe('第四段：委託、殺價、骰寶、黑街、攤子、醫館', () => {
  it('前三天的委託只要路邊撿得到的小雜物，第四天起才照季節', () => {
    for (const d of [1, 2, 3]) { const S = G(); S.day = d; S.quests = null; for (const q of ensureQuests(S)) expect(['wood', 'stone', 'grass']).toContain(q.k); }
    const S = G(); S.day = 4; S.quests = null; expect(ensureQuests(S).some((q) => !['wood', 'stone', 'grass'].includes(q.k))).toBe(true);
  });
  it('每天三件委託，同一天不變；交了拿錢、聲望 +1', () => {
    const S = G(), a = ensureQuests(S).map((q) => q.k + q.n).join();
    S.quests = null; expect(ensureQuests(S).map((q) => q.k + q.n).join()).toBe(a);
    const q = S.quests!.list[0]; S.bag[q.k] = q.n; const m0 = S.money;
    expect(deliverQuest(S, 0)).toContain(q.who); expect(S.money).toBe(m0 + q.reward); expect(S.rep).toBe(1); expect(S.bag[q.k]).toBeUndefined();
    expect(deliverQuest(S, 0)).toBeNull();
    for (const q2 of S.quests!.list) expect(GOODS[q2.k], q2.k).toBeTruthy();
  });
  it('殺價成功當天種子打折，隔天恢復', () => {
    const S = G(), H = startHaggle('seed');
    for (let i = 0; i < 3; i++) haggleMove(S, H, 'plead', '青禾', seq(0, 0.9, 0));
    expect(haggleEnd(S, H)).toBeCloseTo(0.24);
    expect(seedPrice(S, 'cabbage')).toBe(15);
    const m = S.money; buySeed(S, 'cabbage', 1); expect(m - S.money).toBe(15);
    S.day++; expect(seedPrice(S, 'cabbage')).toBe(20);
  });
  it('殺價把老闆惹毛只留一半', () => {
    const S = G(), H = startHaggle('ranch');
    haggleMove(S, H, 'plead', 'x', seq(0, 0.9, 0)); haggleMove(S, H, 'walk', 'x', seq(0.99, 0, 0)); haggleMove(S, H, 'walk', 'x', seq(0.99, 0, 0));
    expect(H.patience).toBe(0); expect(haggleMove(S, H, 'walk', 'x', seq(0.99))).toBe(false); // 氣走了不能再講
    expect(H.round).toBe(3); expect(haggleEnd(S, H)).toBeCloseTo(0.04);
  });
  it('殺價失敗兩次就氣走；見好就收保住全部', () => {
    const S = G(), H = startHaggle('smith');
    haggleMove(S, H, 'walk', 'x', seq(0.99)); haggleMove(S, H, 'walk', 'x', seq(0.99));
    expect(H.round).toBe(2); expect(haggleMove(S, H, 'plead', 'x', seq(0, 0.9, 0))).toBe(false);
    const S2 = G(), H2 = startHaggle('seed');
    haggleMove(S2, H2, 'modern', 'x', seq(0, 0.9, 0)); H2.stop = true;
    expect(haggleMove(S2, H2, 'plead', 'x', seq(0, 0.9, 0))).toBe(false); expect(haggleEnd(S2, H2)).toBeCloseTo(0.18);
  });
  it('骰寶：押大開大贏一倍，開豹子莊家贏；押豹子 1 賠 24', () => {
    const S = G(), m = S.money;
    const r = rollDice(S, 'big', 100, seq(0.9, 0.9, 0.5))!; expect(r.sum).toBe(16); expect(r.win).toBe(true); expect(S.money).toBe(m + 100);
    const t = rollDice(S, 'big', 100, seq(0.9))!; expect(t.win).toBe(false); expect(S.money).toBe(m);
    const u = rollDice(S, 'triple', 100, seq(0))!; expect(u.win).toBe(true); expect(S.money).toBe(m + 2400);
    S.money = 10; expect(rollDice(S, 'big', 100)).toBeNull();
  });
  it('黑街 1.8 倍收魚和蟲，會留下設定要留的', () => {
    const S = G(); S.bag.fish_carp = 3; S.keep.fish_carp = 1; const m = S.money;
    expect(blackSell(S, 'fish_carp')).toBe(Math.round(GOODS.fish_carp.sell * 1.8) * 2); expect(S.bag.fish_carp).toBe(1); expect(S.money).toBeGreaterThan(m);
  });
  it('肉攤、醫館', () => {
    const S = G(); expect(buyMeat(S, 'meat_pork', 2)).toBe(true); expect(S.bag.meat_pork).toBe(2);
    S.energy = 10; clinic(S, 'acu'); expect(S.energy).toBe(maxEnergy(S));
    clinic(S, 'soup'); expect(S.energy).toBe(maxEnergy(S) + 80);
    const cap = maxEnergy(S); clinic(S, 'vigor'); expect(maxEnergy(S)).toBe(cap + 10);
    S.bag.herb = 3; const m = S.money; clinic(S, 'herb'); expect(S.money).toBe(m + 180);
  });
});

describe('第四段：借錢、地契、開店', () => {
  it('舊存檔的借款還能還，逾期不再扣好感', () => {
    const S = G(); const N = npc(S, 'qianmom'); N.met = true; N.aff = 25;
    S.loan = { amt: 5000, owe: 5500, day: S.day }; S.money = 9000;
    S.day += 31; expect(loanMorning(S)).toEqual([]); expect(N.aff).toBe(25);
    expect(repayLoan(S, true)!.cleared).toBe(true); expect(S.loan).toBeNull(); expect(S.money).toBe(3500);
  });
  it('錢家投資：好感 20 起、不會賠（最少 1.05 倍）、回來才收', () => {
    const S = G(); S.money = 60000; expect(invest(S, 1000, 'near')).toBe(false);
    const N = npc(S, 'qianmom'); N.met = true; N.aff = 25;
    expect(invest(S, 10000, 'near')).toBe(false); expect(invest(S, 5000, 'near')).toBe(true); expect(S.money).toBe(55000);
    expect(invest(S, 1000, 'far')).toBe(false);   /* 一次一趟 */
    S.day += 2; expect(ventureMorning(S)).toEqual([]);
    S.day += 1; expect(ventureMorning(S, () => 0).join()).toContain('回來了');   /* 最差的那一格 */
    expect(S.venture!.back).toBe(5250); expect(ventureTale(S)).not.toBe('');
    expect(collectVenture(S)).toEqual({ amt: 5000, back: 5250 }); expect(S.money).toBe(60250); expect(S.venture).toBeNull(); expect(N.aff).toBe(26);
  });
  it('錢家投資：兩條路擲一萬次，最少賺 5%、遠路偶爾大賺', () => {
    for (const route of ['near', 'far']) {
      let sum = 0, min = 999, max = -999;
      for (let i = 0; i < 10000; i++) { const o = ventureRoll(route); sum += o.pct; min = Math.min(min, o.pct); max = Math.max(max, o.pct); }
      expect(min).toBe(5); expect(sum / 10000).toBeGreaterThan(7); expect(max).toBeGreaterThan(route === 'far' ? 79 : 14);
    }
  });
  it('地契要第六章才開；收租看人口', () => {
    const S = G(); expect(buyDeed(S, 'seed')).toBe(false);
    S.story.deeds = 1; expect(buyDeed(S, 'seed')).toBe(true); expect(S.rep).toBe(3);
    const m = S.money; rentMorning(S); expect(S.money - m).toBe(Math.round(deedBaseRent('seed') * (0.7 + townPop(S) / 500)));
  });
  it('租金看地點和鋪面：格數跟地圖一樣，貴的地契租金比較高', () => {
    const V = buildVillage();
    for (const k of Object.keys(DEEDS)) { const b = V.buildings.find((x) => x.id === k)!; expect(b.w * b.h).toBe(DEEDS[k].area); }
    const ks = Object.keys(DEEDS).sort((a, b) => DEEDS[a].price - DEEDS[b].price);
    for (let i = 1; i < ks.length; i++) expect(deedBaseRent(ks[i])).toBeGreaterThan(deedBaseRent(ks[i - 1]));
  });
  it('鋪面：越貴客人越多，開對店種多三成', () => {
    const ids = Object.keys(LOTS).sort((a, b) => LOTS[a].price - LOTS[b].price);
    for (let i = 1; i < ids.length; i++) expect(LOTS[ids[i]].size * LOTS[ids[i]].spot).toBeGreaterThan(LOTS[ids[i - 1]].size * LOTS[ids[i - 1]].spot);
    expect(lotRate('lotB', 'snack') / lotRate('lotB', 'curio')).toBeCloseTo(1.3);
    expect(lotRate('lotD', 'curio') / lotRate('lotB', 'curio')).toBeGreaterThan(1.8);
  });
  it('還欠安家錢不能買鋪面；買了上架，隔天早上賣錢', () => {
    const S = G(); S.debt = 100; expect(buyLot(S, 'lotA')).toContain('安家錢');
    S.debt = 0; expect(buyLot(S, 'lotA')).toBeNull(); expect(S.money).toBe(200000 - LOTS.lotA.price);
    S.bag.h_fegg = 10; S.bag.tea = 4; expect(bagFor(S, 'lotA')).toBe(10);
    expect(stockShop(S, 'lotA')).toBe(10); expect(S.bag.tea).toBe(4);
    const m = S.money, notes = shopsMorning(S, () => 0.5);
    expect(notes[0]).toContain('賣出'); expect(S.money).toBeGreaterThan(m); expect(S.shops.lotA.last!.sold).toBeGreaterThan(0);
    expect(setType(S, 'lotA', 'tea')).toBe(S.shops.lotA.stock.h_fegg ? 0 : 0);
    unstockShop(S, 'lotA'); expect(Object.keys(S.shops.lotA.stock).length).toBe(0);
    expect(SHOP_TYPES.snack.cats).toEqual(['dish']);
  });
});

describe('第四段：合成、研究、發明、布置', () => {
  it('手工藝材料夠就做', () => {
    const S = G(); S.bag.bamboo = 7; expect(makeHand(S, 'basket', true)).toBe(2); expect(S.bag.k_basket).toBe(2); expect(S.bag.bamboo).toBe(1);
    expect(makeHand(S, 'flute', false)).toBe(0);
  });
  it('現代料理要跟懂行的人夠熟才學得會；學會才做得出來', () => {
    const S = G(); expect(learnRecipe(S, 'popcorn')).toBe(false);
    npc(S, 'ranch').met = true; expect(learnRecipe(S, 'popcorn')).toBe(true); expect(npc(S, 'ranch').aff).toBe(5);
    S.bag.corn = 4; expect(makeRecipe(S, 'popcorn', true, () => 0.9)).toBe(2); expect(S.bag.m_popcorn).toBe(2);
    expect(makeRecipe(S, 'pickle', true)).toBe(0);
  });
  it('水車：每天早上自動澆好作物；複式記帳賣價 +5%', () => {
    const S = G(); const C = npc(S, 'carpenter'); C.met = true; C.aff = 40;
    expect(inventTech(S, 'waterwheel')).toBe('材料不夠'); S.bag.wood = 15; S.bag.stone = 20;
    expect(inventTech(S, 'waterwheel')).toBeNull(); expect(S.bag.wood).toBeUndefined();
    const k = Object.keys(S.plots).map(Number)[0]; S.plots[k] = { till: true, wet: false, crop: 'cabbage', grown: 0 }; delete S.debris[k];
    nextDay(S, false); expect(S.plots[k].wet).toBe(true);
    const before = sellPrice(S, 'cabbage'); S.tech.push('abacus'); expect(sellPrice(S, 'cabbage')).toBeGreaterThan(before);
  });
  it('擺設：買、擺、收回；雅致每 10 點早上多 5 體力', () => {
    const S = G();
    for (const k of ['guqin', 'pond']) { expect(buyDecor(S, k)).toBe(true); }
    expect(placeDecor(S, 'farm', 3, 3, 'guqin')).toBe(false);          // 古琴只能放屋裡
    expect(placeDecor(S, 'house', 3, 3, 'guqin')).toBe(true); expect(placeDecor(S, 'farm', 3, 3, 'pond')).toBe(true);
    expect(elegance(S)).toBe(16); expect(eleganceBonus(S)).toBe(5);
    nextDay(S, false); expect(S.energy).toBe(maxEnergy(S) + 5);
    expect(pickDecor(S, 'house', 3, 3)).toBe('guqin'); expect(S.decorBag.guqin).toBe(1);
  });
});

describe('第四段：地圖、圖、存檔', () => {
  const V = buildVillage(), walk = (x: number, y: number) => x >= 0 && y >= 0 && x < V.w && y < V.h && !SOLID.has(V.tiles[y * V.w + x]) && V.tiles[y * V.w + x] !== 'o' && !STALLS.some((s) => s.y === y && x >= s.x && x < s.x + 2);
  it('鋪面、黑街門口走得到，攤子不擋路', () => {
    for (const b of V.buildings) expect(findPath(V.w, V.h, walk, 28, 28, (a, c) => a === b.front.x && c === b.front.y), b.id).toBeTruthy();
    for (const id of Object.keys(LOTS)) expect(V.buildings.some((b) => b.id === id)).toBe(true);
  });
  it('新用到的圖都在 assets 裡', () => {
    const A = new URL('../../assets/', import.meta.url).pathname;
    for (const p of ['bld/lot_empty', 'bld/black', ...Object.keys(SHOP_TYPES).map((t) => 'bld/shop_' + t), ...STALLS.map((s) => 'props/' + s.k), ...Object.values(TECH_PROPS).map((p) => 'props/' + p.k), ...Object.keys(DECOR).map((k) => 'decor/' + k)])
      expect(existsSync(A + p + '.webp'), p).toBe(true);
  });
  it('第 3 版存檔升級補上第 4 段欄位', () => {
    const S = G() as unknown as Record<string, unknown>; for (const k of ['rep', 'quests', 'deals', 'loan', 'shops', 'deeds', 'decor', 'decorBag', 'recipes', 'tech', 'vigor']) delete S[k]; S.v = 3;
    const m = migrate(S); expect(m.v).toBe(SAVE_VERSION); expect(m.rep).toBe(0); expect(m.shops).toEqual({}); expect(m.tech).toEqual(['salt']);   /* 12-19 舊存檔一律當作會曬鹽 */
    expect(idx(0, 0)).toBe(0);
  });
  it('上架可以一樣一樣挑：只上選的、照數量、扣掉留著的、取回也能挑', () => {
    const S = G(); S.debt = 0; buyLot(S, 'lotA');
    S.bag.h_fegg = 10; S.bag.m_pickle = 5; S.keep.m_pickle = 2;
    expect(stockItem(S, 'lotA', 'h_fegg', 3)).toBe(3); expect(S.bag.h_fegg).toBe(7); expect(S.shops.lotA.stock.m_pickle).toBeUndefined();
    expect(canStock(S, 'lotA', 'm_pickle')).toBe(3); expect(stockItem(S, 'lotA', 'm_pickle', 99)).toBe(3); expect(S.bag.m_pickle).toBe(2);
    expect(stockItem(S, 'lotA', 'cabbage', 1)).toBe(0);
    expect(unstockItem(S, 'lotA', 'h_fegg', 1)).toBe(1); expect(S.shops.lotA.stock.h_fegg).toBe(2); expect(S.bag.h_fegg).toBe(8);
    expect(unstockItem(S, 'lotA', 'm_pickle', 9)).toBe(3); expect(S.shops.lotA.stock.m_pickle).toBeUndefined();
  });
});

describe('強身散上限當場生效（12-19 她回報吃了上限沒變）', () => {
  it('吃一包，S.maxEnergy 馬上 +10，不用等睡覺', () => {
    const S = G(); S.money = 1e7;
    const before = S.maxEnergy;
    expect(clinic(S, 'vigor')).toContain('上限 +10');
    expect(S.maxEnergy).toBe(before + 10);
    expect(S.maxEnergy).toBe(maxEnergy(S));
  });
});

describe('補品吃過沒（12-19 她要看得出來）', () => {
  it('吃過顯示 ✅，沒吃過顯示還沒吃，一般菜不顯示', async () => {
    const { eat, tonicTag, TONICS } = await import('../src/core/craft');
    const S = G();
    expect(TONICS.every((k) => GOODS[k]?.tonic)).toBe(true);
    expect(tonicTag(S, 'h_lobtonic')).toContain('未吃');
    S.bag.h_lobtonic = 1; eat(S, 'h_lobtonic');
    expect(tonicTag(S, 'h_lobtonic')).toContain('✅');
    expect(tonicTag(S, 'h_truftonic')).toContain('未吃');
    expect(tonicTag(S, 'h_hongshao')).toBe('');
  });
});

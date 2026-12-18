import { describe, expect, it } from 'vitest';
import { MINE_MAX, RELICS, buildMine, digDirt, enterFloor, pickRelic, relicOdds } from '../src/core/mine';
import { newGame } from '../src/core/state';
import { GOODS } from '../src/data/goods';
import { BUGS, FISH, SEA_FISH } from '../src/data/nature';
import { ICONS } from '../src/data/icons';
import { FROM } from '../src/data/goods';
import { shopTakes, shopsMorning, isRelic, relicBuyers } from '../src/core/business';
import { antiqueGoods, antiquePrice, antiqueSell, sellPrice } from '../src/core/shop';
import { STALLS } from '../src/data/town';

const G = () => { const S = newGame('a', 'player', 1); S.day = 10; S.energy = 999; S.tools.pick = 1; return S; };
describe('12-18 古物、古董攤、第二波魚蟲', () => {
  it('古物：淺層只出便宜的、第 5 層才有虎符；機率小', () => {
    for (let i = 0; i < 200; i++) { const k = pickRelic(1, i / 200); expect(['relic_shard', 'relic_coin']).toContain(k); }
    const deep = new Set(Array.from({ length: 400 }, (_, i) => pickRelic(MINE_MAX, i / 400)));
    expect(deep.has('relic_tiger')).toBe(true);
    expect(new Set(Array.from({ length: 400 }, (_, i) => pickRelic(MINE_MAX, i / 400, false))).has('relic_tiger')).toBe(false);
    expect(relicOdds(1, true)).toBeLessThan(0.05); expect(relicOdds(MINE_MAX, true)).toBeLessThan(0.08); expect(relicOdds(MINE_MAX, false)).toBeLessThan(0.04);
    for (const [k] of RELICS) { expect(GOODS[k].kind).toBe('relic'); expect(ICONS.has(k)).toBe(true); expect(FROM[k]).toBeTruthy(); }
  });
  it('挖鬆土運氣好會多挖到一件古物', () => {
    const S = G(); enterFloor(S, 3, buildMine(3, 10)); const m = S.mine!;
    const k = Number(Object.keys(m.dirt!).find((x) => Number(x) !== m.ladder));
    const r = digDirt(S, k, 0.9, 0.99, 0.001); expect(r.msg).toContain('🏺');
    expect(antiqueGoods(S).length).toBe(1);
  });
  it('古董攤當場收（收購價 ×1.2），留著的不賣', () => {
    const S = G(); S.bag.relic_jue = 3; S.keep.relic_jue = 1; const m = S.money;
    expect(antiquePrice(S, 'relic_jue')).toBe(Math.round(sellPrice(S, 'relic_jue') * 1.2));
    const got = antiqueSell(S, 'relic_jue'); expect(got).toBe(2 * antiquePrice(S, 'relic_jue')); expect(S.money).toBe(m + got); expect(S.bag.relic_jue).toBe(1);
  });
  it('自己的珍寶閣：只有珍寶閣收古物；賣得貴但一天頂多一兩件', () => {
    expect(shopTakes('curio', 'relic_ding')).toBe(true); expect(shopTakes('fish', 'relic_ding')).toBe(false); expect(shopTakes('cloth', 'relic_ding')).toBe(false);
    const S = G(); S.shops.lotC = { type: 'curio', price: 'fair', stock: { relic_ding: 5 }, mgr: '', opened: 1, last: null };
    expect(relicBuyers('lotC', S.shops.lotC)).toBeLessThan(1);
    let sold = 0, income = 0;
    for (let d = 0; d < 20; d++) { S.money = 0; let n = 0; shopsMorning(S, () => (n++ % 2 ? 0.1 : 0.9)); sold += S.shops.lotC.last!.sold; income += S.money; if (!S.shops.lotC.stock.relic_ding) break; }
    expect(sold).toBeGreaterThan(0); expect(sold).toBeLessThanOrEqual(5);
    expect(income / sold).toBeGreaterThan(GOODS.relic_ding.sell * 1.9);
    expect(isRelic('fish_carp')).toBe(false);
  });
  it('第二波魚蟲都有圖、有出處，不跟上一波重複', () => {
    const fish = [...FISH, ...SEA_FISH].map((f) => f.k), bugs = BUGS.map((b) => b.k);
    expect(new Set(fish).size).toBe(fish.length); expect(new Set(bugs).size).toBe(bugs.length);
    for (const k of ['fish_silver', 'fish_ricefield', 'fish_black', 'fish_whitebait', 'fish_jelly', 'fish_lenok', 'fish_flying', 'fish_flounder', 'fish_grouper', 'urchin', 'fish_marlin', 'bug_cabbagewhite', 'bug_damsel', 'bug_strider', 'bug_chafer', 'bug_longhorn', 'bug_stick', 'bug_jewel', 'bug_snowmoth', 'bug_ghostcrab', 'bug_horseshoe']) {
      expect(fish.includes(k) || bugs.includes(k), k).toBe(true); expect(ICONS.has(k), k).toBe(true); expect(FROM[k], k).toBeTruthy(); expect(GOODS[k].sell, k).toBeGreaterThan(0);
    }
    expect(STALLS.some((s) => s.stall === 'antique')).toBe(true);
  });
});
describe('12-18 每季不同的傳說', () => {
  it('四季各有一隻水裡的傳說、一隻蟲的傳說，而且都不一樣', () => {
    for (const s of [0, 1, 2, 3]) {
      const w = [...FISH, ...SEA_FISH].filter((f) => f.boss && f.seasons.includes(s)), b = BUGS.filter((x) => x.legend && x.seasons.includes(s));
      expect(w.length, '季 ' + s).toBe(1); expect(b.length, '季 ' + s).toBe(1);
      for (const k of [w[0].boss!.drop, b[0].legend!.drop]) { expect(GOODS[k].sell).toBeGreaterThan(2000); expect(ICONS.has(k), k).toBe(true); expect(FROM[k]?.startsWith('傳說'), k).toBe(true); }
    }
  });
});
import { legendTable } from '../src/scenes/wildsign';
describe('告示牌的四季傳說', () => {
  it('四季各兩樣、寫出地點', () => {
    const t = legendTable(G()); expect(t.split('\n').length).toBe(5);
    for (const n of ['龍門金鯉王', '梁祝雙蝶', '潭底青龍', '金蟬', '千年玄龜', '促織大將軍', '東海鯨王', '冰魄鳳蝶']) expect(t).toContain(n);
    expect(t).toContain('農場的河'); expect(t).toContain('海邊');
  });
});

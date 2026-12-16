import { describe, expect, it } from 'vitest';
import { DAILY, dailyMorning, dailyPick, dailyToday, isMarket, marketBuy, marketGoods, marketPrice, marketSell } from '../src/core/daily';
import { nextDay } from '../src/core/day';
import { sellPrice } from '../src/core/shop';
import { newGame } from '../src/core/state';

const G = (day: number) => { const S = newGame('a', 'player', 1); S.day = day; S.money = 5000; return S; };
const ev = (id: string) => DAILY.find((e) => e.id === id)!;

describe('每天有變化', () => {
  it('第 5 天起大約四成的日子有小事件，同一天固定、做過就沒了', () => {
    let n = 0; for (let d = 5; d < 105; d++) if (dailyToday(G(d))) n++;
    expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(60);
    expect(dailyToday(G(3))).toBeNull();
    let d = 5; while (!dailyToday(G(d))) d++;
    const S = G(d), e = dailyToday(S)!; expect(dailyToday(S)!.id).toBe(e.id);
    dailyPick(S, e, e.opts.length - 1); expect(dailyToday(S)).toBeNull();
  });
  it('旅人：分吃的 +2 聲望，三天後寄錢回來', () => {
    const S = G(10); S.bag.cabbage = 2; const m = S.money;
    expect(dailyPick(S, ev('traveler'), 0)).toContain('青菜'); expect(S.bag.cabbage).toBe(1); expect(S.rep).toBe(2);
    S.day = 13; expect(dailyMorning(S).join()).toContain('旅人'); expect(S.money).toBe(m + 800);
  });
  it('沒有吃的不能分', () => { const S = G(10); S.bag = {}; expect(dailyPick(S, ev('traveler'), 0)).toBe(''); expect(S.story.dv).toBeUndefined(); });
  it('颱風：沒圍田隔天苗長慢', () => {
    const S = G(40); S.plots[400] = { till: true, wet: true, crop: 'cucumber', grown: 2 };
    dailyPick(S, ev('storm'), 1); S.day = 41; expect(dailyMorning(S).join()).toContain('颱風'); expect(S.plots[400].grown).toBe(1);
  });
  it('換日會帶到早上消息', () => { const S = G(6); S.story.travBack = 7; expect(nextDay(S, false).lines.join()).toContain('旅人'); });
  it('市集日：每 7 天、當季作物 1.3 倍、稀罕貨 4 樣', () => {
    expect(isMarket(7)).toBe(true); expect(isMarket(8)).toBe(false);
    const S = G(7); S.bag.cabbage = 10; const p = marketPrice(S, 'cabbage');
    expect(p).toBe(Math.round(sellPrice(S, 'cabbage') * 1.3)); expect(marketSell(S, 'cabbage')).toBe(p * 10); expect(S.bag.cabbage).toBeUndefined();
    expect(marketGoods(7).length).toBe(4); const [k] = marketGoods(7)[0]; expect(marketBuy(S, 0)).toBe(''); expect(S.bag[k]).toBeGreaterThan(0);
  });
});

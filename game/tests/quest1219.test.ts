import { describe, expect, it } from 'vitest';
import { seasonsOf, seasonNote, questable } from '../src/core/avail';
import { DAYS_PER_SEASON, seasonOf } from '../src/core/calendar';
import { ensureQuests, questPool } from '../src/core/town';
import { sideNeed } from '../src/core/side';
import { newGame } from '../src/core/state';
import { isMarket, marketBuy, marketGoods, marketSoldOut } from '../src/core/daily';

/* 12-19 玩家回報：委託、心願要的東西不是當季拿得到 */
describe('任務只要當季拿得到的東西', () => {
  it('季節表：梨子秋天、野莓夏秋、棉花夏秋、金瓜春夏秋；蜂蜜、蠶絲、鐵礦四季', () => {
    expect(seasonsOf('pear')).toEqual([2]); expect(seasonsOf('berry')).toEqual([1, 2]); expect(seasonsOf('cotton')).toEqual([1, 2]);
    expect(seasonsOf('melon')).toEqual([0, 1, 2]);
    for (const k of ['honey', 'silk', 'ore_iron', 'coal', 'egg', 'tea']) expect(seasonsOf(k)).toEqual([0, 1, 2, 3]);
  });
  it('一整年每天的委託都在當季拿得到，剛換季不要還長不熟的作物', () => {
    const S = newGame('a', 'player', 3); S.hill = true as never; S.beach = true as never;
    for (let d = 4; d <= DAYS_PER_SEASON * 4; d++) {
      S.day = d; S.quests = undefined as never;
      for (const q of ensureQuests(S)) { expect(seasonsOf(q.k)).toContain(seasonOf(d)); expect(questable(S, q.k)).toBe(true); }
      expect(questPool(S).length).toBeGreaterThan(3);
    }
  });
  it('換季第一天不要夏天才種得的玉米', () => {
    const S = newGame('a', 'player', 3); S.day = DAYS_PER_SEASON + 1;
    expect(questable(S, 'corn')).toBe(false); expect(questable(S, 'cabbage')).toBe(true);
  });
  it('心願要的東西不當季，任務簿寫出哪一季才有', () => {
    const S = newGame('a', 'player', 3); S.day = 1;
    expect(seasonNote(S, 'pear', '梨子')).toBe('梨子秋天才有');
    expect(sideNeed(S, 'tavern_2', { ids: [], spot: '' })).toContain('梨子秋天才有');
    S.bag.pear = 3; expect(sideNeed(S, 'tavern_2', { ids: [], spot: '' })).not.toContain('梨子秋天才有');
  });
  it('冬天市集賣金瓜（一次最多 3 顆），第二部提示改說去市集買', () => {
    let d = DAYS_PER_SEASON * 3 + 1; while (!isMarket(d)) d++;
    const S = newGame('a', 'player', 3); S.day = d; S.money = 99999;
    const i = marketGoods(d).findIndex(([k]) => k === 'melon'); expect(i).toBeGreaterThanOrEqual(0);
    for (let n = 0; n < 3; n++) expect(marketBuy(S, i)).toBe('');
    expect(S.bag.melon).toBe(3); expect(marketSoldOut(S, 'melon')).toBe(true); expect(marketBuy(S, i)).not.toBe('');
    S.bag.melon = 0; expect(seasonNote(S, 'melon', '金瓜', 3)).toContain('市集');
    expect(marketGoods(7).some(([k]) => k === 'melon')).toBe(false);
  });
});

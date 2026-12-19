import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { cook } from '../src/core/craft';
import { pickFind, wildDay, RAZOR_HOLES, RAZOR_N } from '../src/core/wild';
import { buildBeach } from '../src/world/wildMaps';
import { GOODS } from '../src/data/goods';
import { SHOP_TYPES } from '../src/data/town';

describe('海灘蟶子（12-19 她要的）', () => {
  it('每天有冒泡小孔，挖一個得 2 隻，能做三道菜，魚鋪收', () => {
    const S = newGame('a', 'player', 7), M = buildBeach();
    for (let d = 1; d <= 30; d++) {
      S.day = d; const W = wildDay(S, M), ks = Object.keys(W.finds).map(Number);
      expect(ks.filter((k) => W.finds[k] === 'razor').length).toBe(RAZOR_HOLES);
      expect(ks.filter((k) => W.finds[k] !== 'razor').length).toBe(10);   /* 原本的貝殼等數量不變 */
    }
    const W = wildDay(S, M), k = Number(Object.keys(W.finds).find((x) => W.finds[+x] === 'razor'));
    const before = S.bag.razor || 0; expect(pickFind(S, M, k)).toContain('蟶子'); expect(S.bag.razor).toBe(before + RAZOR_N);
    S.bag.razor = 5; S.bag.chili = 1; S.bag.rice = 1;
    expect(cook(S, 'razorboil', false)).toBe(1); expect(cook(S, 'razorchili', false)).toBe(1); expect(cook(S, 'razorcong', false)).toBe(1);
    expect(GOODS.razor.kind).toBe('fish'); expect(SHOP_TYPES.fish.kinds).toContain('fish');
  });
});

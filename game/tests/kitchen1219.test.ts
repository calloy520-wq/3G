/* 12-19 她：食物一律在灶台做；合成書只留手工、材料、現代手工 */
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../src/data/recipes';
import { isModernFood } from '../src/core/workshop';

describe('灶台／工作台分工', () => {
  it('現代料理（能吃能喝）歸灶台，香皂毛衣歸工作台', () => {
    const food = Object.keys(RECIPES).filter(isModernFood), hand = Object.keys(RECIPES).filter((k) => !isModernFood(k));
    expect(food).toEqual(expect.arrayContaining(['popcorn', 'pickle', 'milktea', 'eggtart', 'hotpot', 'sushi']));
    expect(hand.sort()).toEqual(['soap', 'sweater']);
  });
});

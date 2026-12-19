import { describe, it, expect } from 'vitest';
import * as R from '../src/data/recipes';
import * as N from '../src/data/nature';

/* 12-19 她抓到暖房說明寫著「（12-19 她要）」：內部備註不能出現在玩家看得到的字裡 */
const BAD = /1[0-2]-[0-3]\d|她要|她定|她說要/;
function walk(v: unknown, path: string, out: string[]) {
  if (typeof v === 'string') { if (BAD.test(v) && !/[「」]/.test(v)) out.push(path + ': ' + v); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path + '.' + k, out);
}
describe('玩家看得到的字沒有內部備註', () => {
  it('研究台、擺設、物品資料', () => {
    const out: string[] = []; walk(R, 'recipes', out); walk(N, 'nature', out);
    expect(out).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { buildHouse } from '../src/world/interiors';

/* 12-18 她回報：房子升到 4、5 級屋裡有兩個梳妝台（衣櫃）。每一級都只能有一個；舊存檔記著兩個的也只擺一個 */
describe('屋裡只有一個衣櫃', () => {
  it('1～5 級預設擺法都只有一個', () => {
    for (let lv = 1; lv <= 5; lv++) expect(buildHouse(lv).furn!.filter((f) => f.t === 'C').length).toBe(1);
  });
  it('舊存檔擺法裡有兩個衣櫃，讀進來只剩一個', () => {
    const saved = buildHouse(5).furn!.map(({ t, x, y }) => ({ t, x, y }));
    saved.push({ t: 'C', x: 12, y: 1 });
    expect(buildHouse(5, saved).furn!.filter((f) => f.t === 'C').length).toBe(1);
  });
});

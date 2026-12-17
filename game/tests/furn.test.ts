import { describe, expect, it } from 'vitest';
import { buildHouse, houseLayout, moveFurn } from '../src/world/interiors';

describe('屋裡家具自由擺（12-17）', () => {
  it('預設擺法：床、灶、桌都在，佔地照等級', () => {
    for (let lv = 1; lv <= 5; lv++) {
      const L = houseLayout(lv), bed = L.find((f) => f.t === 'B')!;
      expect(bed.w).toBe(lv >= 3 ? 3 : 2);
      expect(L.some((f) => f.t === 'k') && L.some((f) => f.t === 'T')).toBe(true);
      const M = buildHouse(lv);
      expect(M.tiles.filter((t) => t === 'B').length).toBe(bed.w * bed.h);
    }
  });
  it('搬到門口旁邊可以、擋門口或疊在一起不行', () => {
    const L = houseLayout(1), bi = L.findIndex((f) => f.t === 'B');
    expect(moveFurn(1, L, bi, 4, 3, () => false)).not.toBeNull();
    expect(moveFurn(1, L, bi, 3, 3, () => false)).toBeNull();   /* 會壓到進門那格 (3,4) */
    expect(moveFurn(1, L, bi, 4, 1, () => false)).toBeNull();   /* 疊到灶 */
  });
  it('存檔擺法升級後還在；床變大擺不下就回預設', () => {
    const saved = [{ t: 'B', x: 4, y: 3 }, { t: 'k', x: 1, y: 1 }, { t: 'T', x: 1, y: 2 }];
    const L2 = houseLayout(2, saved);
    expect(L2.find((f) => f.t === 'B')).toMatchObject({ x: 4, y: 3 });
    expect(L2.find((f) => f.t === 'C')).toBeTruthy();
    const L3 = houseLayout(3, saved);
    expect(L3.filter((f) => f.t === 'B').length).toBe(1);
  });
});

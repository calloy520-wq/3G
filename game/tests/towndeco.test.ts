import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { buildVillage, TOWN_DECO } from '../src/world/villageMap';
import { PROJECT_SITES } from '../src/core/spend';

/* 12-19 鎮上小擺設：只是好看，不能擋到人、店門口和建設空地 */
describe('鎮上小擺設', () => {
  const M = buildVillage();
  it('每個擺設都放得下、圖檔都在', () => {
    expect(M.decoList!.length).toBe(TOWN_DECO.length);
    for (const d of M.decoList!) expect(existsSync('../assets/props/' + d.k + '.webp'), d.k).toBe(true);
    for (const k of ['v_hedge', 'v_woodbridge']) expect(existsSync('../assets/props/' + k + '.webp'), k).toBe(true);
  });
  it('不壓到角色站位、店門口、建設空地', () => {
    const src = readFileSync('src/core/people.ts', 'utf8');
    const spots = new Set([...src.matchAll(/map: 'village', x: (\d+), y: (\d+)/g)].map((m) => m[1] + ',' + m[2]));
    expect(spots.size).toBeGreaterThan(30);
    for (const d of M.decoList!) {
      expect(spots.has(d.x + ',' + d.y), d.k + ' 壓到角色站位 ' + d.x + ',' + d.y).toBe(false);
      for (const B of M.buildings) expect(B.front.x === d.x && B.front.y === d.y).toBe(false);
      for (const s of Object.values(PROJECT_SITES)) for (const [x0, y0, x1, y1] of s.solid) expect(d.x >= x0 && d.x <= x1 && d.y >= y0 && d.y <= y1, d.k + ' 壓到建設').toBe(false);
      for (const s of Object.values(PROJECT_SITES)) for (const p of s.props) expect(p.x === d.x && p.y === d.y).toBe(false);
    }
  });
  it('拱門房子穿得過去：南街兩棟通到大街、南岸一棟', () => {
    for (const x of [8, 41]) for (let y = 14; y <= 20; y++) expect(M.tiles[y * M.w + x], x + ',' + y).toBe('p');
    for (let y = 25; y <= 27; y++) expect(M.tiles[y * M.w + 38]).toBe('p');
  });
  it('橋、大路、兩條街照樣走得通', () => {
    for (const [x, y] of [[28, 21], [28, 23], [10, 24], [46, 23], [28, 28], [29, 28], [14, 21], [42, 21]]) expect('pbE'.includes(M.tiles[y * M.w + x]), x + ',' + y).toBe(true);
  });
});

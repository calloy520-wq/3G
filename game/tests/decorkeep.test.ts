import { describe, it, expect } from 'vitest';
import { newGame, migrate, type Placed } from '../src/core/state';
import { buildFarm, reservedLot } from '../src/world/farmMap';
import { buildHouse } from '../src/world/interiors';

/* 12-19 真玩家回報「擺設一直回到身上」：能擺的格子，讀檔時不可以又被收回背包（以前溫泉池邊一圈會被收） */
describe('擺好的擺設讀檔不會被收回', () => {
  for (const lv of [1, 2, 3, 4, 5]) for (const sp of [0, 1, 2, 3, 4, 5]) it('房子 ' + lv + ' 級、溫泉 ' + sp + ' 級', () => {
    const S = newGame('a', 'player', 1); S.houseLv = lv; S.spring = sp; S.builds.orchard = 1; S.decor = [];
    const F = buildFarm(lv, S.builds, sp), H = buildHouse(lv, S.furn);
    for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) if (F.tiles[y * F.w + x] === 'g' && !reservedLot(x, y)) S.decor.push({ m: 'farm', x, y, k: 'bonsai' });
    for (let y = 0; y < H.h; y++) for (let x = 0; x < H.w; x++) if (H.tiles[y * H.w + x] === 'F') S.decor.push({ m: 'house', x, y, k: 'vase' });
    const key = (d: Placed) => d.m + d.x + ',' + d.y, T = migrate(JSON.parse(JSON.stringify(S))), kept = new Set(T.decor.map(key));
    expect(S.decor.filter((d) => !kept.has(key(d))).map(key)).toEqual([]);
  });
});

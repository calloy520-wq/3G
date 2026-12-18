import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { cook } from '../src/core/craft';
import { doGather } from '../src/core/wild';
import { buildBeach } from '../src/world/wildMaps';
import { GOODS } from '../src/data/goods';
import { ICONS } from '../src/data/icons';

describe('海邊椰子', () => {
  it('椰子樹每天搖一次、冬天沒有，椰子能做三道菜', () => {
    const S = newGame('a', 'player', 7), M = buildBeach(); S.energy = 999;
    const palms = Object.keys(M.spots!).map(Number).filter((k) => M.spots![k] === 'palm');
    expect(palms.length).toBe(3);
    const r = doGather(S, M, palms[0]); expect(r.ok).toBe(true); expect(r.msg).toContain('搖下椰子');
    expect(S.bag.coconut).toBeGreaterThanOrEqual(1);
    expect(doGather(S, M, palms[0]).ok).toBe(false);
    S.bag.coconut = 4; S.bag.meat_chicken = 1; S.bag.shrimp = 1; S.bag.rice = 1;
    expect(cook(S, 'cocochick', false)).toBe(1); expect(cook(S, 'cocoshrimp', false)).toBe(1); expect(cook(S, 'cococake', false)).toBe(1);
    for (const k of ['coconut', 'h_cocochick', 'h_cocoshrimp', 'h_cococake']) { expect(GOODS[k]).toBeTruthy(); expect(ICONS.has(k)).toBe(true); }
  });
});

import { buildFarm, springRect } from '../src/world/farmMap';
describe('溫泉每階變大', () => {
  it('3×3→9×6→13×8→16×8（12-18 換水面大的新圖放大），都在預留地裡', () => {
    const sz = [0, 1, 2, 3].map((l) => { const R = springRect(l); return R.w + 'x' + R.h; });
    expect(sz).toEqual(['3x3', '9x6', '13x8', '16x8']);
    for (let l = 0; l <= 3; l++) { const M = buildFarm(1, {}, l); expect(M.tiles.filter((t) => t === 'A').length).toBe(springRect(l).w * springRect(l).h); }
  });
});

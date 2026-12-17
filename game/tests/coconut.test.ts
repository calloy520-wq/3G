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

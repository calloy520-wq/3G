import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { nextDay } from '../src/core/day';

/* 12-18 她：工具第一天就全部給齊；舊存檔第 1、2 天還沒拿到的也補上，換日不再跳「送來了」 */
describe('工具開局給齊', () => {
  it('舊存檔缺的工具讀進來補齊', () => {
    const S = newGame('a', 'player', 1); S.tools.axe = 0; S.tools.pick = 0; S.tools.rod = 0; S.tools.net = 0;
    const M = migrate(JSON.parse(JSON.stringify(S)));
    for (const k of ['hoe', 'can', 'axe', 'pick', 'rod', 'net'] as const) expect(M.tools[k]).toBeGreaterThan(0);
  });
  it('升級過的工具不被蓋掉', () => {
    const S = newGame('a', 'player', 1); S.tools.rod = 3;
    expect(migrate(JSON.parse(JSON.stringify(S))).tools.rod).toBe(3);
  });
  it('第 3、4 天早上不再跳送工具', () => {
    const S = newGame('a', 'player', 1); const out: string[] = [];
    for (let i = 0; i < 4; i++) out.push(...nextDay(S, false).lines);
    expect(JSON.stringify(out)).not.toContain('送來斧頭'); expect(JSON.stringify(out)).not.toContain('送妳釣竿');
  });
});

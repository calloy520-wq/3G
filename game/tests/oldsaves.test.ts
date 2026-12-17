/* 舊存檔相容（12-17 有人在玩了）：tests/saves/ 裡每份都是「當時正式版」做出來的存檔（scripts/save-compat.mjs 產生）。
   每次都拿全部舊檔跑 migrate＋換 3 天，錢、動物、好感不能少，也不能丟錯。 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { migrate } from '../src/core/state';
import { nextDay } from '../src/core/day';

const dir = new URL('./saves/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
describe('舊存檔讀得進來', () => {
  it('至少有一份舊存檔', () => expect(files.length).toBeGreaterThan(0));
  for (const f of files) it(f, () => {
    const raw = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    const before = { money: raw.money, animals: raw.animals.length, aff: raw.npc?.hongling?.aff };
    const S = migrate(structuredClone(raw));
    expect(S.money).toBe(before.money); expect(S.animals.length).toBe(before.animals); expect(S.npc.hongling.aff).toBe(before.aff);
    for (let i = 0; i < 3; i++) nextDay(S, false);
    expect(S.day).toBe(raw.day + 3);
    expect(() => JSON.stringify(S)).not.toThrow();
  });
});

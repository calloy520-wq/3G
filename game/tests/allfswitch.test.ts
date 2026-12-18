/* 全女版 ⇄ 一般版中途切換（她 12-18 問會不會衝突）：同一份存檔在兩種模式下讀、換日、求婚判斷、香凝閣進度都要正常。
   兩種模式的 CP 不一樣（一般 3 對、全女 4 對），已經成親的人不管哪個模式都還是配偶。 */
import { describe, expect, it, vi } from 'vitest';

async function load(fem: boolean) {
  vi.resetModules();
  (globalThis as { __FEM?: boolean }).__FEM = fem;
  const state = await import('../src/core/state');
  const bonds = await import('../src/core/bonds');
  const side = await import('../src/core/side');
  const day = await import('../src/core/day');
  const people = await import('../src/core/people');
  return { state, bonds, side, day, people };
}
const ALL = ['hongling', 'seed', 'cuiwei', 'doctor', 'xue', 'mayor', 'carpenter', 'smith', 'ranch', 'tavern', 'xiangning', 'meier', 'lengyue', 'xiaotao', 'madam', 'casino', 'black', 'scar', 'qianmom', 'qiandau'];

async function makeSave(fem: boolean, look: 'player' | 'male_m1', wed: string[], join: string[]) {
  const M = await load(fem);
  const S = M.state.newGame('小禾', look as never, 1);
  for (const id of ALL) { const N = M.people.npc(S, id); N.met = true; N.aff = 100; }
  for (const id of wed) { const N = M.people.npc(S, id); N.married = true; N.wedDay = 1; }
  for (const id of join) M.people.npc(S, id).joined = true;
  return JSON.parse(JSON.stringify(S));
}

describe('全女版 ⇄ 一般版切換', () => {
  for (const [from, to] of [[false, true], [true, false]] as const) {
    const tag = (from ? '全女版' : '一般版') + '存的檔 → ' + (to ? '全女版' : '一般版');
    it(tag + '：雙人成親的配偶都還在、換日正常、不會再和配偶的舊另一半綁一起', async () => {
      const wed = from ? ['smith', 'carpenter', 'lengyue', 'meier'] : ['smith', 'scar', 'black', 'xiaotao'];
      const raw = await makeSave(from, 'player', wed, []);
      const M = await load(to);
      const S = M.state.migrate(raw);
      for (const id of wed) expect(M.bonds.married(S, id), id).toBe(true);
      for (let i = 0; i < 5; i++) expect(() => M.day.nextDay(S, false)).not.toThrow();
      for (const id of wed) expect(M.bonds.married(S, id), id).toBe(true);
      /* 還沒成親的人：另一半已經嫁給妳了，就自己一個人成親，不會卡住 */
      for (const id of ALL.filter((x) => !wed.includes(x))) {
        const p = M.bonds.partnerOf(id);
        if (p && M.bonds.married(S, p)) expect(M.bonds.canWed(S, id).couple, id).toBe(false);
      }
    });
    it(tag + '：男主角把沈清弦邀成同伴（舊規則）的香凝閣進度不會因切換卡住', async () => {
      const raw = await makeSave(from, 'male_m1', ['lengyue', 'meier'], ['xiangning']);
      const M = await load(to);
      const S = M.state.migrate(raw);
      expect(M.side.hallScene(S)).not.toBe('');
      expect(M.side.madamOpen(S)).toBe(true);
    });
  }
});

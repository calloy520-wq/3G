/* 全女版開關（她 12-17）：打開後 20 位都是女生；關著（預設）就是現在的版本。
   這裡用 import.meta.glob 把 src 全部資料／程式重新載入一次（__FEM 開著），掃所有字串，不能留男生版的名字。 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { allfTransform, MAP } from '../allf/plugin';

const MALE = /燕長纓|長纓|司徒霽|程硯之|硯之|沈清弦|清弦|小松|溫晚舟|晚舟|影七|狄三郎|三郎|閣主/;
const files: string[] = [];
(function walk(d: string) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.ts')) files.push(p); } })(join(import.meta.dirname, '../src'));

/* 一般版才有的 3 對情侶資料（全女版用不到）不檢查 */
const ONLY_M = new Set(['smith+scar', 'casino+ranch', 'black+xiaotao']);
function strings(v: unknown, out: string[], seen = new Set<unknown>()) {
  if (typeof v === 'string') { out.push(v); return; }
  if (!v || typeof v !== 'object' || seen.has(v)) return;
  seen.add(v);
  for (const [k, x] of Object.entries(v)) if (!ONLY_M.has(k)) strings(x, out, seen);
}

describe('全女版', () => {
  it('map 的女生版沒有男生名字', () => {
    for (const [k, v] of Object.entries(MAP)) expect(v, k).not.toMatch(MALE);
  });
  it('src 每個檔都換得過去（語法沒壞）', () => {
    let hits = 0;
    for (const f of files) hits += allfTransform(readFileSync(f, 'utf8'))?.hits || 0;
    expect(hits).toBeGreaterThan(500);
  });
  describe('開著時載入的資料', () => {
    beforeAll(() => { (globalThis as { __FEM?: boolean }).__FEM = true; vi.resetModules(); });
    afterAll(() => { (globalThis as { __FEM?: boolean }).__FEM = false; vi.resetModules(); });
    it('20 位都是女生，所有資料字串沒有男生版名字', async () => {
      const { CAST, ta } = await import('../src/data/cast');
      expect(CAST.every((c) => !c.male)).toBe(true);
      const { COUPLES } = await import('../src/data/bonds');
      expect(COUPLES.map((c) => c.join('+'))).toEqual(['smith+carpenter', 'lengyue+meier', 'tavern+casino', 'doctor+cuiwei']);
      expect(CAST.find((c) => c.id === 'hongling')!.name).toBe('燕紅綾');
      expect(ta('scar')).toBe('她');
      const mods = import.meta.glob('../src/data/**/*.ts');
      const out: string[] = [];
      for (const load of Object.values(mods)) strings(await load(), out);
      const bad = out.filter((s) => MALE.test(s));
      expect(bad).toEqual([]);
    });
    it('20 位的圖都在 assets/f/ 各有一份，而且檔案存在', async () => {
      const { portrait, chibi, fa } = await import('../src/data/art');
      const { CAST } = await import('../src/data/cast');
      const { existsSync } = await import('node:fs');
      const A = (p: string) => join(import.meta.dirname, '../../assets', p);
      expect(portrait('hongling')).toBe('f/portraits/general01/smile.webp');
      expect(chibi('hongling')).toBe('f/chibi/general01/walk.webp');
      expect(fa('cg/opening.webp')).toBe('');
      expect(fa('chibi/bath/look_b.webp')).toBe('chibi/bath/look_b.webp');   // 主角的圖不分
      for (const c of CAST) for (const p of [portrait(c.id), portrait(c.id, 'shy'), chibi(c.id), fa('chibi/bath/' + c.id + '.webp')]) {
        expect(p.startsWith('f/'), p).toBe(true); expect(existsSync(A(p)), p).toBe(true);
      }
      for (const k of ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch5seal', 'ch9', 'county', 'ending', 'feast', 'qian', 'fest_moon']) expect(existsSync(A(fa('cg/' + k + '.webp'))), k).toBe(true);
      for (const k of ['smith_carpenter', 'lengyue_meier', 'tavern_casino', 'doctor_cuiwei']) expect(existsSync(A(fa('chibi/pair/' + k + '.webp'))), k).toBe(true);
    });
  });
  it('關著（預設）維持男生版', async () => {
    const { CAST } = await import('../src/data/cast');
    expect(CAST.find((c) => c.id === 'hongling')!.name).toBe('燕長纓');
    expect(CAST.filter((c) => c.male).length).toBe(10);
    const { portrait, chibi } = await import('../src/data/art');
    expect(portrait('cuiwei')).toBe('portraits/cuiwei/smile.webp'); expect(chibi('smith')).toBe('chibi/cast/smith.webp'); expect(portrait('hongling')).toBe('portraits/hongling_m/smile.webp');
  });
});

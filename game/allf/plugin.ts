/* 全女版開關（她 12-17）：正式版預設 20 位都是男生；設定裡打開「全女版」就換回原本的女生版。
   做法：打包時把 src 裡有女生版的字串換成 (globalThis.__FEM ? 女生版 : 男生版)。
   __FEM 在 index.html 一開頭從設定讀出來，所以資料檔載入時就決定好了（切換要重新整理）。
   女生版字串在 allf/map.json（key＝現在程式裡的男生版原句，value＝女生版）。改到這些角色的台詞，要同步改 map.json；
   tests/allf.test.ts 會抓「全女版還留著男生名字」的句子。 */
import type { Plugin } from 'vite';
import { parse } from '@babel/parser';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Node = { type: string; start: number; end: number; [k: string]: unknown };
export const MAP: Record<string, string> = JSON.parse(readFileSync(resolve(import.meta.dirname, 'map.json'), 'utf8'));

/* 不能換成運算式的位置：物件的 key、import 路徑、型別 */
function skip(n: Node, parent: Node | null, key: string) {
  if (!parent) return false;
  if ((parent.type === 'ObjectProperty' || parent.type === 'ObjectMethod' || parent.type === 'ClassProperty') && key === 'key' && !parent.computed) return true;
  if (parent.type.startsWith('TS') || parent.type.startsWith('Import') || parent.type.startsWith('Export')) return true;
  return false;
}

export function allfTransform(code: string): { code: string; hits: number } | null {
  if (!Object.keys(MAP).some((k) => code.includes(k.slice(0, 6)))) return null;
  const ast = parse(code, { sourceType: 'module', plugins: ['typescript'] });
  const edits: [number, number, string][] = [];
  (function walk(n: Node, parent: Node | null, key: string) {
    if (n.type === 'StringLiteral' && MAP[n.value as string] !== undefined && !skip(n, parent, key)) {
      edits.push([n.start, n.end, '(globalThis.__FEM?' + JSON.stringify(MAP[n.value as string]) + ':' + code.slice(n.start, n.end) + ')']);
      return;
    }
    if (n.type === 'TemplateLiteral') {
      const qs = n.quasis as Node[];
      if (qs.some((q) => MAP[(q.value as { cooked: string }).cooked] !== undefined)) {
        let fem = '';
        let at = n.start;
        for (const q of qs) { const f = MAP[(q.value as { cooked: string }).cooked]; fem += code.slice(at, q.start) + (f !== undefined ? f.replace(/[`\\]|\$\{/g, (m) => '\\' + m) : code.slice(q.start, q.end)); at = q.end; }
        fem += code.slice(at, n.end);
        edits.push([n.start, n.end, '(globalThis.__FEM?' + fem + ':' + code.slice(n.start, n.end) + ')']);
        return;
      }
    }
    for (const k of Object.keys(n)) {
      if (k === 'loc' || k.endsWith('Comments') || k === 'extra') continue;
      const c = n[k];
      if (Array.isArray(c)) { for (const x of c) if (x && typeof x.type === 'string') walk(x, n, k); }
      else if (c && typeof (c as Node).type === 'string') walk(c as Node, n, k);
    }
  })(ast.program as unknown as Node, null, '');
  if (!edits.length) return null;
  edits.sort((a, b) => b[0] - a[0]);
  for (const [s, e, t] of edits) code = code.slice(0, s) + t + code.slice(e);
  return { code, hits: edits.length };
}

export function allf(): Plugin {
  return {
    name: 'allf', enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]src[\\/].*\.ts$/.test(id.split('?')[0])) return null;
      const r = allfTransform(code);
      return r ? { code: r.code, map: null } : null;
    }
  };
}

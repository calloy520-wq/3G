/* 雲端存檔（她 12-19）：伺服器端（scripts/cloudsave.mjs）用 node:sqlite 假裝成 D1 來測 */
import { describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
// @ts-expect-error 純 JS 的 worker 片段
import { cloudSave } from '../scripts/cloudsave.mjs';
import { cleanKey, newKey, KEY_RE } from '../src/core/cloud';
import { newGame } from '../src/core/state';

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  return {
    exec: async (sql: string) => { db.exec(sql); },
    prepare: (sql: string) => ({ bind: (...a: unknown[]) => ({
      first: async () => (db.prepare(sql).get(...(a as never[])) as unknown) ?? null,
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(a as never[])).changes) } })
    }) })
  };
}
/* KV 假的：一個 Map */
function fakeKV() {
  const m = new Map<string, string>();
  return { get: async (k: string, t?: string) => { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, put: async (k: string, v: string) => { m.set(k, v); } };
}
let ip = 0;
const call = async (env: object, b: object, from = '1.1.1.1') => (await cloudSave(new Request('https://x/api/save', { method: 'POST', headers: { 'cf-connecting-ip': from }, body: JSON.stringify(b) }), env)).json();
const body = (day: number) => { const S = newGame('小桃', 'player'); S.day = day; return JSON.stringify(S); };

describe('雲端存檔', () => {
  it('鑰匙：12 碼、不含容易看錯的字；手打的大小寫、空白都收', () => {
    for (let i = 0; i < 50; i++) expect(newKey()).toMatch(KEY_RE);
    expect(cleanKey(' abcd efgh jkLM ')).toBe('ABCD-EFGH-JKLM');
    expect(cleanKey('ABCD-EFGH-JKL')).toBeNull();
    expect(cleanKey('ABCD-EFGH-JKL1')).toBeNull();
  });
  it('沒綁資料庫就回 off，不會壞', async () => {
    expect((await call({}, { op: 'meta', k: 'ABCD-EFGH-JKLM' })).err).toBe('off');
  });
  it.each([['D1', () => ({ SAVES: fakeD1() })], ['KV', () => ({ SAVEKV: fakeKV() })]])('%s：開啟、上傳、別台被擋下來選、救回上一份', async (_n, mk) => {
    vi.useFakeTimers(); vi.setSystemTime(1_000_000);
    const env = mk(), k = 'ABCD-EFGH-JKLM', from = '9.9.9.' + ++ip;
    expect(await call(env, { op: 'new', k, body: body(3) }, from)).toMatchObject({ ok: true, rev: 1 });
    expect((await call(env, { op: 'new', k, body: body(3) }, from)).err).toBe('taken');
    expect(await call(env, { op: 'meta', k }, from)).toMatchObject({ ok: true, rev: 1, meta: { name: '小桃', day: 3 } });
    vi.setSystemTime(1_010_000);
    expect(await call(env, { op: 'put', k, base: 1, body: body(4) }, from)).toMatchObject({ ok: true, rev: 2 });   /* 手機 A 睡覺 */
    vi.setSystemTime(1_020_000);
    const c = await call(env, { op: 'put', k, base: 1, body: body(9) }, from);   /* 手機 B 還以為是第 1 版：不蓋 */
    expect(c).toMatchObject({ ok: false, err: 'conflict', rev: 2, meta: { day: 4 } });
    expect(await call(env, { op: 'put', k, base: 1, body: body(9), force: true }, from)).toMatchObject({ ok: true, rev: 3 });   /* 玩家選「用這台的」 */
    expect(await call(env, { op: 'get', k }, from)).toMatchObject({ ok: true, rev: 3, meta: { day: 9 } });
    const old = await call(env, { op: 'get', k, old: true }, from);   /* 被蓋掉的那份還在 */
    expect(old).toMatchObject({ ok: true, meta: { day: 4 } });
    expect(JSON.parse(old.body).day).toBe(4);
    vi.useRealTimers();
  });
  it('防濫用：格式不對、不是存檔、太大、太頻繁都擋', async () => {
    const env = { SAVES: fakeD1() }, from = '8.8.8.' + ++ip;
    expect((await call(env, { op: 'meta', k: 'abc' }, from)).err).toBe('key');
    expect((await call(env, { op: 'new', k: 'ABCD-EFGH-JKLM', body: '{"hello":1}' }, from)).err).toBe('bad');
    expect((await call(env, { op: 'new', k: 'ABCD-EFGH-JKLM', body: 'x'.repeat(500_000) }, from)).err).toBe('big');
    expect(await call(env, { op: 'new', k: 'ABCD-EFGH-JKLN', body: body(1) }, from)).toMatchObject({ ok: true });
    expect((await call(env, { op: 'put', k: 'ABCD-EFGH-JKLN', base: 1, body: body(2) }, from)).err).toBe('busy');   /* 5 秒內不重複寫 */
    let last; for (let i = 0; i < 40; i++) last = await call(env, { op: 'meta', k: 'ABCD-EFGH-JKLN' }, from);
    expect(last.err).toBe('busy');
  });
  it('存檔裡的鑰匙欄位是選填，舊存檔不受影響', () => {
    expect(newGame('a', 'player').cloud).toBeUndefined();
  });
});

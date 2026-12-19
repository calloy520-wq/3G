/* 邀請碼閘門（她 12-19）：伺服器端檢查 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error 純 JS 的 worker 片段
import { invLocked, invOk } from '../scripts/invite.mjs';

const req = (code?: string, body?: object) => new Request('https://x/api/chat', { method: 'POST', headers: code === undefined ? {} : { 'x-invite': encodeURIComponent(code) }, body: JSON.stringify(body || {}) });
describe('邀請碼', () => {
  const env = { INVITE: 'Peach-01, 桃源' };
  it('對的碼才過（大小寫、空白不分；可多組；中文可）', () => {
    expect(invOk(req('peach-01'), env)).toBe(true);
    expect(invOk(req(' PEACH-01 '), env)).toBe(true);
    expect(invOk(req('桃源'), env)).toBe(true);
    expect(invOk(req('peach-02'), env)).toBe(false);
    expect(invOk(req(''), env)).toBe(false);
    expect(invOk(req(), env)).toBe(false);
  });
  it('伺服器沒設 INVITE＝全部擋', () => {
    expect(invOk(req(''), {})).toBe(false);
    expect(invOk(req('x'), { INVITE: ' , ' })).toBe(false);
  });
  it('擋下時：聊天 ping 回空名單，其他回 invite', async () => {
    expect(await (await invLocked(req('', { ping: 1 }), 'chat')).json()).toEqual({ ok: true, who: [], inv: false });
    expect((await (await invLocked(req('', { who: 'doctor', msg: 'hi' }), 'chat')).json()).err).toBe('invite');
    expect((await (await invLocked(req('', { ping: 1 }), 'draw')).json()).err).toBe('invite');
  });
});

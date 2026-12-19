/* 邀請碼（她 12-19 選方案 1）：有正確邀請碼的玩家才能用 AI 聊天（💬 多聊幾句）和畫圖（裁縫台、📷 畫這一幕），其他照常玩。
   碼存在這台裝置（跟存檔分開，不動存檔）；每次呼叫 ./api/chat、./api/draw 都帶在 header，真正的檢查在伺服器（scripts/embed-deploy.mjs 的 invOk，
   正確的碼放 Cloudflare Worker 機密 INVITE，可以逗號分隔好幾組；絕不寫進任何檔案）。 */
const KEY = '3g-farm-invite';
export function inviteCode(): string { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }
export function setInviteCode(v: string) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* 無痕模式存不了就算了 */ } }
/* 送給伺服器的 header（中文碼先編碼，header 只能放 ASCII） */
export const invHeaders = (): Record<string, string> => { const c = inviteCode().trim(); return c ? { 'x-invite': encodeURIComponent(c) } : {}; };
/* 伺服器說過這組碼對不對（null＝還沒問過或問不到） */
let ok: boolean | null = null;
export const invited = () => ok === true;
export const invState = () => ok;
export function setInvited(v: boolean | null) { ok = v; }

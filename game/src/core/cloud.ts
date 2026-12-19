/* 雲端存檔（她 12-19 選「自動雲端同步」）：不用帳號，一把「存檔鑰匙」（像 ABCD-EFGH-JKLM）綁多台裝置。
   鑰匙記在存檔裡（S.cloud），睡覺換天、手動按存檔時自動上傳；打開遊戲時雲端比較新就問要不要讀。
   兩台同時玩：上傳帶「這台是從雲端第幾版接著玩的」（記在這台 localStorage），雲端被別台更新過就不蓋，讓玩家選留哪份；沒選的那份都留著可以救回。
   伺服器在 scripts/cloudsave.mjs（Cloudflare D1）。Steam 版純單機：沒有 /api/save 就只是同步失敗，不影響遊戲。 */
import { migrate, type GameState } from './state';

export interface CloudInfo { rev: number; at: number; meta: { name: string; day: number; money: number } }
export type CloudRes = { ok: true; rev: number; at: number } | ({ ok: false; err: string; why?: string } & Partial<CloudInfo>);

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   /* 沒有 I、O、0、1，抄的時候不會看錯 */
export const KEY_RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
export function newKey(): string {
  const r = new Uint8Array(12); crypto.getRandomValues(r);
  const s = Array.from(r, (x) => ABC[x % 32]).join('');
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8);
}
/* 玩家手打的鑰匙：大小寫、空白、少打橫線都收 */
export function cleanKey(t: string): string | null {
  const s = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length !== 12) return null;
  const k = s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8);
  return KEY_RE.test(k) ? k : null;
}

/* 這台最後跟雲端對到第幾版 */
const REV = '3g-cloud-rev:';
export function localRev(k: string): number { try { return Number(localStorage.getItem(REV + k)) || 0; } catch { return 0; } }
export function setLocalRev(k: string, rev: number) { try { localStorage.setItem(REV + k, String(rev)); } catch { /* 無痕模式 */ } }

async function api(body: object, ms = 10000): Promise<any> {   // eslint-disable-line @typescript-eslint/no-explicit-any
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch('./api/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
    if (!(r.headers.get('content-type') || '').includes('json')) return { ok: false, err: 'off', why: '雲端存檔還沒開' };
    return await r.json();
  } catch { return { ok: false, err: 'net', why: '連不上網路' }; }
  finally { clearTimeout(t); }
}

/* 開啟：產生新鑰匙、第一次上傳（鑰匙撞到別人的就換一把） */
export async function cloudEnable(S: GameState): Promise<CloudRes & { k?: string }> {
  for (let i = 0; i < 3; i++) {
    const k = newKey(), body = JSON.stringify({ ...S, cloud: k });
    const r = await api({ op: 'new', k, body });
    if (r.ok) { S.cloud = k; setLocalRev(k, r.rev); return { ...r, k }; }
    if (r.err !== 'taken') return r;
  }
  return { ok: false, err: 'taken', why: '請再試一次' };
}
/* 上傳；force＝玩家選了「用這台的」 */
export async function cloudPush(S: GameState, force = false): Promise<CloudRes> {
  const k = S.cloud; if (!k) return { ok: false, err: 'nokey' };
  const r = await api({ op: 'put', k, base: localRev(k), body: JSON.stringify(S), force });
  if (r.ok) setLocalRev(k, r.rev);
  return r;
}
export async function cloudMeta(k: string, ms = 4000): Promise<(CloudInfo & { ok: true }) | { ok: false; err: string; why?: string } | { ok: true; none: true }> {
  return api({ op: 'meta', k }, ms);
}
/* 下載（old＝雲端被蓋掉的上一份）。下載後鑰匙跟著，這台記下版本 */
export async function cloudGet(k: string, old = false): Promise<{ ok: true; state: GameState; info: CloudInfo } | { ok: false; err: string; why?: string }> {
  const r = await api({ op: 'get', k, old });
  if (!r.ok) return r;
  let state: GameState;
  try { state = migrate(JSON.parse(r.body)); } catch (e) { return { ok: false, err: 'bad', why: (e as Error).message || '雲端這份讀不了' }; }
  state.cloud = k;
  if (!old) setLocalRev(k, r.rev);
  return { ok: true, state, info: { rev: r.rev, at: r.at, meta: r.meta } };
}
/* 打開遊戲時：雲端是別台後來存的（版本比這台記得的新）才回傳，讓玩家選 */
export async function cloudNewer(S: GameState): Promise<CloudInfo | null> {
  if (!S.cloud) return null;
  const r = await cloudMeta(S.cloud);
  if (!r.ok || 'none' in r) return null;
  return r.rev > localRev(S.cloud) ? r : null;
}

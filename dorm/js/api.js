// 呼叫中繼站。預設同一個網站底下的 /api（Worker 同時放網頁和 API）。
export async function api(S, path, body) {
  const base = (S.settings.api || '').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (S.settings.pass) headers['X-Dorm-Pass'] = S.settings.pass;
  const r = await fetch(base + path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
  let d = {};
  try { d = await r.json(); } catch (e) { /* 下面統一處理 */ }
  if (!r.ok || d.error) throw new Error(d.error || ('連線失敗（' + r.status + '）'));
  return d;
}

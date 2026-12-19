/* 雲端存檔（她 12-19 選「自動雲端同步」）：不用帳號，一把「存檔鑰匙」綁多台。存在 Cloudflare D1（免費方案超量只會當天失敗、不扣錢）。
   D1 綁定名稱 SAVES；資料庫叫 3g-saves，embed-deploy.mjs 部署時用名字現查 ID 綁上（ID 不寫進檔案），沒有這個資料庫就回「雲端存檔還沒開」。
   全部用 POST /api/save（service worker 不會快取 POST）：
     {op:'new', k, body}            新鑰匙第一次上傳；鑰匙已被用過回 taken
     {op:'meta', k}                 只看雲端那份是第幾版、第幾天、多少錢
     {op:'get', k, old?}            下載（old＝被蓋掉的上一份，救回用）
     {op:'put', k, base, body, force?}  上傳；雲端版本不是 base（別台更新過）就回 conflict，不蓋；force＝玩家選了「用這台的」
   每次蓋掉都把舊的那份留在 prev，選錯還能救回。防濫用：鑰匙格式固定、存檔最大 400 KB、要像三國小農場的存檔、同 IP 每分鐘最多 40 次、同把鑰匙 5 秒內不重複寫。
   embed-deploy.mjs 把這段貼進 worker.js。 */
export const SAVE_KEY_RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const SAVE_MAX = 400_000, SAVE_GAP = 5000, IP_PER_MIN = 40;
const saveHits = new Map();
let saveTable = false;
export async function cloudSave(req, env) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (req.method !== 'POST') return json({ ok: false, err: 'method' }, 405);
  const db = env.SAVES;
  if (!db) return json({ ok: false, err: 'off', why: '雲端存檔還沒開' });
  const ip = req.headers.get('cf-connecting-ip') || '?', now = Date.now(), win = Math.floor(now / 60000);
  const hit = saveHits.get(ip);
  if (hit && hit.w === win) { if (++hit.n > IP_PER_MIN) return json({ ok: false, err: 'busy', why: '太頻繁了，等一分鐘再試' }, 429); }
  else { if (saveHits.size > 5000) saveHits.clear(); saveHits.set(ip, { w: win, n: 1 }); }
  const raw = await req.text();
  if (raw.length > SAVE_MAX + 2000) return json({ ok: false, err: 'big', why: '存檔太大了' }, 413);
  let b; try { b = JSON.parse(raw); } catch { return json({ ok: false, err: 'bad' }, 400); }
  const k = String(b?.k || '').toUpperCase();
  if (!SAVE_KEY_RE.test(k)) return json({ ok: false, err: 'key', why: '鑰匙格式不對' }, 400);
  if (!saveTable) { await db.exec('CREATE TABLE IF NOT EXISTS saves (k TEXT PRIMARY KEY, rev INTEGER NOT NULL, at INTEGER NOT NULL, meta TEXT NOT NULL, body TEXT NOT NULL, prev TEXT, pmeta TEXT, pat INTEGER)'); saveTable = true; }
  /* 從存檔本身算摘要，不信任瀏覽器給的 */
  const metaOf = (body) => {
    if (typeof body !== 'string' || body.length > SAVE_MAX) return null;
    let s; try { s = JSON.parse(body); } catch { return null; }
    if (!s || typeof s !== 'object' || typeof s.v !== 'number' || typeof s.day !== 'number' || typeof s.name !== 'string' || typeof s.money !== 'number' || !s.bag) return null;
    return JSON.stringify({ name: s.name.slice(0, 12), day: s.day, money: s.money });
  };
  const row = await db.prepare('SELECT rev, at, meta FROM saves WHERE k = ?').bind(k).first();
  const info = (r) => ({ rev: r.rev, at: r.at, meta: JSON.parse(r.meta) });
  if (b.op === 'meta') return json(row ? { ok: true, ...info(row) } : { ok: true, none: true });
  if (b.op === 'get') {
    if (!row) return json({ ok: false, err: 'none', why: '找不到這把鑰匙的存檔' });
    const r = await db.prepare(b.old ? 'SELECT rev, pat AS at, pmeta AS meta, prev AS body FROM saves WHERE k = ?' : 'SELECT rev, at, meta, body FROM saves WHERE k = ?').bind(k).first();
    if (!r || !r.body) return json({ ok: false, err: 'none', why: '雲端沒有上一份' });
    return json({ ok: true, ...info(r), body: r.body });
  }
  if (b.op === 'new' || b.op === 'put') {
    const meta = metaOf(b.body);
    if (!meta) return json({ ok: false, err: 'bad', why: '這不是三國小農場的存檔' }, 400);
    if (b.op === 'new') {
      if (row) return json({ ok: false, err: 'taken' });
      const r = await db.prepare('INSERT OR IGNORE INTO saves (k, rev, at, meta, body) VALUES (?, 1, ?, ?, ?)').bind(k, now, meta, b.body).run();
      return json(r.meta.changes ? { ok: true, rev: 1, at: now } : { ok: false, err: 'taken' });
    }
    if (!row) return json({ ok: false, err: 'none', why: '找不到這把鑰匙的存檔' });
    if (!b.force && row.rev !== b.base) return json({ ok: false, err: 'conflict', ...info(row) });
    if (now - row.at < SAVE_GAP) return json({ ok: false, err: 'busy', why: '剛剛才存過', ...info(row) });
    const r = await db.prepare('UPDATE saves SET prev = body, pmeta = meta, pat = at, body = ?, meta = ?, rev = rev + 1, at = ? WHERE k = ? AND rev = ?').bind(b.body, meta, now, k, row.rev).run();
    if (!r.meta.changes) return json({ ok: false, err: 'conflict', ...info((await db.prepare('SELECT rev, at, meta FROM saves WHERE k = ?').bind(k).first()) || row) });
    return json({ ok: true, rev: row.rev + 1, at: now });
  }
  return json({ ok: false, err: 'op' }, 400);
}

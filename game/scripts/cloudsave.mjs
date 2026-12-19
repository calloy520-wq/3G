/* 雲端存檔（她 12-19 選「自動雲端同步」）：不用帳號，一把「存檔鑰匙」綁多台。存在 Cloudflare D1（免費方案超量只會當天失敗、不扣錢）。
   放法兩種（embed-deploy.mjs 部署時用名字現查 ID 綁上，ID 不寫進檔案）：有 D1 資料庫 3g-saves 就綁 SAVES（一天可寫 10 萬次）；
   沒有就用 KV 命名空間 3g-saves 綁 SAVEKV（一天可寫 1,000 次；12-19 部署金鑰沒有 D1 權限，先用這個）。兩個都沒有就回「雲端存檔還沒開」。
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
const saveTables = new WeakSet();   /* 建過表的資料庫（每個 Worker 執行個體只建一次） */
export async function cloudSave(req, env) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (req.method !== 'POST') return json({ ok: false, err: 'method' }, 405);
  const db = env.SAVES;
  if (!db && !env.SAVEKV) return json({ ok: false, err: 'off', why: '雲端存檔還沒開' });
  const ip = req.headers.get('cf-connecting-ip') || '?', now = Date.now(), win = Math.floor(now / 60000);
  const hit = saveHits.get(ip);
  if (hit && hit.w === win) { if (++hit.n > IP_PER_MIN) return json({ ok: false, err: 'busy', why: '太頻繁了，等一分鐘再試' }, 429); }
  else { if (saveHits.size > 5000) saveHits.clear(); saveHits.set(ip, { w: win, n: 1 }); }
  const raw = await req.text();
  if (raw.length > SAVE_MAX + 2000) return json({ ok: false, err: 'big', why: '存檔太大了' }, 413);
  let b; try { b = JSON.parse(raw); } catch { return json({ ok: false, err: 'bad' }, 400); }
  const k = String(b?.k || '').toUpperCase();
  if (!SAVE_KEY_RE.test(k)) return json({ ok: false, err: 'key', why: '鑰匙格式不對' }, 400);
  if (db && !saveTables.has(db)) { await db.exec('CREATE TABLE IF NOT EXISTS saves (k TEXT PRIMARY KEY, rev INTEGER NOT NULL, at INTEGER NOT NULL, meta TEXT NOT NULL, body TEXT NOT NULL, prev TEXT, pmeta TEXT, pat INTEGER)'); saveTables.add(db); }
  /* 從存檔本身算摘要，不信任瀏覽器給的 */
  const metaOf = (body) => {
    if (typeof body !== 'string' || body.length > SAVE_MAX) return null;
    let s; try { s = JSON.parse(body); } catch { return null; }
    if (!s || typeof s !== 'object' || typeof s.v !== 'number' || typeof s.day !== 'number' || typeof s.name !== 'string' || typeof s.money !== 'number' || !s.bag) return null;
    return JSON.stringify({ name: s.name.slice(0, 12), day: s.day, money: s.money });
  };
  const st = db ? saveD1(db) : saveKV(env.SAVEKV);
  const row = await st.head(k);
  const info = (r) => ({ rev: r.rev, at: r.at, meta: JSON.parse(r.meta) });
  if (b.op === 'meta') return json(row ? { ok: true, ...info(row) } : { ok: true, none: true });
  if (b.op === 'get') {
    if (!row) return json({ ok: false, err: 'none', why: '找不到這把鑰匙的存檔' });
    const r = await st.full(k, !!b.old);
    if (!r || !r.body) return json({ ok: false, err: 'none', why: '雲端沒有上一份' });
    return json({ ok: true, ...info(r), body: r.body });
  }
  if (b.op === 'new' || b.op === 'put') {
    const meta = metaOf(b.body);
    if (!meta) return json({ ok: false, err: 'bad', why: '這不是三國小農場的存檔' }, 400);
    if (b.op === 'new') {
      if (row) return json({ ok: false, err: 'taken' });
      return json((await st.insert(k, now, meta, b.body)) ? { ok: true, rev: 1, at: now } : { ok: false, err: 'taken' });
    }
    if (!row) return json({ ok: false, err: 'none', why: '找不到這把鑰匙的存檔' });
    if (!b.force && row.rev !== b.base) return json({ ok: false, err: 'conflict', ...info(row) });
    if (now - row.at < SAVE_GAP) return json({ ok: false, err: 'busy', why: '剛剛才存過', ...info(row) });
    if (!(await st.update(k, row.rev, now, meta, b.body))) return json({ ok: false, err: 'conflict', ...info((await st.head(k)) || row) });
    return json({ ok: true, rev: row.rev + 1, at: now });
  }
  return json({ ok: false, err: 'op' }, 400);
}

/* 兩種放法，介面一樣：head＝版本摘要、full＝整份（old＝上一份）、insert＝新鑰匙、update＝版本對得上才寫（舊的那份移到 prev） */
function saveD1(db) {
  return {
    head: (k) => db.prepare('SELECT rev, at, meta FROM saves WHERE k = ?').bind(k).first(),
    full: (k, old) => db.prepare(old ? 'SELECT rev, pat AS at, pmeta AS meta, prev AS body FROM saves WHERE k = ?' : 'SELECT rev, at, meta, body FROM saves WHERE k = ?').bind(k).first(),
    insert: async (k, now, meta, body) => !!(await db.prepare('INSERT OR IGNORE INTO saves (k, rev, at, meta, body) VALUES (?, 1, ?, ?, ?)').bind(k, now, meta, body).run()).meta.changes,
    update: async (k, rev, now, meta, body) => !!(await db.prepare('UPDATE saves SET prev = body, pmeta = meta, pat = at, body = ?, meta = ?, rev = rev + 1, at = ? WHERE k = ? AND rev = ?').bind(body, meta, now, k, rev).run()).meta.changes
  };
}
/* KV：一把鑰匙一筆（整份、上一份、摘要放一起，一次上傳只算 1 次寫入）；一年沒動自動清掉。KV 各地同步要幾十秒，版本檢查是盡量擋 */
function saveKV(kv) {
  const YEAR = 365 * 86400, get = (k) => kv.get('save:' + k, 'json');
  const put = (k, v) => kv.put('save:' + k, JSON.stringify(v), { expirationTtl: YEAR });
  return {
    head: async (k) => { const v = await get(k); return v && { rev: v.rev, at: v.at, meta: v.meta }; },
    full: async (k, old) => { const v = await get(k); return v && (old ? { rev: v.rev, at: v.pat, meta: v.pmeta, body: v.prev } : { rev: v.rev, at: v.at, meta: v.meta, body: v.body }); },
    insert: async (k, now, meta, body) => { if (await get(k)) return false; await put(k, { rev: 1, at: now, meta, body }); return true; },
    update: async (k, rev, now, meta, body) => { const v = await get(k); if (!v || v.rev !== rev) return false; await put(k, { rev: rev + 1, at: now, meta, body, prev: v.body, pmeta: v.meta, pat: v.at }); return true; }
  };
}

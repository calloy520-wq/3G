/* 離線玩：版本號在打包時自動換成整包內容的雜湊（vite.config.ts 的 offlineList）。
   第一次上網就把 precache.json 列的全部圖片、程式先下載好；換版時指紋沒變的檔案從舊快取搬、只下載有改過的；之後圖片、程式先用快取，網頁本身先上網拿新的、拿不到或 3 秒沒回應就用快取。
   換了任何一張圖，版本號就會變，瀏覽器會裝新的 sw、重新下載、清掉舊快取。 */
const VER = 'farm-__VER__';
async function precache() {
  const c = await caches.open(VER);
  await c.addAll(['./', './index.html', './manifest.webmanifest']);
  let list = {};
  try { list = await (await fetch('./precache.json', { cache: 'no-store' })).json(); } catch { return; }
  /* 舊版的清單（記著每個檔案的指紋）：指紋一樣的檔案直接從舊快取搬過來，只下載有改過的 */
  let prev = {};
  const olds = (await caches.keys()).filter((k) => k !== VER);
  for (const k of olds) { try { const r = await (await caches.open(k)).match('./precache.json'); const j = r && await r.json(); if (j && !Array.isArray(j)) { prev = j; break; } } catch { /* 舊格式就整包重下 */ } }
  const need = [];
  for (const [u, h] of Object.entries(list)) {
    let hit = null;
    if (prev[u] === h) for (const k of olds) { hit = await (await caches.open(k)).match(u); if (hit) break; }
    if (hit) await c.put(u, hit); else need.push(u);
  }
  for (let i = 0; i < need.length; i += 20) await Promise.allSettled(need.slice(i, i + 20).map((u) => c.add(new Request(u, { cache: 'no-store' }))));
  await c.put('./precache.json', new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } }));
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(precache()); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const path = new URL(req.url).pathname;
  if (path.endsWith('.webm')) return;   /* 小動畫交給瀏覽器自己分段下載；離線播不了遊戲會改顯示原圖 */
  if (path.includes('/assets/') || path.includes('/app/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {   /* 部署換版那幾秒可能回首頁，別把它當成程式存起來 */ const cp = res.clone(); caches.open(VER).then((c) => c.put(req, cp)); } return res; })));
  } else {
    /* 網頁本身先上網拿新的；訊號很弱、3 秒還沒回來就先用快取開（不然手機會一直白畫面），網路之後回來照樣更新快取 */
    const net = fetch(req).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(VER).then((c) => c.put(req, cp)); } return res; });
    e.respondWith(new Promise((done) => {
      let sent = false; const give = (r) => { if (r && !sent) { sent = true; done(r); } };
      net.then(give, () => caches.match(req).then((hit) => hit || caches.match('./index.html')).then((r) => give(r || Response.error())));
      setTimeout(() => caches.match(req).then(give), 3000);
    }));
  }
});

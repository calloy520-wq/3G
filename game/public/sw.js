/* 離線玩：版本號在打包時自動換成整包內容的雜湊（vite.config.ts 的 offlineList）。
   第一次上網就把 precache.json 列的全部圖片、程式先下載好；之後圖片、程式先用快取，網頁本身先上網拿新的、拿不到用快取。
   換了任何一張圖，版本號就會變，瀏覽器會裝新的 sw、重新下載、清掉舊快取。 */
const VER = 'farm-__VER__';
async function precache() {
  const c = await caches.open(VER);
  await c.addAll(['./', './index.html', './manifest.webmanifest']);
  let list = [];
  try { list = await (await fetch('./precache.json', { cache: 'no-store' })).json(); } catch { return; }
  for (let i = 0; i < list.length; i += 20) await Promise.allSettled(list.slice(i, i + 20).map((u) => c.add(new Request(u, { cache: 'no-store' }))));
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(precache()); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const path = new URL(req.url).pathname;
  if (path.includes('/assets/') || path.includes('/app/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {   /* 部署換版那幾秒可能回首頁，別把它當成程式存起來 */ const cp = res.clone(); caches.open(VER).then((c) => c.put(req, cp)); } return res; })));
  } else {
    e.respondWith(fetch(req).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(VER).then((c) => c.put(req, cp)); } return res; }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))));
  }
});

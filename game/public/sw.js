/* 離線玩：網頁本身「先上網拿新的、拿不到用快取」，圖片「先用快取、沒有再下載」。換版本時把 VER 加一。 */
const VER = 'farm-v2';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(VER).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest']))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('.webm')) return;   /* 小動畫交給瀏覽器自己分段下載；離線播不了遊戲會改顯示原圖 */
  const isArt = new URL(req.url).pathname.includes('/assets/') || new URL(req.url).pathname.includes('/app/');
  if (isArt) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {   /* 部署換版那幾秒可能回首頁，別把它當成程式存起來 */ const cp = res.clone(); caches.open(VER).then((c) => c.put(req, cp)); } return res; })));
  } else {
    e.respondWith(fetch(req).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(VER).then((c) => c.put(req, cp)); } return res; }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))));
  }
});

/* 邀請碼實玩（她 12-19）：沒碼＝聊天按鈕、相機不出現，裁縫台跳邀請碼面板；設定輸入對的碼就解鎖（假伺服器，不連 AI、不連她電腦）。
   用法：npx vite build && node tests/invite.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';
const server = await preview({ preview: { port: 4177, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
let fails = 0; const errors = [];
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, serviceWorkers: 'block' });
page.on('pageerror', (e) => errors.push(e.message));
const good = (r) => decodeURIComponent(r.request().headers()['x-invite'] || '').trim().toLowerCase() === 'peach';
const drawPosts = [];
await page.route('**/api/chat', (r) => {
  const b = r.request().postDataJSON() || {};
  if (!good(r)) return r.fulfill({ json: b.ping ? { ok: true, who: [], inv: false } : { ok: false, err: 'invite' } });
  return r.fulfill({ json: b.ping ? { ok: true, who: ['doctor', 'smith', 'carpenter', 'seed', 'mayor'], inv: true } : { ok: true, t: '你好', ms: 500, n: 6 } });
});
await page.route('**/api/draw**', (r) => {
  if (!good(r)) return r.fulfill({ json: { ok: false, err: 'invite', why: 'x' } });
  if (r.request().method() === 'POST') drawPosts.push(1);
  return r.fulfill({ json: { ok: false, err: 'pc', why: '畫師休息中（測試）' } });
});
await page.goto('http://localhost:4177/?ai');
await page.evaluate(() => indexedDB.databases().then((ds) => Promise.all(ds.map((d) => new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = r; })))));
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForSelector('#title .slot');
await page.locator('#title .slot').first().getByText('新遊戲').click();
await page.fill('#sheet input[type=text]', '小禾');
await page.locator('.looks .item.design').click();
await page.getByRole('button', { name: '開始' }).click();
await page.waitForFunction(() => window.__farm && window.__farm.running);
await page.waitForSelector('#talk:not([hidden])');
ok(await page.locator('#talk .snap').isHidden(), '沒邀請碼：對話框沒有相機');
let sheetText = '';
for (let i = 0; i < 80; i++) {
  if (await page.locator('#sheet').isVisible()) { const t = await page.locator('#sheet').innerText(); if (t.includes('邀請碼') || t.includes('裁縫台')) { sheetText = t; break; } await page.locator('#sheet .btns button').first().click(); await page.waitForTimeout(150); continue; }
  if (await page.locator('#talk').isVisible()) { await page.locator('#talk').click(); await page.waitForTimeout(60); continue; }
  await page.waitForTimeout(200);
}
ok(sheetText.includes('🔑 邀請碼') && !sheetText.includes('請畫師畫立繪'), '開局選自己設計、沒碼：跳出邀請碼面板，不是裁縫台');
await page.fill('#sheet input.mein', 'wrong');
await page.getByRole('button', { name: '確定' }).click(); await page.waitForTimeout(400);
ok((await page.locator('#sheet').innerText()).includes('不對'), '打錯碼：說不對');
await page.fill('#sheet input.mein', ' PEACH ');
await page.getByRole('button', { name: '確定' }).click(); await page.waitForTimeout(500);
ok((await page.locator('#sheet').innerText()).includes('請畫師畫立繪'), '打對碼（大小寫、空白不分）：直接進裁縫台');
await page.locator('#sheet .mein').first().fill('黑長髮');
await page.getByRole('button', { name: '請畫師畫立繪' }).click(); await page.waitForTimeout(800);
ok(drawPosts.length === 1, '有碼：畫圖請求有送到伺服器（帶著碼）');
if (await page.locator('#sheet').isVisible()) await page.locator('#sheet .btns button').first().click();
ok(await page.evaluate(() => localStorage.getItem('3g-farm-invite')) === 'PEACH', '碼存在這台裝置');
ok(errors.length === 0, '沒有程式錯誤' + (errors.length ? '：' + errors.join(' | ') : ''));
await browser.close(); server.httpServer.close();
console.log(fails ? `✗ ${fails} 項沒過` : '全部通過'); process.exit(fails ? 1 : 0);

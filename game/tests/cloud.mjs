/* 雲端存檔實測（她 12-19）：兩台裝置（兩個瀏覽器）共用一個假的雲端（scripts/cloudsave.mjs＋記憶體 KV）。
   A 開啟同步拿鑰匙 → B 用鑰匙下載 → B 睡覺上傳 → A 再存檔被擋、選「讀雲端的」→ 救回被換掉的那份 → B 打開時雲端較新會問。
   用法：npx vite build && node tests/cloud.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';
import { cloudSave } from '../scripts/cloudsave.mjs';

const server = await preview({ preview: { port: 4176, strictPort: true }, logLevel: 'error' });
const URL = 'http://localhost:4176/';
const m = new Map();
const env = { SAVEKV: { get: async (k, t) => { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => { m.set(k, v); } } };
let n = 0;
const browser = await chromium.launch();
async function device() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true });
  /* 每台不同 IP，避開「同 IP 每分鐘 40 次」 */
  const ip = '10.0.0.' + ++n;
  await ctx.route('**/api/save', async (route) => {
    const res = await cloudSave(new Request('https://x/api/save', { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: route.request().postData() }), env);
    await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}
const errors = [];
let fails = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
const wait = (p, ms = 5500) => p.waitForTimeout(ms);   /* 同把鑰匙 5 秒內不重複寫 */
/* 把對話點完、面板收掉（開場、早上會有角色上門） */
async function clear(p) {
  for (let i = 0; i < 60; i++) {
    if (await p.locator('#talk').isVisible()) { await p.locator('#talk').click(); await p.waitForTimeout(120); continue; }
    if (await p.evaluate(() => !document.querySelector('#sheet').hidden)) { await p.evaluate(() => { document.querySelector('#sheet').hidden = true; }); await p.waitForTimeout(200); continue; }
    break;
  }
}
const btn = (p, name) => p.locator('#sheet').getByRole('button', { name, exact: true }).click();

/* A：開新遊戲、開啟同步 */
const A = await device();
await A.goto(URL); await A.waitForSelector('#title .slot');
await A.locator('#title .slot').first().getByText('新遊戲').click();
await A.fill('#sheet input[type=text]', '阿桃');
await btn(A, '開始');
await A.waitForFunction(() => window.__farm && window.__farm.running);
await A.waitForTimeout(800); await clear(A);
await A.click('#b-menu'); await btn(A, '☁ 雲端存檔');
await A.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('雲端存檔'));
await btn(A, '開啟雲端同步');
await A.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('開好了'));
const key = await A.locator('#sheet .cloudkey').textContent();
ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(key), 'A 開啟同步拿到鑰匙 ' + key);
ok(await A.evaluate((k) => window.__farm.S.cloud === k, key), '鑰匙記在存檔裡');
await A.screenshot({ path: '/tmp/cloud-key.png' });
await btn(A, '好');

/* B：標題畫面用鑰匙下載 */
const B = await device();
await B.goto(URL); await B.waitForSelector('#title .slot');
await B.getByRole('button', { name: '☁ 用鑰匙讀雲端存檔' }).click();
await B.fill('#sheet input[type=text]', key.toLowerCase().replace(/-/g, ' '));
await btn(B, '下載');
await B.waitForFunction(() => document.querySelector('#title .slot b')?.textContent === '阿桃');
ok(true, 'B 用鑰匙（小寫、空白也行）下載到存檔 1');
await B.locator('#title .slot').first().getByText('繼續').click();
await B.waitForFunction(() => window.__farm && window.__farm.running);
ok(await B.evaluate(() => window.__farm.S.day), 'B 直接開始玩（雲端沒有更新的，不問）');
await wait(B);
await B.evaluate(() => { window.__farm.S.money += 777; window.__farm.sleep(false); });
await B.waitForTimeout(1500);
const cloudB = JSON.parse(m.get('save:' + key));
ok(cloudB.rev === 2 && JSON.parse(cloudB.body).day === 2, 'B 睡覺換天自動上傳（雲端第 2 版、第 2 天）');

/* A 還在第 1 天：手動存檔被擋，跳出兩份讓她選 */
await A.evaluate(() => { document.querySelector('#sheet').hidden = true; window.__farm.save(false); });
await A.waitForFunction(() => document.querySelector('#sheet h2')?.textContent.includes('兩台的進度不一樣'), null, { timeout: 8000 });
ok(JSON.parse(m.get('save:' + key)).rev === 2, 'A 沒有蓋掉 B 的進度');
await A.screenshot({ path: '/tmp/cloud-conflict.png' });
await btn(A, '讀雲端的');
await A.waitForFunction(() => window.__farm && window.__farm.running && window.__farm.S.day === 2, null, { timeout: 15000 });
ok(true, 'A 選「讀雲端的」：重新載入後是 B 的第 2 天');

/* 救回：A 原本第 1 天那份收在備份 */
await A.waitForTimeout(800); await clear(A);
await A.click('#b-menu'); await btn(A, '☁ 雲端存檔');
await btn(A, '救回被換掉的那份');
await A.waitForFunction(() => document.querySelector('#sheet .body').textContent.includes('這台換掉前的進度'));
ok(await A.evaluate(() => document.querySelector('#sheet .body').textContent.includes('雲端被蓋掉的上一份')), '救回清單有這台的備份和雲端上一份');
await A.screenshot({ path: '/tmp/cloud-rescue.png' });
await A.locator('#sheet .row3').first().getByRole('button', { name: '換成這份' }).click();
await A.waitForFunction(() => window.__farm && window.__farm.running && window.__farm.S.day === 1, null, { timeout: 15000 });
ok(await A.evaluate((k) => window.__farm.S.cloud === k, key), '救回第 1 天那份，鑰匙還在');

/* A 救回後存檔蓋回雲端，B 回標題再開：雲端比較新，會問 */
await wait(A);
await clear(A); await A.evaluate(() => window.__farm.save(false));
await A.waitForTimeout(1000);
ok(JSON.parse(JSON.parse(m.get('save:' + key)).body).day === 1, 'A 救回後再存檔：雲端換成第 1 天（B 那份成了雲端上一份）');
await B.evaluate(() => { document.querySelector('#sheet').hidden = true; window.__farm.stop(); window.__farm.onQuit(); });
await B.waitForSelector('#title .slot');
await B.locator('#title .slot').first().getByText('繼續').click();
await B.waitForFunction(() => document.querySelector('#sheet h2')?.textContent.includes('雲端有比較新的進度'));
ok(true, 'B 打開時發現雲端比較新，跳出選擇');
await B.screenshot({ path: '/tmp/cloud-open.png' });
await btn(B, '讀雲端的');
await B.waitForFunction(() => window.__farm && window.__farm.running && window.__farm.S.day === 1);
ok(true, 'B 讀雲端的：變成第 1 天');

ok(!errors.length, '沒有程式錯誤' + (errors.length ? '：' + errors.join(' / ') : ''));
await browser.close(); server.httpServer.close();
console.log(fails ? fails + ' 項沒過' : '全部通過');
process.exit(fails ? 1 : 0);

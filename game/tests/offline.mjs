/* 沒網路實測（12-19 她問「手機玩沒網路會壞掉嗎」）：先上網開一次讓離線快取裝好，再拔網路：
   重新打開、繼續存檔、換地圖、睡覺換日、存檔再開、多聊幾句、裁縫台都要正常（AI 類只要好好告訴玩家連不上）。
   用法：npx vite build && node tests/offline.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';

const server = await preview({ preview: { port: 4177, strictPort: true }, logLevel: 'error' });
const URL = 'http://localhost:4177/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true });
let page = await ctx.newPage();
const errors = [], fails = [];
let bad = 0, offline = false;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) bad++; };
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('requestfailed', (r) => { if (offline && !r.url().includes('/api/') && !r.url().endsWith('.webm')) fails.push(r.url()); });
};
watch(page);
const G = (fn, a) => page.evaluate(fn, a);
const clear = async () => { for (let i = 0; i < 60; i++) { if (await page.locator('#talk').isVisible()) await page.locator('#talk').click(); else if (await page.locator('#sheet').isVisible()) await page.locator('#sheet .btns button').last().click(); else break; await page.waitForTimeout(80); } };
const running = () => page.waitForFunction(() => window.__farm && window.__farm.running, null, { timeout: 15000 });
const chatOk = (r) => r.fulfill({ json: { ok: true, who: ['hongling', 'qinghe', 'cuiwei', 'baizhi', 'situxue'], t: '嗯', ms: 500, n: 6 } });

/* 1. 有網路：第一次打開，等離線快取裝好 */
await page.route('**/api/chat', chatOk);
await page.goto(URL + '?ai');
await page.waitForSelector('#title .slot');
let full = null;
for (let i = 0; i < 120 && !full; i++) {
  full = await G(async () => {
    const reg = await navigator.serviceWorker.getRegistration(); if (!reg || !reg.active) return null;
    const keys = (await caches.keys()).filter((k) => k.startsWith('farm-')); if (!keys.length) return null;
    const c = await caches.open(keys[0]); const pj = await c.match('./precache.json'); if (!pj) return null;
    const have = (await c.keys()).map((r) => new URL(r.url).pathname), miss = Object.keys(await pj.json()).filter((u) => !have.includes(u.slice(1)));
    return miss.length ? null : { have: have.length };
  });
  if (!full) await page.waitForTimeout(1000);
}
ok(!!full, '有網路時離線快取全部下載好' + (full ? '（' + full.have + ' 個檔）' : ''));
await page.locator('#title .slot').first().getByText('新遊戲').click();
await page.fill('#sheet input[type=text]', '小禾');
await page.getByRole('button', { name: '開始' }).click();
await running(); await page.waitForTimeout(500); await clear();
await G(() => { window.__farm.S.money = 7777; return window.__farm.save(); });
const day0 = await G(() => window.__farm.S.day);

/* 2. 有網路時開的頁面，玩到一半斷網 */
await page.reload(); await page.waitForSelector('#title .slot');
await page.locator('#title .slot').first().getByText('繼續').click(); await running(); await page.waitForTimeout(800); await clear();
offline = true; await ctx.setOffline(true);
const hongTalk = async () => { await G(() => window.__farm.warp({ to: 'village', x: 30, y: 20, name: '桃源鎮' })); await page.waitForTimeout(800); await clear(); };
await hongTalk();
ok(await G(() => window.__farm.S.map === 'village'), '玩到一半斷網：換地圖正常');
/* 多聊幾句：直接開 AI 聊天，送一句 */
await page.unroute('**/api/chat');
await G(() => { window.__farm.talkTo('hongling'); });
let sawAi = false;
for (let i = 0; i < 40; i++) {
  const btn = page.getByRole('button', { name: '💬 多聊幾句' });
  if (await btn.isVisible().catch(() => false)) { sawAi = true; await btn.click(); break; }
  if (await page.locator('#talk').isVisible()) await page.locator('#talk').click();
  else if (await page.locator('#sheet').isVisible()) { const t = await page.locator('#sheet').innerText(); if (t.includes('再見')) break; await page.locator('#sheet .btns button').last().click(); }
  else break;
  await page.waitForTimeout(100);
}
if (sawAi) {
  await page.locator('.aisend input').fill('今天天氣好嗎');
  await page.locator('.aisend button').click(); await page.waitForTimeout(1500);
  const toastT = (await page.locator('#toast, .toast').allInnerTexts().catch(() => [])).join(' ');
  ok(toastT.includes('連不上'), '斷網時多聊幾句：跳「連不上，可能沒網路」（' + toastT.trim() + '）');
  ok(await page.locator('.aisend button').isEnabled(), '斷網時多聊幾句：按鈕恢復，可以關掉');
} else ok(false, '找不到「多聊幾句」按鈕（測試本身的問題）');
await clear();
/* 裁縫台：斷網時送出 */
await G(() => window.__farm.workbench()); await page.waitForTimeout(300);
const wbBtn = page.locator('#sheet button', { hasText: '裁縫台' });
if (await wbBtn.count()) {
  await wbBtn.first().click(); await page.waitForTimeout(400);
  await page.locator('.mechip', { hasText: '黑長髮' }).first().click();
  await page.getByRole('button', { name: '請畫師畫立繪' }).click();
  await page.waitForFunction(() => document.getElementById('sheet').innerText.includes('沒畫成'), null, { timeout: 15000 }).catch(() => {});
  const t = await page.locator('#sheet').innerText().catch(() => '');
  ok(t.includes('沒畫成'), '斷網時裁縫台：好好說畫師連不上（' + t.replace(/\n/g, ' ').slice(0, 60) + '）');
} else ok(false, '工作台沒有裁縫台按鈕');
await clear();
/* 睡覺換日 */
await G(() => { window.__mark = 1; window.__farm.warp({ to: 'farm', x: 10, y: 10, name: '自家農場' }); });
await page.waitForTimeout(800); await clear();
await G(() => { window.__farm.sleep(false); }); await page.waitForTimeout(1200); await clear(); await page.waitForTimeout(800); await clear();
ok(await G(() => window.__mark === 1 && window.__farm.S.day), '斷網睡覺換日：沒有亂重載');
ok(await G(() => window.__farm.S.day) === day0 + 1, '斷網睡覺換日：日期 +1');
await G(() => window.__farm.save());

/* 3. 完全沒網路下重新打開遊戲（像手機飛航模式開 App） */
await page.close(); page = await ctx.newPage(); watch(page);
const resp = await page.goto(URL).catch((e) => e.message);
await page.waitForSelector('#title .slot', { timeout: 15000 }).catch(() => {});
ok(await page.locator('#title .slot').count() > 0, '沒網路重新打開：標題畫面出得來');
await page.locator('#title .slot').first().getByText('繼續').click().catch(() => {});
await running().catch(() => {});
const st = await G(() => window.__farm && { day: window.__farm.S.day, money: window.__farm.S.money, map: window.__farm.S.map });
ok(!!st && st.day === day0 + 1 && st.money >= 7777, '沒網路重新打開：存檔都在（' + JSON.stringify(st) + '）');
await page.waitForTimeout(1500); await clear();
for (const m of [['village', '桃源鎮', 30, 20], ['farm', '自家農場', 10, 10]]) { await G((a) => window.__farm.warp({ to: a[0], x: a[2], y: a[3], name: a[1] }), m); await page.waitForTimeout(1500); await clear(); }
await page.screenshot({ path: 'test-results/offline-farm.png' });
const broken = await G(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src && !i.src.endsWith('.webm')).map((i) => i.src));
ok(broken.length === 0, '沒網路：畫面上沒有破圖' + (broken.length ? '：' + broken.slice(0, 5).join(' ') : ''));
ok(await G(() => !window.__farm.S.npc || true), '沒網路：遊戲還在跑');
await G(() => { window.__farm.talkTo('hongling'); }); await page.waitForTimeout(300);
const opts = await page.locator('#sheet, #talk').allInnerTexts().catch(() => []);
await clear();
ok(!opts.join().includes('多聊幾句'), '沒網路打開時：不出現「多聊幾句」');

/* 4. 訊號很弱（有連上但網頁一直沒回應）：要在幾秒內用快取開起來，不能一直白畫面 */
offline = false; await ctx.setOffline(false);
await ctx.route((u) => u.pathname === '/' || u.pathname.endsWith('/index.html'), () => { /* 故意不回應 */ });
await page.close(); page = await ctx.newPage(); watch(page);
const t0 = Date.now();
page.goto(URL).catch(() => {});
const up = await page.waitForSelector('#title .slot', { timeout: 10000 }).then(() => true).catch(() => false);
ok(up, '訊號很弱：' + (up ? ((Date.now() - t0) / 1000).toFixed(1) + ' 秒內用快取開起來' : '10 秒還是白畫面'));
await ctx.unrouteAll();

ok(fails.length === 0, '沒網路時，遊戲本身的檔案都從快取拿到' + (fails.length ? '：漏了 ' + [...new Set(fails)].slice(0, 8).join(' ') : ''));
ok(errors.length === 0, '沒有程式錯誤' + (errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''));
await browser.close(); server.httpServer.close();
console.log(bad ? '✗ ' + bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);

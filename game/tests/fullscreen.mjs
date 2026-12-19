/* 全螢幕（12-19）：設定裡的全螢幕開關；Android／電腦切得進去出得來，不支援的瀏覽器（iPhone）改教加入主畫面 */
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const server = await preview({ preview: { port: 4176, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
let fails = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
async function open(noFs) {
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  if (noFs) await page.addInitScript(() => { for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(Document.prototype, k, { get: () => false }); });
  await page.goto('http://localhost:4176/');
  await page.waitForSelector('#title .slot');
  await page.locator('#title .slot').first().getByText('新遊戲').click();
  await page.fill('#sheet input[type=text]', '小禾');
  await page.getByRole('button', { name: '開始' }).click();
  await page.waitForFunction(() => window.__farm && window.__farm.running);
  for (let i = 0; i < 20 && await page.locator('#talk').isVisible(); i++) await page.locator('#talk').click();
  await page.evaluate(() => window.__farm.showMenu());
  await page.locator('#sheet').getByRole('button', { name: '⚙ 設定' }).click();
  await page.waitForTimeout(200);
  return { page, errors, row: page.locator('#sheet .row3').filter({ hasText: '全螢幕' }) };
}
{ const { page, errors, row } = await open(false);
  ok(await row.count() === 1, '設定裡有全螢幕這一列');
  await row.getByRole('button', { name: '關' }).click(); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !!document.fullscreenElement), '按下去進入全螢幕');
  ok(await page.locator('#sheet .row3').filter({ hasText: '全螢幕' }).getByRole('button', { name: '開' }).count() === 1, '按鈕變成「開」');
  ok(await page.evaluate(() => document.body.classList.contains('fs') && parseFloat(getComputedStyle(document.querySelector('#hud .row')).paddingLeft) > 40), '全螢幕時日期往右讓開左上角的 X');
  await page.locator('#sheet .row3').filter({ hasText: '全螢幕' }).getByRole('button', { name: '開' }).click(); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !document.fullscreenElement && !document.body.classList.contains('fs')), '再按一次離開全螢幕、日期回原位');
  ok(!errors.length, '沒有程式錯誤 ' + errors.join(' | ')); await page.close(); }
{ const { page, errors, row } = await open(true);
  await row.getByRole('button', { name: '怎麼做' }).click(); await page.waitForTimeout(200);
  ok((await page.locator('#sheet').textContent()).includes('加入主畫面'), '不支援全螢幕的瀏覽器：教加入主畫面');
  await page.getByRole('button', { name: '← 回設定' }).click(); await page.waitForTimeout(200);
  ok(await page.locator('#sheet h2').textContent() === '⚙ 設定', '「回設定」回到設定');
  ok(!errors.length, '沒有程式錯誤 ' + errors.join(' | ')); await page.close(); }
await browser.close(); server.httpServer.close();
console.log(fails ? '有 ' + fails + ' 項沒過' : '全部通過'); process.exit(fails ? 1 : 0);

/* 新功能巡邏（12-17 全面測試）：男主角＋自己設計走完裁縫台（用假畫師，不連她電腦）、女主角派同伴去釣魚抓蟲看隔天早報。
   用法：npx vite build && node tests/tour.mjs（截圖存 test-results/） */
import { mkdirSync } from 'node:fs'; mkdirSync('test-results', { recursive: true });
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';
const server = await preview({ preview: { port: 4176, strictPort: true }, logLevel: 'error' });
const URL = 'http://localhost:4176/';
const browser = await chromium.launch();
const errors = [];
let fails = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
/* 假畫師：三格圖（白底、黑分隔線、三個色塊人） */
const ctx0 = await browser.newContext(); const p0 = await ctx0.newPage(); await p0.goto(URL);
const mk = (w, hh, n) => p0.evaluate(([w, hh, n]) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh);
  for (let i = 0; i < n; i++) { const cw = w / n; x.fillStyle = ['#c33', '#3a3', '#33c'][i % 3]; x.fillRect(i * cw + cw * 0.3, hh * 0.2, cw * 0.4, hh * 0.6); if (i) { x.fillStyle = '#000'; x.fillRect(i * cw - 2, 0, 4, hh); } }
  return c.toDataURL('image/png').split(',')[1]; }, [w, hh, n]);
const HERO = Buffer.from(await mk(832, 1216, 1), 'base64'), STRIP = Buffer.from(await mk(1536, 640, 3), 'base64');
await ctx0.close();

async function session(male, design) {
  const posts = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/api/draw**', async (r) => {
    const u = r.request().url();
    if (u.includes('/img')) return r.fulfill({ contentType: 'image/png', body: u.includes('k=hero') ? HERO : STRIP });
    if (r.request().method() === 'POST') { posts.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true, state: 'drawing', job: 'j' + posts.length, zh: '測試描述' } }); }
    return r.fulfill({ json: { ok: true, state: 'done', job: 'jd' + posts.length } });
  });
  page.on('console', (m) => { if (m.text().includes('tailor')) console.log('WARN', m.text()); }); page.on('requestfailed', (r) => console.log('REQFAIL', r.url(), r.failure()?.errorText));
  const seen = [];
  await page.goto(URL);
  await page.evaluate(() => indexedDB.databases().then((ds) => Promise.all(ds.map((d) => new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = r; })))));
  await page.reload();
  await page.waitForSelector('#title .slot');
  await page.locator('#title .slot').first().getByText('新遊戲').click();
  await page.fill('#sheet input[type=text]', male ? '阿樹' : '小禾');
  if (male) await page.getByRole('button', { name: '男主角' }).click();
  if (design) await page.locator('.looks .item.design').click();
  await page.screenshot({ path: 'test-results/tour-' + (male ? 'm' : 'f') + '-new.png' });
  await page.getByRole('button', { name: '開始' }).click();
  await page.waitForFunction(() => window.__farm && window.__farm.running);
  await page.waitForSelector('#talk:not([hidden])');
  let shotCg = false;
  for (let i = 0; i < 60; i++) {
    if (!(await page.locator('#talk').isVisible()) && !(await page.locator('#sheet').isVisible())) { await page.waitForTimeout(250); if (!(await page.locator('#talk').isVisible()) && !(await page.locator('#sheet').isVisible())) break; continue; }
    if (await page.locator('#sheet').isVisible()) { const t = await page.locator('#sheet').innerText(); seen.push(t); if (t.includes('裁縫台')) break; if (!shotCg) { shotCg = true; await page.screenshot({ path: 'test-results/tour-' + (male ? 'm' : 'f') + '-opening-cg.png' }); } await page.locator('#sheet .btns button').first().click(); await page.waitForTimeout(200); continue; }
    seen.push(await page.locator('#talk').innerText()); await page.locator('#talk').click(); await page.waitForTimeout(80);
  }
  const all = seen.join('\n');
  if (male) ok(!/妳|姑娘/.test(all), '男主角開場沒有「妳／姑娘」' + (/妳|姑娘/.test(all) ? '：' + all.match(/.{0,15}(妳|姑娘).{0,15}/)[0] : ''));
  ok(shotCg, (male ? '男' : '女') + '主角開場有跳出大圖');
  return { page, posts, seen };
}

/* A：男主角＋自己設計 → 裁縫台整個流程 */
{
  const { page, posts } = await session(true, true);
  await page.waitForFunction(() => !document.getElementById('sheet').hidden && document.getElementById('sheet').innerText.includes('裁縫台'), null, { timeout: 8000 }).catch(() => {});
  const t = await page.locator('#sheet').innerText().catch(() => '');
  ok(t.includes('裁縫台'), '選自己設計：開場演完自動開裁縫台');
  ok(t.includes('黑短髮') && !t.includes('雙丸子頭'), '男主角的選項是男生的');
  const rows = await page.locator('.merow:not(.mecolor):not(.mepreset)').count(); ok(rows === 6, '六格輸入（' + rows + '）');
  const crow = await page.locator('.merow.mecolor').count(); ok(crow === 4 && await page.locator('.mecany.on').count() === 4, '四排顏色色塊、預設隨便（' + crow + '）');
  await page.screenshot({ path: 'test-results/tour-m-tailor.png', fullPage: false });
  await page.locator('.mepreset .mechip', { hasText: '白衣書生' }).click();
  ok((await page.locator('.merow input').nth(2).inputValue()).includes('白色書生袍'), '點範例會把各格填好');
  for (let i = 0; i < 6; i++) await page.locator('.merow input').nth(i).fill('');
  await page.evaluate(() => document.querySelectorAll('.merow input').forEach((i) => i.dispatchEvent(new Event('input'))));
  await page.getByRole('button', { name: '請畫師畫立繪' }).click(); await page.waitForTimeout(300);
  ok((await page.locator('#toast, .toast').allInnerTexts()).join().includes('至少寫一格') || posts.length === 0, '空白不能送出');
  await page.locator('.mechip', { hasText: '銀白長髮' }).click();
  await page.locator('.mechip', { hasText: '深藍勁裝' }).click();
  await page.locator('.mechip', { hasText: '玉佩' }).click();
  await page.locator('.mechip', { hasText: '玉佩' }).click();   /* 再點拿掉 */
  await page.locator('.merow input').nth(5).fill('背著一把劍');
  ok(await page.locator('.mechip.on:not(.mecany)').count() === 2, '選項點一下變色、再點拿掉');
  await page.locator('.merow.mecolor').nth(0).locator('.medot[title=紅色]').click();
  await page.locator('.merow.mecolor').nth(2).locator('.medot[title=白色]').click();
  ok(await page.locator('.medot.on').count() === 2 && await page.locator('.mecany.on').count() === 2, '點色塊會選起來、那排的隨便取消');
  await page.getByRole('button', { name: '請畫師畫立繪' }).click();
  await page.waitForFunction(() => document.getElementById("sheet").innerText.includes("立繪畫好了"), null, { timeout: 12000 }).catch(async () => { await page.screenshot({ path: "test-results/tour-dbg.png" }); console.log("DBG", await page.locator("#sheet").innerText(), JSON.stringify(posts), errors); });
  ok(posts[0] && posts[0].g === 'm' && posts[0].text.includes('外觀：銀白長髮') && posts[0].text.includes('衣服：深藍勁裝') && posts[0].text.includes('補充：背著一把劍') && !posts[0].text.includes('玉佩') && posts[0].text.includes('紅色頭髮') && posts[0].text.includes('白色上衣') && !posts[0].text.includes('眼睛'), '送出的文字分格正確：' + (posts[0] && posts[0].text));
  await page.screenshot({ path: 'test-results/tour-m-hero.png' });
  await page.getByRole('button', { name: '重畫立繪' }).click();
  await page.waitForFunction(() => document.getElementById('sheet').innerText.includes('立繪畫好了') && !document.getElementById('sheet').innerText.includes('重畫立繪中'), null, { timeout: 20000 });
  await page.waitForTimeout(4000);
  await page.waitForFunction(() => document.getElementById('sheet').innerText.includes('就這張'), null, { timeout: 20000 });
  await page.getByRole('button', { name: '就這張，畫 Q 版' }).click();
  await page.waitForFunction(() => document.getElementById('sheet').innerText.includes('Q 版畫好了'), null, { timeout: 30000 });
  const cells = await page.evaluate(() => [...document.querySelectorAll('.mecell img')].map((i) => i.naturalWidth + 'x' + i.naturalHeight));
  ok(cells.length === 9 && cells.every((c) => !c.startsWith('0x')), 'Q 版 9 格都有圖：' + cells.join(' '));
  await page.screenshot({ path: 'test-results/tour-m-chibi.png' });
  await page.locator('.mecell .redo').nth(4).click();
  await page.waitForFunction(() => document.getElementById('sheet').innerText.includes('Q 版畫好了'), null, { timeout: 30000 });
  await page.getByRole('button', { name: '換上' }).click(); await page.waitForTimeout(500);
  const me = await page.evaluate(() => { const m = window.__farm.S.me; return m && { on: m.on, made: m.made, poses: Object.keys(m.poses || {}).length, f: m.fields, bag: window.__farm.S.bag.cloth }; });
  ok(me && me.on && me.made === 1 && me.poses === 9, '換上：存檔有新外觀 ' + JSON.stringify(me));
  await page.evaluate(() => { document.getElementById('sheet').hidden = true; });
  await page.waitForTimeout(600); await page.screenshot({ path: 'test-results/tour-m-farm-custom.png' });
  /* 第二次：要布料 */
  await page.evaluate(() => window.__farm.workbench()); await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/tour-m-workbench.png' });
  const wb = await page.locator('#sheet').innerText(); ok(wb.includes('裁縫台'), '工作台有裁縫台：' + wb.replace(/\n/g, ' ').slice(0, 80));
  await page.close();
}
/* B：女主角：同伴去釣魚抓蟲、節慶約會大圖、家宴大圖 */
{
  const { page } = await session(false, false);
  const G = (fn, a) => page.evaluate(fn, a);
  await G(() => { const S = window.__farm.S; for (const id of ['hongling', 'cuiwei', 'seed']) { const N = (S.npc[id] ||= { aff: 0, met: false, talkDay: 0, giftDay: 0, seen: [] }); N.met = true; N.aff = 60; N.joined = true; } S.day = 20; S.minutes = 600; });
  await page.click('#b-menu'); await page.getByText('家人與同伴').click(); await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/tour-f-family.png' });
  const fam = await page.locator('#sheet').innerText();
  ok(fam.includes('燕長纓'), '家人與同伴列出同伴');
  await page.locator('#sheet .row3 button.main').first().click(); await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/tour-f-bond.png' });
  await page.locator('#sheet .modes button', { hasText: '去釣魚' }).click(); await page.waitForTimeout(300);
  ok((await page.locator('#sheet h2').textContent()).includes('家人與同伴'), '指派完留在家人與同伴，可以接著排下一位');
  const who = await G(() => Object.entries(window.__farm.S.npc).filter(([, n]) => n.work === 'fish').map(([k]) => k));
  ok(who.length === 1, '按「去釣魚」有記下來：' + who);
  await G(() => { window.__farm.S.npc.cuiwei.work = 'bug'; document.getElementById('sheet').hidden = true; });
  const at = await G(() => { const f = window.__farm, S = f.S, m0 = S.map, out = {}; for (const m of ['beach', 'hill', 'village']) { S.map = m; out[m] = f.peopleAll().filter((p) => ['hongling', 'cuiwei'].includes(p.id)).map((p) => p.id + '@' + p.x + ',' + p.y + ':' + f.M.tiles[p.y * f.M.w + p.x]).join(' '); } S.map = m0; return out; });
  ok(at.beach.startsWith('hongling@') && at.beach.endsWith(':a') && at.hill.startsWith('cuiwei@') && at.hill.endsWith(':g') && !at.village, '釣魚的白天站在海邊、抓蟲的在後山、鎮上沒有：' + JSON.stringify(at));
  ok(await G(() => window.__farm.whereNow('hongling').includes('海邊') && window.__farm.whereNow('cuiwei').includes('後山')), '「大家現在在哪」寫海邊、後山');
  /* 12-18 砍柴、採石：冷月去砍柴（後山南邊樹旁）、媚兒去採石（北邊石壁下） */
  await G(() => { const S = window.__farm.S; for (const [id, w] of [['lengyue', 'wood'], ['meier', 'stone']]) { const N = (S.npc[id] ||= { aff: 0, met: false, talkDay: 0, giftDay: 0, seen: [] }); N.met = true; N.aff = 60; N.joined = true; N.work = w; } });
  const mat = await G(() => { const f = window.__farm, S = f.S, m0 = S.map; S.map = 'hill'; const r = f.peopleAll().filter((p) => ['lengyue', 'meier'].includes(p.id)).map((p) => [p.id, p.x, p.y, f.M.tiles[p.y * f.M.w + p.x], f.M.tiles[(p.y - 1) * f.M.w + p.x], f.M.tiles[p.y * f.M.w + p.x + 1] + f.M.tiles[p.y * f.M.w + p.x - 1]]); S.map = m0; return r; });
  const L = mat.find((r) => r[0] === 'lengyue'), Mi = mat.find((r) => r[0] === 'meier');
  ok(L && L[3] === 'g' && L[2] >= 14 && L[5].includes('t') && Mi && Mi[3] === 'g' && Mi[4] === 'c', '砍柴的站在後山樹旁、採石的站在石壁下：' + JSON.stringify(mat));
  ok(await G(() => window.__farm.whereNow('lengyue').includes('砍柴') && window.__farm.whereNow('meier').includes('採石')), '「大家現在在哪」寫砍柴、採石');
  await G(() => window.__farm.warp({ to: 'hill', x: 8, y: 4, name: '後山' })); await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/tour-f-hill-mat.png' });
  const before = await G(() => JSON.stringify(window.__farm.S.bag));
  await G(() => window.__farm.sleep(false)); await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/tour-f-morning.png' });
  const rep = (await page.locator('#sheet').innerText().catch(() => '')) + (await page.locator('#talk').innerText().catch(() => ''));
  ok(/釣魚，早上提著魚簍回來/.test(rep), '早上有釣魚回來的文字'); ok(/抓蟲，早上捧著小竹籠回來/.test(rep), '早上有抓蟲回來的文字');
  ok(/砍了一天柴/.test(rep) && /敲了一天石頭/.test(rep), '早上有砍柴、採石回來的文字');
  console.log('  早報：' + rep.replace(/\n+/g, ' / ').slice(0, 600));
  const walkers = await G(() => window.__farm.S.npc.hongling.work);
  await page.close();
}
ok(errors.length === 0, '沒有程式錯誤 ' + errors.slice(0, 5).join(' | '));
await browser.close(); await server.close();
console.log(fails ? '有 ' + fails + ' 項沒過' : '全部通過'); process.exit(fails ? 1 : 0);

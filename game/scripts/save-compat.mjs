/* 舊存檔相容檢查（12-17 她說「現在都要留意存檔的兼容，有人在玩」）：每次部署前跑。
   1. 用「線上正式版」那個 commit 的程式開新遊戲，塞成玩到中期的樣子（錢、動物、田、好感、成親、背簍），存進 IndexedDB，取出原始存檔
   2. 存一份到 tests/saves/<commit>.json（vitest 的 oldsaves.test.ts 之後每次都會拿全部舊檔跑 migrate＋換日）
   3. 用現在的程式（dist/）讀這份存檔：讀得進來、錢／動物／好感／田都沒少、睡一覺換日、沒有程式錯誤
   用法：npx vite build && node scripts/save-compat.mjs <正式版 commit>   */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const ref = process.argv[2];
if (!ref) { console.error('用法：node scripts/save-compat.mjs <正式版 commit>'); process.exit(2); }
const game = resolve(import.meta.dirname, '..'), repo = resolve(game, '..');
const sha = execSync('git rev-parse --short ' + ref, { cwd: repo }).toString().trim();
const wt = '/tmp/savecompat-' + sha;
if (!existsSync(wt)) execSync(`git worktree add --detach ${wt} ${sha}`, { cwd: repo, stdio: 'ignore' });
if (!existsSync(wt + '/game/node_modules')) symlinkSync(game + '/node_modules', wt + '/game/node_modules');
if (!existsSync(wt + '/game/dist/index.html')) execSync('npx vite build', { cwd: wt + '/game', stdio: 'ignore' });

let fails = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
const browser = await chromium.launch();
const errs = (page) => { const e = []; page.on('pageerror', (x) => e.push(x.message)); page.on('console', (m) => { if (m.type() === 'error') e.push(m.text()); }); return e; };

/* 1. 舊版：開新遊戲、塞成中期存檔 */
const oldSrv = await preview({ root: wt + '/game', preview: { port: 4175, strictPort: true }, logLevel: 'error' });
const p1 = await browser.newPage({ viewport: { width: 390, height: 780 } }); const e1 = errs(p1);
await p1.goto('http://localhost:4175/'); await p1.waitForSelector('#title .slot');
await p1.locator('#title .slot').first().getByText('新遊戲').click();
await p1.fill('#sheet input[type=text]', '老玩家');
await p1.getByRole('button', { name: '開始' }).click();
await p1.waitForFunction(() => window.__farm && window.__farm.running);
for (let i = 0; i < 30 && await p1.locator('#talk').isVisible(); i++) { if (await p1.locator('#talk .opts button').count()) await p1.locator('#talk .opts button').last().click(); else await p1.locator('#talk').click(); await p1.waitForTimeout(50); }
const raw = await p1.evaluate(async () => {
  const f = window.__farm, S = f.S;
  S.money = 54321; S.day = 47; S.debt = 3000;
  for (const k of Object.keys(S.bag)) S.bag[k] += 5;
  Object.assign(S.bag, { egg: 7, milk: 3, wool: 2, silk: 2, honey: 1, cabbage: 9 });
  const A = (kind, i) => ({ id: kind + i, kind, name: kind + i, love: 40 + i, fed: true, petted: false, ready: i % 2 === 0, days: 10 + i, baby: 0 });
  S.animals = [A('chicken', 0), A('chicken', 1), A('duck', 0), A('cow', 0), A('sheep', 0), A('pig', 0), A('silkworm', 0), A('silkworm', 1)];
  S.builds = { ...(S.builds || {}), feeder: 1, collector: 1, fold: 1, sty: 1, silkroom: 1 };
  S.silo = 30; S.nest = 2;
  const ids = Object.keys(S.npc).length ? Object.keys(S.npc) : [];
  for (const id of ['hongling', 'baizhi', 'cuiwei', 'qinghe']) S.npc[id] = { seen: [], giftDay: 0, talkDay: 0, ...(S.npc[id] || {}), met: true, aff: 60 };
  S.npc.hongling.aff = 100; S.npc.hongling.married = true; S.npc.hongling.wedDay = 30; S.npc.baizhi.joined = true;
  let n = 0; for (const k of Object.keys(S.plots)) { const p = S.plots[k]; if (p && n < 6) { p.till = true; p.crop = 'cabbage'; p.grown = 2; p.wet = true; n++; } }
  await f.save(false);
  const db = await new Promise((r) => { const q = indexedDB.open('3g-farm', 1); q.onsuccess = () => r(q.result); });
  return await new Promise((r) => { const q = db.transaction('slots').objectStore('slots').get(1); q.onsuccess = () => r(q.result); });
});
ok(!!raw?.state && !e1.length, '舊版（' + sha + '）做出中期存檔' + (e1.length ? '：' + e1.join(' | ') : ''));
await oldSrv.close();
mkdirSync(game + '/tests/saves', { recursive: true });
writeFileSync(game + '/tests/saves/' + sha + '.json', JSON.stringify(raw.state));

/* 2. 新版讀這份存檔 */
const newSrv = await preview({ root: game, preview: { port: 4176, strictPort: true }, logLevel: 'error' });
const p2 = await browser.newPage({ viewport: { width: 390, height: 780 } }); const e2 = errs(p2);
await p2.goto('http://localhost:4176/'); await p2.waitForSelector('#title .slot');
await p2.evaluate(async (rec) => {
  const db = await new Promise((r) => { const q = indexedDB.open('3g-farm', 1); q.onupgradeneeded = () => q.result.createObjectStore('slots'); q.onsuccess = () => r(q.result); });
  await new Promise((r) => { const t = db.transaction('slots', 'readwrite'); t.objectStore('slots').put(rec, 1); t.oncomplete = r; });
}, raw);
await p2.reload(); await p2.waitForSelector('#title .slot');
ok((await p2.locator('#title .slot').first().textContent()).includes('老玩家'), '新版標題畫面看得到舊存檔');
await p2.locator('#title .slot').first().getByText('繼續').click();
await p2.waitForFunction(() => window.__farm && window.__farm.running, null, { timeout: 15000 });
await p2.waitForTimeout(800);
const o = raw.state;
const got = await p2.evaluate(() => { const S = window.__farm.S; return { money: S.money, day: S.day, debt: S.debt, animals: S.animals.map((a) => a.kind + ':' + a.love).sort().join(), aff: S.npc.hongling.aff, married: S.npc.hongling.married, egg: S.bag.egg, seeds: S.bag.seed_cabbage || 0, crops: Object.values(S.plots).filter((p) => p && p.crop === 'cabbage').length, v: S.v }; });
ok(got.money === o.money && got.day === o.day && got.debt === o.debt, '錢、日子、欠款沒變 ' + JSON.stringify([got.money, got.day, got.debt]));
ok(got.animals === o.animals.map((a) => a.kind + ':' + a.love).sort().join(), '動物一隻不少、好感不變');
ok(got.aff === 100 && got.married && got.egg >= 7, '好感、成親、背簍都在');
const oc = Object.values(o.plots).filter((p) => p && p.crop === 'cabbage').length, back = got.seeds - (o.bag.seed_cabbage || 0);
ok(got.crops + back === oc && back >= 0, '田裡作物都在（' + got.crops + ' 格，走道上的退回種子 ' + back + ' 包）');   /* 塞存檔時可能塞到走道，migrate 會退回種子 */
await p2.evaluate(() => window.__farm.sleep(false)); await p2.waitForTimeout(800);
for (let i = 0; i < 30 && await p2.locator('#talk').isVisible(); i++) { await p2.locator('#talk').click(); await p2.waitForTimeout(50); }
ok(await p2.evaluate((d) => window.__farm.S.day === d + 1, o.day), '讀進來後睡一覺可以換日');
await p2.evaluate(() => window.__farm.save(false));
ok(!e2.length, '新版讀舊檔沒有程式錯誤' + (e2.length ? '：' + e2.join(' | ') : ''));
await browser.close(); await newSrv.close();
console.log(fails ? fails + ' 項失敗' : '舊存檔相容：全部通過');
process.exit(fails ? 1 : 0);

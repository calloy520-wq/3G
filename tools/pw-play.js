// 開發用（不推 GAS）：用 Playwright 在本機開遊戲，假的 google.script.run，不碰真存檔、不花 AI 額度。
// 用法：在自己的測試腳本裡
//   const { openGame } = require('./tools/pw-play.js');
//   const { page, T, close } = await openGame({ save: { day: 15, money: 5000 }, hook: ['openCraft', 'newDay'], phone: true });
//   await page.evaluate(() => window.__T.openCraft()); await page.screenshot({ path: '/tmp/x.png' }); await close();
// - save：會合併進一個「已過序章」的存檔（給 {} 就是新存檔；要看序章就給 save: null）
// - expose：額外掛在 __T 上的原始碼片段，例如 "fishing: function () { return FISHING; }"（拿得到遊戲內部變數）
// - hook：要從遊戲內部拿出來用的函式名稱，會掛在 window.__T（另外固定有 __T.S() 拿存檔、__T.M() 拿地圖）
// - answers：假伺服器回覆 { farmChat: (...args) => ({ reply: '…' }) }
// - phone：用 iPhone 13 尺寸（會補上 GAS 加的 viewport meta）
// 會在專案根目錄產生暫存檔 .farm-test.html（已在 .gitignore），close() 時刪掉。
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
async function openGame(opt) {
  opt = opt || {};
  let s = fs.readFileSync(path.join(ROOT, 'Farm.html'), 'utf8');
  const names = (opt.hook || []).map(n => n + ': typeof ' + n + " !== 'undefined' ? " + n + ' : null').join(', ');
  s = s.replace('  function hillDay() {', '  window.__T = { S: function () { return S; }, M: function () { return M; }' + (names ? ', ' + names : '') + (opt.expose ? ', ' + opt.expose : '') + ' };\n  function hillDay() {');
  if (opt.phone) s = '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">\n' + s;
  const tmp = path.join(ROOT, '.farm-test.html'); fs.writeFileSync(tmp, s);
  const browser = await chromium.launch();
  const page = await browser.newPage(opt.phone ? devices['iPhone 13'] : { viewport: { width: 1400, height: 800 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('**/cdn.jsdelivr.net/gh/calloy520-wq/3G@main/assets/**', r => {
    const f = path.join(ROOT, 'assets', decodeURIComponent(new URL(r.request().url()).pathname.split('/assets/')[1]));
    fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
  });
  const save = opt.save === null ? null : Object.assign({ plots: {}, intro: 1, debt: 0, minutes: 600, day: 5, money: 1000, story: { step: 'end', qianFell: 1 }, gen: {}, debris: {} }, opt.save || {});
  const answerSrc = Object.entries(opt.answers || {}).map(([k, f]) => JSON.stringify(k) + ':' + f.toString()).join(',');
  await page.addInitScript(new Function('save', `
    const answers = Object.assign({ farmLoad: n => save ? ({ exists: true, name: n, rev: 1, save: JSON.stringify(save) }) : ({ exists: false }), farmSave: () => ({ ok: true, rev: 2 }) }, {${answerSrc}});
    const mkp = (ok, no) => new Proxy({}, { get: (_, fn) => fn === 'withSuccessHandler' ? h => mkp(h, no) : fn === 'withFailureHandler' ? h => mkp(ok, h) : (...a) => { setTimeout(() => ok && ok(answers[fn] ? answers[fn](...a) : {}), 30); } });
    window.google = { script: { run: mkp(null, null) } }; localStorage.setItem('farm_chat_img', '0');`), save);
  await page.goto('file://' + tmp); await page.waitForTimeout(1000);
  await page.fill('input', opt.name || '測試員'); await page.click('text=進入農場'); await page.waitForTimeout(1500);
  if (save) { await page.evaluate(() => document.querySelectorAll('[data-close]').forEach(b => b.click())); await page.waitForTimeout(800); }
  return { page, errors, close: async () => { await browser.close(); try { fs.unlinkSync(tmp); } catch (e) {} } };
}
module.exports = { openGame };

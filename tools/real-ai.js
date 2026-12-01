// 開發用（不推 GAS）：在本機用假的 GAS 物件跑 FarmServer.js 的任何函式，但真的呼叫 OpenRouter／NovelAI（金鑰由雲端代理帶）。
// 用法：node tools/real-ai.js 輸出.png 函式名 參數1 參數2 ...（參數是 JSON 或字串）
//   聊天：node tools/real-ai.js x farmChat 小紅 seed '你好' '{"summary":"","turns":[],"gender":"f"}'
//   生圖：node tools/real-ai.js out.png farmEventImage 小紅 xue spring false '' '{}'
// 最後一次送出的請求存在 $OUTDIR/last-nai.json、last-or.json（預設系統暫存資料夾）。
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const OUTDIR = process.env.OUTDIR || os.tmpdir();
const [, , out, fn, ...rest] = process.argv;
const store = {};
const ctx = {
  console,
  Logger: { log: () => {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (/KEY/i.test(k) ? 'dummy-key' : store[k] || null), setProperty: (k, v) => { store[k] = v; }, deleteProperty: k => { delete store[k]; }, getProperties: () => store }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {}, remove: () => {} }) },
  LockService: { getUserLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }), getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) },
  Utilities: {
    formatDate: () => '20261129', sleep: ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms),
    base64Encode: b => Buffer.from(b).toString('base64'),
    unzip: blob => {
      const t = fs.mkdtempSync(path.join(os.tmpdir(), 'z-')); fs.writeFileSync(t + '/o.zip', blob.bytes);
      execFileSync('unzip', ['-o', '-q', t + '/o.zip', '-d', t]);
      return fs.readdirSync(t).filter(f => f.endsWith('.png')).map(f => ({ getBytes: () => fs.readFileSync(t + '/' + f) }));
    }
  },
  UrlFetchApp: {
    fetch: (url, o) => {
      const t = fs.mkdtempSync(path.join(os.tmpdir(), 'f-'));
      fs.writeFileSync(t + '/req', typeof o.payload === 'string' ? o.payload : JSON.stringify(o.payload || {}));
      if (/novelai/.test(url)) fs.writeFileSync(path.join(OUTDIR, 'last-nai.json'), fs.readFileSync(t + '/req'));
      if (/novelai/.test(url) && !/generate-image/.test(url) ? false : (/novelai/.test(url) && !/4-5/.test(String(fs.readFileSync(t + '/req')).slice(0, 4000).match(/"model"\s*:\s*"[^"]*"/) || ''))) require('./nai-quota').guard('before');   /* 剩餘使用量不夠或被扣點就拒絕送出 */
      if (/openrouter/.test(url)) fs.writeFileSync(path.join(OUTDIR, 'last-or.json'), fs.readFileSync(t + '/req'));
      const code = execFileSync('curl', ['-sS', '-o', t + '/res', '-w', '%{http_code}', '-X', (o.method || 'get').toUpperCase(), url,
        '-H', 'Content-Type: ' + (o.contentType || 'application/json'), '-H', 'Authorization: Bearer dummy-key', '--data-binary', '@' + t + '/req']).toString().trim();
      const bytes = fs.readFileSync(t + '/res');
      if (/openrouter/.test(url)) fs.writeFileSync(path.join(OUTDIR, 'last-or-res.json'), bytes);
      return { getResponseCode: () => Number(code), getContentText: () => bytes.toString('utf8'), getBlob: () => ({ bytes, setContentType() { return this; } }) };
    }
  },
  SpreadsheetApp: {}, Session: { getScriptTimeZone: () => 'Asia/Taipei' }
};
vm.createContext(ctx);
for (const f of ['Api.js', 'FarmServer.js', 'FarmShot.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
/* 這裡測試一律用 V4.5（使用者 2026-12-01：測試無限用 4.5；正式遊玩預設 V5）。要試 V5 加環境變數 NAI_V5=1 */
if (!process.env.NAI_V5) vm.runInContext('farmSetModel_ = function () { FARM_NAI_ = NAI_MODEL_V45_; };', ctx);
if (process.env.SEED) vm.runInContext('Math.random = function () { return ' + (Number(process.env.SEED) / 4294967295) + '; };', ctx);
const args = rest.map(a => { try { return JSON.parse(a); } catch (e) { return a; } });
/* 函式名寫 --eval：把第一個參數當成一段 JS 在遊戲的全域裡跑（測沒有對外入口的內部函式，例如 farmShot_） */
const r = fn === '--eval' ? vm.runInContext(rest[0], ctx) : ctx[fn](...args); if (fn === '--eval') { console.log(JSON.stringify(r)); process.exit(0); } if (!r.base64) { console.log(JSON.stringify(process.env.FULL ? r : r.reply ? { reply: r.reply, affinity: r.affinity } : (r.lines || r), null, 1)); process.exit(0); }
fs.writeFileSync(out, Buffer.from(r.base64.split(',')[1], 'base64'));
console.log('PROMPT:', r.prompt); if (r.shot) console.log('SHOT:', JSON.stringify(r.shot));
const nai = JSON.parse(fs.readFileSync(path.join(OUTDIR, 'last-nai.json')));
console.log('UC:', nai.parameters.negative_prompt);
console.log('CHAR UC:', JSON.stringify(nai.parameters.characterPrompts.map(c => c.uc)));
console.log('saved', out);

// Node 單元測試：用假的 GAS 物件載入 Api.js，只測純邏輯與請求內容。不會呼叫任何真的 API。
// 本檔在 tests/，不在 .claspignore 白名單內，不會被推上 GAS。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

function load(stubs) {
  const ctx = Object.assign({ console: console }, stubs || {});
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Api.js'), 'utf8'), ctx, { filename: 'Api.js' });
  return ctx;
}

let pass = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('ok  ' + name); }
  catch (e) { console.error('FAIL ' + name + '\n  ' + (e && e.stack || e)); process.exitCode = 1; }
}

const props = (m) => ({ getScriptProperties: () => ({ getProperty: (k) => m[k] || null }) });
const util = { sleep() {}, base64Encode: () => 'QUJD', unzip: () => [{ getBytes: () => [1, 2, 3] }] };
const lockSvc = { getUserLock: () => ({ tryLock: () => true, releaseLock() {} }) };
const resp = (code, body) => ({
  getResponseCode: () => code,
  getContentText: () => body,
  getBlob: () => ({ setContentType() { return this; } })
});

test('parseJsonLoose_ 去除 ```json 圍欄', () => {
  const c = load();
  assert.strictEqual(c.parseJsonLoose_('```json\n{"a":1}\n```').a, 1);
});
test('parseJsonLoose_ 後面多吐文字或第二個物件', () => {
  const c = load();
  assert.strictEqual(c.parseJsonLoose_('好的：{"a":"x}"} 另外 {"b":2}').a, 'x}');
});
test('parseJsonLoose_ 截斷時丟錯', () => {
  const c = load();
  assert.throws(() => c.parseJsonLoose_('{"a":"未完'));
});

test('clampNaiSize_ 預設 832x1216', () => {
  const c = load();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.clampNaiSize_())), { width: 832, height: 1216 });
});
test('clampNaiSize_ 超過免費像素量會縮小、64 倍數', () => {
  const c = load();
  for (const [w, h] of [[1536, 2048], [2048, 2048], [1216, 1216], [1000, 1100]]) {
    const s = c.clampNaiSize_(w, h);
    assert.ok(s.width * s.height <= 1024 * 1024, w + 'x' + h);
    assert.strictEqual(s.width % 64, 0);
    assert.strictEqual(s.height % 64, 0);
  }
  const ok = c.clampNaiSize_(1216, 832);
  assert.strictEqual(ok.width, 1216); assert.strictEqual(ok.height, 832);
});
test('buildNaiPayload_ 強制免費範圍：1 張、steps≤28、無底圖', () => {
  const c = load();
  const p = c.buildNaiPayload_({ prompt: 'cat', steps: 50, width: 2048, height: 2048, n_samples: 4, image: 'xxx' });
  assert.strictEqual(p.model, 'nai-diffusion-5-full');
  assert.strictEqual(p.action, 'generate');
  assert.strictEqual(p.parameters.n_samples, 1);
  assert.strictEqual(p.parameters.steps, 28);
  assert.ok(p.parameters.width * p.parameters.height <= 1024 * 1024);
  assert.strictEqual(p.parameters.image, undefined);
});

test('缺金鑰時給明確錯誤', () => {
  const c = load({ PropertiesService: props({}) });
  assert.throws(() => c.getOpenRouterKey_(), /OAPIKEY/);
  assert.throws(() => c.getNovelAIKey_(), /NAI_API_KEY/);
});

test('callOpenRouterJson_ 第一次壞掉會重試一次', () => {
  const sent = [];
  const replies = [resp(200, JSON.stringify({ choices: [{ message: { content: '{"a":' } }] })),
                   resp(200, JSON.stringify({ choices: [{ message: { content: '```json\n{"a":2}\n```' } }] }))];
  const c = load({
    PropertiesService: props({ OAPIKEY: 'k' }), Utilities: util,
    UrlFetchApp: { fetch: (url, o) => { sent.push({ url, o }); return replies.shift(); } }
  });
  assert.strictEqual(c.callOpenRouterJson_('sys', 'hi').a, 2);
  assert.strictEqual(sent.length, 2);
  const body = JSON.parse(sent[0].o.payload);
  assert.strictEqual(body.model, 'google/gemini-3.1-flash-lite');
  assert.strictEqual(sent[0].o.headers.Authorization, 'Bearer k');
  assert.strictEqual(sent[0].o.muteHttpExceptions, true);
});

test('generateNaiImage_ 解 zip 轉 base64，並放開鎖', () => {
  let released = 0;
  const c = load({
    PropertiesService: props({ NAI_API_KEY: 'n' }), Utilities: util,
    LockService: { getUserLock: () => ({ tryLock: () => true, releaseLock() { released++; } }) },
    UrlFetchApp: { fetch: () => resp(200, '') }
  });
  const r = c.generateNaiImage_({ prompt: 'cat' });
  assert.strictEqual(r.base64, 'data:image/png;base64,QUJD');
  assert.strictEqual(released, 1);
});
test('generateNaiImage_ 400 不重試、直接丟錯', () => {
  let calls = 0;
  const c = load({
    PropertiesService: props({ NAI_API_KEY: 'n' }), Utilities: util, LockService: lockSvc,
    UrlFetchApp: { fetch: () => { calls++; return resp(400, 'bad'); } }
  });
  assert.throws(() => c.generateNaiImage_({ prompt: 'cat' }), /400/);
  assert.strictEqual(calls, 1);
});

console.log(pass + ' passed');

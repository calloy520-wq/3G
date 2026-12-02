// 把 dorm/dist 全部寫進 Cloudflare KV（dorm-static），給 Worker 讀。
// 用法：sh dorm/tools/build.sh && node dorm/tools/upload-static.cjs
// 需要：CLOUDFLARE_API_TOKEN（雲端環境由代理注入，給假值即可）、CLOUDFLARE_ACCOUNT_ID
// 雲端環境要加：NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt
const fs = require('fs');
const path = require('path');
const NS = '8249c0a1622f49aeb30ccf4395149e76';
const acct = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!acct) { console.error('缺 CLOUDFLARE_ACCOUNT_ID'); process.exit(1); }
const dist = path.join(__dirname, '..', 'dist');
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(p); } })(dist);
const items = files.map((p) => ({ key: path.relative(dist, p).split(path.sep).join('/'), value: fs.readFileSync(p).toString('base64'), base64: true }));
(async () => {
  for (let i = 0; i < items.length; i += 50) {
    const r = await fetch('https:' + '//api.cloudflare.com/client/v4/accounts/' + acct + '/storage/kv/namespaces/' + NS + '/bulk', {
      method: 'PUT', headers: { 'Authorization': 'Bearer ' + (process.env.CLOUDFLARE_API_TOKEN || 'x'), 'Content-Type': 'application/json' }, body: JSON.stringify(items.slice(i, i + 50))
    });
    const t = await r.text();
    if (!r.ok) { console.error('上傳失敗', r.status, t.slice(0, 300)); process.exit(1); }
  }
  console.log('已上傳 ' + items.length + ' 個檔案到 KV');
})();

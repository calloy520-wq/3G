// 開發用：照角色資料畫立繪／背景（經本機 dev 伺服器 → RunPod），一次一張、不平行。
// 用法：node dorm/tools/gen-sprites.js <清單.json> [只畫這個 key]
// 清單格式：[{ "key": "baizhi/home_smile", "prompt": "...", "seed": 123, "width": 832, "height": 1216 }]
// 畫好存成 dorm/assets/raw/<key>.png（原圖，去背另跑 cutout.py）
import fs from 'node:fs';
import path from 'node:path';

const base = process.env.DORM_DEV || 'http://localhost:8787';
const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const only = process.argv[3];
const outDir = path.resolve('dorm/assets/raw');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const job of list) {
  if (only && job.key !== only) continue;
  const out = path.join(outDir, job.key + '.png');
  if (fs.existsSync(out) && !only) { console.log('略過（已有）', job.key); continue; }
  const t0 = Date.now();
  const start = await (await fetch(base + '/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(job) })).json();
  if (!start.id) { console.error('失敗', job.key, start); process.exit(1); }
  let st;
  for (;;) {
    await sleep(3000);
    st = await (await fetch(base + '/api/image/status?id=' + start.id)).json();
    if (st.status === 'COMPLETED' || st.status === 'FAILED' || st.status === 'CANCELLED' || st.status === 'TIMED_OUT' || st.error) break;
    if (Date.now() - t0 > 300000) { console.error('逾時', job.key); process.exit(1); }
  }
  if (!st.image) { console.error('沒有圖', job.key, st); process.exit(1); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let buf;
  if (st.image.startsWith('data:')) buf = Buffer.from(st.image.split(',')[1], 'base64');
  else buf = Buffer.from(await (await fetch(st.image)).arrayBuffer());
  fs.writeFileSync(out, buf);
  fs.writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify({ ...job, seed: start.seed }, null, 1));
  console.log('完成', job.key, Math.round((Date.now() - t0) / 1000) + ' 秒');
}

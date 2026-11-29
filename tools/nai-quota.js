// 開發用（不推 GAS）：生圖前檢查 NovelAI 剩餘使用量，不夠就拒絕送出（2026-11-29 扣點事故後加）。
// 讀 image.novelai.net/user/data 的 subscription.usage：percent（每天回補的免費額度）、purchasedPercent（額外用量）。
// 1% 約 17.3 張（使用者截圖：98% ≈ 1695 張）。剩餘估計低於 NAI_MIN_IMAGES（預設 200 張）或 Anlas 有變動就停。
// 用法：const q = require('./nai-quota'); q.guard('before'); …生圖… q.guard('after');
//      或命令列：node tools/nai-quota.js  （只印目前剩多少）
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const PER_PERCENT = 1695 / 98;
const MIN_IMAGES = Number(process.env.NAI_MIN_IMAGES || 200);
const STATE = path.join(os.tmpdir(), 'nai-quota-anlas.json');

function read() {
  const out = execFileSync('curl', ['-sS', 'https:' + '/' + '/image.novelai.net/user/data', '-H', 'Authorization: Bearer dummy']).toString();
  const s = JSON.parse(out).subscription || {};
  const u = s.usage || {}, t = s.trainingStepsLeft || {};
  const pct = (Number(u.percent) || 0) + (Number(u.purchasedPercent) || 0);
  return { free: Number(u.percent) || 0, extra: Number(u.purchasedPercent) || 0, negative: !!u.isNegative,
    images: Math.floor(pct * PER_PERCENT), anlas: (Number(t.fixedTrainingStepsLeft) || 0) + (Number(t.purchasedTrainingSteps) || 0) };
}

function guard(when) {
  let q;
  try { q = read(); } catch (e) { console.error('讀不到 NovelAI 剩餘使用量，為了安全不送出：' + e.message); process.exit(3); }
  const line = '剩餘使用量：免費 ' + q.free + '%＋額外 ' + q.extra + '%（約 ' + q.images + ' 張）、Anlas ' + q.anlas;
  console.log('[' + when + '] ' + line);
  let prev = null; try { prev = JSON.parse(fs.readFileSync(STATE, 'utf8')).anlas; } catch (e) {}
  fs.writeFileSync(STATE, JSON.stringify({ anlas: q.anlas, t: Date.now() }));
  if (prev !== null && q.anlas < prev) { console.error('⚠️ Anlas 從 ' + prev + ' 變成 ' + q.anlas + '，有被扣點！立刻停工、回報大總管。'); process.exit(4); }
  if (when === 'before' && (q.negative || q.images < MIN_IMAGES)) { console.error('⚠️ 剩餘約 ' + q.images + ' 張，低於門檻 ' + MIN_IMAGES + ' 張，拒絕送出。全部停工、回報大總管。'); process.exit(5); }
  return q;
}

module.exports = { read, guard };
if (require.main === module) { const q = read(); console.log('免費 ' + q.free + '%＋額外 ' + q.extra + '%（約 ' + q.images + ' 張）、Anlas ' + q.anlas); }

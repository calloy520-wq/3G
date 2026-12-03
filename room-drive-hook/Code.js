// 三樓收圖：RunPod 畫完 → 三樓 Worker 轉過來 → 存進「三國小農場_生圖/自動存檔/日期」
// 跟小農本體無關，是獨立的 GAS 專案（由 .github/workflows/room-drive-hook.yml 部署）。
// 只收帶對 token 的請求；這裡只放 token 的 SHA-256，真的 token 在三樓 Worker 的加密變數 DRIVE_HOOK_TOKEN。
var TOKEN_SHA256 = '1682e4dbeee1ed1d36b91644c99a5ccf6d5b38370efc23675860ecfc047cab47';
var ROOT_FOLDER_ID = '1aOptt7FoxGFtG5v-VHL4-u0GkVABesl7'; // 三國小農場_生圖
var SUB_NAME = '自動存檔';
var TZ = 'Asia/Taipei';

// 她第一次打開網址時跑這個：會跳 Google 允許畫面，允許後顯示資料夾名字
function doGet() {
  var name = DriveApp.getFolderById(ROOT_FOLDER_ID).getName();
  return ContentService.createTextOutput('三樓收圖已經可以用了：圖會存進「' + name + '/' + SUB_NAME + '」。這頁可以關掉囉。');
}

function doPost(e) {
  try {
    var p = (e && e.parameter) || {};
    if (sha256_(p.t || '') !== TOKEN_SHA256) return out_({ ok: false, error: 'token' });
    var job = JSON.parse(e.postData.contents);
    return out_(saveJob_(job, String(p.src || '')));
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

function saveJob_(job, src) {
  var id = String(job.id || 'noid').replace(/[^\w-]/g, '');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var now = new Date();
    var day = folder_(folder_(DriveApp.getFolderById(ROOT_FOLDER_ID), SUB_NAME), Utilities.formatDate(now, TZ, 'yyyy-MM-dd'));
    if (day.searchFiles('title contains "' + id + '"').hasNext()) return { ok: true, dup: true, id: id };
    var stamp = Utilities.formatDate(now, TZ, 'HHmmss') + (src ? '_' + src.replace(/[^\w-]/g, '') : '') + '_' + id;
    var imgs = (job.output && job.output.images) || [];
    var saved = 0;
    for (var i = 0; i < imgs.length; i++) {
      var it = imgs[i];
      var s = typeof it === 'string' ? it : it && (it.data || it.image || it.base64);
      if (!s || /^https?:/.test(s)) continue;
      s = String(s).replace(/^data:[^,]+,/, '');
      var ext = /^\/9j/.test(s) ? 'jpg' : /^UklG/.test(s) ? 'webp' : 'png';
      var blob = Utilities.newBlob(Utilities.base64Decode(s), 'image/' + (ext === 'jpg' ? 'jpeg' : ext), stamp + (imgs.length > 1 ? '_' + (i + 1) : '') + '.' + ext);
      day.createFile(blob);
      saved++;
    }
    if (job.status !== 'COMPLETED' || !saved) {
      var err = job.error ? (typeof job.error === 'string' ? job.error : JSON.stringify(job.error)) : '';
      day.createFile(stamp + '_失敗.txt', '狀態：' + job.status + '\n工作編號：' + id + '\n原因：' + (err || '沒有回傳圖片') + '\n時間：' + Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm:ss'), MimeType.PLAIN_TEXT);
    }
    return { ok: true, id: id, saved: saved };
  } finally {
    lock.releaseLock();
  }
}

function folder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function sha256_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

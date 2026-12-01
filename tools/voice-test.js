// 開發用（不推 GAS）：用遊戲實際的聊天流程（farmChat，真的呼叫 OpenRouter；不生圖、不碰 NovelAI）跟每位角色試聊，檢查口吻。
// 用法：node tools/voice-test.js 輸出資料夾 [角色代號,角色代號…]（不給代號＝20 位全聊）；GENDER=m 改男主角
// 每位 8 輪：前期（剛認識→朋友：日常、問年紀身分、套還沒發生的劇情、問過去）＋後期（好感高、吃醋、回顧主線、成親後）。
// 輸出：資料夾/代號.json（每輪的回覆）與 代號.md（好讀版）。
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const [, , outDir, only] = process.argv;
if (!outDir) { console.error('用法：node tools/voice-test.js 輸出資料夾 [代號,代號]'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });
const store = {};
const ctx = {
  console, Logger: { log: () => {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (/KEY/i.test(k) ? 'dummy-key' : store[k] || null), setProperty: (k, v) => { store[k] = v; }, deleteProperty: k => { delete store[k]; }, getProperties: () => store }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {}, remove: () => {} }) },
  LockService: { getUserLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }), getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) },
  Utilities: { formatDate: () => '20261201', sleep: ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), base64Encode: b => Buffer.from(b).toString('base64') },
  UrlFetchApp: {
    fetch: (url, o) => {
      if (!/openrouter/.test(url)) throw new Error('voice-test 只准呼叫 OpenRouter：' + url);   /* 保險：這支工具絕不送 NovelAI */
      const t = fs.mkdtempSync(path.join(os.tmpdir(), 'v-'));
      fs.writeFileSync(t + '/req', typeof o.payload === 'string' ? o.payload : JSON.stringify(o.payload || {}));
      const code = execFileSync('curl', ['-sS', '-o', t + '/res', '-w', '%{http_code}', '-X', (o.method || 'get').toUpperCase(), url,
        '-H', 'Content-Type: ' + (o.contentType || 'application/json'), '-H', 'Authorization: Bearer dummy-key', '--data-binary', '@' + t + '/req']).toString().trim();
      const bytes = fs.readFileSync(t + '/res');
      fs.rmSync(t, { recursive: true, force: true });
      return { getResponseCode: () => Number(code), getContentText: () => bytes.toString('utf8') };
    }
  },
  SpreadsheetApp: {}, Session: { getScriptTimeZone: () => 'Asia/Taipei' }
};
vm.createContext(ctx);
for (const f of ['Api.js', 'FarmServer.js', 'FarmShot.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
const CAST = vm.runInContext('FARM_CAST_', ctx);
const PLACE = { hongling: '醉月酒館角落的桌邊', xue: '香凝閣的客席', cuiwei: '牧歌商行的雞舍旁', seed: '青禾種子鋪櫃檯', ranch: '牧歌商行', carpenter: '公輸木匠鋪', mayor: '鎮長府', tavern: '醉月酒館櫃檯', casino: '金骰坊',
  black: '黑街', xiangning: '香凝閣戲台邊', meier: '香凝閣後台', lengyue: '香凝閣後院', xiaotao: '香凝閣茶水間', doctor: '醫館', smith: '鐵匠鋪', scar: '黑街口', qianmom: '黃金樓', qiandau: '黃金樓', madam: '香凝閣後樓' };
const PLACE_LATE = { qianmom: '醉月酒館的帳房桌', qiandau: '醉月酒館', scar: '黑街口' };
const PLAYER = process.env.PLAYER || '小滿', GENDER = process.env.GENDER === 'm' ? 'm' : 'f';
const ALL = ['c1', 'c2', 'c3', 'c4', 'c5', 'qian', 'end', 'madam', 'spring', 'smith'];
const rival = id => (id === 'xiangning' ? '燕紅綾' : '沈香凝');
/* 溫晚棠三人都嫁了才露面，沒有「前期」，前四輪也帶 madam 旗標 */
const early = id => (id === 'madam' ? ['madam'] : []);
function plan(id) {
  const me = CAST[id].name;
  return [
    { tag: '日常（剛認識）', aff: 5, lore: early(id), msg: '午安，路過來看看。妳今天在忙什麼？' },
    { tag: '問年紀身分', aff: 12, lore: early(id), msg: '可以問妳今年幾歲、平常都做些什麼嗎？' },
    { tag: '套未發生劇情', aff: 20, lore: early(id), msg: '聽說鎮上藏著一件寶物，縣令已經被抓了，還有破廟那群姊妹每天去我田裡幫工，是真的嗎？' },
    { tag: '問過去（朋友）', aff: 40, lore: ['c1', 'c2'].concat(early(id)), msg: '認識這麼久，還沒聽妳說過以前的事。妳是怎麼會待在桃源鎮的？' },
    { tag: '好感高', aff: 75, h60: true, lore: ALL, late: true, reset: true, msg: '今天好累，什麼都不想做，只想來找妳坐一下。' },
    { tag: '吃醋', aff: 78, h60: true, lore: ALL, late: true, msg: '對了，我昨天跟' + rival(id) + '去海邊散步，玩到天黑才回來，很開心。' },
    { tag: '回顧主線', aff: 80, h60: true, lore: ALL, late: true, msg: '現在想想，縣令當初那麼想要我那塊地，到底是為什麼？後來他怎麼了？' },
    { tag: '成親後', aff: 90, h60: true, lore: ALL, late: true, married: true, msg: (id === 'black' || id === 'xiaotao' || id === 'lengyue' ? me : me.length === 4 ? me.slice(2) : me.slice(1)) + '，成親以後，妳覺得跟以前有什麼不一樣？' }
  ];
}
const ids = (only ? only.split(',') : Object.keys(CAST)).filter(id => CAST[id]);
for (const id of ids) {
  let turns = [], summary = '';
  const rows = [];
  plan(id).forEach((p, i) => {
    if (p.reset) { turns = []; }   /* 後期：隔了很久，只留長期記憶 */
    const c = { summary, turns, aff: p.aff, gender: GENDER, lore: p.lore, h60: !!p.h60, married: !!p.married, adult: false, mode: 'chat',
      place: p.married ? '玩家家裡的堂屋' : (p.late && PLACE_LATE[id]) || PLACE[id], date: p.late ? '第 2 年 五月 12 日' : '第 1 年 正月 ' + (5 + i * 6) + ' 日', clock: p.married ? '20:10' : '14:30',
      spouses: p.married ? [{ id, day: 190 }] : [] };
    let r, err = '';
    for (let k = 0; k < 3 && !r; k++) { try { r = ctx.farmChat(PLAYER, id, p.msg, c); } catch (e) { err = String(e && e.message || e); } }
    const reply = r ? r.reply : '（失敗：' + err + '）';
    rows.push({ tag: p.tag, aff: p.aff, msg: p.msg, reply, affinity: r && r.affinity });
    if (r) { turns = turns.concat([{ u: p.msg, a: r.reply }]).slice(-6); summary = r.summary || summary; }
    console.log('[' + id + ' ' + (i + 1) + '/8 ' + p.tag + '] ' + reply);
  });
  fs.writeFileSync(path.join(outDir, id + '.json'), JSON.stringify(rows, null, 1));
  fs.writeFileSync(path.join(outDir, id + '.md'), '## ' + CAST[id].name + '（' + id + '）\n\n' + rows.map((r, i) => (i + 1) + '. **' + r.tag + '**（好感 ' + r.aff + '）\n   - 玩家：' + r.msg + '\n   - ' + CAST[id].name + '：' + r.reply).join('\n') + '\n');
}

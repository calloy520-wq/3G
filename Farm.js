// ==================== 三國小農場：伺服器端（存檔、多人同步） ====================
// 前端 Farm.html 透過 google.script.run 呼叫：farmLoad、farmSave、farmPresence
//
// 存檔：試算表「三國小農場 玩家存檔」的 Farm_Save 分頁，一個玩家一列。
//   程式部署更新不會動到試算表，所以玩家進度永遠保留。
//   第一次呼叫時自動在部署者的雲端硬碟建立試算表，ID 記在指令碼屬性 FARM_SHEET_ID。
// 同步：CacheService（共用、快速、自動過期），只放位置，不放存檔。

const FARM_SHEET_PROP_ = 'FARM_SHEET_ID';
const FARM_SHEET_NAME_ = 'Farm_Save';
const FARM_HEADERS_ = ['玩家名稱', '存檔版本', '存檔次數', '最後存檔', '建立時間', '存檔1', '存檔2', '存檔3', '存檔4'];
const FARM_CHUNK_ = 45000;          // 單一儲存格上限約 5 萬字，留餘裕
const FARM_CHUNKS_ = 4;
const FARM_PRES_TTL_ = 20;          // 位置資料保留秒數
const FARM_PRES_STALE_MS_ = 8000;   // 超過這麼久沒回報就當作離開

function farmSheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(FARM_SHEET_PROP_);
  let ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('三國小農場 玩家存檔');
    props.setProperty(FARM_SHEET_PROP_, ss.getId());
  }
  let sh = ss.getSheetByName(FARM_SHEET_NAME_);
  if (!sh) {
    sh = ss.insertSheet(FARM_SHEET_NAME_);
    sh.getRange(1, 1, 1, FARM_HEADERS_.length).setValues([FARM_HEADERS_]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function farmCleanName_(name) {
  const s = String(name || '').replace(/[\u0000-\u001f<>"'`\\]/g, '').trim().slice(0, 12);
  if (!s) throw new Error('請輸入名字');
  return s;
}

// 前面加單引號：讓試算表一律當文字存（否則像 "123" 會被轉成數字、"=..." 會被當公式），讀回來時單引號會自動消失
function farmText_(s) { return s ? "'" + s : ''; }

function farmFindRow_(sh, name) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const names = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < names.length; i++) if (String(names[i][0]) === name) return i + 2;
  return 0;
}

function farmReadRow_(sh, row) {
  const v = sh.getRange(row, 1, 1, FARM_HEADERS_.length).getValues()[0];
  return { name: String(v[0]), ver: Number(v[1]) || 0, rev: Number(v[2]) || 0, json: v.slice(5).map(function (c) { return String(c || ''); }).join('') };
}

function farmLoad(name) {
  const nm = farmCleanName_(name);
  const sh = farmSheet_();
  const row = farmFindRow_(sh, nm);
  if (!row) return { exists: false, name: nm, rev: 0 };
  const r = farmReadRow_(sh, row);
  return { exists: true, name: nm, rev: r.rev, save: r.json };
}

// baseRev：前端上次讀到／存成功時的存檔次數。不一致代表別的裝置存過，回傳最新存檔讓前端處理，避免互相覆蓋
function farmSave(name, json, baseRev) {
  const nm = farmCleanName_(name);
  const s = String(json || '');
  if (!s) throw new Error('存檔是空的');
  if (s.length > FARM_CHUNK_ * FARM_CHUNKS_) throw new Error('存檔太大');
  let ver;
  try { ver = Number(JSON.parse(s).v) || 0; } catch (e) { throw new Error('存檔格式錯誤'); }
  const base = Number(baseRev) || 0;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('伺服器忙碌，稍後自動重試');
  try {
    const sh = farmSheet_();
    const row = farmFindRow_(sh, nm);
    const now = new Date();
    const chunks = [];
    for (let i = 0; i < FARM_CHUNKS_; i++) chunks.push(farmText_(s.slice(i * FARM_CHUNK_, (i + 1) * FARM_CHUNK_)));
    if (!row) {
      if (base > 0) return { ok: false, conflict: true, rev: 0 };
      sh.appendRow([farmText_(nm), ver, 1, now, now].concat(chunks));
      return { ok: true, rev: 1 };
    }
    const cur = farmReadRow_(sh, row);
    if (base !== cur.rev) return { ok: false, conflict: true, rev: cur.rev, save: cur.json };
    sh.getRange(row, 2, 1, 3).setValues([[ver, cur.rev + 1, now]]);
    sh.getRange(row, 6, 1, FARM_CHUNKS_).setValues([chunks]);
    return { ok: true, rev: cur.rev + 1 };
  } finally {
    lock.releaseLock();
  }
}

// 回報自己的位置，同時拿回同一地點其他玩家的位置（前端約每秒呼叫一次）
function farmPresence(name, place, x, y, dir, act, emote) {
  const nm = farmCleanName_(name);
  const loc = String(place || '').replace(/[\u0000-\u001f\s<>"'`\\]/g, '').slice(0, 40) || 'village';
  const cache = CacheService.getScriptCache();
  const now = Date.now();
  const me = {
    n: nm,
    x: Math.round((Number(x) || 0) * 10) / 10,
    y: Math.round((Number(y) || 0) * 10) / 10,
    d: ['up', 'down', 'left', 'right'].indexOf(dir) >= 0 ? dir : 'down',
    a: act ? 1 : 0,
    e: FARM_EMOTES_.indexOf(emote) >= 0 ? emote : '',
    t: now
  };
  cache.put('pr:' + loc + ':' + nm, JSON.stringify(me), FARM_PRES_TTL_);
  const help = loc === 'farm:' + nm && !!cache.get('hp:' + nm);   /* 主人在自己農場：順便告訴他有沒有人幫忙 */

  let list = [];
  try { list = JSON.parse(cache.get('pl:' + loc) || '[]'); } catch (e) { list = []; }
  if (list.indexOf(nm) < 0) {
    list.push(nm);
    list = list.slice(-30);
    cache.put('pl:' + loc, JSON.stringify(list), 900);
  }
  const got = cache.getAll(list.map(function (n) { return 'pr:' + loc + ':' + n; }));
  const others = [];
  Object.keys(got).forEach(function (k) {
    try {
      const o = JSON.parse(got[k]);
      if (o.n !== nm && now - o.t < FARM_PRES_STALE_MS_) others.push(o);
    } catch (e) { /* 壞掉的資料略過 */ }
  });
  return { others: others, t: now, help: help, mail: !!cache.get('ml:' + nm) };
}

// ---------- 幫忙：訪客的動作先記成「待處理」，主人在線上時馬上套用、不在時下次登入套用（不直接改主人存檔，避免互相覆蓋） ----------
const FARM_HELP_ACTS_ = ['water', 'weed'];
const FARM_HELP_MAX_ = 200;

function farmHelp(from, owner, act, x, y) {
  const f = farmCleanName_(from), o = farmCleanName_(owner);
  if (f === o) throw new Error('不能幫自己');
  if (FARM_HELP_ACTS_.indexOf(act) < 0) throw new Error('不支援的幫忙');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('伺服器忙碌，稍後再試');
  try {
    const props = PropertiesService.getScriptProperties();
    let list = [];
    try { list = JSON.parse(props.getProperty('help:' + o) || '[]'); } catch (e) { list = []; }
    list.push({ f: f, a: act, x: Math.floor(Number(x)) || 0, y: Math.floor(Number(y)) || 0, t: Date.now() });
    props.setProperty('help:' + o, JSON.stringify(list.slice(-FARM_HELP_MAX_)));
    CacheService.getScriptCache().put('hp:' + o, '1', 21600);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// 主人取走所有待處理的幫忙（取走後就清空）
function farmTakeHelp(owner) {
  const o = farmCleanName_(owner);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return [];
  try {
    const props = PropertiesService.getScriptProperties();
    let list = [];
    try { list = JSON.parse(props.getProperty('help:' + o) || '[]'); } catch (e) { list = []; }
    if (list.length) props.deleteProperty('help:' + o);
    CacheService.getScriptCache().remove('hp:' + o);
    return list;
  } finally {
    lock.releaseLock();
  }
}

// ---------- 信件：送禮、交易（寄到收件人的信箱，由收件人那邊套用到自己的存檔） ----------
const FARM_EMOTES_ = ['wave', 'heart', 'bow', 'smile', 'party'];
const FARM_ITEM_RE_ = /^((bag|seeds)\.[a-z_]{2,20}|mat\.(wood|stone|grass)|money)$/;
const FARM_MAIL_MAX_ = 100;

function farmCleanItems_(items) {
  const out = {};
  let n = 0;
  Object.keys(items || {}).forEach(function (k) {
    const q = Math.floor(Number(items[k]));
    if (FARM_ITEM_RE_.test(k) && q > 0) { out[k] = Math.min(q, 99999); n++; }
  });
  if (!n) throw new Error('沒有選東西');
  return out;
}

function farmPushMail_(to, mail) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('伺服器忙碌，稍後再試');
  try {
    const props = PropertiesService.getScriptProperties();
    let list = [];
    try { list = JSON.parse(props.getProperty('mail:' + to) || '[]'); } catch (e) { list = []; }
    mail.t = Date.now();
    list.push(mail);
    props.setProperty('mail:' + to, JSON.stringify(list.slice(-FARM_MAIL_MAX_)));
    CacheService.getScriptCache().put('ml:' + to, '1', 21600);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function farmSendGift(from, to, items) {
  const f = farmCleanName_(from), t = farmCleanName_(to);
  if (f === t) throw new Error('不能送給自己');
  return farmPushMail_(t, { type: 'gift', from: f, items: farmCleanItems_(items) });
}

// 提出交易：提議的人送出前已經先扣掉 give（暫時保管），對方接受就換到 want，拒絕就退回 give
function farmOffer(from, to, give, want) {
  const f = farmCleanName_(from), t = farmCleanName_(to);
  if (f === t) throw new Error('不能跟自己交易');
  const id = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  return farmPushMail_(t, { type: 'offer', id: id, from: f, give: farmCleanItems_(give), want: farmCleanItems_(want) });
}

function farmAnswerOffer(name, offer, accept) {
  const n = farmCleanName_(name), proposer = farmCleanName_(offer && offer.from);
  if (accept) return farmPushMail_(proposer, { type: 'traded', from: n, items: farmCleanItems_(offer.want), id: offer.id });
  return farmPushMail_(proposer, { type: 'returned', from: n, items: farmCleanItems_(offer.give), id: offer.id });
}

function farmTakeMail(name) {
  const n = farmCleanName_(name);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return [];
  try {
    const props = PropertiesService.getScriptProperties();
    let list = [];
    try { list = JSON.parse(props.getProperty('mail:' + n) || '[]'); } catch (e) { list = []; }
    if (list.length) props.deleteProperty('mail:' + n);
    CacheService.getScriptCache().remove('ml:' + n);
    return list;
  } finally {
    lock.releaseLock();
  }
}

// ---------- 武將對話（OpenRouter）：人設放在伺服器端；記憶＝長期摘要＋最近 2 回合完整對話，由前端存在玩家存檔 ----------
const FARM_GENERALS_ = {
  hongling: {
    name: '燕紅綾',
    persona: '赤髮的槍將，二十多歲的成年女性。曾率千騎征戰，部隊在戰亂中失散，流落桃源鎮的醉月酒館。爽朗豪邁、重義氣、好酒、嘴硬心軟、其實怕黑；說話直接，偶爾自稱「本將」。',
    moods: ['smile', 'angry', 'shy', 'cry', 'surprised', 'laugh']
  },
  xue: {
    name: '司徒雪',
    persona: '白衣軍師，二十多歲的成年女性。出身書香世家，為避戰禍隱居桃源鎮，常在香凝閣聽曲。冷靜聰慧、說話文雅、愛用典故，表面冷淡其實很在意別人；不擅長體力活，怕熱。',
    moods: ['smile', 'shy', 'laugh']
  },
  cuiwei: {
    name: '林翠微',
    persona: '獵戶出身的弓手，二十出頭的成年女性。箭術百步穿楊，熟悉山林與動物，在牧歌商行幫忙照顧牲畜。開朗活潑、愛笑、有點冒失，說話輕快，食量很大。',
    moods: ['smile', 'shy', 'angry']
  }
};
const FARM_CHAT_DAILY_MAX_ = 80;

function farmChat(name, genId, message, ctx) {
  const nm = farmCleanName_(name);
  const g = FARM_GENERALS_[genId];
  if (!g) throw new Error('沒有這個人');
  const msg = String(message || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
  if (!msg) throw new Error('說點什麼吧');
  const c = ctx || {};
  const cache = CacheService.getScriptCache();
  const key = 'chat:' + nm + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMdd');
  const used = Number(cache.get(key) || 0);
  if (used >= FARM_CHAT_DAILY_MAX_) throw new Error('今天聊太多了，明天再來吧');
  cache.put(key, String(used + 1), 86400);

  const summary = String(c.summary || '').slice(0, 400);
  const turns = (Array.isArray(c.turns) ? c.turns : []).slice(-2).map(function (t) { return { u: String(t && t.u || '').slice(0, 200), a: String(t && t.a || '').slice(0, 240) }; });
  const aff = Math.max(0, Math.min(100, Number(c.aff) || 0));
  const status = c.married ? '已經和玩家成婚' : c.joined ? '已加入玩家的農場當同伴' : '還沒加入，在鎮上';
  const system = [
    '你在扮演三國風格田園遊戲裡的角色「' + g.name + '」。' + g.persona,
    '所有登場人物都是成年人。用繁體中文、照角色口吻回覆，1～3 句，不超過 90 字。',
    '好感度越高越親近；可以有曖昧、戀愛的情感，但不寫露骨的性內容。不要跳出角色，不要說自己是 AI。',
    '只輸出 JSON：{"reply":"角色的回覆","mood":"' + g.moods.join('|') + ' 選一個","affinity":-3 到 5 的整數（玩家這句話讓角色多開心）,"summary":"整合後的長期記憶，200 字內：玩家說過的重要事、約定、喜好、兩人關係進展"}'
  ].join('\n');
  const user = [
    '現在：' + String(c.date || '').slice(0, 30) + '。好感度 ' + aff + '/100，關係：' + status + '。玩家名字：' + nm + '。',
    '長期記憶：' + (summary || '（還沒有）'),
    '最近對話：' + (turns.length ? turns.map(function (t) { return '玩家：' + t.u + '／' + g.name + '：' + t.a; }).join('；') : '（沒有）'),
    '玩家剛說：' + msg
  ].join('\n');

  const out = callOpenRouterJson_(system, user, { temperature: 0.9, maxTokens: 500 });
  const reply = String(out && out.reply || '').trim().slice(0, 200) || '……';
  const mood = g.moods.indexOf(out && out.mood) >= 0 ? out.mood : 'smile';
  let delta = Math.round(Number(out && out.affinity));
  if (!isFinite(delta)) delta = 1;
  delta = Math.max(-3, Math.min(5, delta));
  const newSummary = String(out && out.summary || summary).trim().slice(0, 400);
  return { reply: reply, mood: mood, affinity: delta, summary: newSummary };
}

// 拜訪名冊：所有玩家的名字與最後存檔時間（新的在前）
function farmList() {
  const sh = farmSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const rows = sh.getRange(2, 1, last - 1, 4).getValues();
  return rows
    .filter(function (r) { return String(r[0]); })
    .map(function (r) { return { name: String(r[0]), updated: r[3] instanceof Date ? r[3].getTime() : (Number(new Date(r[3])) || 0) }; })
    .sort(function (a, b) { return b.updated - a.updated; })
    .slice(0, 50);
}

// 在 GAS 編輯器手動執行一次：建立存檔試算表並授權，回傳試算表網址
function farmSetup() {
  const sh = farmSheet_();
  const url = sh.getParent().getUrl();
  Logger.log('存檔試算表：' + url);
  return url;
}

// ==================== 3G 小遊戲：星塵接接樂 ====================
// 前端 Index.html，透過 google.script.run 呼叫下面三個函式：
//   getLeaderboard()、submitScore(name, score)、getAiComment(score)

const LEADERBOARD_KEY_ = 'LEADERBOARD_V1';
const LEADERBOARD_SIZE_ = 10;
const MAX_SCORE_ = 1000000;

// 首頁是三國小農場；舊的接接樂用 ?game=catch 開
function doGet(e) {
  const catchGame = e && e.parameter && e.parameter.game === 'catch';
  return HtmlService.createHtmlOutputFromFile(catchGame ? 'Index' : 'Farm')
    .setTitle(catchGame ? '星塵接接樂' : '三國小農場')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
}

// ---------- 排行榜（存在指令碼屬性，只放名字、分數、日期） ----------

function readLeaderboard_() {
  const raw = PropertiesService.getScriptProperties().getProperty(LEADERBOARD_KEY_);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function cleanName_(name) {
  const s = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12);
  return s || '無名旅人';
}

function cleanScore_(score) {
  const n = Math.floor(Number(score));
  if (!isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_SCORE_);
}

// 把新成績插進榜單，回傳新榜單與名次（沒進榜回傳 0）
function insertScore_(list, entry) {
  const next = list.concat([entry])
    .sort(function (a, b) { return b.score - a.score || String(a.date).localeCompare(String(b.date)); })
    .slice(0, LEADERBOARD_SIZE_);
  const rank = next.indexOf(entry) + 1;
  return { list: next, rank: rank };
}

function getLeaderboard() {
  return readLeaderboard_();
}

function submitScore(name, score) {
  const entry = {
    name: cleanName_(name),
    score: cleanScore_(score),
    date: Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd')
  };
  if (entry.score <= 0) return { rank: 0, list: readLeaderboard_() };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('排行榜忙碌中，請再試一次。');
  try {
    const result = insertScore_(readLeaderboard_(), entry);
    if (result.rank > 0) {
      PropertiesService.getScriptProperties().setProperty(LEADERBOARD_KEY_, JSON.stringify(result.list));
    }
    return result;
  } finally {
    lock.releaseLock();
  }
}

// ---------- AI 講評（OpenRouter；失敗就用內建講評，不影響遊戲） ----------

function fallbackComment_(score) {
  const s = cleanScore_(score);
  if (s >= 3000) return { title: '銀河收藏家', comment: '你的網子大概是用黑洞做的，星星根本逃不掉。' };
  if (s >= 1500) return { title: '流星獵人', comment: '手速驚人！再閃過幾顆隕石，就能登上星圖了。' };
  if (s >= 500) return { title: '見習觀星者', comment: '已經抓到訣竅了，下一局試著連續接星衝連擊。' };
  return { title: '迷路的小行星', comment: '別灰心，宇宙很大，星星還很多。' };
}

function getAiComment(score) {
  const s = cleanScore_(score);
  const system = '你是一款太空接星星小遊戲的講評員。用繁體中文，語氣俏皮溫暖，不超過 40 字。'
    + '只輸出 JSON：{"title":"6 字內的稱號","comment":"一句講評"}';
  try {
    const out = callOpenRouterJson_(system, '玩家這局得到 ' + s + ' 分。', { temperature: 0.9, maxTokens: 200 });
    const title = String(out && out.title || '').trim().slice(0, 12);
    const comment = String(out && out.comment || '').trim().slice(0, 80);
    if (!title || !comment) return fallbackComment_(s);
    return { title: title, comment: comment };
  } catch (e) {
    return fallbackComment_(s);
  }
}

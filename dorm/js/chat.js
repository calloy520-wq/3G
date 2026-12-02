// 聊天：組角色卡＋現場小卡 → 中繼站 → 解析「結果卡」→ 套用後果。
import { CHAR, PLACE, PLACES, stageOf, EXPRESSIONS, DAILY_AFF_CAP } from './content/index.js';
import { sceneCard, dayKey, slotOf } from './world.js';
import { api } from './api.js';

const MEMO_MAX = 400;
const LOG_KEEP = 60;     // 每位角色存在手機裡的對話筆數
const CONTEXT = 16;      // 每次送給 AI 的最近對話筆數

function pickCall(c, aff) {
  let r = c.call[0];
  for (const k of Object.keys(c.call).map(Number).sort((a, b) => a - b)) if (aff >= k) r = c.call[k];
  return r;
}

export function systemPrompt(c, S, now = new Date()) {
  const st = S.chars[c.id];
  const stage = stageOf(st.aff);
  const places = PLACES.filter((p) => p.kind !== 'out').map((p) => p.id + '=' + p.label).join('、');
  const adult = S.settings.adult;
  return [
    '妳是「' + c.name + '」，在一個現代女生合租公寓的戀愛遊戲裡和玩家聊天。玩家是女生，住 302。所有角色都是成年人。',
    '【角色】' + c.persona,
    '【說話方式】' + c.voice,
    '【喜好】' + c.likes,
    '【人際】' + c.ties,
    '【秘密，不要主動說破】' + c.secret,
    '【和玩家的關係】' + stage.name + '（好感 ' + st.aff + '/100）。' + c.stage[stage.key] + ' 稱呼：' + pickCall(c, st.aff) + '。',
    st.memo ? '【妳記得的事】' + st.memo : '【妳記得的事】今天是第一次好好聊。',
    '【現場】\n' + sceneCard(c, S, now),
    adult
      ? '【尺度】可以談戀愛、調情、親密。關係越深越大膽：新室友只到開玩笑，朋友可曖昧，曖昧可以牽手擁抱親吻，戀人可以有成人親密情節。被冒犯就生氣或拒絕，好感下降。'
      : '【尺度】可以談戀愛、調情、牽手擁抱親吻，但不描寫裸露與性行為。被冒犯就生氣或拒絕，好感下降。',
    '【寫法】用繁體中文。台詞口語自然、像真人傳訊息，1～4 句；動作與表情寫在全形括號裡，例如（把茶推過去）。不要旁白長篇、不要 AI 腔、不要每句都問問題。只演妳自己，不替玩家說話或決定玩家的動作。',
    '【輸出】只輸出一個 JSON 物件，欄位：',
    '"say": 妳的回覆（字串）',
    '"expr": 表情，從 ' + Object.keys(EXPRESSIONS).join('/') + ' 選一個',
    '"aff": 這句話讓好感變化多少，整數 -5 到 3（普通閒聊 0～1，貼心或說中心事 2～3，冒犯或越界 -2～-5）',
    '"move": 如果妳答應和玩家一起去別的地方，填地點代號（' + places + '），否則 null',
    '"memo": 如果這次聊到值得長期記住的事（約定、對方的喜好、重要的第一次），用一句話寫下（20 字內），否則 ""'
  ].join('\n');
}

export function parseCard(text) {
  let o = null;
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (m) { try { o = JSON.parse(m[0]); } catch (e) { o = null; } }
  if (!o || typeof o.say !== 'string') return { say: String(text || '').trim() || '……', expr: 'smile', aff: 0, move: null, memo: '' };
  return {
    say: o.say.trim(),
    expr: EXPRESSIONS[o.expr] ? o.expr : 'smile',
    aff: Math.max(-5, Math.min(3, Math.round(Number(o.aff) || 0))),
    move: o.move && PLACE[o.move] && PLACE[o.move].kind !== 'out' ? o.move : null,
    memo: typeof o.memo === 'string' ? o.memo.trim().slice(0, 40) : ''
  };
}

// 套用結果卡：好感（每天上限）、表情、跟著走、記憶。回傳發生了什麼（給畫面做動畫）
export function applyCard(c, S, card, now = new Date()) {
  const st = S.chars[c.id];
  const today = dayKey(now);
  if (st.today.date !== today) st.today = { date: today, gained: 0 };
  const before = stageOf(st.aff);
  let gain = card.aff;
  if (gain > 0) gain = Math.max(0, Math.min(gain, DAILY_AFF_CAP - st.today.gained));
  st.today.gained += Math.max(0, gain);
  st.aff = Math.max(0, Math.min(100, st.aff + gain));
  st.expr = card.expr;
  const after = stageOf(st.aff);
  const fx = { gain, stageUp: after.min > before.min ? after : null, moved: null, capped: card.aff > 0 && gain === 0 };
  if (card.move && card.move !== S.me.at) {
    st.follow = { key: today + ':' + slotOf(now), at: card.move };
    fx.moved = card.move;
  }
  if (card.memo) {
    st.memo = (st.memo ? st.memo + '；' : '') + card.memo;
    while (st.memo.length > MEMO_MAX && st.memo.includes('；')) st.memo = st.memo.slice(st.memo.indexOf('；') + 1);
    st.memo = st.memo.slice(-MEMO_MAX);
  }
  return fx;
}

export async function send(c, S, text, now = new Date()) {
  const st = S.chars[c.id];
  st.met = true;
  st.log.push({ who: 'me', t: text, at: S.me.at, ts: now.getTime() });
  const hist = st.log.slice(-CONTEXT).map((m) => ({ role: m.who === 'me' ? 'user' : 'assistant', content: m.who === 'me' ? m.t : JSON.stringify({ say: m.t }) }));
  const messages = [{ role: 'system', content: systemPrompt(c, S, now) }].concat(hist);
  let card;
  try {
    const r = await api(S, '/api/chat', { messages });
    card = parseCard(r.text);
  } catch (e) {
    st.log.pop();
    throw e;
  }
  const fx = applyCard(c, S, card, now);
  st.log.push({ who: c.id, t: card.say, expr: card.expr, at: S.me.at, ts: Date.now() });
  if (st.log.length > LOG_KEEP) st.log = st.log.slice(-LOG_KEEP);
  return { card, fx };
}

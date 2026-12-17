/* 「💬 多聊幾句」／成人模式「💗 說悄悄話」：寫好的台詞聊完之後，才叫 AI 自由聊（12-17 她要 20 位都接）。
   伺服器在 scripts/ai-chat.mjs；離線或問不到，按鈕就不出現，遊戲照樣單機。
   記憶存在存檔：每位角色 N.ai（全年齡）／N.aix（悄悄話）各留最近 6 句＋一段回憶筆記；兩邊分開，全年齡聊天看不到悄悄話的內容。 */
import { SEASONS, WEATHER_TEXT, clockText, dateOf, seasonOf, weatherOf } from '../core/calendar';
import { festToday } from '../core/fest';
import { TALK, castOf, npc, stageOf } from '../core/people';
import { gCall, gx, isMale } from '../core/gender';
import type { AiMem, AiMsg } from '../core/state';
import type { GameState } from '../core/state';
import { h, sheet, toast } from '../ui/ui';
import { adultOn } from './extra';
import { inHand } from './hand';
import { FEM } from '../core/allf';
import { spouses } from '../core/bonds';

let ready: Promise<string[]> | null = null;
/* 問一次伺服器有沒有 AI、有哪些角色（用 POST，不會被離線快取存起來） */
function probe(): Promise<string[]> {
  if (!ready) ready = fetch('./api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"ping":1}' })
    .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? r.json() : null))
    .then((j) => (j && j.ok && Array.isArray(j.who) ? j.who as string[] : []))
    .catch(() => { ready = null; return []; });
  return ready;
}
let known: string[] = [];
if (typeof window !== 'undefined' && typeof location !== 'undefined' && location.protocol.startsWith('http') && (!/^(localhost|127\.)/.test(location.hostname) || location.search.includes('ai'))) void probe().then((w) => { known = w; });
export const aiCan = (id: string) => known.includes(id);

type Msg = AiMsg;
const SUM_EVERY = 10;   /* 聊滿 10 句濃縮一次回憶筆記 */
const post = (body: object) => fetch('./api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, fem: FEM }) }).then((r) => r.json());

function state(S: GameState, id: string, place: string, adult: boolean) {
  const N = npc(S, id), f = festToday(S), c = TALK[id]?.call[stageOf(N.aff)];
  const mem = (adult ? N.aix : N.ai);
  return { plot: [0, 0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 6, 7][S.story.step || 0] ?? 7, note: mem?.note || '', male: isMale(), call: c ? gCall(c).replace('{名}', S.name) : S.name, name: S.name, season: SEASONS[seasonOf(S.day)], date: dateOf(S.day), time: clockText(S.minutes), weather: WEATHER_TEXT[weatherOf(S.day)], fest: f ? f.name : '', place, stage: stageOf(N.aff), married: !!N.married, spouse: spouses(S).filter((x) => x !== id).map((x) => castOf(x).name).join('、'), aff: N.aff, joined: !!N.joined, hand: inHand(S, id), adult: adult && adultOn() };
}

/* 背景濃縮回憶筆記（失敗就下次再試，不打擾玩家） */
function remember(S: GameState, id: string, adult: boolean, mem: AiMem) {
  const lines = mem.pend.slice(); mem.pend = [];
  post({ who: id, sum: 1, state: { note: mem.note, male: isMale() }, lines }).then((j) => { if (j.ok && j.note) mem.note = String(j.note).slice(0, 200); else mem.pend = lines.concat(mem.pend).slice(-20); })
    .catch(() => { mem.pend = lines.concat(mem.pend).slice(-20); });
}

/* adult＝成人模式才有的「說悄悄話」：可以曖昧調情；一般「多聊幾句」維持全年齡。兩邊的對話分開記 */
export function aiChat(S: GameState, id: string, place: string, adult: boolean, done: () => void) {
  const nm = castOf(id).name, N = npc(S, id);
  const mem: AiMem = adult ? (N.aix ||= { log: [], pend: [], note: '' }) : (N.ai ||= { log: [], pend: [], note: '' });
  const log = mem.log;
  const list = h('div', { class: 'aichat' }), inp = h('input', { type: 'text', maxlength: '60', placeholder: '想跟' + nm + '說什麼？' }) as HTMLInputElement;
  const send = h('button', { class: 'main' }, '說') as HTMLButtonElement;
  const line = (m: Msg) => { list.appendChild(h('div', { class: m.me ? 'me' : 'her' }, m.me ? m.t : nm + '：' + gx(m.t))); list.scrollTop = list.scrollHeight; };
  list.appendChild(h('div', { class: 'tip' }, mem.note ? nm + '記得你們聊過的事' : '隨便聊聊吧（AI 回的話不影響劇情，偶爾會說怪話）'));
  log.forEach(line);
  let busy = false;
  const go = async () => {
    const msg = inp.value.trim(); if (!msg || busy) return;
    busy = true; send.disabled = true; inp.value = '';
    const me = { me: true, t: msg }; log.push(me); line(me);
    const wait = h('div', { class: 'her dim' }, nm + '：……'); list.appendChild(wait); list.scrollTop = list.scrollHeight;
    try {
      const j = await post({ who: id, state: state(S, id, place, adult), history: log.slice(-7, -1), msg });
      wait.remove();
      if (j.ok) { const m = { me: false, t: j.t as string }; log.push(m); line(m); list.appendChild(h('div', { class: 'tip' }, (j.ms / 1000).toFixed(1) + ' 秒・約 ' + Math.max(1, Math.round(j.n)) + ' 點（每天共 1 萬點）')); list.scrollTop = list.scrollHeight; mem.pend.push(me, m); if (log.length > 6) log.splice(0, log.length - 6); if (mem.pend.length >= SUM_EVERY) remember(S, id, adult, mem); }
      else { log.pop(); toast(j.err === 'quota' ? '今天的聊天額度用完了，明天早上 8 點再來吧' : nm + '好像在忙，等一下再試試'); }
    } catch { wait.remove(); log.pop(); toast('連不上，可能沒網路'); }
    busy = false; send.disabled = false; inp.focus();
  };
  send.onclick = () => { void go(); };
  inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); void go(); } };
  sheet((adult ? '💗 和' + nm + '說悄悄話' : '💬 和' + nm + '多聊幾句'), h('div', {}, list, h('div', { class: 'aisend' }, inp, send)), [{ text: '聊到這裡', cls: 'ghost' }], done);
  setTimeout(() => inp.focus(), 50);
}

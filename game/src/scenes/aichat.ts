/* 「多聊幾句」：寫好的台詞聊完之後，才叫 AI 自由聊（她 12-16：先試白芷、只上測試網址）。
   伺服器（scripts/ai-chat.mjs）只有測試網址有；正式網址、離線時問不到，按鈕就不出現，遊戲照樣單機。 */
import { SEASONS, WEATHER_TEXT, clockText, dateOf, seasonOf, weatherOf } from '../core/calendar';
import { festToday } from '../core/fest';
import { castOf, npc, stageOf } from '../core/people';
import type { GameState } from '../core/state';
import { h, sheet, toast } from '../ui/ui';
import { adultOn } from './extra';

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

interface Msg { me: boolean; t: string; }
const logs: Record<string, Msg[]> = {};

function state(S: GameState, id: string, place: string, adult: boolean) {
  const N = npc(S, id), f = festToday(S);
  return { name: S.name, season: SEASONS[seasonOf(S.day)], date: dateOf(S.day), time: clockText(S.minutes), weather: WEATHER_TEXT[weatherOf(S.day)], fest: f ? f.name : '', place, stage: stageOf(N.aff), married: !!N.married, adult: adult && adultOn() };
}

/* adult＝成人模式才有的「說悄悄話」：可以曖昧調情；一般「多聊幾句」維持全年齡。兩邊的對話分開記 */
export function aiChat(S: GameState, id: string, place: string, adult: boolean, done: () => void) {
  const nm = castOf(id).name, log = (logs[(adult ? 'x:' : '') + id] ||= []);
  const list = h('div', { class: 'aichat' }), inp = h('input', { type: 'text', maxlength: '60', placeholder: '想跟' + nm + '說什麼？' }) as HTMLInputElement;
  const send = h('button', { class: 'main' }, '說') as HTMLButtonElement;
  const line = (m: Msg) => { list.appendChild(h('div', { class: m.me ? 'me' : 'her' }, m.me ? m.t : nm + '：' + m.t)); list.scrollTop = list.scrollHeight; };
  if (!log.length) list.appendChild(h('div', { class: 'tip' }, '隨便聊聊吧（AI 回的話不影響劇情，偶爾會說怪話）'));
  log.forEach(line);
  let busy = false;
  const go = async () => {
    const msg = inp.value.trim(); if (!msg || busy) return;
    busy = true; send.disabled = true; inp.value = '';
    const me = { me: true, t: msg }; log.push(me); line(me);
    const wait = h('div', { class: 'her dim' }, nm + '：……'); list.appendChild(wait); list.scrollTop = list.scrollHeight;
    try {
      const r = await fetch('./api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ who: id, state: state(S, id, place, adult), history: log.slice(-7, -1), msg }) });
      const j = await r.json();
      wait.remove();
      if (j.ok) { const m = { me: false, t: j.t as string }; log.push(m); line(m); list.appendChild(h('div', { class: 'tip' }, (j.ms / 1000).toFixed(1) + ' 秒・約 ' + Math.max(1, Math.round(j.n)) + ' 點（每天共 1 萬點）')); list.scrollTop = list.scrollHeight; if (log.length > 20) log.splice(0, log.length - 20); }
      else { log.pop(); toast(j.err === 'quota' ? '今天的聊天額度用完了，明天早上 8 點再來吧' : nm + '好像在忙，等一下再試試'); }
    } catch { wait.remove(); log.pop(); toast('連不上，可能沒網路'); }
    busy = false; send.disabled = false; inp.focus();
  };
  send.onclick = () => { void go(); };
  inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); void go(); } };
  sheet((adult ? '💗 和' + nm + '說悄悄話' : '💬 和' + nm + '多聊幾句'), h('div', {}, list, h('div', { class: 'aisend' }, inp, send)), [{ text: '聊到這裡', cls: 'ghost' }], done);
  setTimeout(() => inp.focus(), 50);
}

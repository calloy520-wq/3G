// 存檔：存在手機瀏覽器本機。有版本號，改版一律走 migrate()，不換 key、不讓玩家重來。
import { CHARACTERS } from './content/index.js';

const KEY = 'dorm.save';
export const SAVE_VERSION = 1;

function blankChar() {
  return { aff: 0, met: false, memo: '', log: [], today: { date: '', gained: 0 }, follow: null, expr: 'smile', seen: {} };
}

export function newSave() {
  const s = { v: SAVE_VERSION, created: Date.now(), me: { name: '', room: 'r302', at: 'r302' }, chars: {}, album: [], settings: { adult: true, api: '', pass: '' }, flags: {} };
  for (const c of CHARACTERS) s.chars[c.id] = blankChar();
  return s;
}

// 舊存檔升級：每次改格式就在這裡加一段 if (s.v < N) {...; s.v = N}
export function migrate(s) {
  if (!s || typeof s !== 'object') return newSave();
  if (!s.v) s.v = 1;
  // 之後新增角色：自動補上空白資料
  s.chars = s.chars || {};
  for (const c of CHARACTERS) if (!s.chars[c.id]) s.chars[c.id] = blankChar();
  s.settings = Object.assign({ adult: true, api: '', pass: '' }, s.settings || {});
  s.album = Array.isArray(s.album) ? s.album : [];
  s.flags = s.flags || {};
  s.me = Object.assign({ name: '', room: 'r302', at: 'r302' }, s.me || {});
  s.v = SAVE_VERSION;
  return s;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : newSave();
  } catch (e) {
    return newSave();
  }
}

export function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 空間滿了也不擋遊戲 */ }
}

// 相簿圖片很大，放 IndexedDB（只存在這支手機）
const DB = 'dorm-album';
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function putImage(id, dataUrl) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction('img', 'readwrite'); t.objectStore('img').put(dataUrl, id); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
export async function getImage(id) {
  const d = await db();
  return new Promise((res) => { const r = d.transaction('img').objectStore('img').get(id); r.onsuccess = () => res(r.result || ''); r.onerror = () => res(''); });
}

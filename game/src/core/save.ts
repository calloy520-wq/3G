import { migrate, type GameState } from './state';

/* 存檔放手機瀏覽器的 IndexedDB：3 個欄位。另外可以匯出成 .json 檔備份、換手機時匯入。 */
export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];
export interface SlotInfo { slot: Slot; name: string; day: number; money: number; savedAt: number; }

const DB = '3g-farm', STORE = 'slots';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), q = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); res(q.result); };
    t.onerror = () => { db.close(); rej(t.error); };
  });
}

interface Record_ { savedAt: number; state: GameState; }

export async function saveSlot(slot: Slot, S: GameState): Promise<void> {
  await tx('readwrite', (s) => s.put({ savedAt: Date.now(), state: JSON.parse(JSON.stringify(S)) } as Record_, slot));
}
export async function loadSlot(slot: Slot): Promise<GameState | null> {
  const r = await tx<Record_ | undefined>('readonly', (s) => s.get(slot));
  return r ? migrate(r.state) : null;
}
export async function deleteSlot(slot: Slot): Promise<void> { await tx('readwrite', (s) => s.delete(slot)); }
export async function listSlots(): Promise<(SlotInfo | null)[]> {
  return Promise.all(SLOTS.map(async (slot) => {
    const r = await tx<Record_ | undefined>('readonly', (s) => s.get(slot));
    return r ? { slot, name: r.state.name, day: r.state.day, money: r.state.money, savedAt: r.savedAt } : null;
  }));
}

/* 匯出／匯入：一段 JSON 文字（檔案或貼上都行） */
export function exportText(S: GameState): string { return JSON.stringify({ game: '3g-farm', exportedAt: Date.now(), state: S }); }
export function importText(text: string): GameState {
  let o: unknown;
  try { o = JSON.parse(text); } catch { throw new Error('看不懂這段文字，請確認是完整的備份'); }
  const st = (o as { game?: string; state?: unknown });
  if (!st || st.game !== '3g-farm' || !st.state) throw new Error('這不是三國小農場的備份');
  return migrate(st.state);
}

/* 請瀏覽器不要自動清掉這個網站的資料（不保證，所以還是要匯出備份） */
export async function askPersist(): Promise<boolean> {
  try { return !!(navigator.storage && (await navigator.storage.persist())); } catch { return false; }
}

/* 雲端同步選了「讀雲端的」時，這台原本的進度先收在這裡（每個欄位一份），選錯可以救回（core/cloud.ts） */
export async function saveBak(slot: Slot, S: GameState): Promise<void> {
  await tx('readwrite', (s) => s.put({ savedAt: Date.now(), state: JSON.parse(JSON.stringify(S)) } as Record_, 'bak' + slot));
}
export async function loadBak(slot: Slot): Promise<{ savedAt: number; state: GameState } | null> {
  const r = await tx<Record_ | undefined>('readonly', (s) => s.get('bak' + slot));
  return r ? { savedAt: r.savedAt, state: migrate(r.state) } : null;
}

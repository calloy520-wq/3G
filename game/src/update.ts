/* 無感更新（她 12-18）：睡覺換日、每次換地圖都偷偷看線上有沒有新版（最多一分鐘看一次）。
   有新版、而且沒在對話／劇情／面板／釣魚／一鍵農事／布置／走路中，就先存檔、記下這一格和牽著的手，重新載入後直接接著玩（不經過標題畫面）。
   睡覺：換日時去看，按掉早上那張「新的一天」就重載，重載後再接著演早上該演的（角色上門、劇情）。
   判斷方法：線上 index.html 指向的程式檔名（打包時帶雜湊）跟現在這頁的不一樣＝有新版；先把新程式下載好才重載，離線或下載失敗就不動。 */
import type { Slot } from './core/save';

const KEY = '3g-resume';
let lastCheck = 0, ready = false;

const mySrc = () => document.querySelector('script[type="module"][src]')?.getAttribute('src') || '';

export const updateReady = () => ready;
export async function newVersion(force = false): Promise<boolean> {
  if (!import.meta.env.PROD || !navigator.onLine) return false;
  if (ready) return true;
  if (!force && Date.now() - lastCheck < 60_000) return false;
  lastCheck = Date.now();
  try {
    const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
    const src = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1];
    if (!src || src === mySrc()) return false;
    const js = await fetch(new URL(src, location.href).href);   /* 先下載好，重載時不會卡 */
    if (!js.ok || (js.headers.get('content-type') || '').includes('text/html')) return false;
    ready = true;
  } catch { return false; }
  return true;
}

export type Resume = { slot: Slot; hand: string[]; morning?: boolean };
export function markResume(r: Resume) { sessionStorage.setItem(KEY, JSON.stringify(r)); }
export function takeResume(): Resume | null {
  try { const r = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); return r && r.slot ? r : null; }
  catch { return null; }
}

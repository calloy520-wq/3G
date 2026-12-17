/* 美術圖：assets/ 底下的路徑；載好之前回 null，畫的人就先畫備用圖形 */
const cache = new Map<string, HTMLImageElement>();
export const ASSET_BASE = './assets/';

export function img(path: string): HTMLImageElement | null {
  let im = cache.get(path);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = path.startsWith('data:') ? path : ASSET_BASE + path; cache.set(path, im); }
  return im.complete && im.naturalWidth ? im : null;
}
export function preload(paths: string[]): Promise<void> {
  return Promise.all(paths.map((p) => new Promise<void>((res) => {
    const im = cache.get(p) || new Image();
    if (!cache.has(p)) { im.src = ASSET_BASE + p; cache.set(p, im); }
    if (im.complete) return res();
    im.onload = im.onerror = () => res();
  }))).then(() => undefined);
}

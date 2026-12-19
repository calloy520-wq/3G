import { GOODS } from '../data/goods';
import { GATHER, LOW_TIDE, PEARL_ODDS, REEF_POOL, HILL_DEB_W, SPECIMENS, SPEC_PER_DAY } from '../data/nature';
import { seasonOf, SEASONS, weatherOf } from './calendar';
import { addItem, spend, toolLv } from './farm';
import { addStat } from './skills';
import type { DebrisKind, GameState, WildDay } from './state';
import type { MapData } from '../world/types';

/* 後山、海邊：每天重生的採集點、雜物、沙灘上的東西 */
function lcg(seed: number) { let s = seed % 2147483647; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
export function wildDay(S: GameState, M: MapData): WildDay {
  const key = M.id === 'beach' ? 'beach' : 'hill';
  let W = S[key];
  if (!W || W.day !== S.day) {
    W = { day: S.day, gat: {}, mine: {}, herb: {}, deb: {}, finds: {} };
    if (key === 'hill') { W.deb = genHillDebris(S.day, M); W.finds = genHillFinds(S.day, M, W.deb); } else W.finds = genBeachFinds(S.day, M);
    S[key] = W;
  } else if (key === 'hill') {   /* 12-18 瀑布搬到東北角：舊存檔當天的雜物落在新潭、岩壁上的拿掉；12-19 四季飄飄牌子那格的標本也拿掉 */
    for (const k of Object.keys(W.deb)) if (M.tiles[+k] !== 'g') delete W.deb[+k];
    for (const k of Object.keys(W.finds || {})) if (M.tiles[+k] !== 'g') delete W.finds[+k];
  }
  return W;
}
function genHillDebris(day: number, M: MapData): Record<number, DebrisKind> {
  const out: Record<number, DebrisKind> = {}, r = lcg(day * 7919 + 13); let n = 0;
  for (let i = 0; i < 600 && n < 34; i++) {
    const x = 1 + Math.floor(r() * (M.w - 2)), y = 2 + Math.floor(r() * (M.h - 3)), k = y * M.w + x;
    if (M.tiles[k] !== 'g' || out[k] || (x < 5 && y > 9 && y < 16) || (x <= 3 && y <= 4) || (M.id === 'hill' && x >= 19 && y <= 6)) continue;   /* 後者：大瀑布腳下 */
    let w = r() * 100, t: DebrisKind = 'branch';
    for (const [kk, ww] of HILL_DEB_W) { if (w < ww) { t = kk as DebrisKind; break; } w -= ww; }
    out[k] = t; n++;
  }
  return out;
}
/* 12-19 四季標本：後山草地上每天 3 樣這季的標本（下雪天才有雪晶） */
export function genHillFinds(day: number, M: MapData, deb: Record<number, string>): Record<number, string> {
  const out: Record<number, string> = {}, r = lcg(day * 3301 + 29), snow = weatherOf(day) === 'snow';
  const pool = SPECIMENS[seasonOf(day)].filter((x) => !x.snow || snow), tot = pool.reduce((a, x) => a + x.w, 0);
  let n = 0;
  for (let i = 0; i < 400 && n < SPEC_PER_DAY; i++) {
    const x = 1 + Math.floor(r() * (M.w - 2)), y = 2 + Math.floor(r() * (M.h - 3)), k = y * M.w + x;
    if (M.tiles[k] !== 'g' || out[k] || deb[k] || (x >= 19 && y <= 6)) continue;
    let w = r() * tot, got = pool[0].k;
    for (const p of pool) { if (w < p.w) { got = p.k; break; } w -= p.w; }
    out[k] = got; n++;
  }
  return out;
}
function genBeachFinds(day: number, M: MapData): Record<number, string> {
  const out: Record<number, string> = {}, r = lcg(day * 4421 + 7); let n = 0;
  for (let i = 0; i < 300 && n < 10; i++) {
    const x = 2 + Math.floor(r() * (M.w - 4)), y = 9 + Math.floor(r() * 8), k = y * M.w + x;
    if (M.tiles[k] !== 'a' || out[k] || M.deco?.[k] !== undefined || (x >= 27 && x <= 29 && y >= 8 && y <= 10)) continue;   /* 夏天海邊小屋和門口（core/beachhut.ts 的 HUT） */
    const w = r(); out[k] = w < 0.42 ? 'shell' : w < 0.72 ? 'seaweed' : w < 0.98 ? 'starfish' : 'coral'; n++;
  }
  /* 12-19 她：蟶子。沙上冒泡的小孔，每天 4 個，挖一個得 2 隻（另用一組亂數，原本的貝殼位置不變） */
  const r2 = lcg(day * 6337 + 29); n = 0;
  for (let i = 0; i < 200 && n < RAZOR_HOLES; i++) {
    const x = 2 + Math.floor(r2() * (M.w - 4)), y = 9 + Math.floor(r2() * 8), k = y * M.w + x;
    if (M.tiles[k] !== 'a' || out[k] || M.deco?.[k] !== undefined || (x >= 27 && x <= 29 && y >= 8 && y <= 10)) continue;   /* 避開夏天海邊小屋 */
    out[k] = 'razor'; n++;
  }
  return out;
}
export const RAZOR_HOLES = 4, RAZOR_N = 2;
export function pickFind(S: GameState, M: MapData, k: number): string | null {
  const W = wildDay(S, M), it = W.finds[k]; if (!it) return null;
  if (it === 'razor') { delete W.finds[k]; addItem(S, 'razor', RAZOR_N); addStat(S, 'forage', RAZOR_N); return '挖開冒泡的小孔——挖到蟶子 ×' + RAZOR_N + '！'; }
  delete W.finds[k]; addItem(S, it, 1); addStat(S, 'forage');
  return '撿到' + GOODS[it].name + (it === 'coral' ? '！好漂亮的珊瑚' : GOODS[it].kind === 'specimen' ? '！夾進標本冊（圖鑑「四季標本」）' : '');
}
/* 曬鹽池：倒海水（2 體力）→ 隔天收鹽 2～3 份 */
export const hasSaltPan = (S: GameState) => S.tech.includes('salt');
export function saltPan(S: GameState, k: number): string {
  if (!hasSaltPan(S)) return '🏖 這片沙灘又平又曬得到太陽……好像能拿來做點什麼（回家到研究台試試「曬鹽法」）';
  const d = S.saltpans[k], rain = weatherOf(S.day) === 'rain';
  if (rain) return d === undefined ? '🌧 下雨天海水曬不乾，等放晴再來倒' : '🌧 下雨了，池裡的鹽水被沖淡，等放晴再來收（鹽不會不見）';
  if (d === undefined) { if (!spend(S, 2)) return '累壞了，回家睡一覺吧'; S.saltpans[k] = S.day; return '🌊 倒好海水了，曬一天，明天就能收鹽'; }
  if (S.day <= d) return '☀️ 正在曬鹽，明天再來收';
  const n = 2 + (Math.random() < 0.5 ? 1 : 0); delete S.saltpans[k]; addItem(S, 'salt', n);
  return '🧂 收到鹽 ×' + n + '（再倒一次海水，明天又有）';
}
export function gatherLeft(S: GameState, M: MapData, k: number): number {
  const G = GATHER[M.spots?.[k] || '']; return G ? G.times - (wildDay(S, M).gat[k] || 0) : 0;
}
export function doGather(S: GameState, M: MapData, k: number): { ok: boolean; msg: string; tool?: string } {
  const kind = M.spots?.[k] || '', G = GATHER[kind]; if (!G) return { ok: false, msg: '' };
  if (kind === 'pan') { const msg = saltPan(S, k); return { ok: true, msg, tool: msg.startsWith('🌊') || msg.startsWith('🧂') ? 'water' : '' }; }
  if (kind === 'reef') return turnReef(S, M, k);
  if (!G.seasons.includes(seasonOf(S.day))) return { ok: false, msg: G.ic + ' ' + G.name + '：' + G.seasons.map((i) => SEASONS[i]).join('、') + '天才有' };
  if (G.tool && !toolLv(S, G.tool)) return { ok: false, msg: G.ic + ' ' + G.name + '要用' + G.toolName };
  const W = wildDay(S, M), used = W.gat[k] || 0;
  if (used >= G.times) return { ok: false, msg: G.ic + ' 今天採完了，明天會再長出來' };
  if (!spend(S, G.cost)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
  W.gat[k] = used + 1;
  const n = G.n[0] + Math.floor(Math.random() * (G.n[1] - G.n[0] + 1)) + (G.tool && toolLv(S, G.tool) >= 3 && Math.random() < 0.4 ? 1 : 0);
  const by = G.by?.[seasonOf(S.day)];   /* 12-19 同一個點不同季節給不同東西（野花秋天開野菊） */
  const give = by ? by.give : G.alt && Math.random() < 0.5 ? G.alt : G.give;
  const nn = by ? by.n[0] + Math.floor(Math.random() * (by.n[1] - by.n[0] + 1)) : n;
  addItem(S, give, nn); addStat(S, 'forage', nn);
  const pl = G.plus && G.plus.s === seasonOf(S.day) ? G.plus.n[0] + Math.floor(Math.random() * (G.plus.n[1] - G.plus.n[0] + 1)) : 0;   /* 冬天竹叢順手挖到冬筍 */
  if (pl) addItem(S, G.plus!.give, pl);
  const extra = G.bonus && Math.random() < G.bonus[1] ? G.bonus[0] : '';   /* 桑樹：偶爾順手撿到野蠶繭 */
  if (extra) addItem(S, extra, 1);
  return { ok: true, tool: G.tool === 'axe' || G.tool === 'pick' ? 'hoe' : '', msg: G.ic + ' ' + (G.alt ? '撈到' : kind === 'palm' ? '搖下' : '採到') + GOODS[give].name + ' ×' + nn + (pl ? '，竹根下還挖到' + GOODS[G.plus!.give].name + ' ×' + pl : '') + (extra ? '，還順手撿到' + GOODS[extra].name + ' ×1' : '') + (G.times > 1 && used + 1 < G.times ? '（今天還能採 ' + (G.times - used - 1) + ' 次）' : '') };
}
/* 後山礦脈：十字鎬，每條每天 3 下 */
export function mineVein(S: GameState, M: MapData, k: number): { ok: boolean; msg: string } {
  const W = wildDay(S, M), n = W.mine[k] || 0;
  if (!toolLv(S, 'pick')) return { ok: false, msg: '石壁裡閃著礦石的光……要有十字鎬才挖得動' };
  if (n >= 3) return { ok: false, msg: '這條礦脈今天挖空了，明天再來' };
  if (!spend(S, 3)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
  W.mine[k] = n + 1;
  /* 稀有度（12-17 她說稀有要真的難拿）：玉石只有 2%，十字鎬每升一級 +0.5%；鎬子加成不再推到玉石 */
  const jade = Math.random() < 0.02 + toolLv(S, 'pick') * 0.005;
  const r = Math.min(0.92, Math.random() + toolLv(S, 'pick') * 0.03), got = jade ? 'ore_jade' : r > 0.74 ? 'ore_iron' : r > 0.46 ? 'ore_copper' : r > 0.3 ? 'coal' : '';
  if (got) addItem(S, got, 1); else addItem(S, 'stone', 2);
  return { ok: true, msg: (got ? '挖到' + GOODS[got].name + '！' : '敲下 2 塊石料') + '（這條今天還能挖 ' + (2 - n) + ' 下）' };
}
export function pickHerb(S: GameState, M: MapData, k: number): { ok: boolean; msg: string } {
  const W = wildDay(S, M);
  if (W.herb[k]) return { ok: false, msg: '今天採過了，明天會再長出來' };
  if (!spend(S, 1)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
  W.herb[k] = 1; addItem(S, 'herb', 1); addStat(S, 'forage');
  const mush = Math.random() < 0.45; if (mush) addItem(S, 'mushroom', 1);
  const root = Math.random() < 0.03; if (root) addItem(S, 'ginseng', 1);
  return { ok: true, msg: '採到草藥' + (mush ? '，還有一朵香菇' : '') + (root ? '……底下居然挖出一根人參！' : '！') };
}

/* 12-19 趕海：退潮時翻水邊礁石 */
export const lowTide = (S: GameState) => { const h = S.minutes / 60; return LOW_TIDE.some(([a, b]) => h >= a && h < b); };
export function reefPick(season: number, roll: number): string {
  const pool = REEF_POOL.filter((p) => p.s.includes(season)), tot = pool.reduce((a, p) => a + p.w, 0);
  let w = roll * tot; for (const p of pool) { if (w < p.w) return p.k; w -= p.w; }
  return pool[pool.length - 1].k;
}
export function turnReef(S: GameState, M: MapData, k: number, roll = Math.random(), pearlRoll = Math.random()): { ok: boolean; msg: string; tool?: string } {
  if (!lowTide(S)) return { ok: false, msg: '🌊 漲潮了，礁石泡在水裡。退潮（早上 6～10 點、傍晚 4～8 點）再來翻' };
  const W = wildDay(S, M), used = W.gat[k] || 0;
  if (used >= GATHER.reef.times) return { ok: false, msg: '🪨 這塊礁石今天翻過了，換一塊，或明天再來' };
  if (!spend(S, GATHER.reef.cost)) return { ok: false, msg: '累壞了，回家睡一覺吧' };
  W.gat[k] = used + 1;
  const got = reefPick(seasonOf(S.day), roll), pearl = got === 'oyster' && pearlRoll < PEARL_ODDS;
  addItem(S, got, 1); addStat(S, 'forage'); if (pearl) addItem(S, 'pearl', 1);
  return { ok: true, tool: 'hoe', msg: '🪨 翻開礁石——' + (got === 'abalone' ? '是鮑魚！' : '找到' + GOODS[got].name + '！') + (pearl ? '撬開一看，牡蠣裡還有一顆珍珠！' : '') + '（這塊今天還能翻 ' + (GATHER.reef.times - used - 1) + ' 次）' };
}

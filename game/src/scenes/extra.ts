/* 第 6 段收尾：小提示、玩法說明、設定（低畫質）、返回鍵防誤觸 */
import { CROPS } from '../data/crops';
import { spouses } from '../core/bonds';
import type { GameState } from '../core/state';
import { h, sheet, sheetOpen, toast } from '../ui/ui';
import { talking } from '../ui/dialog';
import { autoFish, fishLoop, setAutoFish, setFishLoop } from './fishing';
import { inviteSheet } from './invite';
import { inviteCode, invState } from '../core/invite';
import { setAudioPrefs } from '../audio';

/* ---------- 設定：存在這台裝置（跟存檔分開） ---------- */
export interface Settings { lowq: boolean; tips: boolean; music?: boolean; sfx?: boolean; pro?: boolean; }
const KEY = '3g-farm-settings';
export function settings(): Settings { try { const o = { lowq: false, tips: true, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; delete o.adult; delete o.allf; return o; } catch { return { lowq: false, tips: true }; } }
/* 成人模式（12-18）、全女版（12-19）她說拿掉：舊裝置留著的 adult、allf 欄位讀進來就丟掉，存一次設定就清掉 */
function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 無痕模式存不了就算了 */ } setPro(!!s.pro); }
/* 老手模式（12-19 她：攤給玩家看的東西，玩久的人不需要，要能關）：一個總開關，預設關，存在這台裝置。
   開了：地圖上的建築名牌、屋裡衣櫃工作台的小泡泡、面板裡講規則的灰字（class how）、角色上門介紹功能、第一次到新地方的介紹、新手小提示都收起來。
   頭上的「！」、下方目標條照舊（那是告訴妳今天有新東西）。 */
let proOn = false;
export const pro = () => proOn;
export function setPro(on: boolean) { proOn = on; try { document.body.classList.toggle('pro', on); } catch { /* 測試環境沒有 body */ } }
setPro(!!settings().pro);
export function settingsPanel(onChange: () => void, persist: () => Promise<unknown> = async () => {}) {
  const s = settings();
  const row = (label: string, sub: string, on: boolean, flip: () => void) => { const b = h('button', on ? { class: 'main' } : {}, on ? '開' : '關'); b.onclick = () => { flip(); saveSettings(s); onChange(); settingsPanel(onChange, persist); }; return h('div', { class: 'row3' }, h('span', {}, label, h('br'), h('small', {}, sub)), h('span', { class: 'row2' }, b)); };
  sheet('⚙ 設定', h('div', {},
    row('背景音樂', '家裡、農場、鎮上、野外、晚上各有曲子；切到別的 App 會自動停', s.music !== false, () => { s.music = s.music === false; setAudioPrefs(s); }),
    row('音效', '按鈕、鋤地、澆水、收成、釣魚、進帳的聲音', s.sfx !== false, () => { s.sfx = s.sfx === false; setAudioPrefs(s); }),
    row('低畫質（省電）', '畫面解析度降低、一秒畫 30 張；舊手機比較不燙', s.lowq, () => { s.lowq = !s.lowq; }),
    fishRow(onChange, persist),
    row('連續釣魚', '開：釣完自己在同一個地方再拋竿，一直釣到點畫面、走開或沒體力；關：一次釣一竿', fishLoop(), () => { setFishLoop(!fishLoop()); toast(fishLoop() ? '改成連續釣魚：點畫面就停' : '改成一次釣一竿'); }),
    row('老手模式', '收起地圖上的建築名牌、店裡講規則的說明字、角色上門介紹功能、新手小提示。玩熟了再開', !!s.pro, () => { s.pro = !s.pro; toast(s.pro ? '老手模式：說明和名牌收起來了' : '說明和名牌都回來了'); }),
    ...(s.pro ? [] : [row('新手小提示', '在對的時機跳一句提示（每句只跳一次）', s.tips, () => { s.tips = !s.tips; })]),
    fullRow(onChange, persist),
    inviteRow(onChange, persist)
  ), [{ text: '關閉', cls: 'ghost' }]);
}

/* 釣魚自動／手動（12-18 從選單搬進設定）：存在這台裝置 */
function fishRow(onChange: () => void, persist: () => Promise<unknown>) {
  const on = autoFish(), b = h('button', on ? { class: 'main' } : {}, on ? '自動' : '手動');
  b.onclick = () => { setAutoFish(!on); toast(!on ? '改成自動釣魚' : '改成手動拉竿：稀有魚比較容易上鉤'); settingsPanel(onChange, persist); };
  return h('div', { class: 'row3' }, h('span', {}, '釣魚方式', h('br'), h('small', {}, '自動：魚上鉤自己拉；手動：自己拉竿，稀有魚比較容易上鉤')), h('span', { class: 'row2' }, b));
}

/* 全螢幕（12-19 她問：手機網址列擋畫面）。Android／電腦用 requestFullscreen；iPhone 瀏覽器不給網頁全螢幕，改教「加入主畫面」（manifest 是 standalone，從主畫面開就沒網址列） */
type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> | void; webkitFullscreenEnabled?: boolean };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
export const isFull = () => { const d = document as FsDoc; return !!(d.fullscreenElement || d.webkitFullscreenElement); };
export const isStandalone = () => { try { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true; } catch { return false; } };
export const canFull = () => { const d = document as FsDoc, e = document.documentElement as FsEl; return !!((d.fullscreenEnabled || d.webkitFullscreenEnabled) && (e.requestFullscreen || e.webkitRequestFullscreen)); };
/* 12-19 她的安卓平板：全螢幕時瀏覽器在左上角浮一顆「X」（離開全螢幕）蓋住日期，網頁關不掉它 → 全螢幕時 body 加 fs，HUD 第一排往右讓開（style.css） */
try { const fs = () => document.body.classList.toggle('fs', isFull()); document.addEventListener('fullscreenchange', fs); document.addEventListener('webkitfullscreenchange', fs); } catch { /* 測試環境沒有 document */ }
export async function toggleFull(): Promise<boolean> {
  const d = document as FsDoc, e = document.documentElement as FsEl;
  try {
    if (isFull()) await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.());
    else await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen?.());
    return true;
  } catch { return false; }
}
function fullRow(onChange: () => void, persist: () => Promise<unknown>) {
  const again = () => settingsPanel(onChange, persist);
  if (isStandalone() && !isFull()) return h('div', { class: 'row3' }, h('span', {}, '全螢幕', h('br'), h('small', {}, '從主畫面圖示開的，已經沒有網址列了')), h('span', { class: 'row2' }, h('button', { class: 'main', disabled: '' }, '已是')));
  if (!canFull()) {
    const b = h('button', {}, '怎麼做');
    b.onclick = () => sheet('📱 全螢幕玩', h('div', {},
      h('p', {}, '這台手機的瀏覽器不讓網頁自己全螢幕（iPhone、iPad 都是這樣）。改用「加入主畫面」，從桌面圖示開就沒有網址列，跟 App 一樣：'),
      h('p', {}, '1. 用 Safari 開遊戲，點下方（或上方）的「分享」按鈕 ⬆️'),
      h('p', {}, '2. 往下滑，選「加入主畫面」，再按「新增」'),
      h('p', {}, '3. iPhone 的主畫面版和 Safari 的存檔是分開的：加之前先在這裡的選單按「匯出備份」，再從桌面圖示開遊戲、在開頭畫面匯入，就能接著玩。')
    ), [{ text: '← 回設定', cls: 'ghost', onClick: () => { setTimeout(again, 0); } }]);
    return h('div', { class: 'row3' }, h('span', {}, '全螢幕', h('br'), h('small', {}, '這台的瀏覽器不支援，點看怎麼用「加入主畫面」')), h('span', { class: 'row2' }, b));
  }
  const on = isFull(), b = h('button', on ? { class: 'main' } : {}, on ? '開' : '關');
  b.onclick = async () => { const ok = await toggleFull(); if (!ok) toast('瀏覽器不讓切全螢幕，試試「加入主畫面」'); setTimeout(again, 150); };
  return h('div', { class: 'row3' }, h('span', {}, '全螢幕', h('br'), h('small', {}, '藏起網址列和狀態列；手機往下滑或按返回就會跳出來')), h('span', { class: 'row2' }, b));
}

/* 邀請碼（她 12-19）：有碼才能用 AI 聊天和畫師 */
function inviteRow(onChange: () => void, persist: () => Promise<unknown>) {
  const st = invState(), b = h('button', st === true ? { class: 'main' } : {}, st === true ? '已解鎖' : inviteCode() ? '改' : '輸入');
  b.onclick = () => inviteSheet('', () => settingsPanel(onChange, persist));
  return h('div', { class: 'row3' }, h('span', {}, '邀請碼', h('br'), h('small', {}, '有的話再填')), h('span', { class: 'row2' }, b));
}

/* ---------- 小提示：每句一輩子只出一次，彼此至少隔 9 秒 ---------- */
let tipAt = 0;
export function tipTick(S: GameState, mapId: string, outdoor: boolean, now: number) {
  if (proOn || !settings().tips || sheetOpen() || talking() || now - tipAt < 9000) return;
  const T = S.tips, has = (f: (k: string) => boolean) => Object.keys(S.bag).some((k) => S.bag[k] > 0 && f(k));
  const list: [string, boolean, string][] = [
    ['move', mapId === 'house', '👣 點地面就會走過去；按住往哪邊滑就一直往那邊走，放開就停；鍵盤也可以用方向鍵、空白鍵。'],
    ['auto', mapId === 'farm' && Object.values(S.plots).filter((p) => p.crop).length >= 4, '🧺 種了好幾格以後，按下方「一鍵農事」，小人會自己走去澆水、收成。'],
    ['village', mapId === 'village', '🏘 點店門口就能進店；點路上的人可以聊天、送禮。'],
    ['sell', has((k) => k in CROPS), '🧺 收成了！菜拿到青禾種子鋪賣，存的錢到鎮長府還安家錢。'],
    ['ship', mapId === 'farm' && S.day >= 3, '📦 農場往鎮上的路口旁有個出貨箱：東西放進去，隔天早上自動換成錢，不用跑去鎮上賣。'],
    ['saleTag', Object.values(S.shops).some((sh) => sh.mgr), '🏷 店裡有掌櫃了！在背簍把東西標成「給掌櫃賣」，掌櫃每天早上會自己搬去上架。'],
    ['relic', has((k) => k.startsWith('relic_')), '🏺 挖到古物了！鎮上廣場的古董攤當場收；自己開珍寶閣擺著賣得更貴，只是要慢慢等識貨的客人。'],
    ['tired', S.energy < 20, '😮‍💨 體力快沒了：背簍裡點吃的，或回家睡一覺。'],
    ['bond', Object.values(S.npc).some((n) => n.aff >= 30), '💞 好感 30 以上，聊完可以點「關係」看怎麼邀對方當同伴、怎麼成親；也可以牽手一起散步。'],
    ['wish', !!S.side && Object.keys(S.side).length > 0, '🌸 有人說了心願！選單「任務簿」看得到要做什麼。'],
    ['memo', S.day >= 4, '📔 選單「回憶錄」有每天的日記、看過的劇情、拿過東西的圖鑑。'],
    ['spouse', spouses(S).length > 0, '🕯 成親了！晚上點床可以找伴侶一起度過睡前時光；樹林裡的石縫還能挖溫泉。'],
    ['night2', outdoor && S.minutes >= 23 * 60, '🌙 快半夜了，回家睡覺吧；熬到 2 點會在外面睡著，體力只回一半。']
  ];
  for (const [k, ok, t] of list) if (!T[k] && ok) { T[k] = 1; tipAt = now; toast(t, 6500); return; }
}

/* ---------- 玩法說明 ---------- */
export function helpPanel() {
  const L: [string, string][] = [
    ['🌱 種田', '點田：清雜物 → 翻土 → 播種 → 澆水，熟了再點一下收成。下雨天自動澆好；換季時已經種的不會枯，只是不能再種上一季的；青菜、蘿蔔、稻米、小麥、茶葉四季都能種，冬天地凍只有這五樣能新種。下方「一鍵農事」會讓小人自己走去收成、在翻好的空格播種、澆水（水壺空了會自己去井邊裝）。'],
    ['💰 賺錢', '作物賣給青禾種子鋪、魚和料理賣給醉月酒館、礦石賣給鐵匠鋪、蟲和魚黑街收得更貴。存夠錢到鎮長府還安家錢，主線就會往下走。'],
    ['🏪 開店', '鎮上掛「待售」的鋪面可以買下來開店，上架的貨每天早上自己賣掉；同伴可以當掌櫃。有掌櫃的店，會自己從背簍拿標了「🏷 給掌櫃賣」的貨上架。'],
    ['🏺 古物', '後山礦坑挖鬆土、敲石頭、開寶箱，偶爾會挖到古物（越深越值錢，第 5 層有古劍、青銅鼎、錯金虎符）。鎮上廣場古董攤白天當場收；擺自己開的珍寶閣能賣到約 2 倍以上，但每天只有零星識貨的客人。'],
    ['🍇 果園與酒', '到公輸木匠鋪開墾果園（農場東南），種果樹苗（青禾種子鋪、西域旅商買）。當季每天結果、不當季兩天一顆；蓋溫室、上果樹肥、旁邊 4 格內擺蜂箱都能讓它每天結。果子放進酒窖酒桶慢慢釀成酒。'],
    ['🐪 西域旅商', '第 8 天起每 5 天來廣場待兩天：賣葡萄藤苗、洋酒、胡椒，也高價收酒。'],
    ['🏦 黃金樓錢莊', '認識錢金鈴以後，到廣場北邊的黃金樓（或選單「黃金樓錢莊」）：跑商投資不會賠，最差也拿回 1.05 倍；股票有漲有跌，每天早上變一次，低買高賣。第五章黃金樓會被查封一陣子，之後重新開張。'],
    ['📦 出貨箱', '農場往鎮上的路口旁。東西放進去，隔天早上照收購價換成錢。'],
    ['🐔 動物', '牧歌商行買動物；雞、鴨住雞舍（到公輸木匠鋪可以擴建，雞、鴨、鵝、兔、鴿各自 10→16→24 隻，屋裡也變大）。牛、羊、豬住大穀倉，裡面分牛欄、羊欄、豬欄（羊欄、豬欄要先到公輸木匠鋪蓋，大穀倉也能在那裡擴建，每欄 4→6→8 隻）。蠶住家和雞舍中間的蠶房、吃桑葉（後山桑樹採，或牧歌商行買）。飼料槽放草料（蠶放桑葉），吃飽的動物隔天就有產物，雞蛋鴨蛋下在雞窩。公輸木匠鋪可以蓋「大草料倉＋自動飼料槽」（每晚自動餵）和「產物收集箱」（產物自動收好）。'],
    ['🎣 野外', '河邊、海邊點水面釣魚；看到蟲用網子撲；後山有礦脈、藥草、採集點。'],
    ['💞 人', '每天跟大家聊天、送禮。好感 30 能牽手、40 能邀請當同伴（會來農場幫忙），好感 100、條件達成、帶著同心結就能求婚。每個人都有兩個小心願。'],
    ['🏮 節慶', '新春、元宵、端午、七夕、中秋、臘八、除夕，當天廣場中間有節慶攤。'],
    ['🧭 移動', '選單「前往・回家」一按就到：第一個是「回家」（白天到家門口，晚上 6 點後直接到床邊），下面是鎮上、後山、海邊、溫泉、果園、礦坑；「鎮上地圖」點店直接到門口。'],
    ['📔 存檔', '睡覺會自動存檔，平常每分鐘也會存。選單「匯出備份」可以存成檔案，換手機也能讀回來。']
  ];
  /* 12-18 整理：一大串字改成點開來看 */
  sheet('❓ 玩法說明', h('div', {}, h('p', { class: 'pr' }, '點標題看說明。'), ...L.map(([t, d]) => h('details', { class: 'fold' }, h('summary', {}, t), h('p', { class: 'pr' }, d)))), [{ text: '關閉', cls: 'ghost' }]);
}

/* ---------- 返回鍵防誤觸：手機按返回先問一聲 ---------- */
let armed = false;
export function backGuard(save: () => Promise<void>) {
  if (armed) return; armed = true;
  const arm = () => { try { history.pushState({ farm: 1 }, ''); } catch { /* 不支援就算了 */ } };
  arm();
  addEventListener('popstate', () => {
    if (talking()) { arm(); return; }
    if (sheetOpen()) { arm(); (document.querySelector('#sheet .btns button:last-child') as HTMLElement | null)?.click(); return; }
    arm();
    sheet('🏮 要離開桃源鎮嗎？', '進度存在這台裝置，田裡的作物會等妳回來。', [
      { text: '存檔後離開', onClick: () => { save().then(() => history.go(-2)); } },
      { text: '留下來繼續玩', cls: 'main' }
    ]);
  });
  addEventListener('pagehide', () => { save(); });
}

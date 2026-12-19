/* 雲端存檔的畫面（core/cloud.ts）：選單「☁ 雲端存檔」、存檔後自動上傳、兩台衝突時選留哪份、救回被換掉的那份。 */
import { cloudEnable, cloudGet, cloudPush, cleanKey, type CloudInfo } from '../core/cloud';
import { dateText, moneyText } from '../core/calendar';
import { loadBak, loadSlot, saveBak, saveSlot, type Slot } from '../core/save';
import type { GameState } from '../core/state';
import type { Game } from '../game';
import { markResume } from '../update';
import { h, sheet, toast } from '../ui/ui';

const when = (at: number) => new Date(at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const sumOf = (m: { day: number; money: number }) => dateText(m.day) + '・' + moneyText(m.money);
export const sumS = (S: GameState) => sumOf(S);
export const sumCloud = (c: CloudInfo) => sumOf(c.meta) + '（' + when(c.at) + ' 存的）';

/* 雲端被別台更新過、還沒選留哪份（睡覺時發現就先記著，到選單再選，不打斷早上那張） */
let pending: CloudInfo | null = null;
export const cloudPending = () => pending;

/* 存檔之後：有鑰匙就上傳。manual＝玩家自己按存檔 */
export async function cloudAfterSave(g: Game, manual: boolean) {
  if (!g.S.cloud) return;
  const r = await cloudPush(g.S);
  if (r.ok) { pending = null; if (manual) toast('☁ 雲端也存好了'); return; }
  if (r.err === 'conflict' && r.rev != null) {
    pending = { rev: r.rev, at: r.at!, meta: r.meta! };
    if (manual) conflictSheet(g, pending); else toast('☁ 另一台有比較新的進度，到選單「☁ 雲端存檔」選要留哪份');
    return;
  }
  if (manual && r.err !== 'busy') toast('☁ 雲端這次沒存到：' + (r.why || '晚點再試') + '（這台的存檔沒問題）');
}

/* 換成另一份進度：這台原本的先收進備份，存好再重載接著玩 */
export async function replaceWith(slot: Slot, now: GameState, next: GameState) {
  await saveBak(slot, now);
  await saveSlot(slot, next);
  markResume({ slot, hand: [] });
  location.reload();
}

export function conflictSheet(g: Game, c: CloudInfo) {
  sheet('☁ 兩台的進度不一樣', h('div', {},
    h('p', {}, '另一台裝置在妳這台之後也存到了雲端。要留哪一份？沒選的那份也會留著，之後可以在「☁ 雲端存檔」救回來。'),
    h('p', {}, h('b', {}, '雲端（另一台）：'), sumCloud(c)),
    h('p', {}, h('b', {}, '這台：'), sumS(g.S))), [
    { text: '讀雲端的', cls: 'main', onClick: () => { cloudGet(g.S.cloud!).then((r) => { if (!r.ok) { toast('下載失敗：' + (r.why || '晚點再試')); return; } pending = null; replaceWith(g.slot, g.S, r.state); }); } },
    { text: '用這台的', onClick: () => { cloudPush(g.S, true).then((r) => { if (r.ok) { pending = null; toast('☁ 雲端換成這台的了（另一台那份有留著）'); } else toast('沒傳上去：' + (r.why || '晚點再試')); }); } },
    { text: '等等再說', cls: 'ghost' }
  ]);
}

/* 選單「☁ 雲端存檔」 */
export function cloudPanel(g: Game) {
  const S = g.S, body = h('div');
  if (!S.cloud) {
    body.append(
      h('p', {}, '不用帳號：開啟後會給妳一把「存檔鑰匙」。在別台手機或電腦的標題畫面按「☁ 用鑰匙讀雲端存檔」輸入它，就能接著玩。'),
      h('p', {}, '之後睡覺換天、按存檔時都會自動上傳；打開遊戲時雲端比較新會問妳要不要讀。'),
      h('p', { class: 'how' }, '鑰匙就像密碼：知道的人可以讀和改這份存檔，別給別人。'));
    sheet('☁ 雲端存檔', body, [
      { text: '開啟雲端同步', cls: 'main', onClick: () => { toast('上傳中…'); cloudEnable(S).then((r) => { if (r.ok) { g.save(); keySheet(S.cloud!); } else toast('沒開成：' + (r.why || '晚點再試')); }); } },
      { text: '用鑰匙接上別台的', onClick: () => { joinSheet(g); return false; } },
      { text: '關閉', cls: 'ghost' }
    ]);
    return;
  }
  body.append(h('p', {}, '存檔鑰匙：'), h('p', { class: 'cloudkey' }, S.cloud),
    h('p', { class: 'how' }, '睡覺換天、按存檔時自動上傳。別台輸入這把鑰匙就能接著玩。'));
  if (pending) body.append(h('p', {}, '⚠ 另一台有比較新的進度：' + sumCloud(pending)));
  sheet('☁ 雲端存檔', body, [
    ...(pending ? [{ text: '選要留哪份', cls: 'main', onClick: () => { conflictSheet(g, pending!); return false; } }] : []),
    { text: '複製鑰匙', onClick: () => { navigator.clipboard?.writeText(S.cloud!).then(() => toast('複製好了'), () => toast('請長按選取複製')); return false; } },
    { text: '現在上傳', onClick: () => { g.save().then(() => cloudAfterSave(g, true)); } },
    { text: '救回被換掉的那份', onClick: () => { rescueSheet(g); return false; } },
    { text: '這台不再同步', onClick: () => { sheet('這台不再同步？', '這台以後不會自動上傳。雲端那份不會刪掉，之後還能用鑰匙接回來。鑰匙：' + S.cloud, [
      { text: '不再同步', cls: 'main', onClick: () => { delete S.cloud; pending = null; g.save(); toast('這台不再同步了'); } }, { text: '取消', cls: 'ghost' }]); return false; } },
    { text: '關閉', cls: 'ghost' }
  ]);
}

function keySheet(k: string) {
  sheet('☁ 雲端同步開好了', h('div', {}, h('p', {}, '這是妳的存檔鑰匙，請抄下來或截圖：'), h('p', { class: 'cloudkey' }, k),
    h('p', {}, '在別台手機或電腦打開遊戲，標題畫面按「☁ 用鑰匙讀雲端存檔」輸入它就行。')), [
    { text: '複製鑰匙', onClick: () => { navigator.clipboard?.writeText(k).then(() => toast('複製好了'), () => toast('請長按選取複製')); return false; } },
    { text: '好', cls: 'main' }
  ]);
}

/* 遊戲裡：用鑰匙把這一格換成雲端那份（這台原本的進度收進備份） */
function joinSheet(g: Game) {
  const inp = h('input', { type: 'text', placeholder: 'ABCD-EFGH-JKLM', autocapitalize: 'characters' }) as HTMLInputElement;
  sheet('用鑰匙接上別台的', h('div', {}, h('p', {}, '輸入另一台給的存檔鑰匙。這台現在的進度（' + sumS(g.S) + '）會先收進備份，之後可以救回。'), inp), [
    { text: '下載', cls: 'main', onClick: () => {
      const k = cleanKey(inp.value); if (!k) { toast('鑰匙是 12 個英文字母和數字'); return false; }
      cloudGet(k).then((r) => { if (!r.ok) toast(r.why || '下載失敗'); else replaceWith(g.slot, g.S, r.state); });
    } },
    { text: '取消', cls: 'ghost' }
  ]);
}

/* 救回：這台被換掉前的那份（存在這台），或雲端被蓋掉的上一份 */
function rescueSheet(g: Game) {
  const body = h('div', {}, h('p', {}, '找找看…'));
  sheet('救回被換掉的那份', body, [{ text: '關閉', cls: 'ghost' }]);
  Promise.all([loadBak(g.slot).catch(() => null), cloudGet(g.S.cloud!, true)]).then(([bak, old]) => {
    body.innerHTML = '';
    body.append(h('p', { class: 'how' }, '換過去以後，現在這份也會收進這台的備份。'));
    const row = (label: string, sum: string, go: () => void) => { const b = h('button', { class: 'main' }, '換成這份'); b.onclick = go; body.append(h('div', { class: 'row3' }, h('span', {}, label, h('br'), h('small', {}, sum)), h('span', { class: 'row2' }, b))); };
    if (bak) row('這台換掉前的進度', sumS(bak.state) + '（' + when(bak.savedAt) + ' 收的）', () => { bak.state.cloud = g.S.cloud; replaceWith(g.slot, g.S, bak.state); });
    if (old.ok) row('雲端被蓋掉的上一份', sumOf(old.info.meta) + '（' + when(old.info.at) + ' 存的）', () => replaceWith(g.slot, g.S, old.state));
    if (!bak && !old.ok) body.append(h('p', {}, '目前沒有被換掉的進度。'));
  });
}

/* 標題畫面「☁ 用鑰匙讀雲端存檔」：放進空的那一格（都滿就問要不要蓋第 3 格） */
export function titleJoin(target: Slot, taken: boolean, done: () => void) {
  const inp = h('input', { type: 'text', placeholder: 'ABCD-EFGH-JKLM', autocapitalize: 'characters' }) as HTMLInputElement;
  sheet('☁ 用鑰匙讀雲端存檔', h('div', {}, h('p', {}, '輸入在另一台「☁ 雲端存檔」看到的存檔鑰匙。會放進存檔 ' + target + (taken ? '（會蓋掉原本的，原本的收進備份）' : '') + '，之後這台也會自動同步。'), inp), [
    { text: '下載', cls: 'main', onClick: () => {
      const k = cleanKey(inp.value); if (!k) { toast('鑰匙是 12 個英文字母和數字'); return false; }
      toast('下載中…');
      cloudGet(k).then(async (r) => {
        if (!r.ok) { toast(r.why || '下載失敗'); return; }
        if (taken) { const old = await loadSlot(target).catch(() => null); if (old) await saveBak(target, old); }
        await saveSlot(target, r.state); toast('下載好了：' + sumS(r.state)); done();
      });
    } },
    { text: '取消', cls: 'ghost' }
  ]);
}

/* 標題畫面按「繼續」：雲端比較新就問 */
export function openChoice(S: GameState, c: CloudInfo, useCloud: () => void, useLocal: () => void) {
  sheet('☁ 雲端有比較新的進度', h('div', {},
    h('p', {}, '另一台裝置後來存到了雲端。要讀哪一份？沒選的那份會留著，之後可以在選單「☁ 雲端存檔」救回。'),
    h('p', {}, h('b', {}, '雲端：'), sumCloud(c)),
    h('p', {}, h('b', {}, '這台：'), sumS(S))), [
    { text: '讀雲端的', cls: 'main', onClick: useCloud },
    { text: '用這台的', onClick: useLocal }
  ]);
}

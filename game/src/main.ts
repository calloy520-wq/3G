import { LOOKS, genderOf, type Gender, type LookId } from './data/looks';
import { setGender } from './core/gender';
import { dateText, moneyText } from './core/calendar';
import { askPersist, deleteSlot, importText, listSlots, loadSlot, saveBak, saveSlot, type Slot, SLOTS } from './core/save';
import { cloudGet, cloudNewer, cloudPush } from './core/cloud';
import { openChoice, titleJoin } from './scenes/cloud';
import { newGame, type GameState } from './core/state';
import { Game, warmImages } from './game';
import { h, sheet, toast } from './ui/ui';
import { takeResume } from './update';
import { initAudio, setAudioPrefs } from './audio';
import { settings } from './scenes/extra';

initAudio(); setAudioPrefs(settings());   /* 標題畫面第一次點擊就解鎖聲音 */

const title = document.getElementById('title')!;
let game: Game | null = null;

function play(S: GameState, slot: Slot) {
  title.hidden = true;
  setGender(genderOf(S.look));
  warmImages(S.look);
  game = new Game(S, slot, showTitle);
  game.start();
}

async function showTitle() {
  game = null;
  title.hidden = false; title.innerHTML = '';
  title.append(h('h1', {}, '三國小農場'), h('div', { class: 'sub' }, '桃源鎮的田園日子'));
  let slots: Awaited<ReturnType<typeof listSlots>>;
  try { slots = await listSlots(); } catch { title.append(h('p', { class: 'sub' }, '這個瀏覽器不能存檔（可能是無痕模式），請換一般模式開啟。')); return; }
  SLOTS.forEach((slot, i) => {
    const info = slots[i];
    const row = h('div', { class: 'slot' });
    if (info) {
      row.append(h('div', { class: 'info' }, h('b', {}, info.name), h('br'), dateText(info.day) + '・' + moneyText(info.money)));
      const go = h('button', { class: 'main' }, '繼續'); go.onclick = async () => { const S = await loadSlot(slot); if (S) openWithCloud(S, slot); };
      const del = h('button', { class: 'ghost' }, '刪除'); del.onclick = () => sheet('刪除存檔 ' + slot, '確定要刪掉「' + info.name + '」的存檔嗎？刪了就救不回來（除非妳有匯出備份）。', [
        { text: '刪除', cls: 'main', onClick: () => { deleteSlot(slot).then(showTitle); } }, { text: '取消', cls: 'ghost' }]);
      row.append(go, del);
    } else {
      row.append(h('div', { class: 'info' }, '存檔 ' + slot + '：空的'));
      const nw = h('button', { class: 'main' }, '新遊戲'); nw.onclick = () => newGameForm(slot);
      row.append(nw);
    }
    title.append(row);
  });
  const imp = h('button', { class: 'ghost' }, '匯入備份'); imp.onclick = () => importForm(slots);
  const cl = h('button', { class: 'ghost' }, '☁ 用鑰匙讀雲端存檔'); cl.onclick = () => { const t = (SLOTS.find((s, i) => !slots[i]) ?? 3) as Slot; titleJoin(t, !!slots[t - 1], showTitle); };
  title.append(h('div', { class: 'links' }, imp, cl));
}

/* 雲端存檔（她 12-19）：有鑰匙的存檔，打開前看雲端有沒有別台後來存的；連不上就直接玩 */
let opening = false;
async function openWithCloud(S: GameState, slot: Slot) {
  if (opening) return; opening = true;
  try {
    const c = S.cloud ? await cloudNewer(S).catch(() => null) : null;
    if (!c) return play(S, slot);
    openChoice(S, c, () => { cloudGet(S.cloud!).then(async (r) => {
      if (!r.ok) { toast('下載失敗：' + (r.why || '先用這台的')); return play(S, slot); }
      await saveBak(slot, S); await saveSlot(slot, r.state); play(r.state, slot);
    }); }, () => { cloudPush(S, true).then((r) => { if (!r.ok) toast('雲端這次沒換成這台的：' + (r.why || '晚點再試')); }); play(S, slot); });
  } finally { opening = false; }
}

function newGameForm(slot: Slot) {
  let look: LookId = 'player', g: Gender = 'f', design = false;
  const name = h('input', { type: 'text', maxlength: '8', placeholder: '名字' }) as HTMLInputElement;
  const grid = h('div', { class: 'looks' });
  /* 先選女主角／男主角（12-17 她加回），再選那個性別的樣子 */
  const sex = h('div', { class: 'sexrow' }), intro = h('p', {});
  const fill = () => {
    intro.textContent = (g === 'm' ? '你' : '妳') + '從遠方來到桃源鎮，接手了鎮外一塊荒廢的田。';
    grid.innerHTML = '';
    for (const L of LOOKS.filter((x) => x.g === g)) {
      const el = h('div', { class: 'item' + (L.id === look ? ' on' : '') }, h('img', { src: './assets/chibi/' + L.id + '/walk.webp', alt: '' }), L.name);
      el.onclick = () => { look = L.id; design = false; grid.querySelectorAll('.item').forEach((n) => n.classList.remove('on')); el.classList.add('on'); };
      grid.appendChild(el);
    }
    /* 自己設計（她 12-17）：開場演完就開裁縫台，第一套免費；她電腦沒開畫不成，就先用這個性別的第一套 */
    const me = h('div', { class: 'item design' + (design ? ' on' : '') }, h('div', { class: 'spark' }, '✨'), '自己設計');
    me.onclick = () => { design = true; look = LOOKS.find((x) => x.g === g)!.id; grid.querySelectorAll('.item').forEach((n) => n.classList.remove('on')); me.classList.add('on'); };
    grid.appendChild(me);
    sex.innerHTML = '';
    for (const [k, t] of [['f', '👧 女主角'], ['m', '👦 男主角']] as [Gender, string][]) {
      const b = h('button', { class: k === g ? 'main' : 'ghost' }, t);
      b.onclick = () => { if (g === k) return; g = k; look = LOOKS.find((x) => x.g === k)!.id; fill(); };
      sex.appendChild(b);
    }
  };
  fill();
  sheet('新遊戲', h('div', {}, intro, name, sex, h('p', {}, '選一套樣子：'), grid), [
    { text: '開始', cls: 'main', onClick: () => {
      const S = newGame(name.value, look);
      if (design) S.tips.design = 1;
      saveSlot(slot, S).then(() => { askPersist(); play(S, slot); });
    } },
    { text: '取消', cls: 'ghost' }
  ]);
}

function importForm(slots: Awaited<ReturnType<typeof listSlots>>) {
  const ta = h('textarea', { placeholder: '把匯出的備份文字貼在這裡' }) as HTMLTextAreaElement;
  const file = h('input', { type: 'file', accept: '.json,application/json' }) as HTMLInputElement;
  file.onchange = () => { const f = file.files?.[0]; if (f) f.text().then((t) => { ta.value = t; }); };
  const target = (SLOTS.find((s, i) => !slots[i]) ?? 3) as Slot;
  sheet('匯入備份', h('div', {}, h('p', {}, '選備份檔，或貼上備份文字。會放進存檔 ' + target + (slots[target - 1] ? '（會蓋掉原本的）' : '') + '。'), file, ta), [
    { text: '匯入', cls: 'main', onClick: () => {
      try { const S = importText(ta.value); saveSlot(target, S).then(() => { toast('匯入好了'); showTitle(); }); }
      catch (e) { toast((e as Error).message); return false; }
    } },
    { text: '取消', cls: 'ghost' }
  ]);
}

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {});
/* 換地圖時自動更新到新版後，直接接著玩剛才那一格（update.ts） */
const resume = takeResume();
if (resume) loadSlot(resume.slot).then((S) => { if (!S) return showTitle(); play(S, resume.slot); if (resume.hand.length) game?.keepHand(resume.hand); if (resume.morning) setTimeout(() => game?.morning(), 300); }).catch(() => showTitle());
else showTitle();

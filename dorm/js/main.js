// 畫面：樓層／聊天／相簿／我的。內容全部從 content/ 讀，這裡不寫死角色。
import { CHARACTERS, CHAR, PLACE, FLOOR, stageOf, STAGES } from './content/index.js';
import { load, save, newSave } from './state.js';
import { slotOf, SLOTS, whereIs, whoIsAt } from './world.js';
import { send } from './chat.js';

let S = load();
let talkTo = null;        // 現在聊天對象 id
let busy = false;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- 圖片 ----------
const imgOk = {};
function probe(url) {
  if (url in imgOk) return Promise.resolve(imgOk[url]);
  return new Promise((res) => { const i = new Image(); i.onload = () => res(imgOk[url] = true); i.onerror = () => res(imgOk[url] = false); i.src = url; });
}
function outfitFor(c, placeId, d = new Date()) {
  const p = PLACE[placeId];
  if (!p) return 'home';
  if (p.id === 'rooftop' || p.kind === 'out') return 'out';
  const wd = d.getDay(), slot = slotOf(d);
  if (slot === 'evening' && wd >= 1 && wd <= 5 && (p.id === 'kitchen' || p.id === 'lounge')) return 'work';
  return 'home';
}
async function spriteUrl(c, outfit, expr) {
  const tries = [outfit + '_' + expr, outfit + '_smile', 'home_' + expr, 'home_smile'];
  for (const t of tries) { const u = 'assets/chars/' + c.id + '/' + t + '.webp'; if (await probe(u)) return u; }
  return '';
}
const faceUrl = (c) => 'assets/chars/' + c.id + '/home_smile.webp';
function avatar(c, cls = 'av') {
  return '<span class="' + cls + '" style="background-color:' + c.color + ';background-image:url(' + faceUrl(c) + ');background-size:260%;"></span>';
}

// ---------- 共用 ----------
function toast(t) {
  const d = document.createElement('div'); d.textContent = t; $('#toast').appendChild(d); setTimeout(() => d.remove(), 2700);
}
function hearts(n) {
  for (let i = 0; i < Math.min(n, 3); i++) {
    const h = document.createElement('div'); h.className = 'heart-fly'; h.textContent = '💗';
    h.style.left = (40 + Math.random() * 20) + '%'; h.style.top = '40%'; h.style.animationDelay = (i * .15) + 's';
    document.body.appendChild(h); setTimeout(() => h.remove(), 1600);
  }
}
function modal(html, onReady) {
  const m = $('#modal'); m.innerHTML = '<div class="sheet">' + html + '</div>'; m.hidden = false;
  if (onReady) onReady(m);
}
function closeModal() { $('#modal').hidden = true; }
function persist() { save(S); }

function tickHeader() {
  const d = new Date(), slot = slotOf(d);
  $('#slot').textContent = SLOTS[slot];
  $('#time').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  document.body.classList.toggle('night', slot === 'evening' || slot === 'night');
  const p = PLACE[S.me.at];
  $('#where').textContent = '📍 ' + (p ? p.label : '走廊');
}

function tab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.id === 'v-' + name));
  ({ floor: renderFloor, scene: renderScene, album: renderAlbum, me: renderMe })[name]();
}

// ---------- 樓層 ----------
function doorState(p) {
  if (p.kind !== 'room') return '';
  if (p.owner === 'me') return '<span class="door">我的房間</span>';
  const c = CHAR[p.owner]; const w = whereIs(c, S);
  if (w.at === p.id) return '<span class="door">' + (slotOf() === 'night' && !w.followed ? '在家・夜貓' : '在家') + '</span>';
  return '<span class="door">' + (w.at ? '不在' : '外出') + '</span>';
}
function renderFloor() {
  const rows = FLOOR.map((row) => '<div class="row" style="grid-template-columns:repeat(' + row.length + ',1fr)">' + row.map((id) => {
    const p = PLACE[id], here = whoIsAt(id, S);
    const who = here.map((c) => '<span class="chip">' + avatar(c) + esc(c.name) + '</span>').join('') + (S.me.at === id ? '<span class="chip me"><span class="av">我</span>妳</span>' : '');
    return '<button class="cell' + (S.me.at === id ? ' here' : '') + '" data-go="' + id + '"><span class="bgimg" style="background-image:url(assets/places/' + id + '.webp)"></span>' + doorState(p) +
      '<div class="ic">' + p.icon + '</div><div class="nm">' + esc(p.name) + '</div><div class="lb">' + esc(p.kind === 'room' ? p.label : '') + '</div><div class="who">' + who + '</div></button>';
  }).join('') + '</div>').join('');
  const away = CHARACTERS.map((c) => ({ c, w: whereIs(c, S) })).filter((x) => !x.w.at).map((x) => esc(x.c.name) + '：' + esc(x.w.away)).join('<br>');
  $('#v-floor').innerHTML = '<div class="floor-title"><h2>三樓</h2><small>點一個地方走過去</small></div>' + rows +
    (away ? '<div class="away">🚪 不在公寓<br>' + away + '</div>' : '') +
    '<div class="row" style="grid-template-columns:1fr"><button class="cell" data-go="store" style="min-height:64px"><span class="ic">🏪</span> <b>樓下便利商店</b><div class="lb">買點宵夜、小禮物（之後開放）</div></button></div>';
}

function goTo(id) {
  const p = PLACE[id];
  if (!p) return;
  if (p.kind === 'out') { toast('便利商店之後開放喔'); return; }
  if (p.kind === 'room' && p.owner !== 'me') {
    const c = CHAR[p.owner], aff = S.chars[c.id].aff;
    if (whereIs(c, S).at !== p.id) { toast(c.name + '不在房間'); return; }
    if (aff < 30) { toast('跟' + c.name + '還不太熟，不好意思直接進她房間（好感 30）'); return; }
  }
  S.me.at = id; persist();
  const here = whoIsAt(id, S);
  talkTo = here.length ? (here.find((c) => c.id === talkTo) || here[0]).id : null;
  tickHeader();
  tab('scene');
}

// ---------- 聊天 ----------
function fmt(t) {
  return esc(t).replace(/（([^（）]*)）/g, '<span class="act">（$1）</span>');
}
async function renderScene() {
  const v = $('#v-scene'), p = PLACE[S.me.at], here = whoIsAt(S.me.at, S);
  if (!here.find((c) => c.id === talkTo)) talkTo = here[0] ? here[0].id : null;
  const bgUrl = 'assets/places/' + S.me.at + '.webp';
  const hasBg = await probe(bgUrl);
  if (!talkTo) {
    const elsewhere = CHARACTERS.map((c) => ({ c, w: whereIs(c, S) })).filter((x) => x.w.at);
    v.innerHTML = '<div class="stage">' + (hasBg ? '<div class="bg" style="background-image:url(' + bgUrl + ')"></div>' : '<div class="bg fallback">' + (p ? p.icon : '🚪') + '</div>') + '<div class="shade"></div></div>' +
      '<div class="empty"><b>' + esc(p ? p.label : '這裡') + '現在沒有人。</b><br>' +
      (elsewhere.length ? elsewhere.map((x) => '<button class="goto" data-go="' + x.w.at + '">' + esc(x.c.name) + '在' + esc(PLACE[x.w.at].label) + ' →</button>').join('') : '大家都出門了，晚點再來看看吧。') + '</div>';
    return;
  }
  const c = CHAR[talkTo], st = S.chars[c.id], stage = stageOf(st.aff);
  const sp = await spriteUrl(c, outfitFor(c, S.me.at), st.expr || 'smile');
  const log = st.log.length ? st.log.map((m) => m.who === 'me' ? '<div class="msg me">' + fmt(m.t) + '</div>' : '<div class="msg her">' + fmt(m.t) + '</div>').join('') :
    '<div class="msg sys">和' + esc(c.name) + '打聲招呼吧</div>';
  v.innerHTML = '<div class="stage">' + (hasBg ? '<div class="bg" style="background-image:url(' + bgUrl + ')"></div>' : '<div class="bg fallback">' + p.icon + '</div>') +
    (sp ? '<img class="sprite" id="sprite" src="' + sp + '" alt="">' : '<div class="silhouette" style="background:' + c.color + '"></div>') + '<div class="shade"></div>' +
    '<div class="who-bar"><div class="namecard"><b>' + esc(c.name) + '</b><small>' + esc(stage.name) + '・' + esc(c.role) + '</small><div class="hearts"><i style="width:' + st.aff + '%"></i></div></div>' +
    (here.length > 1 ? '<div class="switch">' + here.map((x) => '<button data-talk="' + x.id + '" class="' + (x.id === talkTo ? 'on' : '') + '" style="background-color:' + x.color + ';background-image:url(' + faceUrl(x) + ');background-size:260%"></button>').join('') + '</div>' : '') + '</div></div>' +
    '<div class="log" id="log">' + log + '</div>' +
    '<form class="composer" id="composer"><textarea id="say" placeholder="對' + esc(c.name) + '說…" rows="1"></textarea><button id="sendbtn" aria-label="送出">➤</button></form>';
  const L = $('#log'); L.scrollTop = L.scrollHeight;
}

async function doSend() {
  if (busy || !talkTo) return;
  const ta = $('#say'), text = ta.value.trim();
  if (!text) return;
  const c = CHAR[talkTo];
  busy = true; ta.value = ''; $('#sendbtn').disabled = true;
  const L = $('#log');
  L.insertAdjacentHTML('beforeend', '<div class="msg me">' + fmt(text) + '</div><div class="typing" id="typing"><i></i><i></i><i></i></div>');
  L.scrollTop = L.scrollHeight;
  try {
    const { card, fx } = await send(c, S, text);
    persist();
    if (fx.gain > 0) { hearts(fx.gain); toast(c.name + ' 好感 +' + fx.gain); }
    else if (fx.gain < 0) toast(c.name + ' 好感 ' + fx.gain);
    else if (fx.capped) toast('今天跟' + c.name + '聊得夠多了，好感明天再加');
    if (fx.stageUp) setTimeout(() => modal('<div class="big">💞</div><h2>' + esc(c.name) + '・' + esc(fx.stageUp.name) + '</h2><p>' + esc(stageText(c, fx.stageUp)) + '</p><button class="btn pri" id="ok">好</button>', (m) => $('#ok', m).onclick = closeModal), 900);
    await renderScene();
    const sp = $('#sprite'); if (sp) sp.classList.add('pop');
    if (fx.moved) {
      setTimeout(() => modal('<div class="big">' + PLACE[fx.moved].icon + '</div><h2>一起去' + esc(PLACE[fx.moved].label) + '？</h2><p>' + esc(c.name) + '答應跟妳過去。</p><button class="btn pri" id="go">走吧</button> <button class="btn" id="stay">先待著</button>', (m) => {
        $('#go', m).onclick = () => { closeModal(); S.me.at = fx.moved; persist(); talkTo = c.id; tickHeader(); renderScene(); };
        $('#stay', m).onclick = () => { closeModal(); S.chars[c.id].follow = null; persist(); renderScene(); };
      }), fx.stageUp ? 2500 : 400);
    }
    void card;
  } catch (e) {
    $('#typing') && $('#typing').remove();
    L.lastElementChild && L.lastElementChild.remove();
    ta.value = text;
    toast('沒送出去：' + e.message);
  } finally {
    busy = false; const b = $('#sendbtn'); if (b) b.disabled = false;
  }
}
function stageText(c, s) {
  return { 30: '妳們變成朋友了。現在可以進她房間找她。', 50: '空氣好像有點不一樣了……', 80: '妳們在一起了。' }[s.key] || '';
}

// ---------- 相簿 ----------
function renderAlbum() {
  const sec = CHARACTERS.map((c) => {
    const mine = S.album.filter((a) => a.who === c.id);
    const tiles = mine.map((a) => '<div class="tile" data-img="' + a.id + '"></div>').join('') + Array.from({ length: Math.max(0, 6 - mine.length) }, () => '<div class="tile locked">🔒</div>').join('');
    return '<h3 class="sec">' + esc(c.name) + '（' + mine.length + '）</h3><div class="grid">' + tiles + '</div>';
  }).join('');
  $('#v-album').innerHTML = '<div class="floor-title"><h2>相簿</h2><small>只存在這支手機</small></div>' + sec +
    '<div class="away">關係越近，她們越願意傳照片給妳。劇情大圖和照片在下一階段開放。</div>';
}

// ---------- 我的 ----------
function renderMe() {
  const rel = CHARACTERS.map((c) => { const st = S.chars[c.id], sg = stageOf(st.aff); return '<div class="rel">' + avatar(c, 'av') + '<div><b>' + esc(c.name) + '</b> <small style="color:var(--ink2)">' + esc(sg.name) + '・' + st.aff + '</small><div class="hearts"><i style="width:' + st.aff + '%"></i></div></div></div>'; }).join('');
  $('#v-me').innerHTML = '<div class="floor-title"><h2>' + esc(S.me.name || '我') + '・302</h2><small>' + STAGES.map((s) => s.name).join(' → ') + '</small></div>' +
    '<div class="panel"><h4>關係</h4>' + rel + '</div>' +
    '<div class="panel"><h4>設定</h4>' +
    '<div class="field">名字<input type="text" id="nm" value="' + esc(S.me.name) + '" maxlength="12"></div>' +
    '<div class="field">成人模式<button class="toggle' + (S.settings.adult ? ' on' : '') + '" id="adult" aria-label="成人模式"></button></div>' +
    '<div class="field">通關密語<input type="password" id="pass" value="' + esc(S.settings.pass) + '" placeholder="沒有就空著"></div>' +
    '<details class="field" style="display:block"><summary style="color:var(--ink2);font-size:13px">進階：伺服器位址</summary><input type="text" id="api" value="' + esc(S.settings.api) + '" placeholder="空白＝這個網站" style="width:100%;margin-top:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg)"></details>' +
    '</div>' +
    '<div class="panel"><h4>存檔</h4><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="export">匯出存檔</button><button class="btn" id="import">匯入存檔</button><button class="btn" id="reset">重新開始</button></div></div>';
  $('#nm').onchange = (e) => { S.me.name = e.target.value.trim(); persist(); };
  $('#adult').onclick = (e) => { S.settings.adult = !S.settings.adult; e.target.classList.toggle('on', S.settings.adult); persist(); };
  $('#pass').onchange = (e) => { S.settings.pass = e.target.value.trim(); persist(); };
  $('#api').onchange = (e) => { S.settings.api = e.target.value.trim(); persist(); };
  $('#export').onclick = async () => { const t = JSON.stringify(S); try { await navigator.clipboard.writeText(t); toast('存檔已複製'); } catch (e) { modal('<h2>存檔</h2><p>全選複製起來</p><textarea style="width:100%;height:140px">' + esc(t) + '</textarea><button class="btn" id="ok">關閉</button>', (m) => $('#ok', m).onclick = closeModal); } };
  $('#import').onclick = () => modal('<h2>匯入存檔</h2><textarea id="imp" style="width:100%;height:140px"></textarea><p></p><button class="btn pri" id="ok">匯入</button> <button class="btn" id="no">取消</button>', (m) => {
    $('#no', m).onclick = closeModal;
    $('#ok', m).onclick = () => { try { const x = JSON.parse($('#imp', m).value); localStorage.setItem('dorm.save', JSON.stringify(x)); S = load(); closeModal(); toast('匯入完成'); renderMe(); } catch (e) { toast('格式不對'); } };
  });
  $('#reset').onclick = () => modal('<h2>重新開始？</h2><p>關係和聊天紀錄都會清掉，沒辦法復原。</p><button class="btn pri" id="ok">確定重來</button> <button class="btn" id="no">取消</button>', (m) => {
    $('#no', m).onclick = closeModal;
    $('#ok', m).onclick = () => { S = newSave(); persist(); closeModal(); welcome(); tab('floor'); };
  });
}

// ---------- 開場 ----------
function welcome() {
  if (S.me.name) return;
  modal('<div class="big">🔑</div><h2>歡迎搬進三樓</h2><p>302 是妳的房間。隔壁 301 住著尹玲瓏，303 住著白芷。<br>先告訴大家妳叫什麼名字吧。</p><input id="who" placeholder="妳的名字" maxlength="12"><button class="btn pri" id="ok">搬進去</button>', (m) => {
    const go = () => { const n = $('#who', m).value.trim(); if (!n) return; S.me.name = n; persist(); closeModal(); toast('歡迎，' + n + '！'); renderFloor(); };
    $('#ok', m).onclick = go; $('#who', m).onkeydown = (e) => { if (e.key === 'Enter') go(); };
  });
}

// ---------- 事件綁定 ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab],[data-go],[data-talk]');
  if (!t) return;
  if (t.dataset.tab) tab(t.dataset.tab);
  else if (t.dataset.go) goTo(t.dataset.go);
  else if (t.dataset.talk) { talkTo = t.dataset.talk; renderScene(); }
});
document.addEventListener('submit', (e) => { if (e.target.id === 'composer') { e.preventDefault(); doSend(); } });
document.addEventListener('keydown', (e) => { if (e.target.id === 'say' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); doSend(); } });

// ---------- 手機「上一頁」：先關彈窗 → 回樓層 → 最上層才問要不要離開 ----------
let leaving = false;
function guard() { history.pushState({ dorm: 1 }, ''); }
window.addEventListener('popstate', () => {
  if (leaving) return;
  if (!$('#modal').hidden) { closeModal(); guard(); return; }
  const cur = document.querySelector('.view.on');
  if (cur && cur.id !== 'v-floor') { tab('floor'); guard(); return; }
  modal('<div class="big">🌙</div><h2>要離開三樓嗎？</h2><p>進度都存在這支手機裡，下次打開會接著玩。</p><button class="btn pri" id="stay">留下來</button> <button class="btn" id="leave">離開</button>', (m) => {
    $('#stay', m).onclick = () => { closeModal(); guard(); };
    $('#leave', m).onclick = () => { leaving = true; closeModal(); history.back(); };
  });
});
history.replaceState({ dorm: 0 }, '');
guard();

tickHeader();
setInterval(() => { tickHeader(); if ($('#v-floor').classList.contains('on')) renderFloor(); }, 30000);
renderFloor();
welcome();

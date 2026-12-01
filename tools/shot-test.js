// 開發用（不推 GAS）：只跑文字，不送 NovelAI。照遊戲流程 聊天 AI → 新導演 farmShot_（選擇題）→ farmShotPrompt_ 組提示詞，
// 把導演選的分鏡卡跟每題的標準答案（expect）逐格比對，算選對率。
// 用法：node tools/shot-test.js [題庫.json] [--only 關鍵字] [--view pov|third|both] [--n 每題跑幾次] [--out 資料夾] [--par 6] [--fixed]
//   --fixed：題目自帶 reply／card 時不叫聊天 AI，只測導演（同一份劇情重跑，才分得出是聊天寫歪還是導演讀錯）
// 題目欄位：k 代號、ids 角色（逗號）、m 玩家說的話、mode one|couple|family|spa|bed|feast、place、time、single（未婚）、aff、adult、
//          expect：{ 欄位: 值 或 [可接受的值…] }，people 人數寫 n，某人的穿著寫 wear。她拒絕（refuse）時只比 refuse。
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2), opt = { view: 'both', n: 1, par: 6 };
let file = path.join(__dirname, 'shot-cases.json');
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--fixed') opt.fixed = true; else if (a.startsWith('--')) opt[a.slice(2)] = argv[++i]; else file = a; }
const outDir = opt.out || fs.mkdtempSync(path.join(os.tmpdir(), 'shot-'));
fs.mkdirSync(outDir, { recursive: true });
const cases = JSON.parse(fs.readFileSync(file, 'utf8')).filter(c => !opt.only || String(opt.only).split(',').some(w => c.k.includes(w)));
const run = (fn, args, tag) => new Promise((res, rej) => {
  const dir = path.join(outDir, 'or-' + tag); fs.mkdirSync(dir, { recursive: true });
  execFile('node', [path.join(__dirname, 'real-ai.js'), 'x', fn, ...args.map(a => typeof a === 'string' ? a : JSON.stringify(a))], { env: Object.assign({}, process.env, { FULL: '1', OUTDIR: dir }), maxBuffer: 64 << 20 },
    (e, so, se) => { if (e) return rej(new Error(String(se || e).slice(0, 400))); try { res(JSON.parse(so)); } catch (x) { rej(new Error('bad json: ' + so.slice(0, 200))); } });
});
const NAMES = {}; fs.readFileSync(path.join(__dirname, '..', 'FarmServer.js'), 'utf8').replace(/\n  (\w+): \{ name: '([^']+)'/g, (m, id, n) => { NAMES[id] = n; });
const LOOK = { gender: 'f', base: 'a', body: 'short black hair, bob cut, blunt bangs, brown eyes', outfit: 'light blue hanfu, white sash', wear: '淡藍襦裙' };
const PLACE = { one: '', couple: '', family: '', spa: '玩家家的溫泉，全家一起泡湯', bed: '玩家家裡的臥房，夜裡同床', feast: '香凝閣，成親後的家宴（夜晚、一桌菜、燈籠、琵琶聲）' };
async function one(c, view, rep) {
  const ids = c.ids.split(','), mode = c.mode || 'one', name = '阿禾', tag = c.k + '-' + view + '-' + rep, adult = !!c.adult;
  const married = !c.single, mem = { summary: c.summary != null ? c.summary : married ? '已成婚一段時間，感情穩定、彼此熟悉' : '', turns: c.turns || [], aff: c.aff != null ? c.aff : 100, joined: married, married };
  const common = { adult, heat: 'std', gender: 'f', spouses: married ? ids.map((id, i) => ({ id, day: 1 + i })) : [], clock: c.time || '春天 下午 15:00' };
  const place = c.place || PLACE[mode];
  let lead, reply, card = null, others, focus = '';
  if (opt.fixed && c.reply) { lead = ids[0]; reply = c.reply; card = c.card || null; others = ids.slice(1); }
  else if (mode === 'one') {
    const r = await run('farmChat', [name, ids[0], c.m, Object.assign({}, mem, common, { place })], tag + '-chat');
    lead = ids[0]; reply = r.reply; card = r.card || null; others = ids.slice(1);
  } else {
    const ctxs = {}; ids.forEach(id => { ctxs[id] = mem; });
    const r = await run('farmGroupChat', [name, ids, c.m, ctxs, Object.assign({ kind: mode, place }, common)], tag + '-chat');
    const lines = r.lines || []; lead = lines[0].id; others = lines.slice(1).map(l => l.id);
    reply = lines.map(l => (NAMES[l.id] || l.id) + '：' + l.reply).join(' ');
    card = r.card || (r.pos ? { pos: r.pos } : null);
  }
  const ctx = { msg: c.m, reply, place, time: c.time || '春天 下午 15:00', view, look: LOOK, others, card, pname: name, focus };
  const js = '(function(){var c=' + JSON.stringify(ctx) + ';var s=farmShot_(FARM_CAST_[' + JSON.stringify(lead) + '],' + JSON.stringify(lead) + ',c,' + adult + ');return {shot:s,out:farmShotPrompt_(s,c,c.look)};})()';
  const d = await run('--eval', [js], tag + '-shot');
  return { k: c.k, view, rep, m: c.m, reply, card, shot: d.shot, out: d.out };
}
function judge(c, r) {
  const s = r.shot, bad = [];
  if (!s) return ['導演失敗'];
  const e = Object.assign({}, c.expect || {}), ok = (want, got) => Array.isArray(want) ? want.includes(got) : want === got;
  if (e.refuse === undefined) e.refuse = false;
  if (s.refuse !== e.refuse && e.refuse !== 'any') return ['refuse=' + s.refuse];
  if (s.refuse) return [];
  for (const k of Object.keys(e)) {
    if (k === 'refuse') continue;
    if (k === 'n') { if (!ok(e.n, s.people.length)) bad.push('人數=' + s.people.length); continue; }
    if (k === 'wear') { const w = s.people.map(p => p.wear); if (!w.every(x => ok(e.wear, x))) bad.push('wear=' + w.join('/')); continue; }
    if (k === 'roles') { const w = s.people.map(p => p.role).sort().join(','); if (!ok(e.roles, w)) bad.push('roles=' + w); continue; }
    if (k === 'alt') continue;
    if (!ok(e[k], s[k])) bad.push(k + '=' + s[k]);
  }
  /* alt：整組替代答案（同一句劇情有兩種合理讀法） */
  if (bad.length && Array.isArray(e.alt)) for (const a of e.alt) if (!judge(Object.assign({}, c, { expect: Object.assign({ refuse: e.refuse }, a) }), r).length) return [];
  return bad;
}
(async () => {
  const views = opt.view === 'both' ? ['pov', 'third'] : [opt.view], jobs = [];
  for (const c of cases) for (const v of views) for (let i = 0; i < Number(opt.n); i++) jobs.push({ c, v, i });
  const results = []; let idx = 0;
  await Promise.all(Array(Number(opt.par)).fill(0).map(async () => {
    while (idx < jobs.length) { const j = jobs[idx++]; let r; try { r = await one(j.c, j.v, j.i); } catch (e) { r = { k: j.c.k, view: j.v, rep: j.i, err: String(e.message || e) }; }
      r.bad = r.err ? ['錯誤：' + r.err] : judge(j.c, r); results.push(r); process.stderr.write(r.bad.length ? 'x' : '.'); }
  }));
  results.sort((a, b) => a.k.localeCompare(b.k) || a.view.localeCompare(b.view) || a.rep - b.rep);
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 1));
  console.log();
  for (const v of views) { const rs = results.filter(r => r.view === v); console.log(v + '：' + rs.filter(r => !r.bad.length).length + '/' + rs.length); }
  for (const r of results.filter(r => r.bad.length)) console.log('✗ ' + r.k + ' [' + r.view + '] ' + r.bad.join('、') + '\n   玩家：' + r.m + '\n   回覆：' + String(r.reply || '').slice(0, 160) + '\n   導演：' + (r.shot ? r.shot.moment + ' → ' + [r.shot.shot, r.shot.doer, r.shot.by, r.shot.part, r.shot.behind ? 'behind' : '', 'over:' + r.shot.over, r.shot.stage, r.shot.partner].filter(Boolean).join(' ') : ''));
  console.log('詳細：' + path.join(outDir, 'results.json'));
})();

/* 邀請碼閘門（她 12-19 選方案 1）：/api/chat 和 /api/draw 都先過這裡，碼不對就不叫 AI、不碰她的電腦。
   正確的碼放 Cloudflare Worker 機密 INVITE（可逗號分隔好幾組，大小寫不分），絕不寫進任何檔案；沒設 INVITE＝全部擋。
   瀏覽器把碼放在 header x-invite（encodeURIComponent 過，中文也行）。embed-deploy.mjs 把這段貼進 worker.js。 */
export function invOk(req, env) {
  const codes = String(env.INVITE || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  let c = ''; try { c = decodeURIComponent(req.headers.get('x-invite') || ''); } catch { c = ''; }
  c = c.trim().toLowerCase();
  return !!c && codes.includes(c);
}
/* 沒過閘門時的回答：聊天的 ping 回空名單（按鈕不出現），其他一律 err:'invite' */
export async function invLocked(req, kind) {
  const json = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (kind === 'chat' && req.method === 'POST') { let b = null; try { b = await req.json(); } catch { /* 壞掉的就當一般請求 */ } if (b && b.ping) return json({ ok: true, who: [], inv: false }); }
  return json({ ok: false, err: 'invite', why: kind === 'chat' ? '要邀請碼才能和角色自由聊天' : '畫師只幫有邀請碼的玩家畫：到選單「⚙ 設定」輸入邀請碼' });
}

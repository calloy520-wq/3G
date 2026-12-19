/* 輸入邀請碼的面板（設定、裁縫台、畫這一幕、多聊幾句被擋時共用）。檢查在伺服器做，這裡只存碼、問一次對不對 */
import { inviteCode, invState, setInviteCode } from '../core/invite';
import { recheck } from './aichat';
import { h, sheet, toast } from '../ui/ui';

export function inviteSheet(why = '', after?: () => void) {
  const inp = h('input', { type: 'text', maxlength: '40', placeholder: '輸入邀請碼', class: 'mein', autocomplete: 'off' }) as HTMLInputElement;
  inp.value = inviteCode();
  const st = invState();
  const now = !inviteCode() ? '還沒輸入邀請碼。' : st === true ? '✓ 邀請碼正確，AI 聊天和畫圖都能用。' : st === false ? '✗ 這組邀請碼不對。' : '還沒確認（可能沒網路）。';
  sheet('🔑 邀請碼', h('div', {}, ...(why ? [h('p', {}, why)] : []),
    h('p', {}, '有邀請碼才能用「💬 多聊幾句」（AI 聊天）和畫師（裁縫台當場畫、📷 畫這一幕）。沒有也能照常玩其他所有東西。'),
    inp, h('p', { class: 'pr' }, now)), [
    { text: '確定', cls: 'main', onClick: () => {
      setInviteCode(inp.value.trim());
      void recheck().then((ok) => {
        if (!inp.value.trim()) toast('已清掉邀請碼');
        else if (ok === true) { toast('✓ 邀請碼正確，解鎖 AI 聊天和畫師'); if (after) { setTimeout(after, 0); return; } }
        else toast(ok === false ? '邀請碼不對，再看一下有沒有打錯' : '現在連不上，等有網路再試');
        inviteSheet(why, after);
      });
      return false;
    } },
    { text: '關閉', cls: 'ghost' }]);
}

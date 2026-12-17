/* 部署時從遊戲資料抽出 20 位角色的 AI 人設（不用另外維護一份）：
   名字／身分／性別取自 src/data/cast.ts，個性口吻取自各 talk 檔開頭的註解，說話範例取日常台詞前幾句。 */
import { readFileSync, existsSync } from 'node:fs';

/* fem＝全女版（設定開關）：名字、身分、台詞照 allf/map.json 換回女生版，人設照 allf/ai-who.json，20 位都是女性 */
export function buildChars(dir = 'src', fem = false) {
  const cast = readFileSync(dir + '/data/cast.ts', 'utf8');
  const MAP = fem ? JSON.parse(readFileSync(dir + '/../allf/map.json', 'utf8')) : {};
  const WHO = fem ? JSON.parse(readFileSync(dir + '/../allf/ai-who.json', 'utf8')) : {};
  const F = (t) => MAP[t] ?? t;
  const out = {};
  for (const m of cast.matchAll(/\{ id: '(\w+)', name: '([^']+)', role: '([^']+)'[^}]*?(male: (?:true|M))?\s*\}/g)) {
    const [, id, name0, role0, male0] = m, f = `${dir}/data/talk/${id}.ts`;
    const name = F(name0), role = F(role0), male = !fem && male0;
    if (!existsSync(f)) continue;
    const src = readFileSync(f, 'utf8');
    const head = WHO[id] || (src.match(/\/\*([\s\S]*?)\*\//) || ['', ''])[1].replace(/\s+/g, ' ').replace(/^[^：:]*[：:]/, '').trim();
    const daily = (src.split('daily:')[1] || src).split('again:')[0];
    const lines = [...daily.matchAll(/\bt: '([^']+)'/g)].map((x) => F(x[1])).filter((t) => !t.includes('{') && t.length <= 40).slice(0, 5);
    out[id] = { name, role, male: !!male, who: head, sample: lines.map((t) => '「' + t + '」').join('') };
  }
  return out;
}

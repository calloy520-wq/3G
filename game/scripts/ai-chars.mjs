/* 部署時從遊戲資料抽出 20 位角色的 AI 人設（不用另外維護一份）：
   名字／身分／性別取自 src/data/cast.ts，個性口吻取自各 talk 檔開頭的註解，說話範例取日常台詞前幾句。 */
import { readFileSync, existsSync } from 'node:fs';

export function buildChars(dir = 'src') {
  const cast = readFileSync(dir + '/data/cast.ts', 'utf8');
  const out = {};
  for (const m of cast.matchAll(/\{ id: '(\w+)', name: '([^']+)', role: '([^']+)'[^}]*?(male: (?:true|M))?\s*\}/g)) {
    const [, id, name, role, male] = m, f = `${dir}/data/talk/${id}.ts`;
    if (!existsSync(f)) continue;
    const src = readFileSync(f, 'utf8');
    const head = (src.match(/\/\*([\s\S]*?)\*\//) || ['', ''])[1].replace(/\s+/g, ' ').replace(/^[^：:]*[：:]/, '').trim();
    const daily = (src.split('daily:')[1] || src).split('again:')[0];
    const lines = [...daily.matchAll(/\bt: '([^']+)'/g)].map((x) => x[1]).filter((t) => !t.includes('{') && t.length <= 40).slice(0, 5);
    out[id] = { name, role, male: !!male, who: head, sample: lines.map((t) => '「' + t + '」').join('') };
  }
  return out;
}

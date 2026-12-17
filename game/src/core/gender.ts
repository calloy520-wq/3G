/* 男主角（12-17 她加回）：台詞照女主角寫，顯示前把「叫主角的」稱呼換掉。
   妳→你 全部換（中文「你」對誰都通用，NPC 互稱也不會錯）；姑娘、妹子、老闆娘只換叫主角的那些，鎮上其他姑娘不動。 */
import type { Gender } from '../data/looks';

let cur: Gender = 'f';
export const setGender = (g: Gender) => { cur = g; };
export const isMale = () => cur === 'm';

/* 先換整句片語（長的在前），再用規則換單獨的「姑娘」 */
const PHRASE: [string, string][] = [
  ['姑、姑娘', '公、公子'], ['傻姑娘', '傻小子'], ['這位姑娘', '這位公子'], ['種田的姑娘', '種田的公子'], ['認命的姑娘', '認命的公子'], ['那塊地的姑娘', '那塊地的公子'],
  ['妹子', '小兄弟'], ['……老闆娘，妳來啦', '……老闆，你來啦'], ['「老闆娘，明天', '「老闆，明天'],
  /* 講到主角用「她」的（帳房、街坊）：只換這幾句，其他「她」都是在講鎮上的女生 */
  ['別理她', '別理他'], ['押她織', '押他織'], ['押她的都', '押他的都'], ['離她遠一點', '離他遠一點'], ['她田裡', '他田裡'], ['告她', '告他'], ['就是她？', '就是他？']
];
/* 「姑娘」前面是這些字的，是在講鎮上的某位姑娘（一位白衣姑娘、香凝閣的姑娘、蘇姑娘、三個姑娘…），不換 */
const KEEP_BEFORE = '位個衣輕的家燕蘇徒凝兒月綾哪巾';
const GU = /(.?)姑娘(?!們)/g;

export function gx(t: string): string {
  if (cur !== 'm' || !t) return t;
  for (const [a, b] of PHRASE) if (t.includes(a)) t = t.split(a).join(b);
  t = t.replace(GU, (m, p: string) => (p && KEEP_BEFORE.includes(p) ? m : p + '公子'));
  return t.replace(/妳/g, '你');
}
/* NPC 怎麼叫主角（talk 檔的 call 表）：{名}姑娘→{名}公子、妹子→小兄弟、老闆娘→老闆 */
export function gCall(c: string): string {
  if (cur !== 'm') return c;
  return c.replace('姑娘', '公子').replace('妹子', '小兄弟').replace('老闆娘', '老闆').replace('妳', '你');
}

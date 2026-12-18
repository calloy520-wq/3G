import { SKILLS, SKILL_PERKS, XP_NEED, type SkillId } from '../data/nature';
import type { GameState } from './state';

/* 技能：做事就加經驗，最高 10 級；升級回傳要跳的橫幅文字 */
export function skillLv(S: GameState, k: SkillId): number {
  const xp = S.skills[k] || 0; let lv = 1;
  while (lv < 10 && xp >= XP_NEED[lv + 1]) lv++;
  return lv;
}
/* 升級橫幅排隊（12-18 抓到：經商、巧藝升級的地方沒接橫幅，升了也不知道）：每次升級都排進來，畫面每格拿出來跳；
   已經自己跳過的同一句，banner() 會略過，不會跳兩次 */
const UPS: string[] = [];
export const takeUps = () => UPS.splice(0);
export function gainXp(S: GameState, k: SkillId, n: number): string | null {
  const before = skillLv(S, k);
  S.skills[k] = (S.skills[k] || 0) + n;
  const after = skillLv(S, k);
  if (after <= before) return null;
  const perk = SKILL_PERKS[k][after];
  const text = SKILLS[k].ic + ' ' + SKILLS[k].name + '升到 ' + after + ' 級！' + (perk ? '　' + perk : '');
  UPS.push(text); if (UPS.length > 10) UPS.shift();
  return text;
}
export function addStat(S: GameState, k: string, n = 1) { S.stats[k] = (S.stats[k] || 0) + n; }
export const st = (S: GameState, k: string) => S.stats[k] || 0;
/* 經商：賣東西多拿幾成 */
export function tradeRate(S: GameState): number { return 1 + 0.03 * (skillLv(S, 'trade') - 1); }

import type { CharTalk } from './types';
import { black } from './black';
import { casino } from './casino';
import { lengyue } from './lengyue';
import { madam } from './madam';
import { meier } from './meier';
import { qiandau } from './qiandau';
import { qianmom } from './qianmom';
import { scar } from './scar';
import { xiangning } from './xiangning';
import { xiaotao } from './xiaotao';

/* 之後才登場的 10 位角色的完整台詞（格式和 5 位主要角色一樣）。
   要讓誰登場：把她加進 core/people.ts 的 TALK（例如 { ...TALK, ...LATER } 或只挑幾位）、在 SCHEDULE 排位置，
   再把 data/cast.ts 裡她的 tier 改成 'main'、debut 填第幾天。這個檔案只有資料，不動遊戲邏輯。 */
export const LATER: Record<string, CharTalk> = { xiangning, meier, lengyue, xiaotao, madam, casino, black, scar, qianmom, qiandau };

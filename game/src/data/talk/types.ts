import type { Weather } from '../../core/calendar';

/* 對話資料：全部事先寫好，遊戲不接 AI。
   {名}＝玩家名字；{稱}＝這位角色現在怎麼叫玩家（看好感階段）。who 不寫＝說話的是這位角色；'me'＝玩家；'narr'＝旁白。 */
export type Stage = 'new' | 'friend' | 'close' | 'lover';
export const STAGE_AT: Record<Stage, number> = { new: 0, friend: 30, close: 50, lover: 80 };
export const STAGE_NAME: Record<Stage, string> = { new: '初識', friend: '朋友', close: '曖昧', lover: '戀人' };
export type Slot = 'morning' | 'day' | 'evening';
export type Mood = 'smile' | 'laugh' | 'shy' | 'angry' | 'surprised' | 'cry';

export interface Line { t: string; who?: string; mood?: Mood; cg?: string; cgTitle?: string; }
/* home：只在她平常待的地方才講（店裡、閣裡、自己的攤位）；牽手跟著走、在田裡幫忙、在別張地圖時不講 */
export interface DailyLine extends Line { stage?: Stage[]; season?: number[]; weather?: Weather[]; slot?: Slot[]; home?: boolean; }
export interface ChoiceOpt { t: string; aff: number; reply: Line[]; }
export interface Choice { id: string; minStage?: Stage; q: Line[]; opts: ChoiceOpt[]; }
export interface HeartEvent { id: string; aff: number; title: string; lines: Line[]; }

export interface CharTalk {
  call: Record<Stage, string>;
  intro: Line[];
  daily: DailyLine[];
  again: string[];
  againHome?: string[];   /* 同一天再聊的短句，只在平常待的地方講 */
  hand?: string[];        /* 牽著手時講的話 */
  choices: Choice[];
  events: HeartEvent[];
  gifts: { love: string[]; like: string[]; hate: string[] };
  giftLines: { love: string; like: string; normal: string; hate: string };
}

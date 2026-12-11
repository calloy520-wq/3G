import { hash } from './rng';

export const SEASONS = ['春', '夏', '秋', '冬'] as const;
export const DAYS_PER_SEASON = 30;
export const DAY_START = 6 * 60;      /* 早上 6 點起床 */
export const DAY_END = 26 * 60;       /* 半夜 2 點撐不住倒下 */

export type Weather = 'sun' | 'rain' | 'snow';

export function seasonOf(day: number): number { return Math.floor((day - 1) / DAYS_PER_SEASON) % 4; }
export function dateOf(day: number): number { return ((day - 1) % DAYS_PER_SEASON) + 1; }
export function yearOf(day: number): number { return Math.floor((day - 1) / (DAYS_PER_SEASON * 4)) + 1; }

/* 天氣由日子算出來（不存檔）：開頭三天放晴；春夏秋會下雨，冬天偶爾下雪 */
export function weatherOf(day: number): Weather {
  if (day <= 3) return 'sun';
  const s = seasonOf(day), r = hash(day, 9157);
  if (s === 3) return r < 0.2 ? 'snow' : 'sun';
  const rain = [0.22, 0.3, 0.18][s];
  return r < rain ? 'rain' : 'sun';
}
export const WEATHER_TEXT: Record<Weather, string> = { sun: '晴', rain: '雨', snow: '雪' };

export function clockText(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
export function dateText(day: number): string {
  return '第' + yearOf(day) + '年 ' + SEASONS[seasonOf(day)] + ' ' + dateOf(day) + '日';
}
/* 錢顯示成「貫＋文」：1 貫＝1000 文 */
export function moneyText(wen: number): string {
  const g = Math.floor(wen / 1000), w = wen % 1000;
  return g ? g + ' 貫' + (w ? ' ' + w + ' 文' : '') : w + ' 文';
}

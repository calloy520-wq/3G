/* 12-19 她：「溫室很漂亮，不能進去種花嗎？燕子會給花的種子之類的」
   溫室裡擺一排排花盆，種花不用澆水、四季都開。花種：種子鋪只賣「這季的花」（蘭花四季都有），燕子春夏餵蜉蝣會叼來這季的花種。
   花：fl_<id>（作物類）；花種：fseed_<id>（材料類，跟樹苗一樣不能送人） */
export type FlowerId = 'peony' | 'jasmine' | 'hibiscus' | 'narcissus' | 'orchid';
export interface FlowerDef { name: string; ic: string; seed: number; sell: number; days: number; season: number; }   /* season：哪一季的花（種子鋪那季才賣）；-1＝四季都賣 */
export const FLOWERS: Record<FlowerId, FlowerDef> = {
  peony: { name: '牡丹', ic: '🏵️', seed: 40, sell: 120, days: 5, season: 0 },
  jasmine: { name: '茉莉', ic: '💮', seed: 30, sell: 90, days: 4, season: 1 },
  hibiscus: { name: '芙蓉', ic: '🌺', seed: 35, sell: 100, days: 5, season: 2 },
  narcissus: { name: '水仙', ic: '🌼', seed: 35, sell: 110, days: 5, season: 3 },
  orchid: { name: '蘭花', ic: '🪻', seed: 120, sell: 330, days: 8, season: -1 }
};
export const FLOWER_IDS = Object.keys(FLOWERS) as FlowerId[];
export const isFlower = (k: string): k is FlowerId => k in FLOWERS;
export const FLOWER_YIELD = 2;   /* 一盆開了收 2 朵 */
/* 溫室裡的花盆數：一級 12 盆、加蓋後 30 盆（world/interiors.ts 的 GREEN_ROWS 要跟著對） */
export const POTS: Record<number, number> = { 1: 12, 2: 30 };

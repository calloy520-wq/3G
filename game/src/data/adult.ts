/* 成人模式的劇情（設定裡打開成人模式＋按過「我已滿 18 歲」才會出現；全員成年、兩情相悅）。
   入口：床 → 睡前時光只選一位妻子時，多一顆「💗 共度良宵」。之後要加的成人劇情都放這裡。 */
import type { Line } from './talk/types';

export interface AdultScene { id: string; title: string; lines: Line[]; }
export const ADULT: Record<string, AdultScene[]> = {
  hongling: [
    {
      id: 'x_hongling1', title: '紅燭',
      lines: [
        { who: 'narr', t: '燭火在桌上輕輕晃。紅綾坐在床沿，平常扛槍的手，這會兒卻揪著衣角不放。' },
        { t: '……妳盯著我做什麼。我、我又不是第一次在這裡睡。', mood: 'shy' },
        { who: 'me', t: '可是今天，妳把髮帶解了。' },
        { t: '……熱。解了涼快。', mood: 'angry' },
        { who: 'narr', t: '她嘴硬著，耳根卻紅透了。妳伸手替她把散落的髮絲撥到耳後，指尖擦過她的臉頰，她整個人輕輕一顫。' },
        { t: '師父說……練武的人，不能讓人碰到要害。', mood: 'shy' },
        { t: '可是妳碰的話……我不躲。', mood: 'shy' },
        { who: 'narr', t: '她抓住妳的衣襟，把妳拉近，吻得又急又笨，像在跟誰比快。妳笑出聲，她瞪妳一眼，又更用力地吻上來。' },
        { who: 'narr', t: '外衣一件件落在床邊。燭光把她練武留下的舊疤照得清清楚楚，她想遮，被妳握住了手腕。' },
        { who: 'me', t: '別遮。很好看。' },
        { t: '……笨蛋。哪有人說疤好看的。', mood: 'cry' },
        { who: 'narr', t: '妳低頭，一道一道吻過那些傷痕。她的呼吸亂了，喊妳名字的聲音一次比一次軟，最後連「師父說」都忘了。' },
        { who: 'narr', t: '紅燭燒短了一截又一截。帳子裡只剩交疊的喘息，和她咬著唇也壓不住的低吟。' },
        { who: 'narr', t: '……' },
        { who: 'narr', t: '天快亮的時候，她把臉埋在妳肩窩，手臂環得緊緊的，像怕妳跑掉。' },
        { t: '……我力氣用光了。今天田裡的活，妳自己幹。', mood: 'shy' },
        { t: '騙妳的。我陪妳。……以後每天都陪妳。', mood: 'smile' }
      ]
    }
  ]
};
export const adultFor = (id: string) => ADULT[id] || [];

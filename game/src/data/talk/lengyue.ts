import type { CharTalk } from './types';

/* 冷月：香凝閣劍舞，以前是劍客。話很少很冷，多半三五個字；不說甜話，用動作表示（擋在前面、遞東西、收劍）；
   害羞時不看人。和蘇媚兒是最要好的朋友，叫她「媚兒」。 */
export const lengyue: CharTalk = {
  call: { new: '妳', friend: '妳', close: '{名}', lover: '{名}' },
  intro: [
    { who: 'narr', t: '香凝閣的後院，一位黑衣姑娘正在練劍。劍光一收，她已經看著妳了。' },
    { t: '……有事？' },
    { who: 'me', t: '我是新搬來的{名}，剛才的劍舞很厲害。' },
    { t: '冷月。' },
    { t: '劍不取悅人。……要看，去前面買票。' }
  ],
  daily: [
    { t: '……早。', slot: ['morning'] },
    { t: '有事？', stage: ['new'] },
    { t: '別站那裡。劍不長眼。', home: true, stage: ['new'] },
    { t: '……握鋤頭的手，很穩。還行。', stage: ['new', 'friend'] },
    { t: '雨天地滑。……走路看腳下。', weather: ['rain'] },
    { t: '雪。安靜。……不錯。', weather: ['snow'], mood: 'smile' },
    { t: '春天蝴蝶多。……煩。牠們老往劍上停。', season: [0], mood: 'angry' },
    { t: '秋天月亮好。夜裡練劍，看得清。', season: [2], slot: ['evening'] },
    { t: '……來了。', stage: ['friend'] },
    { t: '要看練劍就看。別出聲。', home: true, stage: ['friend'] },
    { t: '媚兒又把我的劍穗換成粉紅色的。……我沒換回來。懶得換。', stage: ['friend', 'close', 'lover'], mood: 'shy' },
    { t: '前面有客人鬧事。處理了。……沒什麼。', home: true, stage: ['friend', 'close', 'lover'] },
    { t: '茶。……媚兒泡多了，不是特地給妳的。', home: true, stage: ['friend', 'close'], mood: 'shy' },
    { t: '{稱}。……站我旁邊。這裡風小。', stage: ['close'] },
    { t: '今天的劍慢了。……不是妳的關係。是風。', stage: ['close', 'lover'], mood: 'shy' },
    { t: '……我在。', stage: ['lover'], mood: 'smile' },
    { t: '{稱}。田裡的重東西，放著。我來。', stage: ['lover'] }
  ],
  again: ['……', '嗯。', '還有事？', '多嘴。'],
  hand: ['……走。我跟著。', '……手。別放。'],
  choices: [
    {
      id: 'watch', q: [{ t: '……妳一直在看。看得懂？' }],
      opts: [
        { t: '看不懂，但是很好看。', aff: 4, reply: [{ t: '……', mood: 'surprised' }, { t: '好看沒用。……不過，隨妳看。', mood: 'shy' }] },
        { t: '可以教我一招嗎？', aff: 2, reply: [{ t: '先站穩。站一炷香不晃，再說。' }] },
        { t: '我只是路過。', aff: 0, reply: [{ t: '嗯。' }] }
      ]
    },
    {
      id: 'hundred', q: [{ t: '我本來說好，跳滿一百場就走。' }, { t: '……場次簿不見了。妳覺得呢。' }],
      opts: [
        { t: '是有人不想讓妳走吧。', aff: 5, reply: [{ t: '……我知道是誰藏的。', mood: 'shy' }, { t: '我沒去找。', mood: 'smile' }] },
        { t: '我幫妳找？', aff: 1, reply: [{ t: '不必。……多事。', mood: 'angry' }] },
        { t: '那就從頭再數一百場。', aff: 3, reply: [{ t: '……哼。也行。', mood: 'smile' }] }
      ]
    },
    {
      id: 'guard', minStage: 'friend', q: [{ t: '鎮外不太平。妳一個人住田邊。……不怕？' }],
      opts: [
        { t: '有點怕。不過鎮上有妳們在。', aff: 5, reply: [{ t: '……', mood: 'shy' }, { t: '夜裡有動靜，喊一聲。我聽得到。' }] },
        { t: '不怕，我有鋤頭！', aff: 3, reply: [{ t: '……鋤頭。', mood: 'surprised' }, { t: '握法不對。過來，我改。', mood: 'smile' }] },
        { t: '妳在擔心我嗎？', aff: 2, reply: [{ t: '沒有。……問問而已。', mood: 'shy' }] }
      ]
    }
  ],
  events: [
    {
      id: 'drunk', aff: 30, title: '擋在前面',
      lines: [
        { who: 'narr', t: '香凝閣裡，一個喝醉的外地客人拉住妳的袖子，硬要妳陪著喝一杯。' },
        { who: 'narr', t: '妳還沒開口，一隻劍鞘已經橫在妳和那人中間。' },
        { t: '放手。' },
        { who: 'narr', t: '客人被她看了一眼，酒醒了一半，連聲賠不是走了。' },
        { who: 'me', t: '謝謝妳，冷月。' },
        { t: '……不是幫妳。閣裡的規矩。', mood: 'shy' },
        { t: '袖子皺了。……下次站我後面。' }
      ]
    },
    {
      id: 'halfinch', aff: 60, title: '偏了半寸',
      lines: [
        { who: 'narr', t: '月下，冷月在後院練劍。妳在一旁看著，她的劍尖忽然偏了一點，削下半片竹葉。' },
        { t: '……風。', mood: 'shy' },
        { who: 'me', t: '今晚沒有風啊。' },
        { t: '…………' },
        { who: 'narr', t: '她收劍入鞘，背對著妳站了很久。' },
        { t: '我的劍，以前只為一個人舞過。媚兒。' },
        { t: '現在慢了。媚兒說，是因為妳。……我沒否認。', mood: 'shy' },
        { t: '{名}。劍不取悅人。……妳例外。', mood: 'smile' }
      ]
    },
    {
      id: 'ly_e3', aff: 45, title: '教劍',
      lines: [
        { who: 'narr', t: '冷月把一根削好的木劍丟給妳。' },
        { t: '握好。' },
        { who: 'narr', t: '她站到妳身後，握住妳的手腕，調整角度。妳聽見她很輕的呼吸。' },
        { t: '……手抖。', mood: 'shy' },
        { who: 'me', t: '是妳靠太近了。' },
        { t: '……再一次。', mood: 'shy' }
      ]
    },
    {
      id: 'ly_e4', aff: 85, title: '收劍',
      lines: [
        { who: 'narr', t: '月下，冷月練完最後一式，把劍收進鞘裡，走到妳面前。' },
        { t: '以前，劍是為了殺人。' },
        { t: '後來，為了護媚兒。' },
        { t: '……現在，也為了妳。', mood: 'shy' },
        { who: 'narr', t: '她別開臉，把劍穗解下來，塞進妳手裡，轉身就走。耳朵紅得很明顯。' }
      ]
    }
  ],
  gifts: { love: ['fish_mandarin', 'fish_gold', 'k_flute'], like: ['taro', 'tea', 'bamboo', 'fl_narcissus'], hate: ['bug_butterfly'] },
  giftLines: { love: '……給我的？', like: '嗯。收了。', normal: '……放著吧。', hate: '拿走。' }
};

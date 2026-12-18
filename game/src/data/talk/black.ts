import type { CharTalk } from './types';

/* 影七：黑街商人，收貨賣貨（不種田不養魚）。話極少，一句多半不到十個字，常用「……」起頭，只講結論、帶暗示，白話不文言；
   只認錢和信用、不問來路；兜帽不是裝神秘，是怕生、容易臉紅。每天分狄三郎一包瓜子。和香凝閣的小松是一對，小松每天送菜包子來。 */
export const black: CharTalk = {
  call: { new: '妳', friend: '妳', close: '{名}', lover: '{名}' },
  intro: [
    { who: 'narr', t: '黑街的巷子深處，一個戴兜帽的人靠著牆，腳邊放著幾只木箱。' },
    { t: '……買，還是賣？' },
    { who: 'me', t: '我只是路過。我是新搬來的{名}。' },
    { t: '影七。' },
    { t: '……別問來路。問我今天吃了沒，可以。' }
  ],
  daily: [
    { t: '……早。貨還沒到。', home: true, slot: ['morning'] },
    { t: '買，還是賣？', home: true, stage: ['new'] },
    { t: '……巷子深，晚上別一個人來。', home: true, stage: ['new'], slot: ['evening'] },
    { t: '……話說多了。忘掉。', stage: ['new', 'friend'], mood: 'shy' },
    { t: '我收貨，只看貨，不問哪來的。', stage: ['new', 'friend'] },
    { t: '……雨天路爛。貨會晚。', weather: ['rain'] },
    { t: '……雪。腳印藏不住。今天不出門。', weather: ['snow'] },
    { t: '夏夜螢火蟲多。……巷子裡也有。', season: [1], slot: ['evening'], mood: 'smile' },
    { t: '……年底了。帳要清，信用要守。', season: [3] },
    { t: '……妳的價，我算好一點。別說出去。', stage: ['friend'] },
    { t: '明天有雨。……收成先收。', stage: ['friend', 'close'] },
    { t: '三郎今天剝了半包瓜子給我。……他每天都這樣。', stage: ['friend', 'close', 'lover'], mood: 'smile' },
    { t: '……吃了沒？', stage: ['friend', 'close', 'lover'] },
    { t: '{稱}。……等一下，我把手上的放下。', stage: ['close'] },
    { t: '……妳家晚上，點燈嗎？……隨口問。', stage: ['close'], mood: 'shy' },
    { t: '……兜帽？巷子裡沒別人。可以放下。', stage: ['close', 'lover'], mood: 'shy' },
    { t: '{稱}。貨送完了。……我回家了。', stage: ['lover'], mood: 'smile' },
    { t: '……屋簷漏的那塊，補好了。別問什麼時候。', stage: ['lover'] }
  ],
  again: ['……', '嗯。', '……還有？', '說。'],
  hand: ['……走。', '……人多。抓緊。'],
  choices: [
    {
      id: 'ask', q: [{ t: '……妳想問我什麼。問吧。答不答，看我。' }],
      opts: [
        { t: '你今天吃了沒？', aff: 5, reply: [{ t: '…………', mood: 'surprised' }, { t: '……吃了。饅頭。', mood: 'shy' }, { t: '……妳呢。' }] },
        { t: '你是從哪裡來的？', aff: 0, reply: [{ t: '……說過了。別問來路。' }] },
        { t: '沒什麼想問的，只是來看看你。', aff: 3, reply: [{ t: '……看我？', mood: 'surprised' }, { t: '……隨妳。', mood: 'shy' }] }
      ]
    },
    {
      id: 'secret', q: [{ t: '……剛才有人來賣東西。妳看到了。' }, { t: '有人問起，妳怎麼說。' }],
      opts: [
        { t: '我什麼都沒看到。', aff: 5, reply: [{ t: '……嗯。', mood: 'smile' }, { t: '守得住嘴的人，不多。' }] },
        { t: '那要看是誰問。', aff: 2, reply: [{ t: '……還算老實。' }] },
        { t: '那人賣的是什麼啊？', aff: -1, reply: [{ t: '……多嘴。', mood: 'angry' }] }
      ]
    },
    {
      id: 'road', minStage: 'friend', q: [{ t: '我以前送貨。跑過很多地方。' }, { t: '……妳猜，我為什麼留在這。' }],
      opts: [
        { t: '因為這裡有人對你好？', aff: 5, reply: [{ t: '……', mood: 'surprised' }, { t: '收貨的人說了一句「路上小心」。……就這樣。', mood: 'shy' }, { t: '別的地方，沒人說過。' }] },
        { t: '因為這裡生意好做？', aff: 1, reply: [{ t: '……也算。' }] },
        { t: '你不想說也沒關係。', aff: 3, reply: [{ t: '……嗯。下次說。', mood: 'smile' }] }
      ]
    }
  ],
  events: [
    {
      id: 'seeds', aff: 30, title: '一包瓜子',
      lines: [
        { who: 'narr', t: '黑街口，影七把一包瓜子放在狄三郎旁邊，一句話也沒說。三郎剝了一半，又推回來。' },
        { who: 'narr', t: '影七看見妳，從袖子裡又摸出一小包，往妳手裡一塞。' },
        { t: '……多的。' },
        { who: 'me', t: '謝謝。你每天都分給三郎嗎？' },
        { t: '……他幫我看巷口。信用。', mood: 'shy' },
        { t: '妳……上次說「路上小心」。也是信用。', mood: 'shy' },
        { who: 'narr', t: '他把兜帽又往下拉了一點，但妳看見他的耳朵紅了。' }
      ]
    },
    {
      id: 'hood', aff: 60, title: '放下兜帽',
      lines: [
        { who: 'narr', t: '入夜，影七送貨經過妳的農場。妳在門口替他留了一盞燈，他在燈下站了很久。' },
        { t: '……這燈，等誰的。' },
        { who: 'me', t: '等你的。天黑了，怕你看不見路。' },
        { t: '…………', mood: 'surprised' },
        { t: '我送了很多年貨。都是送到別人家門口。燈都是別人的。' },
        { who: 'narr', t: '他慢慢把兜帽放了下來。燈光裡，他的臉紅得很厲害。' },
        { t: '……不是裝神秘。是怕生。會臉紅。', mood: 'shy' },
        { t: '{名}。這盞燈……以後也留著。行嗎。', mood: 'smile' }
      ]
    },
    {
      id: 'yn_e3', aff: 45, title: '……給妳',
      lines: [
        { who: 'narr', t: '黑街轉角，影七把一個小布包放到妳手上，轉身就走。' },
        { who: 'narr', t: '布包裡是一把精巧的小刀，刀柄纏著新的布條。' },
        { t: '……防身。', mood: 'shy' },
        { who: 'me', t: '你特地準備的？' },
        { t: '……順手。', mood: 'shy' },
        { t: '……收著。別讓我擔心。', mood: 'shy' }
      ]
    },
    {
      id: 'yn_e4', aff: 85, title: '兜帽下',
      lines: [
        { who: 'narr', t: '影七把兜帽放下來，露出一張紅透的臉。這次他沒有躲。' },
        { t: '……一直戴著，是怕被看。' },
        { t: '……現在，想給妳看。', mood: 'shy' },
        { who: 'narr', t: '他伸出手，輕輕勾住妳的小指。' },
        { t: '……別說話。就這樣，一下下。', mood: 'shy' }
      ]
    }
  ],
  gifts: { love: ['truffle', 'k_lantern', 'fish_gold'], like: ['bug_firefly', 'fish_mandarin', 'k_candle'], hate: ['egg'] },
  giftLines: { love: '……給我的？……記下了。', like: '……嗯。收了。', normal: '……行。', hate: '……這個，不收。' }
};

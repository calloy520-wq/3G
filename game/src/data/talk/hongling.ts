import type { CharTalk } from './types';

/* 燕紅綾：剛下山的俠女。句子短、直來直往，嘴硬完補一句真話；害羞就兇人；常把「師父說」掛嘴上。 */
export const hongling: CharTalk = {
  call: { new: '喂', friend: '{名}', close: '{名}', lover: '{名}' },
  intro: [
    { who: 'narr', t: '一大早，田邊站著一個紅衣姑娘，肩上扛著一桿長槍，正盯著妳家的籬笆看。' },
    { t: '喂，這塊地是妳的？', mood: 'surprised' },
    { who: 'me', t: '是我的。妳是……？' },
    { t: '燕紅綾。在醉月酒館欠了點酒錢，暫時住鎮上。', mood: 'smile' },
    { t: '師父說，路見不平要出手。妳這塊地雜草長得比人高，看得我不順眼。' },
    { t: '……哼，順手而已。往後田裡有搬不動的石頭，來酒館找我。', mood: 'shy' }
  ],
  daily: [
    { t: '師父說早起練槍，一天才算數。妳也起得挺早嘛。', slot: ['morning'], stage: ['new'] },
    { t: '別看我，我只是路過。……妳家田邊那塊大石頭，我順手搬開了。', slot: ['morning'], stage: ['new', 'friend'] },
    { t: '酒館的酒今天兌了水，柳姊不承認。我舌頭可靈了。', stage: ['new'], slot: ['evening'] },
    { t: '妳叫什麼來著？……{名}。行，記住了。', stage: ['new'] },
    { t: '山下的人什麼都要錢，連喝口熱湯都要。山上可沒這規矩。', stage: ['new'] },
    { t: '下雨天槍桿會滑，師父說要在手上纏布。我纏了，還是滑。', weather: ['rain'] },
    { t: '下雪了。山上這時候，師父會煮一鍋熱酒。……我沒在想家，別亂猜。', weather: ['snow'], mood: 'shy' },
    { t: '夏天熱得要命，槍都燙手。妳田裡的瓜要多澆水，別曬死了。', season: [1] },
    { t: '秋天的風好，適合在屋頂上喝酒。要不要一起？屋頂我包了。', season: [2], stage: ['friend', 'close', 'lover'] },
    { t: '{名}，今天田裡有重活嗎？有就說，我力氣多得沒處用。', stage: ['friend', 'close', 'lover'], slot: ['morning'] },
    { t: '晚上來酒館，我請。……上回欠的那壺，柳姊說記在妳帳上，我不承認。', stage: ['friend', 'close'], slot: ['day', 'evening'], mood: 'laugh' },
    { t: '有人跟妳過不去就跟我說。我罩妳，不收錢。', stage: ['friend', 'close', 'lover'] },
    { t: '妳種的菜比山上的好吃。……我說真的，不是客套。我不會客套。', stage: ['friend', 'close', 'lover'] },
    { t: '天快黑了。……妳要回家了？那、那我送妳到路口。順路而已。', stage: ['close', 'lover'], slot: ['evening'], mood: 'shy' },
    { t: '妳靠那麼近做什麼！……沒事，我臉紅是因為熱。', stage: ['close', 'lover'], mood: 'angry' },
    { t: '師父說，找到值得罩的人，就別走了。……我不走了。', stage: ['lover'], mood: 'shy' },
    { t: '妳的田，就是我的地盤。誰敢踩一腳試試。', stage: ['lover'], mood: 'smile' }
  ],
  again: ['還有事？', '……盯著我做什麼。', '我在呢，又不會跑。', '今天話挺多的嘛，妳。'],
  choices: [
    {
      id: 'master', q: [{ t: '喂，問妳。妳覺得……下山的人，是不是都要找個理由留下來？' }],
      opts: [
        { t: '留下來不需要理由，想留就留。', aff: 4, reply: [{ t: '……想留就留。哼，妳這話，比師父說的還直。我喜歡。', mood: 'smile' }] },
        { t: '妳的理由是欠酒錢吧？', aff: 1, reply: [{ t: '才、才不是！……好吧，一半是。', mood: 'angry' }] },
        { t: '我也不知道耶。', aff: 0, reply: [{ t: '也是。問妳做什麼，妳也是剛來的。' }] }
      ]
    },
    {
      id: 'dark', minStage: 'friend', q: [{ t: '天黑得真快……妳家晚上，會點燈吧？', mood: 'shy' }],
      opts: [
        { t: '會啊，點到天亮都行。妳怕黑？', aff: 2, reply: [{ t: '誰怕了！……我只是、只是問問。', mood: 'angry' }, { t: '……點到天亮的話，那我偶爾去坐坐。', mood: 'shy' }] },
        { t: '我幫妳在路上掛盞燈籠吧。', aff: 5, reply: [{ t: '……妳。', mood: 'surprised' }, { t: '嗯。那就掛。別跟別人說是為了我。', mood: 'shy' }] },
        { t: '省點燈油，早點睡比較好。', aff: -1, reply: [{ t: '……喔。也是。' }] }
      ]
    },
    {
      id: 'drink', q: [{ t: '我剛贏了一罈酒。要不要分妳一碗？' }],
      opts: [
        { t: '好啊，乾杯！', aff: 3, reply: [{ t: '爽快！師父說，跟能喝的人做朋友準沒錯。', mood: 'laugh' }] },
        { t: '我喝茶就好。', aff: 1, reply: [{ t: '茶也行。我陪妳喝茶，妳陪我喝酒，扯平。' }] },
        { t: '大白天喝酒不好吧？', aff: 0, reply: [{ t: '……妳跟白芷講一樣的話。', mood: 'angry' }] }
      ]
    }
  ],
  events: [
    {
      id: 'roof', aff: 30, title: '屋頂上的酒',
      lines: [
        { who: 'narr', t: '傍晚，紅綾不知從哪裡翻上了妳家屋頂，朝妳招手。' },
        { t: '上來。這裡看得到整片田。', mood: 'smile' },
        { who: 'narr', t: '妳爬上去，她遞來一碗酒，自己仰頭喝了一大口。' },
        { t: '師父說，下山先找個值得罩的人。我走了好多地方，都沒找到。' },
        { t: '結果在這裡欠了一屁股酒錢，還幫人拔草。……哈，師父知道一定笑死。', mood: 'laugh' },
        { who: 'me', t: '那妳找到了嗎？值得罩的人。' },
        { t: '……', mood: 'shy' },
        { t: '酒喝完了，下去吧。天要黑了。', mood: 'shy' }
      ]
    },
    {
      id: 'lamp', aff: 60, title: '那盞燈',
      lines: [
        { who: 'narr', t: '夜裡打雷，屋外有人敲門。開門一看，是紅綾，臉色有點白。' },
        { t: '我、我路過。妳家燈還亮著，我就……', mood: 'surprised' },
        { who: 'me', t: '進來坐吧。外面打雷呢。' },
        { t: '……嗯。', mood: 'shy' },
        { who: 'narr', t: '她坐在燈旁邊，一直沒說話，直到雷聲停了。' },
        { t: '我從小怕黑。山上都是師父在隔壁點著燈，我才睡得著。', mood: 'cry' },
        { t: '這事我只跟妳說。妳要是敢笑……', mood: 'angry' },
        { who: 'me', t: '我不笑。以後妳家的燈，換我來點。' },
        { t: '……笨蛋。', mood: 'shy' }
      ]
    }
  ],
  gifts: { love: ['eggplant', 'h_roastc'], like: ['corn', 'wheat', 'rice'], hate: [] },
  giftLines: { love: '茄子！妳怎麼知道我愛吃這個？……今晚烤了，分妳一半。', like: '給我的？……行，收下了。謝啦。', normal: '嗯？喔，謝了。', hate: '這個……妳自己留著吧。' }
};

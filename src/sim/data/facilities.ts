import type { FacilityKey } from '../types';

export interface FacilityDef {
  key: FacilityKey;
  name: string;
  short: string;
  desc: string;
  /** レベルごとの [ゴールド, 資材]。index0 が新築 */
  cost: [number, number][];
  slots: number[]; // 働き手の枠
  guestCap?: number[]; // 同時に入れる客の数
  beds?: number[];
  buildMin: number; // 工事時間（ゲーム分）
  color: string; // 部屋のテーマ色
  heroEffect: string; // 勇者が通ったときの影響
}

export const FACILITIES: Record<FacilityKey, FacilityDef> = {
  bed: {
    key: 'bed',
    name: '従業員寮',
    short: '寮',
    desc: '魔物たちの寝床。ベッドが足りないと床で寝ることになり不満が溜まる。',
    cost: [
      [60, 8],
      [150, 25],
      [300, 55],
    ],
    slots: [0, 0, 0],
    beds: [4, 6, 8],
    buildMin: 60,
    color: '#6b4f8a',
    heroEffect: '勇者がベッドで少しだけ体力を回復する',
  },
  farm: {
    key: 'farm',
    name: '畑',
    short: '畑',
    desc: '魔界野菜を育てて食料を生産する。魔物の腹を満たす生命線。',
    cost: [
      [80, 10],
      [180, 30],
      [350, 60],
    ],
    slots: [2, 3, 4],
    buildMin: 60,
    color: '#5f8a3a',
    heroEffect: '勇者に作物を踏み荒らされ、食料が減る',
  },
  kitchen: {
    key: 'kitchen',
    name: '食堂',
    short: '食',
    desc: '食料を使って魔物の満足度を回復。魔界の客にも料理を出して稼ぐ。',
    cost: [
      [120, 20],
      [250, 40],
      [450, 80],
    ],
    slots: [1, 2, 3],
    guestCap: [2, 3, 4],
    buildMin: 75,
    color: '#b5652d',
    heroEffect: '勇者がつまみ食いして回復する（食料も減る）',
  },
  onsen: {
    key: 'onsen',
    name: '温泉',
    short: '湯',
    desc: '魔物の疲労を回復し、ゾンビの臭いも落とす。入浴料で稼げる人気施設。',
    cost: [
      [150, 25],
      [300, 50],
      [550, 90],
    ],
    slots: [1, 2, 2],
    guestCap: [2, 3, 4],
    buildMin: 90,
    color: '#3a7f9a',
    heroEffect: '勇者がくつろいで回復する（そのぶん足止めにもなる）',
  },
  guestroom: {
    key: 'guestroom',
    name: '客室',
    short: '客',
    desc: '畳とふかふかのふとんの和室。泊まりのお客さんは長くいるぶん宿泊料が高い。仲居がいるとおもてなしが行き届いて評判も上がる。',
    cost: [
      [140, 22],
      [280, 50],
      [500, 90],
    ],
    slots: [1, 1, 2],
    guestCap: [2, 3, 4],
    buildMin: 70,
    color: '#8a6a3a',
    heroEffect: '勇者がふとんに倒れこんで一休み（少し回復するが、足止めになる）',
  },
  training: {
    key: 'training',
    name: '訓練場',
    short: '訓',
    desc: '魔物を鍛えてレベルアップさせる。ここにいる魔物は戦闘で張り切る。',
    cost: [
      [120, 30],
      [250, 50],
      [450, 90],
    ],
    slots: [2, 3, 4],
    buildMin: 75,
    color: '#9a3a3a',
    heroEffect: '鍛錬中の魔物が攻撃力アップで迎え撃つ',
  },
  lab: {
    key: 'lab',
    name: '研究室',
    short: '研',
    desc: '新しい罠や支配人スキル、魔物の問題行動を抑える技術を開発する。',
    cost: [
      [150, 30],
      [300, 60],
      [500, 100],
    ],
    slots: [1, 2, 3],
    buildMin: 90,
    color: '#4a5a9a',
    heroEffect: '勇者に荒らされ、研究の進捗が少し失われる',
  },
  trapshop: {
    key: 'trapshop',
    name: '罠工房',
    short: '罠',
    desc: '罠を設置できるようになる。職人が働くほど罠が強くなり、襲撃後に自動で再装填する。',
    cost: [
      [130, 35],
      [260, 60],
      [450, 100],
    ],
    slots: [1, 2, 3],
    buildMin: 90,
    color: '#7a6a3a',
    heroEffect: '特になし（職人たちが迎え撃つ）',
  },
  mine: {
    key: 'mine',
    name: '鉱山',
    short: '鉱',
    desc: '旅館の地盤を掘って資材を採掘する。たまに宝石も出る。',
    cost: [
      [100, 0],
      [220, 30],
      [400, 60],
    ],
    slots: [2, 3, 4],
    buildMin: 60,
    color: '#6a5a4a',
    heroEffect: '特になし',
  },
  treasury: {
    key: 'treasury',
    name: '宝物庫',
    short: '宝',
    desc: '財宝を保管して毎晩利息を生む。評判も上がる。ただし盗賊に狙われる。',
    cost: [
      [200, 40],
      [400, 80],
      [700, 120],
    ],
    slots: [1, 1, 2],
    buildMin: 90,
    color: '#b8942e',
    heroEffect: '盗賊にお金を盗まれる（ミミックがいれば返り討ち）',
  },
  prison: {
    key: 'prison',
    name: '牢屋',
    short: '牢',
    desc: '倒した勇者を捕虜にする。王国から身代金が届くことがある。',
    cost: [
      [150, 40],
      [300, 70],
      [500, 100],
    ],
    slots: [1, 1, 2],
    buildMin: 75,
    color: '#4a4a52',
    heroEffect: '捕虜が解放され、勇者パーティに加わってしまう',
  },
  casino: {
    key: 'casino',
    name: 'カジノ',
    short: '賭',
    desc: 'お客さんが大金を賭けていく、いちばん稼げる施設。ただし、たまに大当たりが出て大損する。ディーラーがいると大当たりが出にくい。',
    cost: [
      [260, 50],
      [480, 90],
      [800, 140],
    ],
    slots: [1, 2, 2],
    guestCap: [2, 3, 5],
    buildMin: 100,
    color: '#8a2a5a',
    heroEffect: '勇者が賭けに夢中になって足止め（たまに勝ってお金を持っていかれる）',
  },
  haunted: {
    key: 'haunted',
    name: 'お化け屋敷',
    short: '怖',
    desc: 'お客さんを怖がらせて楽しませる。入場料は安いが、評判がぐんぐん上がる。おどかし役がいると盛り上がる。',
    cost: [
      [180, 35],
      [340, 70],
      [600, 110],
    ],
    slots: [1, 2, 3],
    guestCap: [3, 4, 5],
    buildMin: 80,
    color: '#4a3a6a',
    heroEffect: 'ビビった見習い・盗賊・吟遊詩人が逃げ出すことがある（ほかの勇者も足がすくむ）',
  },
  graveyard: {
    key: 'graveyard',
    name: '墓地',
    short: '墓',
    desc: '墓守がいると、襲撃で倒れた魔物が墓地の力で起き上がる（レベルの数だけ）。襲撃中の支配人の魔力の回復も早まる。',
    cost: [
      [140, 30],
      [280, 60],
      [480, 100],
    ],
    slots: [1, 1, 2],
    buildMin: 70,
    color: '#3d4a3a',
    heroEffect: '僧侶が祈りを捧げて、パーティが立ち止まる',
  },
  library: {
    key: 'library',
    name: '図書館',
    short: '書',
    desc: '魔界の古文書がぎっしり。司書が本を読むと研究ポイントが少したまり、司書自身も経験を積んで強くなる。',
    cost: [
      [160, 35],
      [320, 65],
      [540, 105],
    ],
    slots: [1, 2, 3],
    buildMin: 80,
    color: '#5a4a2e',
    heroEffect: '魔法使いが本を読みふけって、パーティが立ち止まる',
  },
  watchtower: {
    key: 'watchtower',
    name: '見張り塔',
    short: '見',
    desc: '見張りがいると、罠の威力が上がり、盗賊が罠を外しにくくなる。通りかかった勇者には上から矢の雨。',
    cost: [
      [150, 40],
      [300, 70],
      [520, 110],
    ],
    slots: [1, 1, 2],
    buildMin: 75,
    color: '#5a6a7a',
    heroEffect: '見張りが上から矢を射かける',
  },
  alchemy: {
    key: 'alchemy',
    name: '錬金工房',
    short: '錬',
    desc: 'あまった食料を煮込んで資材に変える（食料が30より多いときだけ）。資材が足りないときの強い味方。',
    cost: [
      [170, 25],
      [330, 55],
      [560, 95],
    ],
    slots: [1, 2, 2],
    buildMin: 80,
    color: '#3a6a5a',
    heroEffect: '勇者が怪しい薬を飲む（毒で弱るか、少し回復するかは運しだい）',
  },
};

export const FACILITY_ORDER: FacilityKey[] = [
  'bed',
  'farm',
  'kitchen',
  'onsen',
  'guestroom',
  'mine',
  'training',
  'lab',
  'trapshop',
  'treasury',
  'prison',
  'casino',
  'haunted',
  'graveyard',
  'library',
  'watchtower',
  'alchemy',
];

export const PRISON_CAP = [2, 3, 4];

/** 隣接ボーナス（左右に並ぶと発動） */
export interface Synergy {
  a: FacilityKey;
  b: FacilityKey;
  name: string;
  desc: string;
  sat: number; // そこで働く/過ごす魔物の満足度（日次）
  prod: number; // 生産・効果の倍率ボーナス
  bad?: boolean;
}

export const SYNERGIES: Synergy[] = [
  { a: 'kitchen', b: 'onsen', name: '湯上がりの一杯', desc: '食堂と温泉が隣同士。満足度が上がり客の支払いも増える', sat: 4, prod: 0.2 },
  { a: 'farm', b: 'kitchen', name: '産地直送', desc: '畑と食堂が隣同士。料理がうまくなり食料の生産も上がる', sat: 2, prod: 0.15 },
  { a: 'training', b: 'onsen', name: '鍛錬の湯', desc: '訓練場と温泉が隣同士。鍛えたあとの回復が早い', sat: 2, prod: 0.2 },
  { a: 'lab', b: 'trapshop', name: '技術提携', desc: '研究室と罠工房が隣同士。研究と罠の開発がはかどる', sat: 1, prod: 0.2 },
  { a: 'mine', b: 'trapshop', name: '直送資材', desc: '鉱山と罠工房が隣同士。採掘と工作の効率アップ', sat: 1, prod: 0.15 },
  { a: 'bed', b: 'onsen', name: '寝湯', desc: '従業員寮と温泉が隣同士。よく眠れて疲れが取れる', sat: 3, prod: 0.1 },
  { a: 'treasury', b: 'prison', name: '鉄壁の守り', desc: '宝物庫と牢屋が隣同士。番人の目が光る', sat: 0, prod: 0.2 },
  { a: 'casino', b: 'treasury', name: '胴元', desc: 'カジノと宝物庫が隣同士。賭け金の回収が早く、カジノの売上が上がる', sat: 0, prod: 0.25 },
  { a: 'haunted', b: 'graveyard', name: '本物が出る', desc: 'お化け屋敷と墓地が隣同士。本物の幽霊が出ると大評判', sat: 1, prod: 0.25 },
  { a: 'graveyard', b: 'lab', name: 'ネクロマンシー', desc: '墓地と研究室が隣同士。死霊術の研究がはかどる', sat: 0, prod: 0.2 },
  { a: 'guestroom', b: 'onsen', name: '湯上がりのひと眠り', desc: '客室と温泉が隣同士。お風呂のあとすぐ眠れて、泊まり客が大喜び', sat: 2, prod: 0.2 },
  { a: 'guestroom', b: 'mine', name: 'うるさくて眠れない', desc: '客室の隣が鉱山。泊まり客から苦情が来る', sat: 0, prod: -0.2, bad: true },
  { a: 'library', b: 'lab', name: '知の殿堂', desc: '図書館と研究室が隣同士。調べものがはかどり、研究が進む', sat: 1, prod: 0.2 },
  { a: 'watchtower', b: 'trapshop', name: '見張りの目', desc: '見張り塔と罠工房が隣同士。罠の仕掛けどころがよく分かる', sat: 0, prod: 0.2 },
  { a: 'alchemy', b: 'farm', name: '薬草園', desc: '錬金工房と畑が隣同士。新鮮な薬草で錬金がはかどる', sat: 1, prod: 0.2 },
  { a: 'bed', b: 'mine', name: '採掘の騒音', desc: '従業員寮の隣が鉱山。うるさくて眠れない', sat: -4, prod: 0, bad: true },
  { a: 'kitchen', b: 'prison', name: '臭い飯', desc: '食堂の隣が牢屋。客の評判が下がる', sat: -2, prod: -0.15, bad: true },
  { a: 'haunted', b: 'onsen', name: '肝冷え湯', desc: 'お化け屋敷の隣が温泉。悲鳴が聞こえてくつろげない', sat: -2, prod: -0.15, bad: true },
  { a: 'bed', b: 'graveyard', name: '墓地の隣で寝る', desc: '従業員寮の隣が墓地。夜な夜な何かが出て眠れない', sat: -3, prod: 0, bad: true },
  { a: 'library', b: 'casino', name: '図書館ではお静かに', desc: '図書館の隣がカジノ。騒がしくて本が読めない', sat: -2, prod: -0.15, bad: true },
  { a: 'alchemy', b: 'kitchen', name: '怪しい隠し味', desc: '錬金工房の隣が食堂。料理に変な薬が混ざると評判', sat: -2, prod: -0.15, bad: true },
  { a: 'lab', b: 'training', name: '集中できない', desc: '研究室の隣が訓練場。掛け声がうるさい', sat: -2, prod: -0.15, bad: true },
];

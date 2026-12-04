import type { FacilityKey, SpeciesKey } from '../types';

export interface SpeciesDef {
  key: SpeciesKey;
  name: string;
  desc: string;
  strength: string;
  problem: string;
  hp: number;
  work: number;
  power: number;
  wage: number;
  appetite: number; // 1日に必要な食料
  fee: number; // 採用時の支度金
  fatigueRate: number; // 疲れやすさ
  speed: number; // 歩く速さ（ワールド単位/秒）
  size: number;
  atkInterval: number;
  repReq: number; // 応募に必要な評判
  affinity: Record<FacilityKey, number>;
}

const A = (o: Partial<Record<FacilityKey, number>>): Record<FacilityKey, number> => ({
  bed: 1,
  farm: 1,
  kitchen: 1,
  onsen: 1,
  training: 1,
  lab: 1,
  trapshop: 1,
  mine: 1,
  treasury: 1,
  prison: 1,
  ...o,
});

export const SPECIES: Record<SpeciesKey, SpeciesDef> = {
  slime: {
    key: 'slime',
    name: 'スライム',
    desc: '安くて素直な城の基礎労働力。水場が大好き。',
    strength: '単純作業・温泉',
    problem: '満足していると勝手に分裂して増える',
    hp: 40,
    work: 7,
    power: 4,
    wage: 3,
    appetite: 2,
    fee: 20,
    fatigueRate: 1.0,
    speed: 78,
    size: 0.82,
    atkInterval: 1.2,
    repReq: 0,
    affinity: A({ farm: 1.15, mine: 0.8, lab: 0.6, trapshop: 0.5, kitchen: 0.9, onsen: 1.3, treasury: 0.6, training: 0.8 }),
  },
  goblin: {
    key: 'goblin',
    name: 'ゴブリン',
    desc: '手先が器用な職人肌。運搬も工作もお手のもの。',
    strength: '鉱山・罠工房',
    problem: '城の備品やお金をこっそり盗む',
    hp: 55,
    work: 9,
    power: 7,
    wage: 7,
    appetite: 3,
    fee: 50,
    fatigueRate: 1.0,
    speed: 96,
    size: 0.9,
    atkInterval: 1.0,
    repReq: 0,
    affinity: A({ mine: 1.35, trapshop: 1.5, onsen: 0.7, lab: 0.8, treasury: 0.7 }),
  },
  zombie: {
    key: 'zombie',
    name: 'ゾンビ',
    desc: '疲れを知らない不眠不休の働き手。給料も安い。',
    strength: '畑・鉱山（疲れない）',
    problem: '腐敗臭で施設の評判を下げる',
    hp: 80,
    work: 8,
    power: 8,
    wage: 4,
    appetite: 2,
    fee: 40,
    fatigueRate: 0.12,
    speed: 52,
    size: 1.0,
    atkInterval: 1.4,
    repReq: 0,
    affinity: A({ farm: 1.2, mine: 1.25, lab: 0.4, kitchen: 0.3, onsen: 0.3, trapshop: 0.7 }),
  },
  imp: {
    key: 'imp',
    name: 'インプ',
    desc: '口が達者な情報屋。接客と研究で頭が回る。',
    strength: '研究室・接客',
    problem: '嘘の報告やいたずらをする',
    hp: 45,
    work: 8,
    power: 6,
    wage: 10,
    appetite: 2,
    fee: 90,
    fatigueRate: 1.0,
    speed: 104,
    size: 0.78,
    atkInterval: 1.1,
    repReq: 10,
    affinity: A({ lab: 1.5, kitchen: 1.2, onsen: 1.3, farm: 0.6, mine: 0.5, treasury: 0.7, training: 0.7 }),
  },
  mimic: {
    key: 'mimic',
    name: 'ミミック',
    desc: '宝箱に化ける防衛のプロ。宝物庫を守らせたら右に出る者なし。',
    strength: '宝物庫・奇襲',
    problem: 'お客様や仲間を食べようとする',
    hp: 120,
    work: 5,
    power: 18,
    wage: 14,
    appetite: 4,
    fee: 160,
    fatigueRate: 0.8,
    speed: 70,
    size: 0.92,
    atkInterval: 1.3,
    repReq: 25,
    affinity: A({ treasury: 1.7, prison: 1.2, farm: 0.4, mine: 0.5, lab: 0.6, kitchen: 0.5, onsen: 0.6, trapshop: 0.8 }),
  },
  dragon: {
    key: 'dragon',
    name: 'ドラゴン',
    desc: '圧倒的な戦闘力を誇る城の守護神。ただし金がかかる。',
    strength: '戦闘・訓練・宝物庫',
    problem: '食費が高く、待遇に不満を持ちやすい',
    hp: 230,
    work: 8,
    power: 32,
    wage: 36,
    appetite: 10,
    fee: 420,
    fatigueRate: 0.8,
    speed: 74,
    size: 1.55,
    atkInterval: 1.6,
    repReq: 45,
    affinity: A({ training: 1.4, treasury: 1.3, kitchen: 1.2, mine: 1.1, prison: 1.3, farm: 0.5, lab: 0.7, trapshop: 0.6, onsen: 0.8 }),
  },
};

export const SPECIES_ORDER: SpeciesKey[] = ['slime', 'goblin', 'zombie', 'imp', 'mimic', 'dragon'];

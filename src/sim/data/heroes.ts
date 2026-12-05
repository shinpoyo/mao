import type { Difficulty, HeroClassKey, RaidPlanEntry } from '../types';

export interface HeroClassDef {
  key: HeroClassKey;
  name: string;
  hp: number;
  atk: number;
  interval: number;
  speed: number;
  desc: string;
  aoe: number; // 範囲攻撃の倍率（0 なら単体）
  heal: number;
  armor: number; // 被ダメージ軽減
  disarm: number; // 罠解除率
}

export const HERO_CLASSES: Record<HeroClassKey, HeroClassDef> = {
  novice: { key: 'novice', name: '見習い冒険者', hp: 60, atk: 7, interval: 1.3, speed: 62, desc: '駆け出しの冒険者。ちょっと頼りない', aoe: 0, heal: 0, armor: 0, disarm: 0 },
  warrior: { key: 'warrior', name: '戦士', hp: 130, atk: 11, interval: 1.25, speed: 60, desc: '打たれ強い前衛', aoe: 0, heal: 0, armor: 0.1, disarm: 0 },
  thief: { key: 'thief', name: '盗賊', hp: 82, atk: 9, interval: 0.85, speed: 72, desc: '罠を解除し、宝物庫を狙う', aoe: 0, heal: 0, armor: 0, disarm: 0.55 },
  mage: { key: 'mage', name: '魔法使い', hp: 72, atk: 15, interval: 2.2, speed: 58, desc: '部屋全体を焼く攻撃魔法', aoe: 0.65, heal: 0, armor: 0, disarm: 0 },
  cleric: { key: 'cleric', name: '僧侶', hp: 88, atk: 5, interval: 1.6, speed: 58, desc: '仲間を回復する', aoe: 0, heal: 20, armor: 0, disarm: 0 },
  knight: { key: 'knight', name: '王国騎士', hp: 205, atk: 13, interval: 1.4, speed: 54, desc: '重装備の騎士。かたい', aoe: 0, heal: 0, armor: 0.28, disarm: 0 },
  hero: { key: 'hero', name: '勇者', hp: 310, atk: 21, interval: 1.1, speed: 64, desc: '必殺の一撃を持つ選ばれし者', aoe: 0, heal: 0, armor: 0.15, disarm: 0 },
  bard: { key: 'bard', name: '吟遊詩人', hp: 72, atk: 5, interval: 1.6, speed: 60, desc: '歌で仲間を強くし、少し回復もする。先に倒すと楽になる', aoe: 0, heal: 0, armor: 0, disarm: 0 },
  princess: { key: 'princess', name: '姫騎士', hp: 175, atk: 14, interval: 1.3, speed: 60, desc: '王国のお姫さま。捕まえると身代金がとても高い', aoe: 0, heal: 0, armor: 0.18, disarm: 0 },
  archer: { key: 'archer', name: '弓使い', hp: 85, atk: 13, interval: 1.2, speed: 62, desc: '弱っている魔物を狙い撃ちする', aoe: 0, heal: 0, armor: 0, disarm: 0 },
  ninja: { key: 'ninja', name: 'ニンジャ', hp: 105, atk: 12, interval: 0.8, speed: 78, desc: '罠をすべてかわし、攻撃もときどき「変わり身」でよける', aoe: 0, heal: 0, armor: 0, disarm: 0 },
  legend: { key: 'legend', name: '伝説の勇者', hp: 720, atk: 32, interval: 1.0, speed: 66, desc: '聖剣に選ばれた本物の勇者', aoe: 0, heal: 0, armor: 0.25, disarm: 0 },
};

export const HERO_NAMES = [
  'アレン', 'ベル', 'カイ', 'ダン', 'エマ', 'フィン', 'ギル', 'ハンナ', 'イオ', 'ジーナ', 'ケン', 'ルカ', 'ミア', 'ノア',
  'オスカー', 'ピノ', 'リタ', 'サラ', 'トム', 'ユーリ', 'ヴィク', 'ウォルト', 'ゼノ', 'ロイ', 'ニナ', 'マルコ', 'レナ', 'ソフィ',
];

export const DIFFICULTY_MUL: Record<Difficulty, { hero: number; income: number; trouble: number; label: string }> = {
  easy: { hero: 0.72, income: 1.25, trouble: 0.7, label: 'かんたん' },
  normal: { hero: 1.0, income: 1.0, trouble: 1.0, label: 'ふつう' },
  hard: { hero: 1.28, income: 0.88, trouble: 1.25, label: '地獄級' },
};

/** 30日間の襲撃スケジュール */
export function buildRaidPlan(): RaidPlanEntry[] {
  const P = (cls: RaidPlanEntry['party'][number]['cls'], level: number, name?: string) => ({ cls, level, name });
  return [
    { day: 2, title: '見習い冒険者の腕試し', boss: false, final: false, party: [P('novice', 1)] },
    { day: 4, title: '冒険者コンビ', boss: false, final: false, party: [P('warrior', 1), P('thief', 1)] },
    { day: 6, title: '冒険者パーティ', boss: false, final: false, party: [P('warrior', 2), P('mage', 1), P('cleric', 1)] },
    { day: 8, title: 'ベテラン冒険者', boss: false, final: false, party: [P('warrior', 4), P('archer', 3), P('mage', 3)] },
    {
      day: 10,
      title: '勇者候補生の挑戦',
      boss: true,
      final: false,
      party: [P('hero', 5, '勇者候補生カイル'), P('warrior', 4), P('cleric', 4)],
    },
    { day: 12, title: '盗賊団の夜襲', boss: false, final: false, party: [P('ninja', 5), P('thief', 5), P('thief', 5), P('mage', 5)] },
    { day: 14, title: '旅芸人の一座', boss: false, final: false, party: [P('bard', 6), P('warrior', 6), P('thief', 5), P('mage', 6)] },
    { day: 16, title: '姫騎士の初陣', boss: false, final: false, party: [P('princess', 7, '姫騎士アリシア'), P('knight', 7), P('cleric', 6), P('bard', 6)] },
    { day: 18, title: '魔法学院の精鋭', boss: false, final: false, party: [P('mage', 8), P('mage', 8), P('cleric', 7), P('warrior', 8)] },
    {
      day: 20,
      title: '王国騎士団 来襲',
      boss: true,
      final: false,
      party: [P('knight', 8, '騎士団長グラハム'), P('knight', 7), P('knight', 7), P('cleric', 7), P('mage', 7)],
    },
    { day: 22, title: '賞金稼ぎ', boss: false, final: false, party: [P('warrior', 9), P('ninja', 9), P('archer', 8), P('bard', 8)] },
    { day: 24, title: '勇者の先輩', boss: false, final: false, party: [P('hero', 8, '元勇者ボルド'), P('warrior', 9), P('mage', 9), P('cleric', 9)] },
    { day: 26, title: '聖騎士隊', boss: false, final: false, party: [P('knight', 11), P('knight', 10), P('cleric', 10), P('mage', 10), P('archer', 10)] },
    { day: 28, title: '勇者パーティ前哨戦', boss: false, final: false, party: [P('warrior', 12), P('mage', 12), P('cleric', 11), P('ninja', 11), P('knight', 11)] },
    {
      day: 30,
      title: '伝説の勇者、降臨',
      boss: true,
      final: true,
      party: [P('legend', 13, '伝説の勇者レオン'), P('knight', 13, '聖騎士エルザ'), P('mage', 13, '賢者メルヴィン'), P('cleric', 13, '大司教ミラ'), P('thief', 12, '大盗賊ジャック')],
    },
  ];
}

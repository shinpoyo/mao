import type { ResearchKey, SkillKey, TrapKey } from '../types';

export interface ResearchDef {
  key: ResearchKey;
  name: string;
  desc: string;
  cost: number;
  req: ResearchKey[];
  cat: '罠' | '支配人スキル' | '魔物対策' | '経営' | '旅館';
}

export const RESEARCH: Record<ResearchKey, ResearchDef> = {
  trap_rock: { key: 'trap_rock', name: '落石の罠', desc: '部屋にいる勇者全員に石を降らせる罠を設置できる', cost: 50, req: [], cat: '罠' },
  trap_sticky: { key: 'trap_sticky', name: '粘着スライム床', desc: '勇者の足を止めて攻撃力も下げる罠を設置できる', cost: 60, req: [], cat: '罠' },
  trap_flame: { key: 'trap_flame', name: '火炎噴射の罠', desc: '勇者全員を焼き、やけど状態にする強力な罠', cost: 140, req: ['trap_rock'], cat: '罠' },
  skill_roar: { key: 'skill_roar', name: '激励の咆哮', desc: '支配人スキル：戦闘中の部屋の魔物を回復し、攻撃力を大きく上げる', cost: 60, req: [], cat: '支配人スキル' },
  skill_summon: { key: 'skill_summon', name: '緊急召集', desc: '支配人スキル：手の空いた魔物を勇者のいる部屋へ転移させる', cost: 90, req: ['skill_roar'], cat: '支配人スキル' },
  skill_sleep: { key: 'skill_sleep', name: '眠りの霧', desc: '支配人スキル：勇者全員をしばらく眠らせる', cost: 110, req: ['skill_roar'], cat: '支配人スキル' },
  skill_inferno: { key: 'skill_inferno', name: '地獄の業火', desc: '支配人スキル：勇者全員に大ダメージ', cost: 180, req: ['skill_sleep'], cat: '支配人スキル' },
  awaken: { key: 'awaken', name: '支配人の本気', desc: '支配人の体力が3割を切ると一度だけ覚醒し、体力回復＆攻撃力2倍', cost: 220, req: ['skill_inferno'], cat: '支配人スキル' },
  deodorant: { key: 'deodorant', name: '防臭加工', desc: 'ゾンビの臭いの溜まり方が4分の1になる', cost: 50, req: [], cat: '魔物対策' },
  mimic_manner: { key: 'mimic_manner', name: 'ミミックしつけ術', desc: 'ミミックが客や仲間を食べようとする確率が大きく下がる', cost: 60, req: [], cat: '魔物対策' },
  goblin_watch: { key: 'goblin_watch', name: 'ゴブリン監視網', desc: 'ゴブリンの盗みが半分に減り、盗んでも半分は自動で取り返す', cost: 60, req: [], cat: '魔物対策' },
  slime_control: { key: 'slime_control', name: 'スライム分裂制御', desc: 'スライムの分裂をオン/オフできるようになる', cost: 70, req: [], cat: '魔物対策' },
  imp_detector: { key: 'imp_detector', name: 'インプ用ウソ発見器', desc: 'インプの嘘といたずらを見抜けるようになる', cost: 50, req: [], cat: '魔物対策' },
  farm_boost: { key: 'farm_boost', name: '魔界野菜の品種改良', desc: '畑の生産量+35%', cost: 70, req: [], cat: '経営' },
  mine_boost: { key: 'mine_boost', name: '魔導掘削', desc: '鉱山の採掘量+35%、宝石が出やすくなる', cost: 80, req: [], cat: '経営' },
  gourmet: { key: 'gourmet', name: '魔界グルメ', desc: '食堂の売上+35%、食事の満足度アップ', cost: 90, req: ['farm_boost'], cat: '経営' },
  advert: { key: 'advert', name: '魔界ネット広告', desc: '来客数+35%', cost: 90, req: [], cat: '経営' },
  facility_lv3: { key: 'facility_lv3', name: '魔導建築学', desc: '施設をレベル3まで強化できるようになる', cost: 120, req: [], cat: '旅館' },
  lord_training: { key: 'lord_training', name: '支配人の鍛錬', desc: '支配人の最大体力+250、魔力の最大値+30', cost: 100, req: [], cat: '旅館' },
};

export const RESEARCH_ORDER: ResearchKey[] = [
  'trap_rock',
  'trap_sticky',
  'trap_flame',
  'skill_roar',
  'skill_summon',
  'skill_sleep',
  'skill_inferno',
  'awaken',
  'deodorant',
  'mimic_manner',
  'goblin_watch',
  'slime_control',
  'imp_detector',
  'farm_boost',
  'mine_boost',
  'gourmet',
  'advert',
  'facility_lv3',
  'lord_training',
];

export interface TrapDef {
  key: TrapKey;
  name: string;
  desc: string;
  cost: [number, number]; // ゴールド, 資材
  rearm: number; // 再装填の資材
  dmg: number;
  all: boolean;
  research: ResearchKey | null;
}

export const TRAPS: Record<TrapKey, TrapDef> = {
  spike: { key: 'spike', name: 'トゲ床', desc: '先頭の勇者にダメージ', cost: [40, 12], rearm: 4, dmg: 45, all: false, research: null },
  rock: { key: 'rock', name: '落石', desc: '部屋の勇者全員にダメージ', cost: [80, 25], rearm: 8, dmg: 38, all: true, research: 'trap_rock' },
  sticky: { key: 'sticky', name: '粘着床', desc: '勇者全員の足止め＆攻撃力ダウン', cost: [60, 18], rearm: 6, dmg: 8, all: true, research: 'trap_sticky' },
  flame: { key: 'flame', name: '火炎噴射', desc: '勇者全員に大ダメージ＋やけど', cost: [150, 40], rearm: 12, dmg: 55, all: true, research: 'trap_flame' },
};

export const TRAP_ORDER: TrapKey[] = ['spike', 'rock', 'sticky', 'flame'];

export interface SkillDef {
  key: SkillKey;
  name: string;
  desc: string;
  cost: number;
  research: ResearchKey | null;
  target: 'hero' | 'room' | 'none';
}

export const SKILLS: Record<SkillKey, SkillDef> = {
  thunder: { key: 'thunder', name: '支配人のカミナリ', desc: '勇者ひとりに雷を落とす（勇者をタップ）', cost: 30, research: null, target: 'hero' },
  roar: { key: 'roar', name: '激励の咆哮', desc: '戦闘中の魔物を回復し攻撃力アップ', cost: 35, research: 'skill_roar', target: 'none' },
  summon: { key: 'summon', name: '緊急召集', desc: '手の空いた魔物を勇者の前へ転移', cost: 40, research: 'skill_summon', target: 'none' },
  sleep: { key: 'sleep', name: '眠りの霧', desc: '勇者全員を4秒眠らせる', cost: 45, research: 'skill_sleep', target: 'none' },
  inferno: { key: 'inferno', name: '地獄の業火', desc: '勇者全員に大ダメージ', cost: 70, research: 'skill_inferno', target: 'none' },
};

export const SKILL_ORDER: SkillKey[] = ['thunder', 'roar', 'summon', 'sleep', 'inferno'];

import type { TraitKey } from '../types';

export interface TraitDef {
  key: TraitKey;
  name: string;
  desc: string;
  good: boolean | null; // null は一長一短
  work?: number; // 労働力の倍率
  power?: number;
  hp?: number;
  appetite?: number;
  wage?: number;
  fatigue?: number;
  rare?: boolean;
}

export const TRAITS: Record<TraitKey, TraitDef> = {
  hardworker: { key: 'hardworker', name: '働き者', desc: '労働力+30%。そのぶん疲れやすい', good: true, work: 1.3, fatigue: 1.25 },
  lazy: { key: 'lazy', name: '怠け者', desc: '労働力-25%。よくサボって昼寝する', good: false, work: 0.75, fatigue: 0.8 },
  glutton: { key: 'glutton', name: '大食い', desc: '食費が1.8倍。ちゃんと食べさせると機嫌がいい', good: false, appetite: 1.8 },
  smalleater: { key: 'smalleater', name: '小食', desc: '食費が半分で済む', good: true, appetite: 0.5 },
  hotblood: { key: 'hotblood', name: '熱血', desc: '戦闘力+35%。襲撃のある日は燃える', good: true, power: 1.35 },
  coward: { key: 'coward', name: 'ビビり', desc: '戦闘力-30%。勇者を見ると逃げ腰', good: false, power: 0.7 },
  neat: { key: 'neat', name: 'きれい好き', desc: '温泉が大好き。臭いゾンビが近くにいると不機嫌', good: null },
  greedy: { key: 'greedy', name: '守銭奴', desc: '給料+40%を要求。払えば忠誠心は高い', good: null, wage: 1.4 },
  genius: { key: 'genius', name: '天才', desc: '研究室での成果が2倍', good: true },
  lonely: { key: 'lonely', name: '寂しがり', desc: '一人きりの職場だと満足度が下がる', good: false },
  loyal: { key: 'loyal', name: '忠義者', desc: '忠誠度が高く、めったに辞めない', good: true },
  ambitious: { key: 'ambitious', name: '野心家', desc: '戦闘力+15%。昇給を要求しがち', good: null, power: 1.15 },
  sturdy: { key: 'sturdy', name: '頑丈', desc: '体力+40%', good: true, hp: 1.4 },
  sticky: { key: 'sticky', name: '手癖が悪い', desc: 'つい物を盗んでしまう', good: false },
  cheerful: { key: 'cheerful', name: 'ムードメーカー', desc: '同じ職場の仲間の満足度が上がる', good: true },
  nightowl: { key: 'nightowl', name: '夜型', desc: '昼の労働力-15%、夜の襲撃では戦闘力+25%', good: null, work: 0.85 },
  legend: {
    key: 'legend',
    name: '伝説の',
    desc: '全能力+50%。そのぶん給料も高い',
    good: true,
    work: 1.5,
    power: 1.5,
    hp: 1.5,
    wage: 1.8,
    rare: true,
  },
};

export const COMMON_TRAITS: TraitKey[] = (Object.keys(TRAITS) as TraitKey[]).filter((k) => !TRAITS[k].rare);

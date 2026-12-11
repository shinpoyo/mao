import type { Rng } from './rng';

export type SpeciesKey =
  | 'slime'
  | 'goblin'
  | 'dragon'
  | 'zombie'
  | 'mimic'
  | 'imp'
  | 'gargoyle'
  | 'mandrake'
  | 'nekomata'
  | 'ghost'
  | 'vampire'
  | 'cerberus'
  | 'minotaur'
  | 'skeleton'
  | 'succubus';
export type FacilityKey =
  | 'bed'
  | 'farm'
  | 'kitchen'
  | 'onsen'
  | 'training'
  | 'lab'
  | 'trapshop'
  | 'mine'
  | 'treasury'
  | 'prison'
  | 'casino'
  | 'haunted'
  | 'graveyard'
  | 'library'
  | 'watchtower'
  | 'alchemy';
export type TrapKey = 'spike' | 'rock' | 'sticky' | 'flame';
export type HeroClassKey = 'novice' | 'warrior' | 'thief' | 'mage' | 'cleric' | 'knight' | 'hero' | 'legend' | 'bard' | 'princess' | 'archer' | 'ninja';
export type GuestKind = 'ghost' | 'skeleton' | 'witch' | 'ogre' | 'bat';
export type SkillKey = 'thunder' | 'roar' | 'summon' | 'sleep' | 'inferno';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Phase = 'title' | 'morning' | 'day' | 'raid' | 'night' | 'settle' | 'gameover' | 'ending';

export type TraitKey =
  | 'hardworker'
  | 'lazy'
  | 'glutton'
  | 'smalleater'
  | 'hotblood'
  | 'coward'
  | 'neat'
  | 'greedy'
  | 'genius'
  | 'lonely'
  | 'loyal'
  | 'ambitious'
  | 'sturdy'
  | 'sticky'
  | 'cheerful'
  | 'nightowl'
  | 'legend';

export type ResearchKey =
  | 'trap_rock'
  | 'trap_sticky'
  | 'trap_flame'
  | 'skill_roar'
  | 'skill_summon'
  | 'skill_sleep'
  | 'skill_inferno'
  | 'awaken'
  | 'deodorant'
  | 'mimic_manner'
  | 'goblin_watch'
  | 'slime_control'
  | 'imp_detector'
  | 'farm_boost'
  | 'mine_boost'
  | 'gourmet'
  | 'facility_lv3'
  | 'lord_training'
  | 'advert';

export type Job =
  | { kind: 'none' }
  | { kind: 'work'; room: number }
  | { kind: 'guard'; room: number }; // room = -1 は玉座の間

export type Act =
  | 'idle'
  | 'walk'
  | 'work'
  | 'eat'
  | 'bathe'
  | 'rest'
  | 'sleep'
  | 'guard'
  | 'fight'
  | 'ko'
  | 'trouble'
  | 'leave'
  | 'wander'
  | 'warp';

export interface Monster {
  id: number;
  name: string;
  species: SpeciesKey;
  traits: TraitKey[];
  level: number;
  xp: number;
  hpMax: number;
  hp: number;
  work: number;
  power: number;
  sat: number; // 満足度 0-100
  loyal: number; // 忠誠度 0-100
  hunger: number; // 100=満腹, 0=空腹
  fatigue: number; // 0=元気, 100=ヘトヘト
  wage: number; // 日給
  job: Job;
  bed: number | null; // 宿舎の部屋ID
  // AI / 移動
  act: Act;
  actT: number; // 残り時間（ゲーム分）
  floor: number;
  x: number;
  tFloor: number;
  tx: number;
  next: Act; // 到着後にする行動
  nextT: number; // 到着後の行動時間（ゲーム分）
  warpT: number; // ワープ演出の残り秒
  facing: 1 | -1;
  lane: number;
  // 状態
  injured: number; // 残り負傷日数
  smell: number; // ゾンビの臭い 0-100
  armLost: boolean;
  ateToday: number;
  bathed: boolean;
  unpaid: number;
  days: number; // 勤続日数
  emote: string | null;
  emoteT: number;
  variant: number;
  rare: boolean;
  // 戦闘
  cd: number;
  buffT: number;
  sleepT: number;
  revived: boolean;
  hitT: number;
  praisedDay: number;
  prodAcc: number; // 生産演出用の端数
  troubleCd: number; // 次のトラブル判定までの分
  quitting: boolean;
}

export interface Room {
  id: number;
  floor: number;
  col: number;
  kind: 'rubble' | 'empty' | 'facility';
  facility: FacilityKey | null;
  level: number;
  build: number; // 残り工事時間（ゲーム分）
  buildTotal: number;
  buildKind: 'new' | 'upgrade' | 'clear' | null;
  trap: TrapKey | null;
  trapArmed: boolean;
  fire: number; // 火事の残り時間（秒）>0 で燃えている
  dirt: number; // 汚れ 0-100
}

export interface Guest {
  id: number;
  kind: GuestKind;
  floor: number;
  x: number;
  tFloor: number;
  tx: number;
  target: number; // 目的の部屋ID
  act: 'walk' | 'visit' | 'leave' | 'warp' | 'queue' | 'eaten';
  actT: number;
  warpT: number;
  facing: 1 | -1;
  lane: number;
  happy: number; // 満足度
  paid: boolean;
  variant: number;
}

export interface Hero {
  id: number;
  cls: HeroClassKey;
  name: string;
  level: number;
  hpMax: number;
  hp: number;
  atk: number;
  interval: number;
  cd: number;
  s: number; // 経路上の位置
  speed: number;
  state: 'walk' | 'fight' | 'down' | 'flee' | 'gone' | 'bath' | 'eat' | 'loot' | 'stop';
  /** state==='stop' のときの表情（カジノで夢中・墓地で祈る など） */
  stopMood?: 'smug' | 'sad' | 'shock' | 'happy';
  stateT: number;
  slowT: number;
  sleepT: number;
  burnT: number;
  weakT: number;
  hitT: number;
  facing: 1 | -1;
  lane: number;
  boss: boolean;
  freed: boolean; // 牢屋から解放された元捕虜
  actCount: number;
  stolen: number;
  variant: number;
}

export interface Prisoner {
  id: number;
  cls: HeroClassKey;
  name: string;
  level: number;
  room: number;
  days: number;
  x: number;
  /** 看守がいないまま過ぎた夜の数（2晩で脱走） */
  unguarded?: number;
}

export type TroubleKind =
  | 'theft'
  | 'eat_guest'
  | 'eat_ally'
  | 'prank'
  | 'sulk'
  | 'sneeze'
  | 'arm'
  | 'nibble'
  | 'fight'
  | 'nap'
  | 'stone'
  | 'scream'
  | 'scratch'
  | 'vanish'
  | 'bite'
  | 'heads'
  | 'rampage'
  | 'crumble'
  | 'charm';

export interface Trouble {
  id: number;
  kind: TroubleKind;
  monster: number;
  target: number; // 対象（客/魔物ID）なければ -1
  t: number; // 残り秒
  dur: number;
  amount: number;
  res: 'gold' | 'mat' | 'food' | 'none';
}

export interface Candidate {
  id: number;
  monster: Monster;
  fee: number;
  pr: string;
}

export interface LedgerLine {
  label: string;
  amount: number;
  kind: 'gold' | 'food' | 'mat';
}

export interface DayReport {
  day: number;
  lines: LedgerLine[];
  goldStart: number;
  goldEnd: number;
  foodEnd: number;
  matEnd: number;
  notes: string[];
  newSlimes: number;
  quitters: string[];
  levelUps: string[];
  ransom: number;
}

export interface RaidPlanEntry {
  day: number;
  title: string;
  boss: boolean;
  final: boolean;
  party: { cls: HeroClassKey; level: number; name?: string }[];
}

export interface FloatLog {
  text: string;
  tone: 'good' | 'bad' | 'info' | 'warn';
  day: number;
  clock: number;
}

export interface RaidState {
  plan: RaidPlanEntry;
  t: number;
  result: null | 'win' | 'lose';
  loot: { gold: number; mat: number; captured: number; fled: number; defeated: number };
  stolen: number;
  awakened: boolean;
  lordCd: number;
  lordHitT: number;
  lordState: 'sit' | 'stand' | 'fight' | 'down';
  roomFx: Record<number, number>; // 部屋ごとの演出タイマー（罠の発動など）
  triggered: number[]; // 罠が発動した部屋
  visited: number[]; // 部屋効果を適用済み
  rally: number | null; // 集結地点
  slowmo: number;
  /** 墓地の墓守による復活の残り回数 */
  revives: number;
  /** 墓地による魔力回復の倍率 */
  manaMul: number;
  /** 魔王の雷：この襲撃で撃った回数（上限は B.THUNDER_PER_RAID） */
  thunderUsed?: number;
  log: string[];
  outcomeShown: boolean;
}

export interface PendingEvent {
  id: string;
  actor: number; // 魔物ID（なければ -1）
  other: number;
  data: Record<string, number | string>;
}

export interface Stats {
  raidsWon: number;
  raidsTotal: number;
  heroesDefeated: number;
  heroesCaptured: number;
  guestsServed: number;
  goldEarned: number;
  slimesBorn: number;
  monstersHired: number;
  monstersQuit: number;
  troublesSolved: number;
  troublesMissed: number;
  eventsSeen: number;
  maxMonsters: number;
}

export interface GameState {
  version: number;
  seed: number;
  rng: Rng;
  difficulty: Difficulty;
  day: number;
  phase: Phase;
  clock: number; // ゲーム内の分（0:00 = 0）
  gold: number;
  food: number;
  mat: number;
  rp: number; // 研究ポイントの累計（現在の研究に投入済み）
  reputation: number;
  mana: number;
  manaMax: number;
  lordHp: number;
  lordHpMax: number;
  floorsOpen: number;
  rooms: Room[];
  monsters: Monster[];
  guests: Guest[];
  heroes: Hero[];
  prisoners: Prisoner[];
  troubles: Trouble[];
  candidates: Candidate[];
  researchDone: ResearchKey[];
  researchCur: ResearchKey | null;
  researchProg: number;
  trapTech: number;
  ledger: LedgerLine[];
  report: DayReport | null;
  raid: RaidState | null;
  raidPlan: RaidPlanEntry[];
  events: PendingEvent[];
  eventCd: number; // 次のイベント抽選までの分
  seen: string[];
  flags: Record<string, number>;
  stats: Stats;
  nextId: number;
  debtDays: number;
  log: FloatLog[];
  goldStartOfDay: number;
  guestSpawnAcc: number;
  tutorial: number; // チュートリアル段階（-1 で終了）
  gameOver: null | { kind: 'defeat' | 'bankrupt' | 'empty' };
  ending: null | EndingResult;
  dailyEvents: number;
  lastRaidResult: null | { day: number; win: boolean };
}

export interface EndingResult {
  key: string;
  title: string;
  rank: string;
  score: number;
}

import { B } from './balance';
import { FACILITIES, SYNERGIES, type Synergy } from './data/facilities';
import { buildRaidPlan } from './data/heroes';
import { emit } from './fx';
import { COLS, ROOM_FLOORS, floorY, roomCenterX, roomIdOf } from './layout';
import { makeRng } from './rng';
import type { Difficulty, FacilityKey, GameState, Monster, ResearchKey, Room, SpeciesKey } from './types';

export const SAVE_VERSION = 3;

export function newId(st: GameState): number {
  return st.nextId++;
}

export function createRooms(): Room[] {
  const rooms: Room[] = [];
  for (let f = 0; f < ROOM_FLOORS; f++) {
    for (let c = 0; c < COLS; c++) {
      rooms.push({
        id: roomIdOf(f, c),
        floor: f,
        col: c,
        kind: f < 2 ? 'empty' : 'rubble',
        facility: null,
        level: 1,
        build: 0,
        buildTotal: 0,
        buildKind: null,
        trap: null,
        trapArmed: false,
        fire: 0,
        dirt: 0,
      });
    }
  }
  return rooms;
}

export function createBaseState(seed: number, difficulty: Difficulty): GameState {
  const st: GameState = {
    version: SAVE_VERSION,
    seed,
    rng: makeRng(seed),
    difficulty,
    day: 1,
    phase: 'morning',
    clock: 7 * 60, // 朝礼は7時
    gold: B.START_GOLD,
    food: B.START_FOOD,
    mat: B.START_MAT,
    rp: 0,
    reputation: B.START_REP,
    mana: B.MANA_MAX,
    manaMax: B.MANA_MAX,
    lordHp: B.LORD_HP,
    lordHpMax: B.LORD_HP,
    floorsOpen: 2,
    rooms: createRooms(),
    monsters: [],
    guests: [],
    heroes: [],
    prisoners: [],
    troubles: [],
    candidates: [],
    researchDone: [],
    researchCur: null,
    researchProg: 0,
    trapTech: 0,
    ledger: [],
    report: null,
    raid: null,
    raidPlan: buildRaidPlan(),
    events: [],
    eventCd: 120,
    seen: [],
    flags: {},
    stats: {
      raidsWon: 0,
      raidsTotal: 0,
      heroesDefeated: 0,
      heroesCaptured: 0,
      guestsServed: 0,
      goldEarned: 0,
      slimesBorn: 0,
      monstersHired: 0,
      monstersQuit: 0,
      troublesSolved: 0,
      troublesMissed: 0,
      eventsSeen: 0,
      maxMonsters: 0,
    },
    nextId: 1,
    debtDays: 0,
    log: [],
    goldStartOfDay: B.START_GOLD,
    guestSpawnAcc: 0,
    tutorial: 0,
    gameOver: null,
    ending: null,
    dailyEvents: 0,
    lastRaidResult: null,
  };
  return st;
}

// ---------------------------------------------------------------- 参照ヘルパー

export function roomById(st: GameState, id: number): Room | undefined {
  return st.rooms[id];
}

export function isBuilt(r: Room): boolean {
  return r.kind === 'facility' && r.build <= 0;
}

export function isOpenFloor(st: GameState, floor: number): boolean {
  return floor < st.floorsOpen;
}

export function facilityRooms(st: GameState, key?: FacilityKey, builtOnly = true): Room[] {
  return st.rooms.filter(
    (r) => r.kind === 'facility' && (!key || r.facility === key) && (!builtOnly || r.build <= 0) && r.floor < st.floorsOpen,
  );
}

export function hasFacility(st: GameState, key: FacilityKey): boolean {
  return facilityRooms(st, key).length > 0;
}

export function monsterById(st: GameState, id: number): Monster | undefined {
  return st.monsters.find((m) => m.id === id);
}

export function hasResearch(st: GameState, key: ResearchKey): boolean {
  return st.researchDone.includes(key);
}

export function workersOf(st: GameState, roomId: number): Monster[] {
  return st.monsters.filter((m) => m.job.kind !== 'none' && m.job.room === roomId);
}

export function slotsOf(r: Room): number {
  if (r.kind !== 'facility' || !r.facility) return 0;
  return FACILITIES[r.facility].slots[r.level - 1] ?? 0;
}

export function bedsTotal(st: GameState): number {
  let n = 0;
  for (const r of facilityRooms(st, 'bed')) n += FACILITIES.bed.beds![r.level - 1];
  return n;
}

export function countSpecies(st: GameState, sp: SpeciesKey): number {
  return st.monsters.filter((m) => m.species === sp).length;
}

export function roomAt(st: GameState, floor: number, col: number): Room | undefined {
  if (floor < 0 || floor >= ROOM_FLOORS || col < 0 || col >= COLS) return undefined;
  return st.rooms[roomIdOf(floor, col)];
}

/** 左右の隣接施設によるシナジー */
export function synergiesOf(st: GameState, r: Room): Synergy[] {
  if (r.kind !== 'facility' || !r.facility) return [];
  const out: Synergy[] = [];
  for (const dc of [-1, 1]) {
    const n = roomAt(st, r.floor, r.col + dc);
    if (!n || n.kind !== 'facility' || !n.facility || n.build > 0) continue;
    for (const sy of SYNERGIES) {
      if ((sy.a === r.facility && sy.b === n.facility) || (sy.b === r.facility && sy.a === n.facility)) out.push(sy);
    }
  }
  return out;
}

/** 仮に facility を建てた場合のシナジー（建設プレビュー用） */
export function previewSynergies(st: GameState, r: Room, facility: FacilityKey): Synergy[] {
  const out: Synergy[] = [];
  for (const dc of [-1, 1]) {
    const n = roomAt(st, r.floor, r.col + dc);
    if (!n || n.kind !== 'facility' || !n.facility) continue;
    for (const sy of SYNERGIES) {
      if ((sy.a === facility && sy.b === n.facility) || (sy.b === facility && sy.a === n.facility)) out.push(sy);
    }
  }
  return out;
}

export function synergyProd(st: GameState, r: Room): number {
  let m = 1;
  for (const sy of synergiesOf(st, r)) m += sy.prod;
  return Math.max(0.5, m);
}

export function synergySat(st: GameState, r: Room): number {
  let s = 0;
  for (const sy of synergiesOf(st, r)) s += sy.sat;
  return s;
}

export function roomCenter(r: Room): { x: number; y: number } {
  return { x: roomCenterX(r.col), y: floorY(r.floor) - 50 };
}

// ---------------------------------------------------------------- 資源の増減と記帳

export function addGold(st: GameState, amount: number, label: string, x?: number, y?: number): void {
  if (amount === 0) return;
  st.gold += amount;
  if (amount > 0) st.stats.goldEarned += amount;
  const line = st.ledger.find((l) => l.label === label && l.kind === 'gold');
  if (line) line.amount += amount;
  else st.ledger.push({ label, amount, kind: 'gold' });
  if (x !== undefined && y !== undefined) {
    if (amount > 0) emit({ k: 'coin', x, y, n: amount });
    else emit({ k: 'float', x, y, text: `${amount}G`, color: '#ff6b6b' });
  }
}

export function addFood(st: GameState, amount: number, label: string): void {
  if (amount === 0) return;
  st.food = Math.max(0, st.food + amount);
  const line = st.ledger.find((l) => l.label === label && l.kind === 'food');
  if (line) line.amount += amount;
  else st.ledger.push({ label, amount, kind: 'food' });
}

export function addMat(st: GameState, amount: number, label: string): void {
  if (amount === 0) return;
  st.mat = Math.max(0, st.mat + amount);
  const line = st.ledger.find((l) => l.label === label && l.kind === 'mat');
  if (line) line.amount += amount;
  else st.ledger.push({ label, amount, kind: 'mat' });
}

export function addRep(st: GameState, amount: number): void {
  st.reputation = Math.max(0, Math.min(100, st.reputation + amount));
}

export function logMsg(st: GameState, text: string, tone: 'good' | 'bad' | 'info' | 'warn' = 'info'): void {
  st.log.push({ text, tone, day: st.day, clock: st.clock });
  if (st.log.length > 80) st.log.splice(0, st.log.length - 80);
  emit({ k: 'toast', text, tone });
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export function fmtClock(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  return `${h}:${m.toString().padStart(2, '0')}`;
}

export function todaysRaid(st: GameState) {
  return st.raidPlan.find((p) => p.day === st.day) ?? null;
}

export function nextRaid(st: GameState) {
  return st.raidPlan.find((p) => p.day >= st.day) ?? null;
}

import { B } from './balance';
import { FACILITIES } from './data/facilities';
import { MONSTER_NAMES } from './data/names';
import { SPECIES } from './data/species';
import { COMMON_TRAITS, TRAITS } from './data/traits';
import { emit } from './fx';
import { THRONE_FLOOR, THRONE_X, floorY, heroPath, roomX0, ROOM_W, workSpotX, floorBounds } from './layout';
import { chance, pick, rint, rnd, rrange } from './rng';
import {
  clamp,
  facilityRooms,
  hasResearch,
  isBuilt,
  newId,
  roomById,
  synergyProd,
  workersOf,
} from './state';
import type { Act, GameState, Monster, Room, SpeciesKey, TraitKey } from './types';
import { setDest, stepWalker } from './walk';

const CONFLICTS: [TraitKey, TraitKey][] = [
  ['hardworker', 'lazy'],
  ['glutton', 'smalleater'],
  ['hotblood', 'coward'],
  ['loyal', 'ambitious'],
];

function rollTraits(st: GameState, rare: boolean): TraitKey[] {
  const out: TraitKey[] = [];
  if (rare) out.push('legend');
  const n = rnd(st.rng) < 0.06 ? 0 : rnd(st.rng) < 0.68 ? 1 : 2;
  let guard = 0;
  while (out.length < n + (rare ? 1 : 0) && guard++ < 20) {
    const t = pick(st.rng, COMMON_TRAITS);
    if (out.includes(t)) continue;
    if (CONFLICTS.some(([a, b]) => (a === t && out.includes(b)) || (b === t && out.includes(a)))) continue;
    out.push(t);
  }
  return out;
}

export function uniqueName(st: GameState, species: SpeciesKey): string {
  const used = new Set(st.monsters.map((m) => m.name));
  for (const c of st.candidates) used.add(c.monster.name);
  const pool = MONSTER_NAMES[species].filter((n) => !used.has(n));
  if (pool.length > 0) return pick(st.rng, pool);
  const base = pick(st.rng, MONSTER_NAMES[species]);
  for (let i = 2; i < 99; i++) {
    const n = `${base}${['', '', '二世', '三世', '四世', '五世', '六世', '七世', '八世', '九世'][i] ?? i + '号'}`;
    if (!used.has(n)) return n;
  }
  return base + rint(st.rng, 10, 99);
}

export function traitMul(m: Monster, key: 'work' | 'power' | 'hp' | 'appetite' | 'wage' | 'fatigue'): number {
  let v = 1;
  for (const t of m.traits) {
    const d = TRAITS[t][key];
    if (d) v *= d;
  }
  return v;
}

export interface CreateOpts {
  rare?: boolean;
  traits?: TraitKey[];
  level?: number;
  floor?: number;
  x?: number;
}

export function createMonster(st: GameState, species: SpeciesKey, opts: CreateOpts = {}): Monster {
  const sp = SPECIES[species];
  const rare = !!opts.rare;
  const traits = opts.traits ?? rollTraits(st, rare);
  const v = () => rrange(st.rng, 0.86, 1.16);
  const m: Monster = {
    id: newId(st),
    name: uniqueName(st, species),
    species,
    traits,
    level: 1,
    xp: 0,
    hpMax: 0,
    hp: 0,
    work: sp.work * v(),
    power: sp.power * v(),
    sat: rint(st.rng, 58, 70),
    loyal: rint(st.rng, 38, 52),
    hunger: 100,
    fatigue: rint(st.rng, 0, 15),
    wage: 0,
    job: { kind: 'none' },
    bed: null,
    act: 'idle',
    actT: 0,
    floor: opts.floor ?? 0,
    x: opts.x ?? rrange(st.rng, 30, 90),
    tFloor: opts.floor ?? 0,
    tx: opts.x ?? 60,
    next: 'idle',
    nextT: 0,
    warpT: 0,
    facing: rnd(st.rng) < 0.5 ? 1 : -1,
    lane: rrange(st.rng, -7, 7),
    injured: 0,
    smell: species === 'zombie' ? rint(st.rng, 10, 30) : 0,
    armLost: false,
    ateToday: 0,
    bathed: false,
    unpaid: 0,
    days: 0,
    emote: null,
    emoteT: 0,
    variant: rint(st.rng, 0, 9999),
    rare,
    cd: 0,
    buffT: 0,
    sleepT: 0,
    revived: false,
    hitT: 0,
    praisedDay: 0,
    prodAcc: 0,
    troubleCd: rint(st.rng, 20, 90),
    quitting: false,
  };
  const baseHp = sp.hp * v();
  m.hpMax = Math.round(baseHp * traitMul(m, 'hp'));
  m.hp = m.hpMax;
  m.wage = Math.max(1, Math.round(sp.wage * traitMul(m, 'wage') * (rare ? 1 : 1)));
  if (traits.includes('loyal')) m.loyal = clamp(m.loyal + 30, 0, 100);
  const lv = opts.level ?? 1;
  for (let i = 1; i < lv; i++) levelUp(m, false);
  return m;
}

export function appetiteOf(m: Monster): number {
  return SPECIES[m.species].appetite * traitMul(m, 'appetite');
}

export function levelUp(m: Monster, announce = true): void {
  m.level++;
  m.xp = 0;
  m.hpMax = Math.round(m.hpMax * 1.1);
  m.hp = m.hpMax;
  m.power *= 1.1;
  m.work *= 1.04;
  if (announce) {
    emit({ k: 'levelup', x: m.x, y: floorY(m.floor) - 40 });
    emit({ k: 'sfx', name: 'levelup' });
  }
}

export function xpNeeded(m: Monster): number {
  return B.XP_PER_LEVEL * m.level;
}

export function gainXp(st: GameState, m: Monster, xp: number): boolean {
  m.xp += xp;
  if (m.xp >= xpNeeded(m) && m.level < 20) {
    levelUp(m);
    return true;
  }
  return false;
}

/** 施設での仕事効率（1.0 が標準的な働き手） */
export function efficiency(st: GameState, m: Monster, room: Room): number {
  if (!room.facility) return 0;
  const sp = SPECIES[m.species];
  let e = (m.work / 8) * sp.affinity[room.facility] * traitMul(m, 'work');
  e *= 0.55 + (0.9 * m.sat) / 100;
  if (m.fatigue > 85) e *= 0.6;
  if (m.hunger < 20) e *= 0.7;
  if (m.armLost) e *= 0.6;
  if (room.facility === 'lab' && m.traits.includes('genius')) e *= 2;
  e *= B.LEVEL_MUL[room.level - 1] ?? 1;
  e *= synergyProd(st, room);
  return e;
}

/** 施設に対する適性（UI表示用、満足度などの一時要因を除く） */
export function aptitude(m: Monster, room: Room): number {
  if (!room.facility) return 0;
  const sp = SPECIES[m.species];
  let e = (m.work / 8) * sp.affinity[room.facility] * traitMul(m, 'work');
  if (room.facility === 'lab' && m.traits.includes('genius')) e *= 2;
  if (room.facility === 'training') e = (m.power / 10) * sp.affinity.training;
  if (room.facility === 'treasury' || room.facility === 'prison') e = (m.power / 10) * sp.affinity[room.facility];
  return e;
}

export function combatPower(m: Monster): number {
  return m.power * traitMul(m, 'power');
}

// ---------------------------------------------------------------- 行動

function setEmote(m: Monster, e: string, t = 2.2): void {
  m.emote = e;
  m.emoteT = t;
}

export function goTo(m: Monster, floor: number, x: number, next: Act, nextT: number): void {
  setDest(m, floor, x);
  m.next = next;
  m.nextT = nextT;
  if (m.floor === floor && Math.abs(m.x - x) < 2 && m.warpT <= 0) {
    m.act = next;
    m.actT = nextT;
  } else {
    m.act = 'walk';
  }
}

function spotInRoom(st: GameState, room: Room, lo = 0.18, hi = 0.82): number {
  return roomX0(room.col) + ROOM_W * rrange(st.rng, lo, hi);
}

export function workSpot(st: GameState, m: Monster, room: Room): number {
  const ws = workersOf(st, room.id).sort((a, b) => a.id - b.id);
  const idx = Math.max(0, ws.findIndex((w) => w.id === m.id));
  const n = Math.max(ws.length, FACILITIES[room.facility!].slots[room.level - 1] || 1);
  return workSpotX(room.col, idx, n);
}

/** 源泉の間で勇者を待ち構える位置 */
export function throneGuardX(st: GameState, m: Monster): number {
  const path = heroPath(st.floorsOpen);
  const arrive = path.pts[path.pts.length - 2].x;
  const dir = arrive > THRONE_X ? 1 : -1;
  return THRONE_X + dir * (70 + (m.id % 4) * 26);
}

export function guardSpot(st: GameState, m: Monster): { floor: number; x: number } {
  if (m.job.kind !== 'guard') return { floor: m.floor, x: m.x };
  if (m.job.room < 0) return { floor: THRONE_FLOOR, x: throneGuardX(st, m) };
  const r = roomById(st, m.job.room)!;
  return { floor: r.floor, x: spotInRoom(st, r, 0.3, 0.7) };
}

export function bedSpot(st: GameState, m: Monster): { floor: number; x: number } {
  if (m.bed !== null) {
    const r = roomById(st, m.bed);
    if (r && isBuilt(r)) return { floor: r.floor, x: spotInRoom(st, r, 0.15, 0.85) };
  }
  // ベッドがない魔物は玄関ホールの床で寝る
  return { floor: 0, x: rrange(st.rng, 22, 92) };
}

function nearestRoom(rooms: Room[], m: Monster): Room | null {
  let best: Room | null = null;
  let bd = Infinity;
  for (const r of rooms) {
    const d = Math.abs(r.floor - m.floor) * 600 + Math.abs(roomX0(r.col) + ROOM_W / 2 - m.x);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}

/** 次の行動を決める */
export function decide(st: GameState, m: Monster): void {
  if (m.quitting) return;
  if (st.phase === 'night' || st.phase === 'settle') {
    const b = bedSpot(st, m);
    goTo(m, b.floor, b.x, 'sleep', 9999);
    return;
  }
  if (m.injured > 0) {
    const b = bedSpot(st, m);
    goTo(m, b.floor, b.x, 'rest', 120);
    return;
  }
  const kitchens = facilityRooms(st, 'kitchen').filter((r) => r.fire <= 0);
  if (m.hunger < B.HUNGRY_AT && m.ateToday <= 0 && kitchens.length > 0 && st.food >= 1) {
    const k = nearestRoom(kitchens, m)!;
    goTo(m, k.floor, spotInRoom(st, k, 0.12, 0.6), 'eat', B.EAT_MIN);
    return;
  }
  if (m.fatigue > B.TIRED_AT) {
    const onsens = facilityRooms(st, 'onsen').filter((r) => r.fire <= 0);
    if (onsens.length > 0) {
      const o = nearestRoom(onsens, m)!;
      goTo(m, o.floor, spotInRoom(st, o, 0.3, 0.85), 'bathe', B.BATHE_MIN);
      return;
    }
    const b = bedSpot(st, m);
    goTo(m, b.floor, b.x, 'rest', B.REST_MIN);
    return;
  }
  if (m.job.kind === 'work') {
    const r = roomById(st, m.job.room);
    if (r && isBuilt(r) && r.fire <= 0 && r.floor < st.floorsOpen) {
      goTo(m, r.floor, workSpot(st, m, r), 'work', 60);
      return;
    }
  }
  if (m.job.kind === 'guard') {
    const g = guardSpot(st, m);
    goTo(m, g.floor, g.x, 'guard', 60);
    return;
  }
  // 手が空いている：今いる階をぶらぶら
  const [lo, hi] = floorBounds(m.floor < st.floorsOpen || m.floor === THRONE_FLOOR ? m.floor : 0);
  const fl = m.floor < st.floorsOpen ? m.floor : 0;
  goTo(m, fl, clamp(m.x + rrange(st.rng, -160, 160), lo + 10, hi - 10), 'wander', rint(st.rng, 20, 45));
}

/** 昼間・夜間の魔物の更新（襲撃中は raid.ts が戦闘を担当） */
export function updateMonster(st: GameState, m: Monster, dtMin: number, dtSec: number, produce: (m: Monster, r: Room, dtMin: number) => void): void {
  if (m.emoteT > 0) {
    m.emoteT -= dtSec;
    if (m.emoteT <= 0) m.emote = null;
  }
  if (m.hitT > 0) m.hitT -= dtSec;
  const sp = SPECIES[m.species];
  const daytime = st.phase === 'day';

  if (m.act === 'leave') {
    if (stepWalker(m, sp.speed, dtSec)) {
      m.act = 'idle';
      m.actT = -1; // 削除マーカー
    }
    return;
  }
  if (m.act === 'trouble' || m.act === 'ko' || m.act === 'fight') return;

  if (m.act === 'walk') {
    const speed = sp.speed * (st.phase === 'night' ? 1.6 : 1) * (m.injured > 0 ? 0.6 : 1);
    if (stepWalker(m, speed, dtSec)) {
      m.act = m.next;
      m.actT = m.nextT;
      if (m.act === 'eat') startEating(st, m);
    }
    return;
  }

  // 欲求の変化（昼のみ）
  if (daytime) {
    if (m.act !== 'eat' && sp.appetite > 0) m.hunger = clamp(m.hunger - B.HUNGER_PER_MIN * dtMin * (m.traits.includes('glutton') ? 1.2 : 1), 0, 100);
    const fr = sp.fatigueRate * traitMul(m, 'fatigue');
    if (m.act === 'work') m.fatigue = clamp(m.fatigue + B.FATIGUE_PER_MIN * fr * dtMin, 0, 100);
    else if (m.act === 'wander' || m.act === 'guard' || m.act === 'idle') m.fatigue = clamp(m.fatigue + B.FATIGUE_PER_MIN * 0.25 * fr * dtMin, 0, 100);
  }

  switch (m.act) {
    case 'work': {
      const r = m.job.kind === 'work' ? roomById(st, m.job.room) : undefined;
      if (!r || !isBuilt(r) || r.fire > 0) {
        m.actT = 0;
        break;
      }
      if (daytime) produce(m, r, dtMin);
      break;
    }
    case 'eat':
      m.hunger = clamp(m.hunger + (75 / B.EAT_MIN) * dtMin, 0, 100);
      break;
    case 'bathe': {
      const r = facilityRooms(st, 'onsen').find((o) => o.floor === m.floor && Math.abs(roomX0(o.col) + ROOM_W / 2 - m.x) < ROOM_W / 2 + 2);
      const lv = r ? r.level : 1;
      const staff = r ? workersOf(st, r.id).filter((w) => w.act === 'work').length : 0;
      m.fatigue = clamp(m.fatigue - (1.5 + 0.3 * lv + 0.3 * staff) * dtMin, 0, 100);
      if (m.smell > 0) m.smell = clamp(m.smell - 3 * dtMin, 0, 100);
      m.bathed = true;
      break;
    }
    case 'rest':
      m.fatigue = clamp(m.fatigue - 0.9 * dtMin, 0, 100);
      break;
    default:
      break;
  }

  if (daytime && Math.random() < dtMin * 0.004) ambientEmote(m);

  if (m.act !== 'sleep') {
    m.actT -= dtMin;
    if (m.actT <= 0) {
      if (m.act === 'eat') finishEating(st, m);
      if (m.act === 'bathe' && m.bathed) setEmote(m, 'heart', 1.6);
      decide(st, m);
    }
  }
}

function startEating(st: GameState, m: Monster): void {
  const need = appetiteOf(m) * 0.5;
  if (st.food >= need) {
    st.food -= need;
    const line = st.ledger.find((l) => l.label === '魔物の食事' && l.kind === 'food');
    if (line) line.amount -= need;
    else st.ledger.push({ label: '魔物の食事', amount: -need, kind: 'food' });
    m.ateToday += need;
    setEmote(m, 'eat', 2);
  } else {
    setEmote(m, 'hungry', 2.5);
    m.actT = 3;
  }
}

function finishEating(st: GameState, m: Monster): void {
  if (m.ateToday <= 0) return;
  const k = facilityRooms(st, 'kitchen').find((r) => r.floor === m.floor && Math.abs(roomX0(r.col) + ROOM_W / 2 - m.x) < ROOM_W / 2 + 4);
  const cooks = k ? workersOf(st, k.id).filter((w) => w.act === 'work').length : 0;
  let bonus = 1 + cooks * 0.8 + (k ? (k.level - 1) * 0.6 : 0);
  if (hasResearch(st, 'gourmet')) bonus += 1.5;
  if (m.traits.includes('glutton')) bonus += 1.5;
  m.sat = clamp(m.sat + bonus, 0, 100);
  if (chance(st.rng, 0.5)) setEmote(m, 'note', 1.8);
}

function ambientEmote(m: Monster): void {
  if (m.hunger < 20) setEmote(m, 'hungry');
  else if (m.fatigue > 85) setEmote(m, 'sweat');
  else if (m.sat < 30) setEmote(m, 'angry');
  else if (m.sat > 78) setEmote(m, 'note');
  else if (m.species === 'zombie' && m.smell > 60) setEmote(m, 'stink');
}

/** 従業員寮のベッドを割り当て直す */
export function assignBeds(st: GameState): void {
  const beds = facilityRooms(st, 'bed');
  const cap = new Map<number, number>();
  for (const r of beds) cap.set(r.id, FACILITIES.bed.beds![r.level - 1]);
  // 既存の割り当てを優先して維持
  const order = [...st.monsters].sort((a, b) => (b.bed !== null ? 1 : 0) - (a.bed !== null ? 1 : 0) || a.id - b.id);
  for (const m of order) {
    const need = m.species === 'dragon' ? 2 : 1;
    if (m.bed !== null && (cap.get(m.bed) ?? 0) >= need) {
      cap.set(m.bed, cap.get(m.bed)! - need);
    } else {
      m.bed = null;
    }
  }
  for (const m of order) {
    if (m.bed !== null) continue;
    // ドラゴンはベッド2つ分
    for (const r of beds) {
      const need = m.species === 'dragon' ? 2 : 1;
      if ((cap.get(r.id) ?? 0) >= need) {
        cap.set(r.id, cap.get(r.id)! - need);
        m.bed = r.id;
        break;
      }
    }
  }
}

export function bedNeed(st: GameState): number {
  let n = 0;
  for (const m of st.monsters) n += m.species === 'dragon' ? 2 : 1;
  return n;
}

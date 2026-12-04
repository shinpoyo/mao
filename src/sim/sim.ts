// 1日の進行（朝礼 → 昼の営業 → 夕方の襲撃 → 夜の精算）をまとめるオーケストレーター。
import { B } from './balance';
import { FACILITIES } from './data/facilities';
import { settle, produce } from './economy';
import { computeEnding } from './ending';
import { queueMorningEvents, rollDayEvent } from './events';
import { emit } from './fx';
import { spawnGuests, updateGuest } from './guests';
import { refreshCandidates } from './hiring';
import { floorY, roomCenterX } from './layout';
import { assignBeds, bedSpot, createMonster, decide, updateMonster } from './monsters';
import { cleanupRaid, startRaid, stepRaid } from './raid';
import { chance, rint } from './rng';
import { createBaseState, logMsg, roomAt, todaysRaid } from './state';
import { rollTroubles, updateTroubles } from './troubles';
import type { Difficulty, GameState } from './types';

export function newGame(seed: number, difficulty: Difficulty): GameState {
  const st = createBaseState(seed, difficulty);
  const set = (f: number, c: number, kind: 'rubble' | 'empty' | 'facility', fac: keyof typeof FACILITIES | null = null) => {
    const r = roomAt(st, f, c)!;
    r.kind = kind;
    r.facility = fac;
  };
  set(0, 0, 'facility', 'bed');
  set(0, 1, 'empty');
  set(0, 2, 'facility', 'farm');
  set(0, 3, 'rubble');
  set(1, 0, 'rubble');
  set(1, 1, 'empty');
  set(1, 2, 'empty');
  set(1, 3, 'rubble');

  const slime1 = createMonster(st, 'slime', { traits: ['cheerful'] });
  const slime2 = createMonster(st, 'slime', { traits: [] });
  const goblin = createMonster(st, 'goblin', { traits: ['sticky'] });
  const zombie = createMonster(st, 'zombie', { traits: ['hardworker'] });
  slime1.name = 'ぷるる';
  slime2.name = 'ぽよ吉';
  goblin.name = 'ゴブ太';
  zombie.name = 'ゾン太';
  st.monsters.push(slime1, slime2, goblin, zombie);
  const farm = roomAt(st, 0, 2)!;
  slime1.job = { kind: 'work', room: farm.id };
  zombie.job = { kind: 'work', room: farm.id };
  refreshCandidates(st);
  assignBeds(st);
  for (const m of st.monsters) placeAtBed(st, m);
  st.phase = 'morning';
  return st;
}

function placeAtBed(st: GameState, m: GameState['monsters'][number]): void {
  const b = bedSpot(st, m);
  m.floor = b.floor;
  m.x = b.x;
  m.tFloor = b.floor;
  m.tx = b.x;
  m.warpT = 0;
  m.act = 'idle';
  m.actT = 0;
}

/** 朝礼を終えて営業開始 */
export function startDay(st: GameState): void {
  st.phase = 'day';
  st.clock = B.DAY_START;
  st.goldStartOfDay = st.gold;
  for (const m of st.monsters) if (m.act !== 'leave') decide(st, m);
}

export function step(st: GameState, dt: number): void {
  switch (st.phase) {
    case 'day':
      stepDay(st, dt);
      break;
    case 'raid':
      stepRaidPhase(st, dt);
      break;
    case 'night':
      stepNight(st, dt);
      break;
    default:
      break;
  }
}

function completeBuild(st: GameState, r: GameState['rooms'][number]): void {
  const kind = r.buildKind;
  r.build = 0;
  r.buildKind = null;
  if (kind === 'clear') {
    r.kind = 'empty';
    const mat = rint(st.rng, 6, 12);
    st.mat += mat;
    st.ledger.push({ label: '瓦礫から回収', amount: mat, kind: 'mat' });
    logMsg(st, `瓦礫を片付けた（資材+${mat}）`, 'good');
  } else if (kind === 'upgrade') {
    if (r.dirt >= 80) {
      r.dirt = 20;
      logMsg(st, `${FACILITIES[r.facility!].name}の修理が終わった`, 'good');
    } else {
      r.level = Math.min(3, r.level + 1);
      logMsg(st, `${FACILITIES[r.facility!].name}がレベル${r.level}になった！`, 'good');
    }
  } else if (kind === 'new') {
    logMsg(st, `${FACILITIES[r.facility!].name}が完成した！`, 'good');
  }
  if (r.facility === 'bed') assignBeds(st);
  emit({ k: 'built', room: r.id });
  emit({ k: 'sfx', name: 'built' });
  emit({ k: 'puff', x: roomCenterX(r.col), y: floorY(r.floor) - 40, color: '#fff3c4', n: 16 });
  for (const m of st.monsters) {
    if (m.job.kind !== 'none' && m.job.room === r.id && m.act !== 'walk' && m.act !== 'trouble') decide(st, m);
  }
}

function stepDay(st: GameState, dt: number): void {
  const dtMin = dt / B.SEC_PER_MIN;
  st.clock += dtMin;

  for (const r of st.rooms) {
    if (r.build > 0) {
      r.build -= dtMin;
      if (r.build <= 0) completeBuild(st, r);
    }
  }

  spawnGuests(st, dtMin);
  for (const g of st.guests) updateGuest(st, g, dtMin, dt);
  st.guests = st.guests.filter((g) => g.actT !== -999);

  const prod = (m: GameState['monsters'][number], r: GameState['rooms'][number], d: number) => produce(st, m, r, d);
  for (const m of st.monsters) {
    updateMonster(st, m, dtMin, dt, prod);
    if (st.phase === 'day') rollTroubles(st, m, dtMin);
  }
  removeGone(st);
  updateTroubles(st, dt);

  st.eventCd -= dtMin;
  if (st.eventCd <= 0) {
    st.eventCd = rint(st.rng, 100, 180);
    if (st.dailyEvents < 2 && st.events.length === 0 && st.clock < 17 * 60 && !(st.day === 1 && st.tutorial >= 0) && chance(st.rng, 0.7)) {
      const ev = rollDayEvent(st);
      if (ev) {
        st.events.push(ev);
        st.dailyEvents++;
      }
    }
  }

  if (st.clock >= B.DAY_END) endOfDay(st);
}

function removeGone(st: GameState): void {
  const gone = st.monsters.filter((m) => m.quitting && m.act === 'idle' && m.actT === -1);
  if (gone.length === 0) return;
  for (const m of gone) {
    st.monsters.splice(st.monsters.indexOf(m), 1);
    st.stats.monstersQuit++;
  }
  assignBeds(st);
}

function endOfDay(st: GameState): void {
  st.clock = B.DAY_END;
  for (const t of st.troubles) {
    const m = st.monsters.find((x) => x.id === t.monster);
    if (m && m.act === 'trouble') m.act = 'idle';
    if (t.kind === 'sneeze') {
      const r = st.rooms[t.target];
      if (r) r.fire = 0;
    }
  }
  st.troubles = [];
  if (todaysRaid(st)) {
    startRaid(st);
    applyRaidFlags(st);
  } else beginNight(st);
}

function applyRaidFlags(st: GameState): void {
  for (const h of st.heroes) {
    if (st.flags.raidWeak) h.hp = Math.round(h.hp * 0.78);
    if (st.flags.raidStrong) h.atk *= 1.15;
    if (st.flags.raidSlow) h.speed *= 0.7;
  }
  delete st.flags.raidWeak;
  delete st.flags.raidStrong;
  delete st.flags.raidSlow;
}

function stepRaidPhase(st: GameState, dt: number): void {
  stepRaid(st, dt);
  const noop = () => {};
  for (const m of st.monsters) {
    if (m.act === 'walk' || m.act === 'leave') updateMonster(st, m, 0, dt, noop);
  }
  removeGone(st);
}

/** 襲撃結果を見たあとに呼ぶ */
export function finishRaid(st: GameState): void {
  const raid = st.raid;
  if (!raid) return;
  if (raid.result === 'lose') {
    st.gameOver = { kind: 'defeat' };
    st.phase = 'gameover';
    return;
  }
  cleanupRaid(st);
  beginNight(st);
}

export function beginNight(st: GameState): void {
  st.phase = 'night';
  st.clock = 21 * 60;
  for (const g of st.guests) emit({ k: 'puff', x: g.x, y: floorY(g.floor) - 20, color: '#cfc8e0', n: 6 });
  st.guests = [];
  st.flags.nightT = B.NIGHT_SEC;
  for (const m of st.monsters) if (m.act !== 'leave') decide(st, m);
  emit({ k: 'sfx', name: 'night' });
}

function stepNight(st: GameState, dt: number): void {
  st.flags.nightT -= dt;
  const noop = () => {};
  for (const m of st.monsters) updateMonster(st, m, 0, dt, noop);
  removeGone(st);
  if (st.flags.nightT <= 0) {
    for (const m of st.monsters) if (m.act === 'walk' && !m.quitting) {
      m.floor = m.tFloor;
      m.x = m.tx;
      m.warpT = 0;
      m.act = 'sleep';
    }
    st.report = settle(st);
    st.phase = 'settle';
    if (st.debtDays >= 3) {
      st.gameOver = { kind: 'bankrupt' };
    } else if (st.monsters.filter((m) => !m.quitting).length === 0) {
      st.gameOver = { kind: 'empty' };
    }
  }
}

/** 精算画面を閉じたら翌朝へ（または結末へ） */
export function nextDay(st: GameState): void {
  if (st.gameOver) {
    st.phase = 'gameover';
    return;
  }
  const final = st.raidPlan.find((p) => p.final);
  if (final && st.day >= final.day && st.lastRaidResult?.day === final.day && st.lastRaidResult.win) {
    const e = computeEnding(st);
    st.ending = { key: e.key, title: e.title, rank: e.rank, score: e.score };
    st.phase = 'ending';
    return;
  }
  st.day++;
  st.phase = 'morning';
  st.clock = 7 * 60;
  st.ledger = [];
  st.goldStartOfDay = st.gold;
  st.guests = [];
  st.heroes = [];
  st.raid = null;
  st.troubles = [];
  st.dailyEvents = 0;
  st.eventCd = rint(st.rng, 70, 150);
  st.guestSpawnAcc = 0;
  st.monsters = st.monsters.filter((m) => !(m.quitting && m.act === 'leave'));
  refreshCandidates(st);
  assignBeds(st);
  for (const m of st.monsters) placeAtBed(st, m);
  queueMorningEvents(st);
}

export { B };

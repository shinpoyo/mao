// プレイヤーの操作。すべて結果メッセージを返し、失敗しても状態を壊さない。
import { B } from './balance';
import { FACILITIES } from './data/facilities';
import { RESEARCH } from './data/research';
import { SPECIES } from './data/species';
import { TRAPS } from './data/research';
import { emit } from './fx';
import { X_OUT, floorY, roomCenterX } from './layout';
import { aptitude, assignBeds, decide } from './monsters';
import { removeMonster } from './events';
import { refreshCandidates } from './hiring';
import {
  addGold,
  addMat,
  clamp,
  facilityRooms,
  hasResearch,
  logMsg,
  monsterById,
  roomById,
  slotsOf,
  synergiesOf,
  workersOf,
} from './state';
import type { FacilityKey, GameState, Job, Monster, ResearchKey, Room, TrapKey } from './types';
import type { Synergy } from './data/facilities';
import { rint } from './rng';

export interface CmdResult {
  ok: boolean;
  msg: string;
}

const ok = (msg = ''): CmdResult => ({ ok: true, msg });
const ng = (msg: string): CmdResult => ({ ok: false, msg });

function busyPhase(st: GameState): boolean {
  return st.phase === 'raid' || st.phase === 'gameover' || st.phase === 'ending';
}

export function canPay(st: GameState, gold: number, mat: number): boolean {
  return st.gold >= gold && st.mat >= mat;
}

function pay(st: GameState, gold: number, mat: number, label: string): void {
  if (gold) addGold(st, -gold, label);
  if (mat) addMat(st, -mat, label);
}

export function clearRubble(st: GameState, roomId: number): CmdResult {
  const r = roomById(st, roomId);
  if (!r || r.kind !== 'rubble' || r.floor >= st.floorsOpen) return ng('ここは片付けられません');
  if (busyPhase(st)) return ng('今は工事できません');
  if (r.build > 0) return ng('作業中です');
  if (!canPay(st, B.CLEAR_COST, 0)) return ng(`ゴールドが足りません（${B.CLEAR_COST}G）`);
  pay(st, B.CLEAR_COST, 0, '瓦礫の撤去');
  r.build = 30;
  r.buildTotal = 30;
  r.buildKind = 'clear';
  emit({ k: 'sfx', name: 'build' });
  return ok('瓦礫の撤去を始めた');
}

export function buildCost(key: FacilityKey, level: number): [number, number] {
  return FACILITIES[key].cost[level - 1];
}

/** 1日目は、食堂を建てるまでほかの施設を建てられない（資材が足りなくなって詰まないように） */
export function kitchenRequired(st: GameState): boolean {
  return st.day === 1 && !st.rooms.some((r) => r.kind === 'facility' && r.facility === 'kitchen');
}

export function buildFacility(st: GameState, roomId: number, key: FacilityKey): CmdResult {
  const r = roomById(st, roomId);
  if (!r || r.kind !== 'empty' || r.floor >= st.floorsOpen) return ng('ここには建てられません');
  if (busyPhase(st)) return ng('今は工事できません');
  if (key !== 'kitchen' && kitchenRequired(st)) return ng('最初は「食堂」を建てましょう。食堂がないとお客さんが来ません');
  const [g, m] = buildCost(key, 1);
  if (!canPay(st, g, m)) return ng(`お金か資材が足りません（${g}G・資材${m}）`);
  pay(st, g, m, `${FACILITIES[key].name}の建設`);
  r.kind = 'facility';
  r.facility = key;
  r.level = 1;
  r.build = FACILITIES[key].buildMin;
  r.buildTotal = r.build;
  r.buildKind = 'new';
  r.dirt = 0;
  emit({ k: 'sfx', name: 'build' });
  emit({ k: 'puff', x: roomCenterX(r.col), y: floorY(r.floor) - 30, color: '#d8cbb0', n: 18 });
  logMsg(st, `${FACILITIES[key].name}の建設を始めた`, 'info');
  return ok();
}

export function maxLevel(st: GameState): number {
  return hasResearch(st, 'facility_lv3') ? 3 : 2;
}

export function upgradeFacility(st: GameState, roomId: number): CmdResult {
  const r = roomById(st, roomId);
  if (!r || r.kind !== 'facility' || !r.facility) return ng('施設がありません');
  if (busyPhase(st)) return ng('今は工事できません');
  if (r.build > 0) return ng('工事中です');
  if (r.level >= 3) return ng('これ以上強化できません');
  if (r.level >= maxLevel(st)) return ng('研究「魔導建築学」が必要です');
  const [g, m] = buildCost(r.facility, r.level + 1);
  if (!canPay(st, g, m)) return ng(`お金か資材が足りません（${g}G・資材${m}）`);
  pay(st, g, m, `${FACILITIES[r.facility].name}の強化`);
  r.build = Math.round(FACILITIES[r.facility].buildMin * 1.2);
  r.buildTotal = r.build;
  r.buildKind = 'upgrade';
  emit({ k: 'sfx', name: 'build' });
  logMsg(st, `${FACILITIES[r.facility].name}をレベル${r.level + 1}に強化中`, 'info');
  return ok();
}

export function demolish(st: GameState, roomId: number): CmdResult {
  const r = roomById(st, roomId);
  if (!r || r.kind !== 'facility' || !r.facility) return ng('施設がありません');
  if (busyPhase(st)) return ng('今は工事できません');
  const key = r.facility;
  const [g, m] = buildCost(key, 1);
  const refund = Math.round(g * 0.3);
  addGold(st, refund, '施設の解体');
  addMat(st, Math.round(m * 0.5), '施設の解体');
  for (const w of workersOf(st, r.id)) w.job = { kind: 'none' };
  if (key === 'prison') st.prisoners = st.prisoners.filter((p) => p.room !== r.id);
  r.kind = 'empty';
  r.facility = null;
  r.level = 1;
  r.build = 0;
  r.buildKind = null;
  emit({ k: 'puff', x: roomCenterX(r.col), y: floorY(r.floor) - 30, color: '#bfb3a0', n: 20 });
  emit({ k: 'sfx', name: 'demolish' });
  if (key === 'bed') assignBeds(st);
  for (const mm of st.monsters) if (st.phase === 'day' && mm.act !== 'walk') decide(st, mm);
  return ok(`${FACILITIES[key].name}を解体した（${refund}G 返金）`);
}

// ---------------------------------------------------------------- 施設の移動
/** 移動のコスト。入れ替え（移動先にも施設がある）なら両方ぶん */
export function moveCost(st: GameState, fromId: number, toId: number): [number, number] {
  let g = 0;
  let m = 0;
  for (const id of [fromId, toId]) {
    const r = roomById(st, id);
    if (!r || r.kind !== 'facility') continue;
    const i = Math.max(0, Math.min(2, r.level - 1));
    g += B.MOVE_GOLD[i];
    m += B.MOVE_MAT[i];
  }
  return [g, m];
}

/** 移動できる理由がなければ null、できないなら理由 */
export function moveBlock(st: GameState, fromId: number, toId?: number): string | null {
  if (st.phase !== 'morning') return '移動は朝だけできます';
  const a = roomById(st, fromId);
  if (!a || a.kind !== 'facility' || !a.facility) return '施設がありません';
  if (a.build > 0) return '工事中は動かせません';
  if (a.fire > 0) return '火事のあいだは動かせません';
  if (toId === undefined) return null;
  const b = roomById(st, toId);
  if (!b || b.id === a.id || b.floor >= st.floorsOpen) return 'そこには移せません';
  if (b.kind === 'rubble') return '瓦礫の部屋には移せません';
  if (b.build > 0) return '工事中の部屋には移せません';
  if (b.fire > 0) return '火事の部屋には移せません';
  return null;
}

type RoomBody = Pick<Room, 'kind' | 'facility' | 'level' | 'build' | 'buildTotal' | 'buildKind' | 'trap' | 'trapArmed' | 'fire' | 'dirt'>;
function bodyOf(r: Room): RoomBody {
  return {
    kind: r.kind,
    facility: r.facility,
    level: r.level,
    build: r.build,
    buildTotal: r.buildTotal,
    buildKind: r.buildKind,
    trap: r.trap,
    trapArmed: r.trapArmed,
    fire: r.fire,
    dirt: r.dirt,
  };
}

/** 移動したと仮定したときの、移動先でのシナジー（プレビュー用） */
export function moveSynergyPreview(st: GameState, fromId: number, toId: number): Synergy[] {
  const rooms = st.rooms.map((r) => ({ ...r }));
  const a = rooms[fromId];
  const b = rooms[toId];
  if (!a || !b) return [];
  const ba = bodyOf(a);
  Object.assign(a, bodyOf(b));
  Object.assign(b, ba);
  return synergiesOf({ ...st, rooms }, b);
}

/** 施設を別の部屋へ移す。移動先に施設があれば入れ替え。レベル・働き手・罠はそのまま */
export function moveFacility(st: GameState, fromId: number, toId: number): CmdResult {
  const why = moveBlock(st, fromId, toId);
  if (why) return ng(why);
  const a = roomById(st, fromId)!;
  const b = roomById(st, toId)!;
  const [g, m] = moveCost(st, fromId, toId);
  if (!canPay(st, g, m)) return ng(`お金か資材が足りません（${g}G・資材${m}）`);
  const nameA = FACILITIES[a.facility!].name;
  const nameB = b.kind === 'facility' && b.facility ? FACILITIES[b.facility].name : null;
  pay(st, g, m, nameB ? '施設の入れ替え' : '施設の移動');
  const ba = bodyOf(a);
  Object.assign(a, bodyOf(b));
  Object.assign(b, ba);
  // 部屋IDで覚えているものを付け替える
  const swap = (id: number) => (id === a.id ? b.id : id === b.id ? a.id : id);
  for (const mm of st.monsters) {
    if (mm.job.kind !== 'none' && mm.job.room >= 0) mm.job = { ...mm.job, room: swap(mm.job.room) };
    if (mm.bed !== null) mm.bed = swap(mm.bed);
  }
  for (const p of st.prisoners) p.room = swap(p.room);
  if (a.facility === 'bed' || b.facility === 'bed') assignBeds(st);
  for (const r of [a, b]) emit({ k: 'puff', x: roomCenterX(r.col), y: floorY(r.floor) - 30, color: '#d8cbb0', n: 14 });
  emit({ k: 'sfx', name: 'build' });
  const msg = nameB ? `${nameA}と${nameB}を入れ替えた` : `${nameA}を移した`;
  logMsg(st, `${msg}（${g}G・資材${m}）`, 'info');
  return ok();
}

export function floorCost(st: GameState): [number, number] | null {
  if (st.floorsOpen >= 5) return null;
  return B.FLOOR_COST[st.floorsOpen];
}

export function restoreFloor(st: GameState): CmdResult {
  const cost = floorCost(st);
  if (!cost) return ng('すべての階が修復済みです');
  if (busyPhase(st)) return ng('今は工事できません');
  if (!canPay(st, cost[0], cost[1])) return ng(`お金か資材が足りません（${cost[0]}G・資材${cost[1]}）`);
  pay(st, cost[0], cost[1], `${st.floorsOpen + 1}階の修復`);
  const f = st.floorsOpen;
  st.floorsOpen++;
  for (const r of st.rooms) {
    if (r.floor === f) {
      r.kind = 'empty';
      r.build = 0;
      emit({ k: 'puff', x: roomCenterX(r.col), y: floorY(r.floor) - 40, color: '#d9cdb5', n: 14 });
    }
  }
  emit({ k: 'sfx', name: 'restore' });
  emit({ k: 'shake', amp: 6 });
  logMsg(st, `${f + 1}階を修復した！ 新しい部屋が使えるようになった`, 'good');
  return ok();
}

export function guardCount(st: GameState, roomId: number): number {
  return st.monsters.filter((m) => m.job.kind === 'guard' && m.job.room === roomId).length;
}

export function assignJob(st: GameState, monsterId: number, job: Job): CmdResult {
  const m = monsterById(st, monsterId);
  if (!m) return ng('魔物がいません');
  if (m.quitting) return ng('辞める予定の魔物です');
  if (job.kind === 'work') {
    const r = roomById(st, job.room);
    if (!r || r.kind !== 'facility') return ng('施設がありません');
    const cur = workersOf(st, r.id).filter((w) => w.id !== m.id).length;
    if (cur >= slotsOf(r)) return ng('持ち場が満員です');
  }
  if (job.kind === 'guard') {
    const cap = job.room < 0 ? 6 : 4;
    if (guardCount(st, job.room) >= cap && !(m.job.kind === 'guard' && m.job.room === job.room)) return ng('警備の人数がいっぱいです');
    if (job.room >= 0) {
      const r = roomById(st, job.room);
      if (!r || r.floor >= st.floorsOpen) return ng('そこは警備できません');
    }
  }
  const prev = m.job;
  m.job = job;
  if ((st.phase === 'day' || st.phase === 'morning') && m.act !== 'trouble' && m.act !== 'leave') decide(st, m);
  if (st.phase === 'raid' && job.kind === 'guard' && m.act !== 'ko' && m.act !== 'fight') decide(st, m);
  emit({ k: 'sfx', name: 'assign', vol: 0.5 });
  // 牢屋の最後の看守を外したら知らせる（捕虜がいるときだけ）
  if (prev.kind === 'work' && !(job.kind === 'work' && job.room === prev.room)) {
    const pr = roomById(st, prev.room);
    if (pr?.facility === 'prison' && workersOf(st, pr.id).length === 0 && st.prisoners.some((p) => p.room === pr.id)) {
      return ok('牢屋の看守がいなくなりました。看守のいない夜が2晩続くと、捕虜が脱走します');
    }
  }
  return ok();
}

/** 空いている持ち場に、適性の高い順で自動配置 */
export function autoAssign(st: GameState): CmdResult {
  let n = 0;
  const free = () => st.monsters.filter((m) => m.job.kind === 'none' && !m.quitting);
  const rooms = facilityRooms(st, undefined, false)
    .filter((r) => slotsOf(r) > 0)
    .sort((a, b) => {
      const pri: Record<string, number> = { farm: 0, kitchen: 1, onsen: 2, casino: 3, haunted: 4, mine: 5, lab: 6, trapshop: 7, graveyard: 8, alchemy: 8.5, library: 8.7, watchtower: 8.8, treasury: 9, prison: 10, training: 11 };
      return (pri[a.facility!] ?? 9) - (pri[b.facility!] ?? 9);
    });
  for (const r of rooms) {
    let open = slotsOf(r) - workersOf(st, r.id).length;
    while (open > 0) {
      const cands = free();
      if (cands.length === 0) break;
      cands.sort((a, b) => aptitude(b, r) - aptitude(a, r));
      const m = cands[0];
      m.job = { kind: 'work', room: r.id };
      if (st.phase === 'day' || st.phase === 'morning') decide(st, m);
      open--;
      n++;
    }
  }
  // 余った戦闘向きの魔物は玉座の警備へ
  for (const m of free()) {
    if ((m.species === 'dragon' || m.species === 'mimic' || m.species === 'gargoyle' || m.species === 'cerberus' || m.species === 'vampire' || m.species === 'minotaur') && guardCount(st, -1) < 6) {
      m.job = { kind: 'guard', room: -1 };
      if (st.phase === 'day' || st.phase === 'morning') decide(st, m);
      n++;
    }
  }
  emit({ k: 'sfx', name: 'assign', vol: 0.5 });
  return n > 0 ? ok(`${n}体を配置した`) : ng('配置できる魔物か持ち場がありません');
}

export function hireCandidate(st: GameState, candId: number): CmdResult {
  const c = st.candidates.find((x) => x.id === candId);
  if (!c) return ng('候補者がいません');
  if (busyPhase(st)) return ng('今は採用できません');
  if (st.gold < c.fee) return ng(`支度金が足りません（${c.fee}G）`);
  addGold(st, -c.fee, '採用の支度金');
  const m = c.monster;
  m.floor = 0;
  m.x = X_OUT + 60;
  m.tFloor = 0;
  m.tx = 50;
  m.act = 'idle';
  m.actT = 0;
  st.monsters.push(m);
  st.candidates = st.candidates.filter((x) => x.id !== candId);
  st.stats.monstersHired++;
  assignBeds(st);
  if (st.phase === 'day') decide(st, m);
  else {
    m.x = 60;
  }
  emit({ k: 'sfx', name: 'hire' });
  logMsg(st, `${SPECIES[m.species].name}の${m.name}を採用した！`, 'good');
  return ok();
}

export function refreshHire(st: GameState): CmdResult {
  if (st.gold < B.CANDIDATE_REFRESH) return ng(`ゴールドが足りません（${B.CANDIDATE_REFRESH}G）`);
  addGold(st, -B.CANDIDATE_REFRESH, '求人広告');
  refreshCandidates(st);
  emit({ k: 'sfx', name: 'paper' });
  return ok('新しい応募者が来た');
}

export function fireMonster(st: GameState, monsterId: number): CmdResult {
  const m = monsterById(st, monsterId);
  if (!m) return ng('魔物がいません');
  if (st.phase === 'raid') return ng('襲撃中は解雇できません');
  removeMonster(st, m, true);
  for (const o of st.monsters) if (o !== m) o.sat = clamp(o.sat - 2, 0, 100);
  assignBeds(st);
  logMsg(st, `${m.name}を解雇した`, 'warn');
  return ok();
}

export function praise(st: GameState, monsterId: number): CmdResult {
  const m = monsterById(st, monsterId);
  if (!m) return ng('魔物がいません');
  if (m.praisedDay === st.day) return ng('今日はもう声をかけました');
  m.praisedDay = st.day;
  m.sat = clamp(m.sat + 8, 0, 100);
  m.loyal = clamp(m.loyal + 2, 0, 100);
  m.emote = 'heart';
  m.emoteT = 2.5;
  emit({ k: 'hearts', x: m.x, y: floorY(m.floor) - 40 });
  emit({ k: 'sfx', name: 'praise' });
  return ok(`${m.name}をほめた！ 満足度+8`);
}

export function scold(st: GameState, monsterId: number): CmdResult {
  const m = monsterById(st, monsterId);
  if (!m) return ng('魔物がいません');
  if (m.praisedDay === st.day) return ng('今日はもう声をかけました');
  m.praisedDay = st.day;
  m.sat = clamp(m.sat - 5, 0, 100);
  m.loyal = clamp(m.loyal + 4, 0, 100);
  m.emote = 'shock';
  m.emoteT = 2.5;
  emit({ k: 'sfx', name: 'scold' });
  return ok(`${m.name}を叱った。満足度-5・忠誠度+4`);
}

export function fixArm(st: GameState, monsterId: number): CmdResult {
  const m = monsterById(st, monsterId);
  if (!m || !m.armLost) return ng('直す必要はありません');
  if (st.mat < 4) return ng('資材が足りません（4）');
  addMat(st, -4, '腕の修理');
  m.armLost = false;
  st.troubles = st.troubles.filter((t) => !(t.kind === 'arm' && t.monster === m.id));
  emit({ k: 'sfx', name: 'build' });
  return ok(`${m.name}の腕を縫い付けた`);
}

export function researchAvailable(st: GameState, key: ResearchKey): boolean {
  if (st.researchDone.includes(key)) return false;
  return RESEARCH[key].req.every((r) => st.researchDone.includes(r));
}

export function setResearch(st: GameState, key: ResearchKey): CmdResult {
  if (!researchAvailable(st, key)) return ng('この研究はまだ始められません');
  st.researchCur = key;
  emit({ k: 'sfx', name: 'paper' });
  return ok(`研究「${RESEARCH[key].name}」を始めた`);
}

export function trapAvailable(st: GameState, key: TrapKey): boolean {
  const def = TRAPS[key];
  return !def.research || hasResearch(st, def.research);
}

export function installTrap(st: GameState, roomId: number, key: TrapKey): CmdResult {
  const r = roomById(st, roomId);
  if (!r || r.kind === 'rubble' || r.floor >= st.floorsOpen) return ng('ここには設置できません');
  if (st.phase === 'raid') return ng('襲撃中は設置できません');
  if (facilityRooms(st, 'trapshop').length === 0) return ng('罠工房が必要です');
  if (!trapAvailable(st, key)) return ng('研究が必要です');
  const [g, m] = TRAPS[key].cost;
  if (!canPay(st, g, m)) return ng(`お金か資材が足りません（${g}G・資材${m}）`);
  pay(st, g, m, '罠の設置');
  r.trap = key;
  r.trapArmed = true;
  emit({ k: 'sfx', name: 'trapset' });
  return ok(`${TRAPS[key].name}を設置した`);
}

export function removeTrap(st: GameState, roomId: number): CmdResult {
  const r = roomById(st, roomId);
  if (!r || !r.trap) return ng('罠がありません');
  r.trap = null;
  r.trapArmed = false;
  return ok('罠を撤去した');
}

export function rearmTrap(st: GameState, roomId: number): CmdResult {
  const r = roomById(st, roomId);
  if (!r || !r.trap || r.trapArmed) return ng('再装填の必要はありません');
  const need = TRAPS[r.trap].rearm;
  if (st.mat < need) return ng(`資材が足りません（${need}）`);
  addMat(st, -need, '罠の再装填');
  r.trapArmed = true;
  emit({ k: 'sfx', name: 'trapset' });
  return ok('罠を再装填した');
}

export function rearmAll(st: GameState): CmdResult {
  let n = 0;
  for (const r of st.rooms) {
    if (r.trap && !r.trapArmed && st.mat >= TRAPS[r.trap].rearm) {
      addMat(st, -TRAPS[r.trap].rearm, '罠の再装填');
      r.trapArmed = true;
      n++;
    }
  }
  if (n === 0) return ng('再装填できる罠がありません');
  emit({ k: 'sfx', name: 'trapset' });
  return ok(`${n}個の罠を再装填した`);
}

export function toggleSlimeSplit(st: GameState): CmdResult {
  if (!hasResearch(st, 'slime_control')) return ng('研究「スライム分裂制御」が必要です');
  st.flags.slimeSplitOff = st.flags.slimeSplitOff ? 0 : 1;
  return ok(st.flags.slimeSplitOff ? 'スライムの分裂を止めた' : 'スライムの分裂を許可した');
}

export function fireIfExists(st: GameState, m: Monster): void {
  removeMonster(st, m, true);
}

export function randomDelay(st: GameState): number {
  return rint(st.rng, 0, 10);
}

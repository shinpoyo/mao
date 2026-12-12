// 生産と夜の精算。
import { B } from './balance';
import { DIFFICULTY_MUL } from './data/heroes';
import { RESEARCH } from './data/research';
import { emit } from './fx';
import { floorY } from './layout';
import { appetiteOf, createMonster, efficiency, gainXp } from './monsters';
import { chance, rint, rnd } from './rng';
import {
  addFood,
  addGold,
  addMat,
  clamp,
  facilityRooms,
  hasResearch,
  logMsg,
  roomById,
  synergyProd,
  synergySat,
  workersOf,
} from './state';
import type { DayReport, GameState, Monster, Room } from './types';

function pop(m: Monster, amount: number, every: number, label: string, color: string): void {
  m.prodAcc += amount;
  if (m.prodAcc >= every) {
    const n = Math.floor(m.prodAcc / every) * every;
    m.prodAcc -= n;
    emit({ k: 'float', x: m.x, y: floorY(m.floor) - 46, text: `+${n}${label}`, color });
  }
}

/** 働いている魔物の1ティックぶんの生産 */
export function produce(st: GameState, m: Monster, r: Room, dtMin: number): void {
  const h = dtMin / 60;
  const eff = efficiency(st, m, r);
  const inc = DIFFICULTY_MUL[st.difficulty].income;
  switch (r.facility) {
    case 'farm': {
      const amt = B.FARM_PER_H * h * eff * (hasResearch(st, 'farm_boost') ? 1.35 : 1) * inc;
      st.food += amt;
      addLedger(st, '畑の収穫', amt, 'food');
      pop(m, amt, 2, '食', '#c6f08c');
      break;
    }
    case 'mine': {
      const amt = B.MINE_PER_H * h * eff * (hasResearch(st, 'mine_boost') ? 1.35 : 1) * inc;
      st.mat += amt;
      addLedger(st, '鉱山の採掘', amt, 'mat');
      pop(m, amt, 1, '材', '#d9c7a7');
      const gemP = (hasResearch(st, 'mine_boost') ? 0.05 : 0.03) * h * eff;
      if (rnd(st.rng) < gemP) {
        const g = rint(st.rng, 25, 70);
        addGold(st, g, '宝石の売却', m.x, floorY(m.floor) - 50);
        emit({ k: 'sfx', name: 'gem' });
        emit({ k: 'float', x: m.x, y: floorY(m.floor) - 70, text: '宝石を発見!', color: '#9ff0ff', big: true });
      }
      break;
    }
    case 'lab': {
      const amt = B.LAB_PER_H * h * eff;
      st.rp += amt;
      pop(m, amt, 1, '研', '#a9c1ff');
      checkResearch(st);
      break;
    }
    case 'trapshop': {
      const amt = B.TRAPTECH_PER_H * h * eff;
      st.trapTech += amt;
      pop(m, amt, 2, '罠', '#ffd58a');
      break;
    }
    case 'training': {
      const xp = B.TRAIN_XP_PER_H * h * (B.LEVEL_MUL[r.level - 1] ?? 1) * synergyProd(st, r) * (0.6 + m.sat / 125);
      if (gainXp(st, m, xp)) logMsg(st, `${m.name}がレベル${m.level}に上がった！`, 'good');
      break;
    }
    case 'library': {
      const amt = B.LIBRARY_RP_PER_H * h * eff;
      st.rp += amt;
      pop(m, amt, 1, '研', '#a9c1ff');
      checkResearch(st);
      const xp = B.LIBRARY_XP_PER_H * h * (B.LEVEL_MUL[r.level - 1] ?? 1) * synergyProd(st, r);
      if (gainXp(st, m, xp)) logMsg(st, `${m.name}がレベル${m.level}に上がった！`, 'good');
      break;
    }
    case 'alchemy': {
      if (st.food <= B.ALCHEMY_FOOD_KEEP) break;
      const use = Math.min(st.food - B.ALCHEMY_FOOD_KEEP, B.ALCHEMY_FOOD_PER_H * h * eff);
      const amt = (use / B.ALCHEMY_FOOD_PER_H) * B.ALCHEMY_MAT_PER_H * inc;
      st.food -= use;
      addLedger(st, '錬金の材料', -use, 'food');
      st.mat += amt;
      addLedger(st, '錬金工房', amt, 'mat');
      pop(m, amt, 1, '材', '#9ff0d0');
      break;
    }
    default:
      break;
  }
}

function addLedger(st: GameState, label: string, amt: number, kind: 'food' | 'mat'): void {
  const line = st.ledger.find((l) => l.label === label && l.kind === kind);
  if (line) line.amount += amt;
  else st.ledger.push({ label, amount: amt, kind });
}

export function checkResearch(st: GameState): void {
  const cur = st.researchCur;
  if (!cur) return;
  const def = RESEARCH[cur];
  if (st.rp >= def.cost) {
    st.rp -= def.cost;
    st.researchDone.push(cur);
    st.researchCur = null;
    emit({ k: 'research', key: cur });
    emit({ k: 'sfx', name: 'research' });
    logMsg(st, `研究完了：「${def.name}」`, 'good');
    if (cur === 'lord_training') {
      st.lordHpMax += 250;
      st.lordHp = st.lordHpMax;
      st.manaMax += 30;
      st.mana = st.manaMax;
    }
  }
}

/** 夜の精算。st を更新し、朝礼で見せるレポートを返す */
export function settle(st: GameState): DayReport {
  const notes: string[] = [];
  const inc = DIFFICULTY_MUL[st.difficulty].income;

  // 支援金
  const subsidy = Math.round((B.SUBSIDY_BASE + st.reputation * B.SUBSIDY_PER_REP) * inc);
  addGold(st, subsidy, '魔界本部の支援金');

  // 宝物庫の利息
  for (const r of facilityRooms(st, 'treasury')) {
    const amt = Math.round(Math.min(Math.max(0, st.gold) * B.INTEREST[r.level - 1], B.INTEREST_CAP[r.level - 1]) * synergyProd(st, r));
    if (amt > 0) addGold(st, amt, '宝物庫の利息');
  }

  // 捕虜：身代金と脱走
  let ransom = 0;
  for (const p of [...st.prisoners]) {
    p.days++;
    const room = roomById(st, p.room);
    const jailers = room ? workersOf(st, room.id).length : 0;
    if (chance(st.rng, 0.22 + p.days * 0.1)) {
      const amt = Math.round((60 + p.level * 28) * (p.cls === 'princess' ? 3 : 1) * inc);
      ransom += amt;
      addGold(st, amt, '捕虜の身代金');
      notes.push(`王国から${p.name}の身代金 ${amt}G が届いた`);
      st.prisoners.splice(st.prisoners.indexOf(p), 1);
    } else if (!room || room.kind !== 'facility') {
      notes.push(`捕虜の${p.name}が脱走した！（牢屋がない…）`);
      st.prisoners.splice(st.prisoners.indexOf(p), 1);
    } else if (jailers === 0) {
      // 猶予：看守のいない夜が1晩目なら警告だけ。2晩続くと脱走
      p.unguarded = (p.unguarded ?? 0) + 1;
      if (p.unguarded >= B.PRISON_GRACE_NIGHTS + 1) {
        notes.push(`捕虜の${p.name}が脱走した！（看守のいない夜が続いた…）`);
        st.prisoners.splice(st.prisoners.indexOf(p), 1);
      } else {
        notes.push(`牢屋に看守がいない！ 捕虜の${p.name}がそわそわしている。明日の夜も看守がいないと脱走します`);
      }
    } else {
      p.unguarded = 0;
    }
  }

  // 夕食
  let starving = 0;
  const starved = new Set<number>();
  let foodUsed = 0;
  for (const m of st.monsters) {
    const app = appetiteOf(m);
    const need = m.ateToday > 0 ? Math.max(0, app - m.ateToday) : app;
    if (st.food + 1e-6 >= need) {
      st.food -= need;
      foodUsed += need;
    } else {
      starving++;
      starved.add(m.id);
      foodUsed += st.food;
      st.food = 0;
    }
  }
  addLedgerSafe(st, '魔物の食事', -foodUsed, 'food');
  if (starving > 0) notes.push(`食料が足りず、${starving}体が晩ごはん抜きになった`);

  // 給料
  const total = st.monsters.reduce((a, m) => a + m.wage, 0);
  const unpaid = new Set<number>();
  if (st.gold >= total) {
    addGold(st, -total, '魔物の給料');
  } else {
    let pool = Math.max(0, st.gold);
    const order = [...st.monsters].sort((a, b) => a.loyal - b.loyal);
    let paid = 0;
    for (const m of order) {
      if (pool >= m.wage) {
        pool -= m.wage;
        paid += m.wage;
      } else unpaid.add(m.id);
    }
    addGold(st, -paid, '魔物の給料');
    notes.push(`お金が足りず、${unpaid.size}体に給料を払えなかった…`);
  }

  // 維持費
  const built = facilityRooms(st).length;
  if (built > 0) addGold(st, -built * B.UPKEEP_PER_ROOM, '城の維持費');

  // 魔物の満足度・忠誠度
  const kitchens = facilityRooms(st, 'kitchen').length > 0;
  const quitters: string[] = [];
  for (const m of st.monsters) {
    let d = 0;
    d += m.bed !== null ? 1 : -7;
    if (m.ateToday > 0) d += 1;
    else d += kitchens ? -3 : -4;
    if (m.job.kind === 'work') d -= m.traits.includes('hardworker') ? 1 : 2.5; // 労働の疲れ
    if (starved.has(m.id)) d -= 14;
    if (unpaid.has(m.id)) {
      d -= 18;
      m.unpaid++;
    } else m.unpaid = 0;
    if (m.bathed) d += 2 + (m.traits.includes('neat') ? 2 : 0);
    if (m.fatigue > 70) d -= 4;
    const work = m.job.kind === 'work' ? roomById(st, m.job.room) : undefined;
    if (work) d += synergySat(st, work);
    if (m.bed !== null) {
      const b = roomById(st, m.bed);
      if (b) d += synergySat(st, b);
    }
    if (work) {
      const mates = workersOf(st, work.id).filter((x) => x.id !== m.id);
      if (m.traits.includes('lonely') && mates.length === 0) d -= 4;
      d += Math.min(4, mates.filter((x) => x.traits.includes('cheerful')).length * 2);
      if (m.traits.includes('neat') && mates.some((x) => x.species === 'zombie' && x.smell > 50)) d -= 6;
      if (m.traits.includes('lazy')) d -= 1;
    } else if (m.traits.includes('hardworker')) d -= 3;
    if (m.traits.includes('ambitious') && (st.flags[`raise_${m.id}`] ?? 0) < st.day - 5) d -= 1;
    if (m.species === 'dragon') {
      const proud = m.job.kind === 'guard' || (work && (work.facility === 'training' || work.facility === 'treasury'));
      d += proud ? 2 : -2;
    }
    if (m.injured > 0) d -= 3;
    if (st.reputation > 60) d += 1;
    d += (50 - m.sat) * 0.08;
    m.sat = clamp(m.sat + d, 0, 100);

    let l = 0.4;
    if (m.sat >= 70) l += 3;
    else if (m.sat >= 50) l += 1;
    else if (m.sat < 30) l -= m.traits.includes('loyal') ? 2 : 4;
    if (m.sat < 15) l -= 4;
    if (unpaid.has(m.id)) l -= 10;
    m.loyal = clamp(m.loyal + l, 0, 100);

    if (m.loyal < 22 && m.sat < 32 && !m.quitting) {
      let p = 0.25 + (32 - m.sat) / 60;
      if (m.traits.includes('loyal')) p /= 3;
      if (chance(st.rng, p)) {
        m.quitting = true;
        quitters.push(m.name);
      }
    }
  }

  // スライムの分裂（一晩に最大1〜2匹）
  let newSlimes = 0;
  if (!st.flags.slimeSplitOff) {
    const slimes = st.monsters.filter((m) => m.species === 'slime' && !m.quitting);
    const happy = slimes.filter((s) => !starved.has(s.id) && s.sat >= 55);
    const p = Math.min(0.42, 0.07 * happy.length + happy.filter((s) => s.sat >= 80).length * 0.02);
    const maxSplit = happy.length >= 8 ? 2 : 1;
    for (let i = 0; i < maxSplit && happy.length > 0; i++) {
      if (!chance(st.rng, i === 0 ? p : p * 0.4)) break;
      const s = happy[Math.floor(rnd(st.rng) * happy.length)];
      const child = createMonster(st, 'slime', {
        floor: s.floor,
        x: s.x + 14,
        traits: chance(st.rng, 0.5) ? s.traits.filter((t) => t !== 'legend').slice(0, 1) : undefined,
      });
      child.sat = s.sat - 5;
      child.loyal = Math.max(30, s.loyal - 10);
      st.monsters.push(child);
      newSlimes++;
      st.stats.slimesBorn++;
    }
    if (newSlimes > 0) notes.push(`夜のうちにスライムが${newSlimes}匹分裂した（ぷるん）`);
  }

  // 翌日に向けた状態の更新
  const levelUps: string[] = [];
  for (const m of st.monsters) {
    if (m.injured > 0) m.injured--;
    if (m.species === 'zombie') m.smell = clamp(m.smell + 20 * (hasResearch(st, 'deodorant') ? 0.25 : 1), 0, 100);
    m.fatigue = clamp(m.fatigue - (m.bed !== null ? 85 : 45), 0, 100);
    m.hunger = starved.has(m.id) ? 45 : 100;
    m.hp = m.injured > 0 ? Math.round(m.hpMax * 0.5) : m.hpMax;
    m.ateToday = 0;
    m.bathed = false;
    m.days++;
    m.revived = false;
  }
  for (const r of st.rooms) r.dirt = Math.max(0, r.dirt - 25);

  // 評判はゆっくり平常値へ戻る。宝物庫は見栄えで評判を支える
  const treasuryRep = facilityRooms(st, 'treasury').reduce((a, r) => a + 0.5 * r.level, 0);
  st.reputation = clamp(st.reputation - (st.reputation - 25) * 0.045 + treasuryRep, 0, 100);

  // 食料は傷む（ゾンビが言うには「まだいける」）
  if (st.food > 120) {
    const spoil = Math.round((st.food - 120) * 0.12);
    if (spoil > 0) addLedgerSafe(st, '食料の腐敗', -spoil, 'food');
  }

  // 借金
  if (st.gold < 0) {
    st.debtDays++;
    notes.push(`借金状態が${st.debtDays}日目…（3日続くと魔界銀行に差し押さえられます）`);
  } else st.debtDays = 0;

  st.stats.maxMonsters = Math.max(st.stats.maxMonsters, st.monsters.length);

  const report: DayReport = {
    day: st.day,
    lines: st.ledger.map((l) => ({ ...l })),
    goldStart: st.goldStartOfDay,
    goldEnd: st.gold,
    foodEnd: st.food,
    matEnd: st.mat,
    notes,
    newSlimes,
    quitters,
    levelUps,
    ransom,
  };
  return report;
}

function addLedgerSafe(st: GameState, label: string, amt: number, kind: 'food' | 'mat'): void {
  if (Math.abs(amt) < 1e-6) return;
  if (kind === 'food') {
    const line = st.ledger.find((l) => l.label === label && l.kind === 'food');
    if (line) line.amount += amt;
    else st.ledger.push({ label, amount: amt, kind });
    if (label === '食料の腐敗') st.food = Math.max(0, st.food + amt);
  } else addMat(st, amt, label);
}

export { addFood };

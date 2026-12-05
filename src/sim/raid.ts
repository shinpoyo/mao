// 勇者の襲撃：経路に沿って進軍し、部屋ごとに魔物・罠と戦い、最後は玉座の魔王と対決する。
import { B } from './balance';
import { PRISON_CAP } from './data/facilities';
import { DIFFICULTY_MUL, HERO_CLASSES, HERO_NAMES } from './data/heroes';
import { SKILLS, TRAPS } from './data/research';
import { SPECIES } from './data/species';
import { emit } from './fx';
import { colAt, floorY, heroPath, pathPos, roomSpanOnPath, THRONE_FLOOR, THRONE_X, type Path } from './layout';
import { combatPower, decide, guardSpot, goTo } from './monsters';
import { pick, rint, rnd, rrange } from './rng';
import {
  addFood,
  addGold,
  addMat,
  addRep,
  clamp,
  facilityRooms,
  hasResearch,
  logMsg,
  newId,
  roomAt,
  synergyProd,
  todaysRaid,
  workersOf,
} from './state';
import type { GameState, Hero, Monster, RaidPlanEntry, Room, SkillKey } from './types';

const SPACING = 26;

export function makeHero(st: GameState, p: RaidPlanEntry['party'][number], i: number): Hero {
  const def = HERO_CLASSES[p.cls];
  const mul = DIFFICULTY_MUL[st.difficulty].hero;
  const hpMax = Math.round(def.hp * (1 + B.HERO_HP_PER_LV * (p.level - 1)) * mul);
  return {
    id: newId(st),
    cls: p.cls,
    name: p.name ?? `${def.name}${pick(st.rng, HERO_NAMES)}`,
    level: p.level,
    hpMax,
    hp: hpMax,
    atk: def.atk * (1 + B.HERO_ATK_PER_LV * (p.level - 1)) * mul,
    interval: def.interval,
    cd: rrange(st.rng, 0.3, def.interval),
    s: -i * SPACING - 10,
    speed: def.speed,
    state: 'walk',
    stateT: 0,
    slowT: 0,
    sleepT: 0,
    burnT: 0,
    weakT: 0,
    hitT: 0,
    facing: 1,
    lane: rrange(st.rng, -4, 4),
    boss: !!p.name,
    freed: false,
    actCount: 0,
    stolen: 0,
    variant: rint(st.rng, 0, 9999),
  };
}

export function startRaid(st: GameState): void {
  const plan = todaysRaid(st);
  if (!plan) return;
  st.phase = 'raid';
  st.stats.raidsTotal++;
  st.raid = {
    plan,
    t: 0,
    result: null,
    loot: { gold: 0, mat: 0, captured: 0, fled: 0, defeated: 0 },
    stolen: 0,
    awakened: false,
    lordCd: 1,
    lordHitT: 0,
    lordState: 'sit',
    roomFx: {},
    triggered: [],
    visited: [],
    rally: null,
    slowmo: 0,
    revives: 0,
    manaMul: 1,
    thunderUsed: 0,
    log: [],
    outcomeShown: false,
  };
  st.mana = st.manaMax * B.RAID_START_MANA;
  st.lordHp = st.lordHpMax;
  // 墓地：墓守がいる墓地のレベルの数だけ、倒れた魔物が起き上がる。魔力の回復も早まる
  for (const r of facilityRooms(st, 'graveyard')) {
    if (r.build > 0 || workersOf(st, r.id).length === 0) continue;
    st.raid.revives += r.level;
    st.raid.manaMul += 0.18 * r.level * synergyProd(st, r);
  }
  st.heroes = plan.party.map((p, i) => makeHero(st, p, i));
  st.guests = [];
  // 残っていたトラブルは強制終了
  for (const t of st.troubles) {
    const m = st.monsters.find((x) => x.id === t.monster);
    if (m && m.act === 'trouble') m.act = 'idle';
    if (t.kind === 'sneeze') {
      const r = st.rooms[t.target];
      if (r) r.fire = 0;
    }
  }
  st.troubles = [];
  for (const m of st.monsters) {
    m.cd = rrange(st.rng, 0.2, 1);
    m.buffT = 0;
    m.sleepT = 0;
    if (m.quitting) continue;
    if (m.injured > 0) {
      m.act = 'rest';
      continue;
    }
    if (m.job.kind === 'guard') {
      const g = guardSpot(st, m);
      goTo(m, g.floor, g.x, 'guard', 9999);
    } else if (m.act === 'walk' || m.act === 'warp') {
      // そのまま目的地へ
      m.nextT = 9999;
    } else {
      m.actT = 9999;
    }
  }
  emit({ k: 'banner', text: plan.final ? '最終決戦' : plan.boss ? 'ボス襲来' : '勇者襲来', sub: plan.title, tone: plan.boss ? 'boss' : 'raid' });
  emit({ k: 'sfx', name: 'alarm' });
  logMsg(st, `${plan.title}！ ${plan.party.length}人のパーティが城門に迫る！`, 'bad');
}

function alive(h: Hero): boolean {
  return h.state === 'walk' || h.state === 'fight' || h.state === 'bath' || h.state === 'eat' || h.state === 'loot' || h.state === 'stop';
}

function canFight(m: Monster): boolean {
  return m.act !== 'ko' && m.act !== 'leave' && !m.quitting && m.warpT <= 0 && m.injured <= 0 && m.hp > 0;
}

/** 部屋（または玉座の間）にいて戦える魔物 */
function defendersAt(st: GameState, floor: number, col: number): Monster[] {
  if (floor === THRONE_FLOOR) return st.monsters.filter((m) => m.floor === THRONE_FLOOR && canFight(m));
  return st.monsters.filter((m) => m.floor === floor && colAt(m.x) === col && canFight(m));
}

function monsterAtk(st: GameState, m: Monster, room: Room | undefined): number {
  let a = combatPower(m) * B.MON_ATK_MUL;
  if (m.buffT > 0) a *= 1.6;
  if (m.job.kind === 'guard') a *= 1.15;
  if (room && room.facility === 'training' && m.job.kind === 'work' && m.job.room === room.id) a *= 1.25;
  if (m.traits.includes('nightowl')) a *= 1.25;
  if (m.traits.includes('hotblood') && st.raid?.plan.boss) a *= 1.1;
  return a;
}

function dmgHero(st: GameState, h: Hero, amount: number, color = '#ffffff', crit = false): void {
  const def = HERO_CLASSES[h.cls];
  const d = Math.max(1, Math.round(amount * (1 - def.armor)));
  h.hp -= d;
  h.hitT = 0.22;
  const p = pathPos(heroPath(st.floorsOpen), h.s);
  emit({ k: 'hit', x: p.x, y: p.y - 30, crit, color });
  emit({ k: 'float', x: p.x, y: p.y - 56, text: `${d}`, color: crit ? '#ffd24a' : color, big: crit });
  if (h.sleepT > 0 && amount > 0) h.sleepT = Math.min(h.sleepT, 0.3);
  if (h.hp <= 0) heroDown(st, h);
}

function dmgMonster(st: GameState, m: Monster, amount: number, crit = false): void {
  // ゴースト：攻撃がすり抜けることがある
  if (m.species === 'ghost' && rnd(st.rng) < 0.35) {
    emit({ k: 'float', x: m.x, y: floorY(m.floor) - 50, text: 'すり抜けた', color: '#d6e4ff' });
    return;
  }
  let d = amount * B.MON_DMG_TAKEN;
  if (m.job.kind === 'guard') d *= 0.9;
  if (m.species === 'slime') d *= 0.9;
  if (m.species === 'gargoyle') d *= 0.6; // 石の体
  d = Math.max(1, Math.round(d));
  m.hp -= d;
  m.hitT = 0.22;
  emit({ k: 'hit', x: m.x, y: floorY(m.floor) - 22, crit, color: '#ff9b9b' });
  emit({ k: 'float', x: m.x, y: floorY(m.floor) - 50, text: `${d}`, color: '#ff8a8a', big: crit });
  if (m.hp <= 0) {
    if (m.species === 'skeleton' && !m.revived) {
      m.revived = true;
      m.hp = Math.round(m.hpMax * 0.4);
      emit({ k: 'float', x: m.x, y: floorY(m.floor) - 70, text: 'カタカタ…組み直し!', color: '#f2efe4', big: true });
      emit({ k: 'sfx', name: 'bones' });
      return;
    }
    if (m.species === 'zombie' && !m.revived) {
      m.revived = true;
      m.hp = Math.round(m.hpMax * 0.4);
      emit({ k: 'float', x: m.x, y: floorY(m.floor) - 70, text: '復活!', color: '#b6ff9e', big: true });
      emit({ k: 'sfx', name: 'groan' });
      return;
    }
    // 墓地の墓守の力で起き上がる
    if (st.raid && st.raid.revives > 0) {
      st.raid.revives--;
      m.hp = Math.round(m.hpMax * 0.5);
      emit({ k: 'float', x: m.x, y: floorY(m.floor) - 70, text: '墓地の力で復活!', color: '#b6ff9e', big: true });
      emit({ k: 'puff', x: m.x, y: floorY(m.floor) - 10, color: '#9fffc0', n: 14 });
      emit({ k: 'sfx', name: 'ghost' });
      logMsg(st, `${m.name}が墓地の力で起き上がった！`, 'good');
      return;
    }
    m.hp = 0;
    m.act = 'ko';
    m.emote = 'ko';
    m.emoteT = 99;
    emit({ k: 'sfx', name: 'ko' });
  }
}

function heroDown(st: GameState, h: Hero): void {
  const raid = st.raid!;
  h.hp = 0;
  h.state = 'down';
  h.stateT = 1.1;
  const p = pathPos(heroPath(st.floorsOpen), h.s);
  const gold = Math.round(B.LOOT_GOLD_PER_LV * h.level * (h.boss ? 3 : 1) * (h.cls === 'princess' ? 1.5 : 1) * rrange(st.rng, 0.8, 1.2));
  const mat = Math.round(B.LOOT_MAT_PER_LV * h.level * (h.boss ? 2 : 1) * rrange(st.rng, 0.7, 1.3));
  addGold(st, gold + h.stolen, '勇者の戦利品', p.x, p.y - 40);
  addMat(st, mat, '勇者の装備');
  if (h.stolen > 0) logMsg(st, `${h.name}が盗んだ ${h.stolen}G を取り返した！`, 'good');
  raid.loot.gold += gold + h.stolen;
  raid.loot.mat += mat;
  raid.loot.defeated++;
  h.stolen = 0;
  st.stats.heroesDefeated++;
  emit({ k: 'sfx', name: h.boss ? 'bossdown' : 'herodown' });
  emit({ k: 'shake', amp: h.boss ? 10 : 4 });
  if (h.boss) emit({ k: 'slowmo', t: 1.2 });
  logMsg(st, `${h.name}を倒した！ +${gold}G`, 'good');
}

function prisonWithSpace(st: GameState): Room | undefined {
  for (const r of facilityRooms(st, 'prison')) {
    const n = st.prisoners.filter((p) => p.room === r.id).length;
    if (n < PRISON_CAP[r.level - 1]) return r;
  }
  return undefined;
}

function leaderOf(st: GameState): Hero | undefined {
  let best: Hero | undefined;
  for (const h of st.heroes) if (alive(h) && (!best || h.s > best.s)) best = h;
  return best;
}

interface Engagement {
  floor: number;
  col: number; // 玉座の間は -1
  room: Room | undefined;
  defenders: Monster[];
  throne: boolean;
  dir: 1 | -1;
  x: number;
}

function engagement(st: GameState, path: Path, leader: Hero): Engagement | null {
  const p = pathPos(path, leader.s);
  if (p.stairs) return null;
  if (p.floor === THRONE_FLOOR) {
    const defenders = defendersAt(st, THRONE_FLOOR, -1).filter((m) => Math.abs(m.x - p.x) < 260);
    const atThrone = leader.s >= path.length - 40;
    if (defenders.length === 0 && !atThrone) return null;
    return { floor: THRONE_FLOOR, col: -1, room: undefined, defenders, throne: true, dir: p.dir, x: p.x };
  }
  const col = colAt(p.x);
  if (col < 0) return null;
  const room = roomAt(st, p.floor, col);
  const defenders = defendersAt(st, p.floor, col);
  if (defenders.length === 0) return null;
  return { floor: p.floor, col, room, defenders, throne: false, dir: p.dir, x: p.x };
}

export function stepRaid(st: GameState, dt: number): void {
  const raid = st.raid;
  if (!raid || raid.result) return;
  raid.t += dt;
  st.mana = Math.min(st.manaMax, st.mana + B.MANA_REGEN * raid.manaMul * dt);
  if (raid.lordHitT > 0) raid.lordHitT -= dt;
  const path = heroPath(st.floorsOpen);

  for (const h of st.heroes) {
    if (h.hitT > 0) h.hitT -= dt;
    if (h.slowT > 0) h.slowT -= dt;
    if (h.weakT > 0) h.weakT -= dt;
    if (h.sleepT > 0) h.sleepT -= dt;
    if (h.burnT > 0 && alive(h)) {
      h.burnT -= dt;
      h.hp -= 6 * dt;
      if (h.hp <= 0) heroDown(st, h);
    }
  }
  for (const m of st.monsters) {
    if (m.hitT > 0) m.hitT -= dt;
    if (m.buffT > 0) m.buffT -= dt;
    if (m.emoteT > 0 && m.act !== 'ko') {
      m.emoteT -= dt;
      if (m.emoteT <= 0) m.emote = null;
    }
  }

  // 倒れた勇者の後処理（連行 or 退散）
  for (const h of st.heroes) {
    if (h.state !== 'down') continue;
    h.stateT -= dt;
    if (h.stateT <= 0) {
      const pr = prisonWithSpace(st);
      const p = pathPos(path, h.s);
      if (pr && !h.freed) {
        st.prisoners.push({ id: newId(st), cls: h.cls, name: h.name, level: h.level, room: pr.id, days: 0, x: rrange(st.rng, 0.25, 0.8) });
        raid.loot.captured++;
        st.stats.heroesCaptured++;
        emit({ k: 'puff', x: p.x, y: p.y - 20, color: '#c9c3d6', n: 12 });
        if (h.cls === 'princess') {
          emit({ k: 'float', x: p.x, y: p.y - 70, text: 'くっ…覚えていなさい!', color: '#ffd6f0', big: true });
          logMsg(st, `${h.name}を牢屋に連行した！ 王国から高額の身代金が届くはず`, 'good');
        } else logMsg(st, `${h.name}を牢屋に連行した`, 'info');
      } else {
        emit({ k: 'puff', x: p.x, y: p.y - 20, color: '#e9e4f5', n: 10 });
      }
      h.state = 'gone';
    }
  }

  // 逃走中の勇者
  for (const h of st.heroes) {
    if (h.state !== 'flee') continue;
    h.s -= h.speed * 1.3 * dt;
    h.facing = -1;
    if (h.s < -60) {
      h.state = 'gone';
      raid.loot.fled++;
      if (h.stolen > 0) {
        raid.stolen += h.stolen;
        logMsg(st, `${h.name}に ${h.stolen}G を持ち逃げされた…`, 'bad');
      }
    }
  }

  const leader = leaderOf(st);
  if (!leader) {
    if (!st.heroes.some((h) => h.state === 'flee' || h.state === 'down')) endRaid(st, 'win');
    return;
  }

  const eng = engagement(st, path, leader);
  const party = st.heroes.filter(alive);

  // 罠と部屋の効果
  const lp = pathPos(path, leader.s);
  if (!lp.stairs && lp.floor < THRONE_FLOOR) {
    const col = colAt(lp.x);
    const room = col >= 0 ? roomAt(st, lp.floor, col) : undefined;
    if (room) {
      const span = roomSpanOnPath(path, room.floor, room.col);
      if (span) {
        const prog = (leader.s - span.s0) / (span.s1 - span.s0);
        if (prog > 0.22 && room.trap && room.trapArmed && !raid.triggered.includes(room.id)) triggerTrap(st, room, party);
        if (prog > 0.5 && !eng && !raid.visited.includes(room.id)) roomEffect(st, room, party);
      }
    }
  }

  // 移動
  if (!eng) {
    let speed = Infinity;
    for (const h of party) speed = Math.min(speed, h.speed * (h.slowT > 0 ? 0.45 : 1));
    const waiting = party.some((h) => h.state === 'bath' || h.state === 'eat' || h.state === 'loot' || h.state === 'stop' || h.sleepT > 0);
    const sorted = [...party].sort((a, b) => b.s - a.s);
    for (let i = 0; i < sorted.length; i++) {
      const h = sorted[i];
      if (h.state === 'bath' || h.state === 'eat' || h.state === 'loot' || h.state === 'stop') {
        h.stateT -= dt;
        if (h.stateT <= 0) {
          h.state = 'walk';
          h.stopMood = undefined;
        }
        continue;
      }
      h.state = 'walk';
      if (waiting || h.sleepT > 0) continue;
      const limit = i === 0 ? path.length - 36 : sorted[i - 1].s - SPACING;
      h.s = Math.min(limit, h.s + speed * dt);
      const p = pathPos(path, h.s);
      h.facing = p.dir;
    }
    if (raid.lordState === 'fight') raid.lordState = 'stand';
  } else {
    // 戦闘：後続は前に詰める
    const sorted = [...party].sort((a, b) => b.s - a.s);
    for (let i = 0; i < sorted.length; i++) {
      const h = sorted[i];
      h.state = 'fight';
      if (i > 0 && h.sleepT <= 0) h.s = Math.min(sorted[i - 1].s - SPACING * 0.8, h.s + h.speed * dt);
    }
    combat(st, eng, party, dt);
  }

  // 玉座の間に入ったら魔王が立ち上がる
  if (lp.floor === THRONE_FLOOR && !lp.stairs && raid.lordState === 'sit') {
    raid.lordState = 'stand';
    emit({ k: 'banner', text: '玉座の間', sub: '魔王様、出番です！', tone: 'boss' });
    emit({ k: 'sfx', name: 'lordrise' });
  }

  // 臆病な勇者の逃走
  for (const h of party) {
    if (!h.boss && h.hp < h.hpMax * 0.18 && h.state !== 'flee' && rnd(st.rng) < 0.35 * dt) {
      h.state = 'flee';
      emit({ k: 'float', x: pathPos(path, h.s).x, y: pathPos(path, h.s).y - 60, text: '逃げろ!', color: '#ffffff' });
    }
  }

  if (st.lordHp <= 0) endRaid(st, 'lose');
}

function triggerTrap(st: GameState, room: Room, party: Hero[]): void {
  const raid = st.raid!;
  raid.triggered.push(room.id);
  const def = TRAPS[room.trap!];
  room.trapArmed = false;
  raid.roomFx[room.id] = 1.2;
  const path = heroPath(st.floorsOpen);
  const thief = party.find((h) => HERO_CLASSES[h.cls].disarm > 0 && h.sleepT <= 0);
  // 見張り塔に見張りがいると、盗賊が罠を外しにくい
  const tower = facilityRooms(st, 'watchtower').filter((r) => workersOf(st, r.id).length > 0);
  const disarmMul = tower.length > 0 ? 0.6 : 1;
  if (thief && rnd(st.rng) < HERO_CLASSES[thief.cls].disarm * disarmMul) {
    const p = pathPos(path, thief.s);
    emit({ k: 'float', x: p.x, y: p.y - 64, text: '罠を解除された!', color: '#ffd1d1', big: true });
    emit({ k: 'sfx', name: 'disarm' });
    return;
  }
  let power = 1 + st.trapTech / 120 + facilityRooms(st, 'trapshop').reduce((a, r) => a + (r.level - 1) * 0.15, 0);
  for (const r of tower) power += 0.12 * r.level * synergyProd(st, r);
  const dmg = def.dmg * power;
  emit({ k: 'trap', room: room.id, trap: def.key });
  emit({ k: 'sfx', name: `trap_${def.key}` });
  emit({ k: 'shake', amp: def.key === 'rock' || def.key === 'flame' ? 8 : 4 });
  // ニンジャは罠をかわす
  const ninjas = party.filter((h) => h.cls === 'ninja');
  if (ninjas.length > 0) {
    const p = pathPos(path, ninjas[0].s);
    emit({ k: 'float', x: p.x, y: p.y - 80, text: 'ニンニン♪ 罠をかわした', color: '#d1e0ff' });
  }
  const pool = party.filter((h) => h.cls !== 'ninja');
  const targets = def.all ? pool : pool.sort((a, b) => b.s - a.s).slice(0, 1);
  for (const h of targets) {
    if (def.key === 'sticky') {
      h.slowT = 9;
      h.weakT = 9;
    }
    if (def.key === 'flame') h.burnT = 5;
    dmgHero(st, h, dmg * rrange(st.rng, 0.9, 1.1), '#ffd28a', def.key !== 'sticky');
  }
}

function roomEffect(st: GameState, room: Room, party: Hero[]): void {
  const raid = st.raid!;
  raid.visited.push(room.id);
  if (room.kind !== 'facility' || room.build > 0 || !room.facility) return;
  const path = heroPath(st.floorsOpen);
  const lp = pathPos(path, party[0]?.s ?? 0);
  const say = (text: string, color = '#ffe7a8') => emit({ k: 'float', x: lp.x, y: lp.y - 80, text, color, big: true });
  switch (room.facility) {
    case 'kitchen': {
      if (st.food >= 3) {
        const eat = Math.min(st.food, party.length * 4);
        addFood(st, -eat, '勇者のつまみ食い');
        for (const h of party) {
          h.hp = Math.min(h.hpMax, h.hp + h.hpMax * 0.22);
          h.state = 'eat';
          h.stateT = 1.4;
        }
        say('勇者たちがつまみ食い!');
        logMsg(st, `勇者たちが食堂でつまみ食いして回復した（食料-${Math.round(eat)}）`, 'warn');
      }
      break;
    }
    case 'onsen':
      for (const h of party) {
        h.hp = Math.min(h.hpMax, h.hp + h.hpMax * 0.32);
        h.state = 'bath';
        h.stateT = 2.6;
      }
      say('勇者たちが温泉でくつろいでいる…', '#bfe9ff');
      logMsg(st, '勇者たちが温泉でくつろいでいる…（回復したが、時間稼ぎにはなった）', 'warn');
      break;
    case 'bed':
      for (const h of party) h.hp = Math.min(h.hpMax, h.hp + h.hpMax * 0.08);
      say('ふかふかだ…');
      break;
    case 'farm': {
      const loss = Math.min(30, Math.round(st.food * 0.08));
      if (loss > 0) {
        addFood(st, -loss, '勇者に踏み荒らされた畑');
        say(`畑が荒らされた! 食料-${loss}`, '#ffb3b3');
      }
      break;
    }
    case 'lab': {
      const loss = Math.min(st.rp, 15);
      if (loss > 0) {
        st.rp -= loss;
        say('研究資料が荒らされた!', '#ffb3b3');
      }
      break;
    }
    case 'treasury': {
      const thief = party.find((h) => h.cls === 'thief');
      if (thief && st.gold > 0) {
        const amt = Math.min(Math.round(st.gold * 0.12), 60 + thief.level * 40);
        st.gold -= amt;
        thief.stolen += amt;
        thief.state = 'loot';
        thief.stateT = 1.6;
        say(`盗賊が ${amt}G を盗んだ!`, '#ffb3b3');
        emit({ k: 'sfx', name: 'steal' });
        logMsg(st, `${thief.name}が宝物庫から ${amt}G を盗んだ！ 倒せば取り返せる`, 'bad');
      }
      break;
    }
    case 'prison': {
      const ps = st.prisoners.filter((p) => p.room === room.id);
      if (ps.length > 0) {
        for (const p of ps) {
          const h = makeHero(st, { cls: p.cls, level: p.level }, 0);
          h.name = p.name;
          h.hp = Math.round(h.hpMax * 0.5);
          h.s = party[party.length - 1].s - SPACING;
          h.freed = true;
          st.heroes.push(h);
          st.prisoners.splice(st.prisoners.indexOf(p), 1);
        }
        say(`捕虜${ps.length}人が解放された!`, '#ffb3b3');
        logMsg(st, `牢屋の捕虜が解放され、勇者パーティに加わった！`, 'bad');
      }
      break;
    }
    case 'casino': {
      const winner = party.length > 0 && rnd(st.rng) < 0.3 ? pick(st.rng, party) : undefined;
      for (const h of party) {
        h.state = 'stop';
        h.stateT = 3.2;
        h.stopMood = 'smug';
      }
      if (winner && st.gold > 0) {
        const amt = Math.min(Math.round(st.gold * 0.06), 30 + winner.level * 12);
        st.gold -= amt;
        winner.stolen += amt;
        say(`${winner.name}がカジノで勝った! ${amt}G`, '#ffb3b3');
        logMsg(st, `${winner.name}がカジノで ${amt}G 勝った…（倒せば取り返せる）`, 'warn');
      } else {
        say('勇者たちが賭けに夢中になっている…', '#ffd9f0');
        logMsg(st, '勇者たちがカジノで足止めされている', 'good');
      }
      emit({ k: 'sfx', name: 'jackpot', vol: 0.5 });
      break;
    }
    case 'haunted': {
      let fled = 0;
      const staff = workersOf(st, room.id).length;
      for (const h of party) {
        const timid = h.cls === 'novice' || h.cls === 'thief' || h.cls === 'bard';
        if (timid && !h.boss && rnd(st.rng) < 0.25 + 0.1 * room.level + 0.08 * staff) {
          h.state = 'flee';
          fled++;
        } else {
          h.state = 'stop';
          h.stateT = 1.6 + 0.4 * room.level;
          h.stopMood = 'shock';
        }
      }
      emit({ k: 'sfx', name: 'ghost' });
      say(fled > 0 ? `ぎゃああ! ${fled}人が逃げ出した!` : 'ひっ…! 足がすくむ…', '#d9c8ff');
      if (fled > 0) logMsg(st, `お化け屋敷で${fled}人の勇者が逃げ出した！`, 'good');
      break;
    }
    case 'library': {
      const mages = party.filter((h) => h.cls === 'mage');
      if (mages.length > 0) {
        for (const h of mages) {
          h.state = 'stop';
          h.stateT = 2.2 + 0.5 * room.level;
          h.stopMood = 'happy';
        }
        say('魔法使いが本を読みふけっている…', '#e8dcc0');
        logMsg(st, '魔法使いが図書館で本を読みふけっている（パーティが足止め）', 'good');
      }
      break;
    }
    case 'watchtower': {
      const guards = workersOf(st, room.id);
      if (guards.length > 0) {
        const power = guards.reduce((a, m) => a + combatPower(m), 0) * (0.5 + 0.25 * room.level) * synergyProd(st, room);
        for (const h of party) dmgHero(st, h, power * rrange(st.rng, 0.8, 1.2), '#e8e0c8');
        emit({ k: 'sfx', name: 'arrow' });
        say('見張り塔から矢の雨!', '#e8e0c8');
      }
      break;
    }
    case 'alchemy': {
      let poisoned = 0;
      for (const h of party) {
        if (rnd(st.rng) < 0.55) {
          h.burnT = Math.max(h.burnT, 3 + room.level);
          h.weakT = Math.max(h.weakT, 4);
          poisoned++;
        } else h.hp = Math.min(h.hpMax, h.hp + h.hpMax * 0.08);
        h.state = 'stop';
        h.stateT = 1.2;
        h.stopMood = 'shock';
      }
      emit({ k: 'sfx', name: 'potion' });
      say(poisoned > 0 ? `怪しい薬を飲んだ! ${poisoned}人がお腹をこわした` : '怪しい薬を飲んだ…ちょっと元気になった', '#b6ffcf');
      if (poisoned > 0) logMsg(st, `勇者たちが錬金工房の薬を飲み、${poisoned}人が毒で弱った`, 'good');
      break;
    }
    case 'graveyard': {
      const priest = party.find((h) => h.cls === 'cleric');
      if (priest) {
        for (const h of party) {
          h.state = 'stop';
          h.stateT = 2.4;
          h.stopMood = 'sad';
        }
        say(`${priest.name}が祈りを捧げている…`, '#e8f0ff');
        logMsg(st, '僧侶が墓地で祈りを捧げ、パーティが立ち止まった', 'good');
      }
      break;
    }
    default:
      break;
  }
}

function heroTarget(st: GameState, eng: Engagement): Monster | 'lord' | null {
  const live = eng.defenders.filter((m) => m.act !== 'ko' && m.hp > 0);
  if (live.length === 0) return eng.throne ? 'lord' : null;
  const guards = live.filter((m) => m.job.kind === 'guard');
  const pool = guards.length > 0 && rnd(st.rng) < 0.6 ? guards : live;
  return pick(st.rng, pool);
}

function lordAtk(st: GameState): number {
  const base = 26 + st.day * 2.2;
  return st.raid?.awakened ? base * 2 : base;
}

function combat(st: GameState, eng: Engagement, party: Hero[], dt: number): void {
  const raid = st.raid!;
  const path = heroPath(st.floorsOpen);
  const front = party.slice().sort((a, b) => b.s - a.s)[0];
  const fp = pathPos(path, front.s);

  // 魔物が勇者の前へ詰め寄る
  let k = 0;
  for (const m of eng.defenders) {
    if (m.act === 'ko') continue;
    if (m.act !== 'fight') {
      m.act = 'fight';
      m.emote = m.traits.includes('coward') ? 'sweat' : 'angry';
      m.emoteT = 1.5;
      if (m.species === 'mimic') m.cd = 0.15;
    }
    const ranged = m.species === 'imp' || m.species === 'goblin' || m.species === 'ghost';
    const want = fp.x + eng.dir * (ranged ? 70 + (k % 3) * 14 : 28 + (k % 3) * 12);
    const dx = want - m.x;
    if (Math.abs(dx) > 3) {
      m.facing = dx > 0 ? 1 : -1;
      m.x += Math.sign(dx) * Math.min(Math.abs(dx), 90 * dt);
    }
    m.facing = fp.x > m.x ? 1 : -1;
    k++;
  }

  // 勇者の攻撃
  for (const h of party) {
    if (h.sleepT > 0) continue;
    h.cd -= dt;
    if (h.cd > 0) continue;
    h.cd = h.interval * rrange(st.rng, 0.9, 1.1);
    h.actCount++;
    const def = HERO_CLASSES[h.cls];
    const hp = pathPos(path, h.s);
    // 吟遊詩人：3回に1回、歌で仲間を回復（ほかの勇者は歌で攻撃力アップ）
    if (h.cls === 'bard' && h.actCount % 3 === 1) {
      for (const x of party) {
        if (x === h) continue;
        const amt = x.hpMax * 0.05;
        x.hp = Math.min(x.hpMax, x.hp + amt);
      }
      emit({ k: 'float', x: hp.x, y: hp.y - 70, text: '♪ 勇気の歌 ♪', color: '#ffe9a8', big: true });
      emit({ k: 'sfx', name: 'song', vol: 0.6 });
      continue;
    }
    const song = h.cls !== 'bard' && party.some((x) => x.cls === 'bard' && x.sleepT <= 0) ? 1.2 : 1;
    const atk = h.atk * (h.weakT > 0 ? 0.7 : 1) * song;
    if (def.heal > 0) {
      const hurt = party.filter((x) => x.hp < x.hpMax * 0.7).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
      if (hurt) {
        const amt = def.heal * (1 + 0.12 * (h.level - 1)) * DIFFICULTY_MUL[st.difficulty].hero;
        hurt.hp = Math.min(hurt.hpMax, hurt.hp + amt);
        const hp2 = pathPos(path, hurt.s);
        emit({ k: 'float', x: hp2.x, y: hp2.y - 60, text: `+${Math.round(amt)}`, color: '#8affb0' });
        emit({ k: 'sfx', name: 'heal', vol: 0.4 });
        continue;
      }
    }
    let target = heroTarget(st, eng);
    // 弓使い：弱っている魔物を狙い撃ち
    if (h.cls === 'archer' && target && target !== 'lord') {
      const weak = eng.defenders.filter((m) => m.act !== 'ko' && m.hp > 0).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
      if (weak) target = weak;
    }
    if (!target) continue;
    const crit = rnd(st.rng) < 0.1;
    let dmg = atk * rrange(st.rng, 0.85, 1.15) * (crit ? 1.8 : 1);
    const special = (h.cls === 'hero' || h.cls === 'legend') && h.actCount % 4 === 0;
    if (special) {
      dmg *= 2.2;
      emit({ k: 'float', x: hp.x, y: hp.y - 84, text: h.cls === 'legend' ? '聖剣の一閃!' : 'ブレイブスラッシュ!', color: '#fff2a8', big: true });
      emit({ k: 'sfx', name: 'slash_big' });
      emit({ k: 'shake', amp: 6 });
    } else emit({ k: 'sfx', name: h.cls === 'mage' ? 'magic' : h.cls === 'archer' ? 'arrow' : 'slash', vol: 0.45 });
    if (def.aoe > 0 || special) {
      const mul = def.aoe > 0 ? def.aoe : 0.6;
      for (const m of eng.defenders) if (m.act !== 'ko' && m !== target) dmgMonster(st, m, dmg * mul);
      if (target === 'lord') {
        damageLord(st, dmg);
      } else dmgMonster(st, target, dmg, crit || special);
      if (def.aoe > 0 && target !== 'lord' && eng.throne && eng.defenders.every((m) => m.act === 'ko')) damageLord(st, dmg * mul);
    } else if (target === 'lord') {
      damageLord(st, dmg);
    } else dmgMonster(st, target, dmg, crit);
  }

  // 魔物の攻撃
  for (const m of eng.defenders) {
    if (m.act === 'ko' || m.hp <= 0) continue;
    m.cd -= dt;
    if (m.cd > 0) continue;
    const live = party.filter((h) => alive(h));
    if (live.length === 0) break;
    const sp = m.species;
    m.cd = SPECIES[sp].atkInterval * rrange(st.rng, 0.9, 1.1);
    m.prodAcc++;
    let atk = monsterAtk(st, m, eng.room);
    if (m.traits.includes('coward') && rnd(st.rng) < 0.3) {
      emit({ k: 'float', x: m.x, y: floorY(m.floor) - 56, text: 'ひぃ…', color: '#cfd8ff' });
      continue;
    }
    const warrior = live.find((h) => h.cls === 'warrior' || h.cls === 'knight');
    const target = warrior && rnd(st.rng) < 0.55 ? warrior : pick(st.rng, live);
    const crit = rnd(st.rng) < 0.12;
    if (crit) atk *= 1.7;
    if (sp === 'mimic' && !raid.log.includes(`amb${m.id}`)) {
      raid.log.push(`amb${m.id}`);
      const inTreasury = eng.room?.facility === 'treasury';
      atk *= inTreasury ? 4 : 3;
      emit({ k: 'float', x: m.x, y: floorY(m.floor) - 78, text: '奇襲!', color: '#ffd24a', big: true });
      emit({ k: 'sfx', name: 'chomp' });
      dmgHero(st, target, atk, '#ffd24a', true);
      continue;
    }
    if (sp === 'dragon' && m.prodAcc % 3 === 0) {
      emit({ k: 'spell', skill: 'breath', x: m.x, y: floorY(m.floor) - 30 });
      emit({ k: 'sfx', name: 'breath' });
      emit({ k: 'shake', amp: 5 });
      for (const h of live) dmgHero(st, h, atk * 0.85, '#ffb36b');
      continue;
    }
    if (sp === 'mandrake' && m.prodAcc % 4 === 1) {
      // 叫び声：勇者全員が少しのあいだ気絶する
      emit({ k: 'float', x: m.x, y: floorY(m.floor) - 70, text: 'ギャーーー!!', color: '#d8ffb0', big: true });
      emit({ k: 'sfx', name: 'scream' });
      emit({ k: 'shake', amp: 3 });
      for (const h of live) h.sleepT = Math.max(h.sleepT, 1.6);
      continue;
    }
    if (sp === 'cerberus') {
      // 三つの頭で同時に噛みつく（相手が少なければ同じ相手に）
      emit({ k: 'sfx', name: 'chomp', vol: 0.5 });
      const order = [...live].sort(() => rnd(st.rng) - 0.5);
      for (let i = 0; i < 3; i++) {
        const t = order[i % order.length];
        if (!alive(t)) continue;
        dmgHero(st, t, atk * 0.62 * rrange(st.rng, 0.85, 1.15), '#ffd0a0', crit && i === 0);
      }
      continue;
    }
    // ニンジャ：変わり身の術
    if (target.cls === 'ninja' && rnd(st.rng) < 0.25) {
      const p = pathPos(path, target.s);
      emit({ k: 'float', x: p.x, y: p.y - 64, text: '変わり身!', color: '#d1e0ff' });
      emit({ k: 'puff', x: p.x, y: p.y - 20, color: '#c9b48a', n: 8 });
      continue;
    }
    if (sp === 'minotaur' && m.prodAcc % 3 === 0) {
      // 突進：大ダメージで後ろへ吹き飛ばす
      emit({ k: 'float', x: m.x, y: floorY(m.floor) - 78, text: '突進!', color: '#ffb08a', big: true });
      emit({ k: 'sfx', name: 'moo' });
      emit({ k: 'shake', amp: 6 });
      dmgHero(st, target, atk * 2.1, '#ffb08a', true);
      target.s -= 30;
      target.slowT = Math.max(target.slowT, 2);
      continue;
    }
    if (sp === 'succubus' && rnd(st.rng) < 0.3) {
      // うっとり：少しのあいだ手が止まる
      const p = pathPos(path, target.s);
      emit({ k: 'hearts', x: p.x, y: p.y - 50 });
      emit({ k: 'float', x: p.x, y: p.y - 70, text: 'うっとり…', color: '#ffb3e0' });
      emit({ k: 'sfx', name: 'charm', vol: 0.5 });
      target.sleepT = Math.max(target.sleepT, 2);
      dmgHero(st, target, atk * 0.6, '#ffb3e0', crit);
      continue;
    }
    if (sp === 'vampire') {
      // 吸血：与えたダメージの4割を回復
      const d = atk * 1.1 * rrange(st.rng, 0.85, 1.15);
      emit({ k: 'sfx', name: 'slash', vol: 0.45 });
      dmgHero(st, target, d, '#ff6b7a', crit);
      const heal = Math.round(d * 0.4);
      if (heal > 0 && m.hp < m.hpMax) {
        m.hp = Math.min(m.hpMax, m.hp + heal);
        emit({ k: 'float', x: m.x, y: floorY(m.floor) - 62, text: `+${heal}`, color: '#ff9bb0' });
      }
      continue;
    }
    emit({ k: 'sfx', name: sp === 'slime' ? 'boing' : sp === 'imp' ? 'zap' : sp === 'nekomata' ? 'slash' : sp === 'ghost' ? 'ghost' : 'punch', vol: 0.45 });
    if (sp === 'goblin' && rnd(st.rng) < 0.25) {
      atk *= 1.6;
      emit({ k: 'spell', skill: 'bomb', x: pathPos(path, target.s).x, y: pathPos(path, target.s).y - 20 });
    }
    if (sp === 'imp' && rnd(st.rng) < 0.3) target.weakT = 4;
    if (sp === 'slime' && rnd(st.rng) < 0.2) target.slowT = 3;
    dmgHero(st, target, atk * rrange(st.rng, 0.85, 1.15), '#ffffff', crit);
  }

  // 玉座：魔王の攻撃
  if (eng.throne && eng.defenders.every((m) => m.act === 'ko' || m.hp <= 0)) {
    raid.lordState = 'fight';
    raid.lordCd -= dt;
    if (raid.lordCd <= 0) {
      raid.lordCd = 1.15;
      raid.log.push('lord');
      const live = party.filter((h) => alive(h));
      const n = raid.log.filter((x) => x === 'lord').length;
      if (n % 5 === 0) {
        emit({ k: 'spell', skill: 'wave', x: THRONE_X, y: floorY(THRONE_FLOOR) - 40 });
        emit({ k: 'sfx', name: 'wave' });
        emit({ k: 'shake', amp: 8 });
        for (const h of live) dmgHero(st, h, lordAtk(st) * 0.7, '#d8a8ff');
      } else if (live.length > 0) {
        const t = live.sort((a, b) => b.s - a.s)[0];
        emit({ k: 'sfx', name: 'lordhit' });
        dmgHero(st, t, lordAtk(st) * rrange(st.rng, 0.9, 1.1), '#e0b8ff', rnd(st.rng) < 0.15);
      }
    }
  }
}

function damageLord(st: GameState, amount: number): void {
  const raid = st.raid!;
  const d = Math.max(1, Math.round(amount));
  st.lordHp -= d;
  raid.lordHitT = 0.25;
  emit({ k: 'hit', x: THRONE_X, y: floorY(THRONE_FLOOR) - 40, color: '#ffb0b0' });
  emit({ k: 'float', x: THRONE_X, y: floorY(THRONE_FLOOR) - 80, text: `${d}`, color: '#ff8a8a' });
  if (hasResearch(st, 'awaken') && !raid.awakened && st.lordHp < st.lordHpMax * 0.3) {
    raid.awakened = true;
    st.lordHp = Math.min(st.lordHpMax, st.lordHp + st.lordHpMax * 0.5);
    emit({ k: 'banner', text: '魔王覚醒', sub: '体力回復！ 攻撃力2倍！', tone: 'boss' });
    emit({ k: 'sfx', name: 'awaken' });
    emit({ k: 'flash', color: '#ff3355', a: 0.7 });
    emit({ k: 'slowmo', t: 1.5 });
    emit({ k: 'shake', amp: 14 });
  }
}

function endRaid(st: GameState, result: 'win' | 'lose'): void {
  const raid = st.raid!;
  if (raid.result) return;
  raid.result = result;
  if (result === 'win') {
    st.stats.raidsWon++;
    const rep = Math.round((raid.plan.final ? 15 : raid.plan.boss ? 7 : 3) + raid.loot.defeated * 0.5);
    addRep(st, rep);
    emit({ k: 'banner', text: '撃退成功', sub: raid.plan.final ? '伝説の勇者を打ち破った！' : `評判 +${rep}`, tone: 'win' });
    emit({ k: 'sfx', name: 'victory' });
    for (const m of st.monsters) {
      if (m.act === 'ko') {
        m.injured = Math.max(m.injured, 1);
        m.sat = clamp(m.sat - 4, 0, 100);
      } else if (m.act === 'fight') {
        m.sat = clamp(m.sat + (m.traits.includes('hotblood') ? 6 : 3), 0, 100);
        m.loyal = clamp(m.loyal + 1, 0, 100);
      }
    }
    // 罠の自動再装填
    const crafters = facilityRooms(st, 'trapshop').some((r) => workersOf(st, r.id).length > 0);
    if (crafters) for (const r of st.rooms) if (r.trap) r.trapArmed = true;
    st.lastRaidResult = { day: st.day, win: true };
  } else {
    st.lordHp = 0;
    raid.lordState = 'down';
    emit({ k: 'sfx', name: 'defeat' });
    st.lastRaidResult = { day: st.day, win: false };
  }
}

/** 襲撃終了後の片付け（夜へ） */
export function cleanupRaid(st: GameState): void {
  for (const m of st.monsters) {
    if (m.act === 'ko') {
      m.act = 'idle';
      m.hp = Math.max(1, Math.round(m.hpMax * 0.3));
      m.emote = null;
    } else if (m.act === 'fight' || m.act === 'guard') m.act = 'idle';
    m.buffT = 0;
  }
  st.heroes = [];
  if (st.raid) st.raid.outcomeShown = true;
  for (const m of st.monsters) if (m.act === 'idle') decide(st, m);
}

// ---------------------------------------------------------------- 魔王スキル

export function skillAvailable(st: GameState, key: SkillKey): boolean {
  const def = SKILLS[key];
  return !def.research || hasResearch(st, def.research);
}

/** 魔王の雷：この襲撃で残り何回撃てるか */
export function thunderLeft(st: GameState): number {
  return Math.max(0, B.THUNDER_PER_RAID - (st.raid?.thunderUsed ?? 0));
}

export function castSkill(st: GameState, key: SkillKey, targetHero?: number): string | null {
  const raid = st.raid;
  if (!raid || raid.result) return '今は使えません';
  const def = SKILLS[key];
  if (!skillAvailable(st, key)) return 'まだ研究されていません';
  if (key === 'thunder' && thunderLeft(st) <= 0) return 'この襲撃では、もう雷は撃てません';
  if (st.mana < def.cost) return '魔力が足りません';
  const path = heroPath(st.floorsOpen);
  const party = st.heroes.filter(alive);
  if (party.length === 0) return '標的がいません';
  switch (key) {
    case 'thunder': {
      const h = party.find((x) => x.id === targetHero) ?? party.slice().sort((a, b) => b.s - a.s)[0];
      st.mana -= def.cost;
      raid.thunderUsed = (raid.thunderUsed ?? 0) + 1;
      const p = pathPos(path, h.s);
      emit({ k: 'spell', skill: 'thunder', x: p.x, y: p.y });
      emit({ k: 'sfx', name: 'thunder' });
      emit({ k: 'shake', amp: 9 });
      emit({ k: 'flash', color: '#fff6c8', a: 0.45 });
      dmgHero(st, h, B.THUNDER_BASE + B.THUNDER_PER_DAY * st.day, '#fff27a', true);
      return null;
    }
    case 'roar': {
      st.mana -= def.cost;
      const leader = leaderOf(st)!;
      const eng = engagement(st, path, leader);
      const targets = eng ? eng.defenders : st.monsters.filter(canFight);
      for (const m of targets) {
        m.buffT = 8;
        m.hp = Math.min(m.hpMax, m.hp + m.hpMax * 0.3);
        emit({ k: 'hearts', x: m.x, y: floorY(m.floor) - 40 });
      }
      emit({ k: 'spell', skill: 'roar', x: leader ? pathPos(path, leader.s).x : THRONE_X, y: leader ? pathPos(path, leader.s).y : 0 });
      emit({ k: 'sfx', name: 'roar' });
      emit({ k: 'shake', amp: 6 });
      return null;
    }
    case 'summon': {
      const leader = leaderOf(st)!;
      const lp = pathPos(path, leader.s);
      if (lp.stairs) return '階段にいる間は呼べません';
      const busyIds = new Set<number>();
      const eng = engagement(st, path, leader);
      if (eng) for (const m of eng.defenders) busyIds.add(m.id);
      const pool = st.monsters
        .filter((m) => canFight(m) && !busyIds.has(m.id) && m.act !== 'fight')
        .sort((a, b) => combatPower(b) - combatPower(a))
        .slice(0, 3);
      if (pool.length === 0) return '呼べる魔物がいません';
      st.mana -= def.cost;
      let i = 0;
      for (const m of pool) {
        m.floor = lp.floor;
        m.x = lp.x + lp.dir * (36 + i * 16);
        m.tFloor = m.floor;
        m.tx = m.x;
        m.warpT = 0;
        m.act = 'guard';
        m.actT = 9999;
        emit({ k: 'warp', x: m.x, y: floorY(m.floor) });
        i++;
      }
      emit({ k: 'sfx', name: 'summon' });
      return null;
    }
    case 'sleep': {
      st.mana -= def.cost;
      for (const h of party) {
        h.sleepT = h.boss ? 2 : 4;
        const p = pathPos(path, h.s);
        emit({ k: 'spell', skill: 'sleep', x: p.x, y: p.y });
      }
      emit({ k: 'sfx', name: 'sleep' });
      return null;
    }
    case 'inferno': {
      st.mana -= def.cost;
      for (const h of party) {
        const p = pathPos(path, h.s);
        emit({ k: 'spell', skill: 'inferno', x: p.x, y: p.y });
        dmgHero(st, h, B.INFERNO_BASE + B.INFERNO_PER_DAY * st.day, '#ff9a4a', true);
      }
      emit({ k: 'sfx', name: 'inferno' });
      emit({ k: 'shake', amp: 12 });
      emit({ k: 'flash', color: '#ff7a2a', a: 0.4 });
      return null;
    }
  }
  return null;
}

export function heroScreenPos(st: GameState, h: Hero): { x: number; y: number; stairs: boolean } {
  const p = pathPos(heroPath(st.floorsOpen), h.s);
  return { x: p.x, y: p.y, stairs: p.stairs };
}

export function isRaidOver(st: GameState): boolean {
  return !!st.raid?.result;
}


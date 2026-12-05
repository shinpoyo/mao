// バランス検証用の自動プレイBot。人間の「そこそこ上手なプレイ」を想定した単純な方針で遊ぶ。
import { B } from '../src/sim/balance';
import {
  autoAssign,
  buildCost,
  buildFacility,
  canPay,
  clearRubble,
  floorCost,
  hireCandidate,
  installTrap,
  maxLevel,
  rearmAll,
  researchAvailable,
  restoreFloor,
  setResearch,
  trapAvailable,
  upgradeFacility,
} from '../src/sim/commands';
import { RESEARCH_ORDER, SKILLS, TRAPS } from '../src/sim/data/research';
import { resolveEvent, viewEvent, dropEvent } from '../src/sim/events';
import { setFxEnabled } from '../src/sim/fx';
import { bedNeed } from '../src/sim/monsters';
import { castSkill, skillAvailable } from '../src/sim/raid';
import { finishRaid, newGame, nextDay, startDay, step } from '../src/sim/sim';
import { bedsTotal, facilityRooms, slotsOf, workersOf } from '../src/sim/state';
import { tapTrouble } from '../src/sim/troubles';
import type { Difficulty, FacilityKey, GameState, ResearchKey, TrapKey } from '../src/sim/types';

export interface BotOpts {
  skill: number; // トラブルに反応する確率（0〜1）
  spellUse: boolean;
  seed: number;
  difficulty: Difficulty;
  verbose?: boolean;
}

export interface DayLog {
  day: number;
  gold: number;
  food: number;
  mat: number;
  rep: number;
  monsters: number;
  avgSat: number;
  raid?: 'win' | 'lose';
  lordHp?: number;
  troubles: number; // その日のトラブル件数
}

export interface BotResult {
  outcome: 'ending' | 'defeat' | 'bankrupt' | 'empty' | 'timeout';
  day: number;
  logs: DayLog[];
  st: GameState;
}

const RESEARCH_PRI: ResearchKey[] = [
  'skill_roar',
  'trap_rock',
  'farm_boost',
  'advert',
  'facility_lv3',
  'lord_training',
  'trap_sticky',
  'skill_sleep',
  'goblin_watch',
  'deodorant',
  'trap_flame',
  'mimic_manner',
  'gourmet',
  'skill_summon',
  'skill_inferno',
  'mine_boost',
  'awaken',
  'imp_detector',
  'slime_control',
];

function emptyRooms(st: GameState) {
  return st.rooms.filter((r) => r.kind === 'empty' && r.floor < st.floorsOpen);
}

function count(st: GameState, k: FacilityKey) {
  return st.rooms.filter((r) => r.kind === 'facility' && r.facility === k && r.floor < st.floorsOpen).length;
}

export function planBuild(st: GameState): void {
  const wantOrder: FacilityKey[] = [];
  const food = st.food;
  const need = st.monsters.reduce((a, m) => a + 2.5, 0);
  if (count(st, 'kitchen') === 0) wantOrder.push('kitchen');
  if (bedsTotal(st) < bedNeed(st) + 1) wantOrder.push('bed');
  if (food < need * 2 && count(st, 'farm') < 3) wantOrder.push('farm');
  if (count(st, 'onsen') === 0) wantOrder.push('onsen');
  if (count(st, 'mine') === 0) wantOrder.push('mine');
  if (count(st, 'trapshop') === 0 && st.day >= 3) wantOrder.push('trapshop');
  if (count(st, 'lab') === 0 && st.day >= 3) wantOrder.push('lab');
  if (count(st, 'training') === 0 && st.day >= 6) wantOrder.push('training');
  if (count(st, 'treasury') === 0 && st.day >= 8) wantOrder.push('treasury');
  if (count(st, 'prison') === 0 && st.day >= 7) wantOrder.push('prison');
  if (count(st, 'kitchen') < 2 && st.reputation > 40) wantOrder.push('kitchen');
  if (count(st, 'onsen') < 2 && st.reputation > 50) wantOrder.push('onsen');
  if (count(st, 'farm') < 2 && st.monsters.length > 8) wantOrder.push('farm');
  for (const k of wantOrder) {
    const rooms = emptyRooms(st);
    if (rooms.length === 0) break;
    const [g, m] = buildCost(k, 1);
    if (!canPay(st, g + 60, m)) continue;
    // 宝物庫と牢屋は奥（上の階）に、戦闘向けは手前に
    const sorted = rooms.sort((a, b) => (k === 'treasury' || k === 'prison' ? b.floor - a.floor : a.floor - b.floor));
    buildFacility(st, sorted[0].id, k);
  }
  // 瓦礫の撤去
  const rub = st.rooms.find((r) => r.kind === 'rubble' && r.floor < st.floorsOpen && r.build <= 0);
  if (rub && emptyRooms(st).length === 0 && st.gold > 200) clearRubble(st, rub.id);
  // 強化
  for (const r of facilityRooms(st)) {
    if (r.level >= maxLevel(st) || r.build > 0) continue;
    const [g, m] = buildCost(r.facility!, r.level + 1);
    if (st.gold > g + 350 && st.mat > m + 10) upgradeFacility(st, r.id);
  }
  // 階の修復
  const fc = floorCost(st);
  if (fc && emptyRooms(st).length === 0 && st.gold > fc[0] + 250 && st.mat >= fc[1]) restoreFloor(st);
}

export function planHire(st: GameState): void {
  const free = bedsTotal(st) - bedNeed(st);
  const slots = facilityRooms(st, undefined, false).reduce((a, r) => a + slotsOf(r) - workersOf(st, r.id).length, 0);
  const cands = [...st.candidates].sort((a, b) => {
    const score = (c: typeof a) => c.monster.power * 2 + c.monster.work * 3 + (c.monster.rare ? 30 : 0);
    return score(b) - score(a);
  });
  for (const c of cands) {
    const isFighter = ['dragon', 'mimic', 'gargoyle', 'cerberus', 'vampire', 'minotaur'].includes(c.monster.species);
    if (free < (c.monster.species === 'dragon' ? 2 : 1)) break;
    if (slots <= 0 && !isFighter) continue;
    if (st.gold < c.fee + 200 + c.monster.wage * 5) continue;
    hireCandidate(st, c.id);
    break;
  }
}

export function planTraps(st: GameState): void {
  if (facilityRooms(st, 'trapshop').length === 0) return;
  const pri: TrapKey[] = ['flame', 'rock', 'sticky', 'spike'];
  for (const r of st.rooms) {
    if (r.floor >= st.floorsOpen || r.kind === 'rubble' || r.trap) continue;
    for (const k of pri) {
      if (!trapAvailable(st, k)) continue;
      const [g, m] = TRAPS[k].cost;
      if (st.gold > g + 300 && st.mat > m + 10) {
        installTrap(st, r.id, k);
        break;
      }
    }
  }
  rearmAll(st);
}

export function planResearch(st: GameState): void {
  if (st.researchCur) return;
  for (const k of RESEARCH_PRI) {
    if (researchAvailable(st, k)) {
      setResearch(st, k);
      return;
    }
  }
  for (const k of RESEARCH_ORDER) if (researchAvailable(st, k)) return void setResearch(st, k);
}

export function handleEvents(st: GameState): void {
  while (st.events.length > 0) {
    const ev = st.events[0];
    const v = viewEvent(st, ev);
    if (!v) {
      dropEvent(st, ev);
      continue;
    }
    // 最初の「選べる」選択肢（イベントごとの簡単な好み付き）
    let idx = v.choices.findIndex((c) => c.enabled);
    if (ev.id === 'resign') idx = v.choices[1].enabled ? 1 : idx;
    if (ev.id === 'merchant') idx = v.choices.length - 1;
    if (ev.id === 'loan') idx = st.gold < 50 ? 0 : 1;
    resolveEvent(st, ev, Math.max(0, idx));
  }
}

/** 襲撃の集計（バランス確認用）：勇者の総HP、雷で与えたダメージ、魔王まで攻め込まれた回数 */
export const raidStats = { raids: 0, heroHp: 0, thunderDmg: 0, casts: 0, sec: 0, reachedThrone: 0 };

export function playGame(opts: BotOpts): BotResult {
  setFxEnabled(false);
  const st = newGame(opts.seed, opts.difficulty);
  st.tutorial = -1;
  const logs: DayLog[] = [];
  const dt = 1 / 30;
  let rngState = opts.seed * 7 + 3;
  const r = () => {
    rngState = (rngState * 1103515245 + 12345) & 0x7fffffff;
    return rngState / 0x7fffffff;
  };
  let guard = 0;
  let troublesBefore = 0;
  const reaction = new Map<number, number>();
  while (guard++ < 200) {
    if (st.phase === 'morning') {
      handleEvents(st);
      planBuild(st);
      planResearch(st);
      planHire(st);
      autoAssign(st);
      planTraps(st);
      startDay(st);
    }
    let ticks = 0;
    let lastPlan = st.clock;
    while (st.phase === 'day' && ticks++ < 100000) {
      step(st, dt);
      if (st.events.length > 0) handleEvents(st);
      for (const t of [...st.troubles]) {
        if (!reaction.has(t.id)) reaction.set(t.id, r() < opts.skill ? 1.5 + r() * 9 : 999);
        if (t.dur - t.t >= reaction.get(t.id)!) tapTrouble(st, t.id);
      }
      if (st.clock - lastPlan > 120) {
        lastPlan = st.clock;
        planBuild(st);
        planHire(st);
        autoAssign(st);
      }
    }
    let raidResult: 'win' | 'lose' | undefined;
    ticks = 0;
    let counted = false;
    while (st.phase === 'raid' && ticks++ < 30000) {
      step(st, dt);
      if (!counted && st.heroes.length > 0) {
        counted = true;
        raidStats.raids++;
        raidStats.heroHp += st.heroes.reduce((a, h) => a + h.hpMax, 0);
      }
      raidStats.sec += dt;
      if (opts.spellUse && st.raid && !st.raid.result) {
        const heroes = st.heroes.filter((h) => h.state === 'walk' || h.state === 'fight');
        if (heroes.length > 0) {
          if (skillAvailable(st, 'inferno') && st.mana >= 70 && heroes.length >= 3) castSkill(st, 'inferno');
          else if (skillAvailable(st, 'roar') && st.mana >= 35 && st.monsters.some((m) => m.act === 'fight' && m.hp < m.hpMax * 0.5)) castSkill(st, 'roar');
          else if (st.mana >= SKILLS.thunder.cost && r() < 0.05) {
            const t = heroes.sort((a, b) => a.hp - b.hp)[0];
            const before = t.hp;
            if (castSkill(st, 'thunder', t.id) === null) {
              raidStats.casts++;
              raidStats.thunderDmg += before - Math.max(0, t.hp);
            }
          }
        }
      }
      if (st.raid?.result) {
        raidResult = st.raid.result;
        if (st.lordHp < st.lordHpMax) raidStats.reachedThrone++;
        finishRaid(st);
        break;
      }
    }
    if (ticks >= 30000) {
      return { outcome: 'timeout', day: st.day, logs, st };
    }
    ticks = 0;
    while (st.phase === 'night' && ticks++ < 10000) step(st, dt);
    const sat = st.monsters.length ? st.monsters.reduce((a, m) => a + m.sat, 0) / st.monsters.length : 0;
    logs.push({
      day: st.day,
      gold: Math.round(st.gold),
      food: Math.round(st.food),
      mat: Math.round(st.mat),
      rep: Math.round(st.reputation),
      monsters: st.monsters.length,
      avgSat: Math.round(sat),
      raid: raidResult,
      lordHp: raidResult ? Math.round(st.lordHp) : undefined,
      troubles: st.stats.troublesSolved + st.stats.troublesMissed - troublesBefore,
    });
    troublesBefore = st.stats.troublesSolved + st.stats.troublesMissed;
    if ((st.phase as string) === 'gameover') return { outcome: st.gameOver?.kind ?? 'defeat', day: st.day, logs, st };
    if (st.phase === 'settle') {
      handleEvents(st);
      nextDay(st);
    }
    if ((st.phase as string) === 'ending') return { outcome: 'ending', day: st.day, logs, st };
    if ((st.phase as string) === 'gameover') return { outcome: st.gameOver?.kind ?? 'defeat', day: st.day, logs, st };
    if (st.day > B.DAYS + 1) break;
  }
  return { outcome: 'timeout', day: st.day, logs, st };
}

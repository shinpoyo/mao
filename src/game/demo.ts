// タイトル画面の背景：にぎやかに営業中の旅館（見るだけ・セーブしない）
import { autoAssign } from '../sim/commands';
import { assignBeds, createMonster } from '../sim/monsters';
import { newGame, startDay, step } from '../sim/sim';
import { roomCenterX } from '../sim/layout';
import type { FacilityKey, GameState, SpeciesKey } from '../sim/types';

// 1F から順に、左の部屋から
const PLAN: FacilityKey[][] = [
  ['bed', 'kitchen', 'onsen', 'guestroom'],
  ['bed', 'kitchen', 'library', 'mine'],
  ['lab', 'casino', 'haunted', 'farm'],
  ['watchtower', 'kitchen', 'alchemy', 'graveyard'],
  ['prison', 'onsen', 'guestroom', 'bed'],
];

const CREW: SpeciesKey[] = [
  'dragon', 'mimic', 'imp', 'goblin', 'nekomata', 'slime', 'mandrake', 'gargoyle',
  'slime', 'zombie', 'dragon', 'nekomata', 'goblin', 'mimic', 'imp', 'mandrake',
  'zombie', 'gargoyle', 'ghost', 'vampire', 'cerberus', 'ghost', 'vampire',
  'minotaur', 'skeleton', 'succubus', 'skeleton',
];

const LOOP_FROM = 9 * 60 + 30;
const LOOP_TO = 15 * 60 + 30;

export function makeDemo(seed: number): GameState {
  const st = newGame(seed, 'easy');
  st.tutorial = -1;
  st.floorsOpen = PLAN.length;
  for (const r of st.rooms) {
    const key = PLAN[r.floor]?.[r.col];
    if (!key) continue;
    r.kind = 'facility';
    r.facility = key;
    r.level = (r.floor * 3 + r.col) % 4 === 0 ? 2 : 1;
    r.build = 0;
    r.buildTotal = 0;
    r.buildKind = null;
  }
  for (let i = 0; i < CREW.length; i++) {
    const f = i % PLAN.length;
    const m = createMonster(st, CREW[i], { floor: f, x: roomCenterX(i % 4) + ((i * 37) % 60) - 30, level: 1 + (i % 3) });
    m.sat = 80;
    m.loyal = 70;
    st.monsters.push(m);
  }
  st.reputation = 75;
  st.gold = 3000;
  st.food = 400;
  st.mat = 200;
  assignBeds(st);
  autoAssign(st);
  startDay(st);
  st.clock = LOOP_FROM;
  // 少し進めて、客が入っている状態から見せる
  for (let i = 0; i < 30 * 30; i++) tickDemo(st, 1 / 30);
  return st;
}

export function tickDemo(st: GameState, dt: number): void {
  step(st, dt);
  st.events.length = 0;
  if (st.clock > LOOP_TO) st.clock = LOOP_FROM;
  if (st.food < 100) st.food = 400;
  if (st.gold < 1000) st.gold = 3000;
}

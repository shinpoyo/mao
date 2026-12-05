// 魔界からの客：食堂と温泉を利用してお金を落としていく。
import { B } from './balance';
import { FACILITIES } from './data/facilities';
import { DIFFICULTY_MUL } from './data/heroes';
import { emit } from './fx';
import { ROOM_W, X_OUT, floorY, roomX0 } from './layout';
import { pick, rint, rnd, rrange, weighted } from './rng';
import { addFood, addGold, addRep, facilityRooms, hasResearch, logMsg, newId, roomById, synergyProd, workersOf } from './state';
import type { GameState, Guest, GuestKind, Room } from './types';
import { setDest, stepWalker } from './walk';

const KINDS: [GuestKind, number][] = [
  ['ghost', 3],
  ['skeleton', 3],
  ['witch', 2],
  ['bat', 2],
  ['ogre', 1.2],
];

export function guestFacilities(st: GameState): Room[] {
  return [...facilityRooms(st, 'kitchen'), ...facilityRooms(st, 'onsen'), ...facilityRooms(st, 'guestroom'), ...facilityRooms(st, 'casino'), ...facilityRooms(st, 'haunted')].filter((r) => r.fire <= 0);
}

export function guestRatePerHour(st: GameState): number {
  const rooms = guestFacilities(st);
  if (rooms.length === 0) return 0;
  let cap = 0;
  for (const r of rooms) cap += FACILITIES[r.facility!].guestCap![r.level - 1];
  let rate = B.GUEST_BASE_PER_H + st.reputation * B.GUEST_PER_REP;
  rate *= Math.min(2.0, 0.5 + cap * 0.1);
  if (hasResearch(st, 'advert')) rate *= 1.35;
  return rate;
}

function visitorsIn(st: GameState, roomId: number): number {
  let n = 0;
  for (const g of st.guests) if (g.target === roomId && (g.act === 'visit' || g.act === 'eaten')) n++;
  return n;
}

export function spawnGuests(st: GameState, dtMin: number): void {
  if (st.clock < B.DAY_START + 20 || st.clock > B.GUEST_LAST) return;
  const rate = guestRatePerHour(st);
  if (rate <= 0) return;
  st.guestSpawnAcc += (rate / 60) * dtMin;
  while (st.guestSpawnAcc >= 1) {
    st.guestSpawnAcc -= 1;
    const rooms = guestFacilities(st);
    const target = weighted(
      st.rng,
      rooms.map((r) => [r, FACILITIES[r.facility!].guestCap![r.level - 1] - visitorsIn(st, r.id) * 0.7 + 0.3] as const),
    );
    const g: Guest = {
      id: newId(st),
      kind: weighted(st.rng, KINDS),
      floor: 0,
      x: X_OUT + rrange(st.rng, -30, 10),
      tFloor: target.floor,
      tx: roomX0(target.col) + ROOM_W * rrange(st.rng, 0.2, 0.8),
      target: target.id,
      act: 'walk',
      actT: 0,
      warpT: 0,
      facing: 1,
      lane: rrange(st.rng, -6, 6),
      happy: 1,
      paid: false,
      variant: rint(st.rng, 0, 9999),
    };
    st.guests.push(g);
  }
}

function leave(g: Guest): void {
  g.act = 'leave';
  setDest(g, 0, X_OUT - 40);
}

function smellyNear(st: GameState, r: Room): number {
  let worst = 0;
  for (const m of st.monsters) {
    if (m.species !== 'zombie' || m.smell < 50 || m.floor !== r.floor) continue;
    const mx = roomX0(r.col) + ROOM_W / 2;
    const d = Math.abs(m.x - mx);
    if (d < ROOM_W * 0.6) worst = Math.max(worst, 1);
    else if (d < ROOM_W * 1.6) worst = Math.max(worst, 0.5);
  }
  if (r.dirt > 50) worst = Math.max(worst, 0.7);
  return worst;
}

export function updateGuest(st: GameState, g: Guest, dtMin: number, dtSec: number): void {
  const speed = 70;
  switch (g.act) {
    case 'walk':
    case 'warp': {
      if (stepWalker(g, speed, dtSec)) arrive(st, g);
      break;
    }
    case 'queue': {
      g.actT -= dtMin;
      const r = roomById(st, g.target)!;
      const cap = r.facility ? FACILITIES[r.facility].guestCap![r.level - 1] : 0;
      if (visitorsIn(st, r.id) < cap) startVisit(st, g, r);
      else if (g.actT <= 0) {
        g.happy = 0;
        addRep(st, -0.3);
        emit({ k: 'float', x: g.x, y: floorY(g.floor) - 50, text: '満員…', color: '#ffb3b3' });
        leave(g);
      }
      break;
    }
    case 'visit': {
      g.actT -= dtMin;
      if (st.clock >= B.GUEST_LEAVE) g.actT = Math.min(g.actT, 0);
      if (g.actT <= 0) finishVisit(st, g);
      break;
    }
    case 'eaten':
      break; // ミミックのトラブル側で処理
    case 'leave': {
      if (stepWalker(g, speed * 1.15, dtSec)) g.actT = -999; // 削除マーカー
      break;
    }
  }
  if (st.clock >= B.GUEST_LEAVE && (g.act === 'walk' || g.act === 'queue')) leave(g);
}

function arrive(st: GameState, g: Guest): void {
  const r = roomById(st, g.target);
  if (!r || r.kind !== 'facility' || r.build > 0 || r.fire > 0) {
    g.happy = 0;
    leave(g);
    return;
  }
  const cap = FACILITIES[r.facility!].guestCap![r.level - 1];
  if (visitorsIn(st, r.id) >= cap) {
    g.act = 'queue';
    g.actT = 25;
    return;
  }
  startVisit(st, g, r);
}

function startVisit(st: GameState, g: Guest, r: Room): void {
  g.act = 'visit';
  g.actT = r.facility === 'guestroom' ? rint(st.rng, 90, 130) : rint(st.rng, 45, 75);
  if (r.facility === 'kitchen') {
    if (st.food >= 1) {
      addFood(st, -1, 'お客様の料理');
    } else {
      g.happy = 0;
      emit({ k: 'float', x: g.x, y: floorY(g.floor) - 50, text: '料理がない!', color: '#ffb3b3' });
      g.actT = 5;
    }
  }
}

function finishVisit(st: GameState, g: Guest): void {
  const r = roomById(st, g.target)!;
  if (!g.paid && r.facility && g.happy > 0) {
    const staff = workersOf(st, r.id).filter((w) => w.act === 'work').length;
    const base =
      r.facility === 'kitchen' ? B.KITCHEN_PRICE : r.facility === 'guestroom' ? B.GUESTROOM_PRICE : r.facility === 'casino' ? B.CASINO_PRICE : r.facility === 'haunted' ? B.HAUNTED_PRICE : B.ONSEN_PRICE;
    let price = base * (B.PRICE_LV[r.level - 1] ?? 1) * (1 + staff * B.STAFF_BONUS) * synergyProd(st, r);
    if (r.facility === 'kitchen' && hasResearch(st, 'gourmet')) price *= 1.35;
    // インプの接客はチップが増える
    if (workersOf(st, r.id).some((w) => w.species === 'imp' && w.act === 'work')) price *= 1.12;
    // ネコマタの接客はもっと増える
    if (workersOf(st, r.id).some((w) => w.species === 'nekomata' && w.act === 'work')) price *= 1.2;
    // サキュバスの接客で財布がゆるむ
    if (workersOf(st, r.id).some((w) => w.species === 'succubus' && w.act === 'work')) price *= 1.15;
    // ヴァンパイアのディーラーは賭場を盛り上げる
    if (r.facility === 'casino' && workersOf(st, r.id).some((w) => w.species === 'vampire' && w.act === 'work')) price *= 1.2;
    // ゴーストのおどかし役は本物なので大好評
    if (r.facility === 'haunted' && workersOf(st, r.id).some((w) => w.species === 'ghost' && w.act === 'work')) price *= 1.25;
    const smell = smellyNear(st, r);
    if (smell > 0) {
      price *= 1 - 0.45 * smell;
      if (smell >= 0.7) g.happy = 0.3;
    }
    if (staff === 0) price *= 0.8;
    price *= DIFFICULTY_MUL[st.difficulty].income;
    price *= 0.9 + rnd(st.rng) * 0.25;
    const amount = Math.max(1, Math.round(price));
    const label = r.facility === 'kitchen' ? '食堂の売上' : r.facility === 'guestroom' ? '客室の宿泊料' : r.facility === 'casino' ? 'カジノの売上' : r.facility === 'haunted' ? 'お化け屋敷の入場料' : '温泉の入浴料';
    addGold(st, amount, label, g.x, floorY(g.floor) - 44);
    // カジノ：たまに大当たりが出て払い戻し（ディーラーがいると出にくい）
    if (r.facility === 'casino') {
      const jp = B.CASINO_JACKPOT * (staff > 0 ? 0.55 : 1);
      if (rnd(st.rng) < jp) {
        const pay = Math.round(amount * rrange(st.rng, 2.2, 3.4));
        addGold(st, -pay, 'カジノの大当たり（払い戻し）', g.x, floorY(g.floor) - 60);
        emit({ k: 'float', x: g.x, y: floorY(g.floor) - 78, text: '大当たり!!', color: '#ffd24a', big: true });
        emit({ k: 'sfx', name: 'jackpot' });
        logMsg(st, `カジノで大当たり！ お客様に ${pay}G を払い戻した…`, 'warn');
      }
    }
    // 客室：仲居がいると、満足した泊まり客が評判を広める
    if (r.facility === 'guestroom' && g.happy >= 1 && staff > 0) addRep(st, 0.05 * (B.PRICE_LV[r.level - 1] ?? 1));
    // お化け屋敷：入場料は安いが、楽しんだお客は評判を広めてくれる
    if (r.facility === 'haunted' && g.happy >= 1) {
      addRep(st, 0.09 * (B.PRICE_LV[r.level - 1] ?? 1) * synergyProd(st, r));
      emit({ k: 'float', x: g.x, y: floorY(g.floor) - 60, text: pick(st.rng, ['ひえ〜!', 'こわかった!', 'もう一回!']), color: '#d9c8ff' });
    }
    emit({ k: 'sfx', name: 'coin', vol: 0.35 });
    g.paid = true;
    st.stats.guestsServed++;
    if (g.happy >= 1) {
      addRep(st, 0.055);
      if (rnd(st.rng) < 0.35) emit({ k: 'hearts', x: g.x, y: floorY(g.floor) - 40 });
    } else {
      addRep(st, -0.3);
      emit({ k: 'float', x: g.x, y: floorY(g.floor) - 58, text: pick(st.rng, ['くさい…', 'うっ…', '鼻が…']), color: '#c8e6a0' });
    }
  } else if (g.happy <= 0) {
    addRep(st, -0.35);
  }
  leave(g);
}

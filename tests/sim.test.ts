import { describe, expect, it } from 'vitest';
import { heroPath, pathPos, sOnFloor, roomSpanOnPath } from '../src/sim/layout';
import { deserialize, serialize } from '../src/sim/save';
import { newGame, startDay, step } from '../src/sim/sim';
import { setFxEnabled } from '../src/sim/fx';
import { playGame } from './bot';
import { makeDemo, tickDemo } from '../src/game/demo';

describe('城の経路', () => {
  it('開放階数ごとに玉座までつながる', () => {
    for (let f = 1; f <= 5; f++) {
      const p = heroPath(f);
      const last = p.pts[p.pts.length - 1];
      expect(last.floor).toBe(5);
      expect(p.length).toBeGreaterThan(1000);
      // すべての開放階の部屋を通過する
      for (let fl = 0; fl < f; fl++) for (let c = 0; c < 4; c++) expect(roomSpanOnPath(p, fl, c)).not.toBeNull();
      // 経路上の位置が連続している
      let prev = pathPos(p, 0);
      for (let s = 5; s < p.length; s += 5) {
        const q = pathPos(p, s);
        expect(Math.hypot(q.x - prev.x, q.y - prev.y)).toBeLessThan(6);
        prev = q;
      }
    }
  });
  it('階の座標から経路位置を逆算できる', () => {
    const p = heroPath(3);
    const s = sOnFloor(p, 1, 300)!;
    expect(Math.abs(pathPos(p, s).x - 300)).toBeLessThan(0.5);
  });
});

describe('シミュレーション', () => {
  it('1日目の昼が最後まで進む', () => {
    setFxEnabled(false);
    const st = newGame(42, 'normal');
    startDay(st);
    let n = 0;
    while (st.phase === 'day' && n++ < 20000) step(st, 1 / 30);
    expect(st.phase).not.toBe('day');
    expect(st.food).toBeGreaterThan(0);
  });

  it('セーブデータを往復できる', () => {
    const st = newGame(7, 'easy');
    const back = deserialize(serialize(st))!;
    expect(back.monsters.length).toBe(st.monsters.length);
    expect(back.rng.s).toBe(st.rng.s);
  });

  it('タイトル背景の城が営業を続けられる', () => {
    setFxEnabled(false);
    const st = makeDemo(3);
    for (let i = 0; i < 30 * 120; i++) tickDemo(st, 1 / 30);
    expect(st.phase).toBe('day');
    expect(st.monsters.length).toBeGreaterThan(10);
    expect(st.guests.length).toBeGreaterThan(0);
  });

  it('Botが30日間を通しでプレイできる（クラッシュしない）', () => {
    const res = playGame({ seed: 1, difficulty: 'normal', skill: 0.6, spellUse: true });
    expect(['ending', 'defeat', 'bankrupt', 'empty']).toContain(res.outcome);
    expect(res.logs.length).toBeGreaterThan(3);
  });
});

describe('施設の移動', () => {
  it('朝に空き部屋へ移せて、働き手と費用が正しく動く', async () => {
    const { moveFacility, moveCost } = await import('../src/sim/commands');
    setFxEnabled(false);
    const st = newGame(7, 'normal');
    const from = st.rooms.find((r) => r.kind === 'facility' && r.facility === 'bed')!;
    const to = st.rooms.find((r) => r.kind === 'empty' && r.floor < st.floorsOpen)!;
    const sleepers = st.monsters.filter((m) => m.bed === from.id).length;
    st.gold = 1000;
    st.mat = 100;
    const [g, m] = moveCost(st, from.id, to.id);
    expect(g).toBeGreaterThan(0);
    expect(m).toBeGreaterThan(0);
    const res = moveFacility(st, from.id, to.id);
    expect(res.ok).toBe(true);
    expect(st.gold).toBe(1000 - g);
    expect(st.mat).toBe(100 - m);
    expect(to.facility).toBe('bed');
    expect(from.kind).toBe('empty');
    expect(st.monsters.filter((mm) => mm.bed === to.id).length).toBe(sleepers);
  });
  it('入れ替えは両方ぶんの費用で、昼はできない', async () => {
    const { moveFacility, moveCost, buildFacility } = await import('../src/sim/commands');
    setFxEnabled(false);
    const st = newGame(3, 'normal');
    st.gold = 5000;
    st.mat = 500;
    const empty = st.rooms.find((r) => r.kind === 'empty' && r.floor < st.floorsOpen)!;
    buildFacility(st, empty.id, 'kitchen');
    empty.build = 0;
    const bed = st.rooms.find((r) => r.facility === 'bed')!;
    const worker = st.monsters[0];
    worker.job = { kind: 'work', room: empty.id };
    const [g1] = moveCost(st, empty.id, st.rooms.find((r) => r.kind === 'empty' && r.floor < st.floorsOpen)!.id);
    const [g2] = moveCost(st, empty.id, bed.id);
    expect(g2).toBe(g1 * 2);
    expect(moveFacility(st, empty.id, bed.id).ok).toBe(true);
    expect(bed.facility).toBe('kitchen');
    expect(empty.facility).toBe('bed');
    expect(worker.job).toEqual({ kind: 'work', room: bed.id });
    startDay(st);
    expect(moveFacility(st, bed.id, empty.id).ok).toBe(false);
  });
  it('看守がいなくても1晩目は脱走せず、2晩続くと脱走する', async () => {
    const { buildFacility } = await import('../src/sim/commands');
    const { settle } = await import('../src/sim/economy');
    setFxEnabled(false);
    for (let seed = 1; seed <= 12; seed++) {
      const st = newGame(seed, 'normal');
      st.gold = 5000;
      st.mat = 500;
      const room = st.rooms.find((r) => r.kind === 'empty' && r.floor < st.floorsOpen)!;
      st.day = 3;
      expect(buildFacility(st, room.id, 'prison').ok).toBe(true);
      room.build = 0;
      for (const m of st.monsters) if (m.job.kind === 'work' && m.job.room === room.id) m.job = { kind: 'none' };
      st.prisoners.push({ id: 9999, cls: 'novice', name: 'テスト冒険者', level: 1, room: room.id, days: 0, x: 0.5 });
      const r1 = settle(st);
      expect(r1.notes.some((n) => n.includes('脱走した'))).toBe(false);
      const p = st.prisoners.find((x) => x.id === 9999);
      if (!p) continue; // 身代金で解放された
      expect(p.unguarded).toBe(1);
      const r2 = settle(st);
      const still = st.prisoners.some((x) => x.id === 9999);
      const ransomed = r2.notes.some((n) => n.includes('身代金'));
      expect(still).toBe(false);
      expect(ransomed || r2.notes.some((n) => n.includes('脱走した'))).toBe(true);
    }
  });
});

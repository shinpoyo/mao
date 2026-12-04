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

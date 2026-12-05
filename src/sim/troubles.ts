// 魔物たちの問題行動。頭上に「！」が出て、時間内にタップすれば止められる。
import { B } from './balance';
import { FACILITIES } from './data/facilities';
import { DIFFICULTY_MUL } from './data/heroes';
import { emit } from './fx';
import { colAt, floorY, ROOM_W, roomX0 } from './layout';
import { chance, pick, rint, rnd } from './rng';
import { addFood, addGold, addMat, addRep, clamp, hasResearch, logMsg, monsterById, newId, roomAt, roomById } from './state';
import type { GameState, Monster, Trouble, TroubleKind } from './types';

export const TROUBLE_INFO: Record<TroubleKind, { title: string; hint: string; dur: number }> = {
  theft: { title: '盗み', hint: 'タップで取り押さえる', dur: 12 },
  eat_guest: { title: 'お客様を食べようとしている', hint: 'タップで止める', dur: 7 },
  eat_ally: { title: '仲間を食べようとしている', hint: 'タップで止める', dur: 9 },
  prank: { title: 'いたずら', hint: 'タップで阻止', dur: 10 },
  sulk: { title: 'すねて働かない', hint: 'タップでなだめる', dur: 14 },
  sneeze: { title: '火事！', hint: 'タップで消火', dur: 14 },
  arm: { title: '腕が取れた', hint: 'タップで縫い付ける（資材2）', dur: 15 },
  nibble: { title: '食料のつまみ食い', hint: 'タップで止める', dur: 9 },
  fight: { title: 'ケンカ', hint: 'タップで仲裁', dur: 10 },
  nap: { title: '居眠り', hint: 'タップで起こす', dur: 9 },
  stone: { title: '石像に戻って固まった', hint: 'タップで起こす', dur: 11 },
  scream: { title: '叫びそう！', hint: 'タップでなだめる', dur: 7 },
  scratch: { title: '爪とぎ中', hint: 'タップでやめさせる', dur: 10 },
  vanish: { title: '姿を消しかけている', hint: 'タップで呼び戻す', dur: 10 },
  bite: { title: 'お客様の血を吸おうとしている', hint: 'タップで止める', dur: 7 },
  heads: { title: '三つの頭がケンカ中', hint: 'タップでなでる', dur: 10 },
  rampage: { title: '赤い物を見て大暴れ！', hint: 'タップでしずめる', dur: 9 },
  crumble: { title: '骨がバラバラ', hint: 'タップで組み立てる', dur: 12 },
  charm: { title: 'みんなが見とれている', hint: 'タップで仕事に戻す', dur: 10 },
};

const MAX_TROUBLES = 4;

export function troubleOf(st: GameState, monsterId: number): Trouble | undefined {
  return st.troubles.find((t) => t.monster === monsterId);
}

function busy(st: GameState, m: Monster): boolean {
  return st.troubles.some((t) => t.monster === m.id || t.target === m.id);
}

function roomOfMonster(st: GameState, m: Monster) {
  const c = colAt(m.x);
  if (c < 0 || m.floor >= st.floorsOpen) return undefined;
  return roomAt(st, m.floor, c);
}

function startTrouble(st: GameState, kind: TroubleKind, m: Monster, extra: Partial<Trouble> = {}): Trouble {
  const info = TROUBLE_INFO[kind];
  const t: Trouble = {
    id: newId(st),
    kind,
    monster: m.id,
    target: -1,
    t: info.dur,
    dur: info.dur,
    amount: 0,
    res: 'none',
    ...extra,
  };
  st.troubles.push(t);
  emit({ k: 'sfx', name: 'trouble' });
  return t;
}

/** 10分ごとに各魔物のトラブル発生を抽選 */
export function rollTroubles(st: GameState, m: Monster, dtMin: number): void {
  m.troubleCd -= dtMin;
  if (m.troubleCd > 0) return;
  m.troubleCd = 10;
  if (st.clock < 8 * 60 + 25 || st.clock > 17 * 60 + 30) return;
  if (st.troubles.length >= MAX_TROUBLES || busy(st, m) || m.quitting) return;
  if (m.act !== 'work' && m.act !== 'idle' && m.act !== 'wander' && m.act !== 'guard') return;
  if (m.warpT > 0 || m.injured > 0) return;
  if (st.tutorial >= 0 && st.day === 1 && st.clock < 10 * 60) return; // チュートリアル序盤は控えめに
  // チュートリアル中の初日は、昼前に必ずゴブリンが一度やらかす（トラブル対応を体験してもらう）
  if (st.tutorial >= 0 && st.day === 1 && st.clock >= 10 * 60 + 40 && m.species === 'goblin' && st.stats.troublesSolved + st.stats.troublesMissed === 0 && st.troubles.length === 0) {
    startTheft(st, m);
    return;
  }
  const mul = B.TROUBLE_RATE * DIFFICULTY_MUL[st.difficulty].trouble * (st.day === 1 ? 0.6 : 1);
  const per = (perHour: number) => (perHour / 6) * mul; // 10分あたり
  const unsat = 1 - m.sat / 100;
  const room = roomOfMonster(st, m);
  const sticky = m.traits.includes('sticky');

  // 盗み
  if (m.species === 'goblin' || sticky) {
    let p = m.species === 'goblin' ? 0.03 + 0.07 * unsat : 0.03;
    if (sticky) p *= 2;
    if (hasResearch(st, 'goblin_watch')) p *= 0.5;
    if (rnd(st.rng) < per(p)) return startTheft(st, m);
  }
  switch (m.species) {
    case 'mimic': {
      const manner = hasResearch(st, 'mimic_manner') ? 0.2 : 1;
      if (room) {
        const g = st.guests.find(
          (g) => g.act === 'visit' && g.floor === m.floor && Math.abs(g.x - m.x) < ROOM_W * 0.9 && !st.troubles.some((t) => t.target === g.id),
        );
        if (g && rnd(st.rng) < per(0.35 * manner)) {
          const t = startTrouble(st, 'eat_guest', m, { target: g.id });
          logMsg(st, `${m.name}がお客様を食べようとしている！`, 'warn');
          void t;
          return;
        }
        const mate = st.monsters.find(
          (o) => o.id !== m.id && o.floor === m.floor && Math.abs(o.x - m.x) < 70 && o.act === 'work' && !busy(st, o),
        );
        if (mate && rnd(st.rng) < per(0.035 * manner)) {
          startTrouble(st, 'eat_ally', m, { target: mate.id });
          logMsg(st, `${m.name}が${mate.name}を食べようとしている！`, 'warn');
          return;
        }
      }
      break;
    }
    case 'imp': {
      let p = 0.04 + 0.06 * unsat;
      if (hasResearch(st, 'imp_detector')) p *= 0.6;
      if (rnd(st.rng) < per(p)) {
        const kind = pick(st.rng, ['food', 'graffiti', 'gold'] as const);
        const amount = kind === 'food' ? Math.max(3, Math.round(st.food * 0.08)) : kind === 'gold' ? rint(st.rng, 10, 30) : 40;
        startTrouble(st, 'prank', m, { amount, res: kind === 'food' ? 'food' : kind === 'gold' ? 'gold' : 'none' });
        logMsg(st, `${m.name}が何かいたずらを企んでいる…`, 'warn');
        return;
      }
      break;
    }
    case 'dragon': {
      if (m.sat < 45 && m.act === 'work' && rnd(st.rng) < per(0.2)) {
        startTrouble(st, 'sulk', m);
        m.act = 'trouble';
        logMsg(st, `${m.name}がすねて仕事を放り出した！`, 'warn');
        return;
      }
      const p = 0.02 + (m.fatigue > 60 ? 0.02 : 0);
      if (room && room.kind === 'facility' && room.build <= 0 && room.fire <= 0 && rnd(st.rng) < per(p)) {
        room.fire = TROUBLE_INFO.sneeze.dur;
        startTrouble(st, 'sneeze', m, { target: room.id });
        emit({ k: 'sfx', name: 'fire' });
        emit({ k: 'shake', amp: 4 });
        logMsg(st, `${m.name}がくしゃみをして${FACILITIES[room.facility!].name}が燃えた！`, 'bad');
        return;
      }
      break;
    }
    case 'zombie': {
      if (!m.armLost && rnd(st.rng) < per(0.025)) {
        m.armLost = true;
        startTrouble(st, 'arm', m);
        emit({ k: 'sfx', name: 'plop' });
        logMsg(st, `${m.name}の腕がポロッと取れた`, 'warn');
        return;
      }
      break;
    }
    case 'slime': {
      const p = 0.025 * (m.hunger < 40 ? 2 : 1);
      if (st.food >= 3 && rnd(st.rng) < per(p)) {
        startTrouble(st, 'nibble', m, { amount: Math.min(Math.round(st.food), rint(st.rng, 3, 6)), res: 'food' });
        logMsg(st, `${m.name}が食料をつまみ食いしようとしている`, 'warn');
        return;
      }
      break;
    }
    case 'gargoyle': {
      // 気を抜くと石像に戻る（仕事中・警備中）
      const p = 0.03 + 0.05 * unsat + (m.fatigue > 60 ? 0.02 : 0);
      if ((m.act === 'work' || m.act === 'guard' || m.act === 'idle') && rnd(st.rng) < per(p)) {
        startTrouble(st, 'stone', m);
        m.act = 'trouble';
        emit({ k: 'sfx', name: 'stone' });
        logMsg(st, `${m.name}が石像に戻って固まってしまった`, 'warn');
        return;
      }
      break;
    }
    case 'mandrake': {
      // 周りがにぎやかだと驚いて叫びそうになる
      const crowd = st.guests.filter((g) => g.floor === m.floor && Math.abs(g.x - m.x) < ROOM_W).length + st.monsters.filter((o) => o.id !== m.id && o.floor === m.floor && Math.abs(o.x - m.x) < ROOM_W).length;
      const p = (0.02 + 0.04 * unsat) * (1 + Math.min(4, crowd) * 0.2);
      if (room && rnd(st.rng) < per(p)) {
        startTrouble(st, 'scream', m, { target: room.id });
        logMsg(st, `${m.name}がプルプル震えている…叫ぶ寸前だ！`, 'warn');
        return;
      }
      break;
    }
    case 'ghost': {
      // 気まぐれに姿を消す（仕事中）
      const p = 0.035 + 0.05 * unsat;
      if (m.act === 'work' && rnd(st.rng) < per(p)) {
        startTrouble(st, 'vanish', m);
        m.act = 'trouble';
        emit({ k: 'sfx', name: 'ghost' });
        logMsg(st, `${m.name}の姿がうすくなっていく…どこかへ行ってしまいそう！`, 'warn');
        return;
      }
      break;
    }
    case 'vampire': {
      // お客様の血を吸おうとする
      if (room) {
        const g = st.guests.find(
          (g) => g.act === 'visit' && g.floor === m.floor && Math.abs(g.x - m.x) < ROOM_W * 0.9 && !st.troubles.some((t) => t.target === g.id),
        );
        if (g && rnd(st.rng) < per(0.05 + 0.1 * unsat)) {
          startTrouble(st, 'bite', m, { target: g.id });
          m.act = 'trouble';
          logMsg(st, `${m.name}がお客様の首すじをじっと見つめている…！`, 'warn');
          return;
        }
      }
      break;
    }
    case 'cerberus': {
      const p = 0.03 + 0.06 * unsat;
      if ((m.act === 'work' || m.act === 'guard' || m.act === 'idle') && rnd(st.rng) < per(p)) {
        startTrouble(st, 'heads', m, { target: room?.id ?? -1 });
        m.act = 'trouble';
        emit({ k: 'sfx', name: 'growl' });
        logMsg(st, `${m.name}の三つの頭がケンカを始めた！`, 'warn');
        return;
      }
      break;
    }
    case 'minotaur': {
      // 赤い物（食堂の唐辛子、カジノの赤いじゅうたん、お客さんの赤い服…）を見て暴れる
      const red = room && room.kind === 'facility' && (room.facility === 'kitchen' || room.facility === 'casino' || room.facility === 'treasury');
      const p = (0.02 + 0.05 * unsat) * (red ? 2 : 1);
      if (room && room.kind === 'facility' && (m.act === 'work' || m.act === 'idle' || m.act === 'wander') && rnd(st.rng) < per(p)) {
        startTrouble(st, 'rampage', m, { target: room.id, amount: rint(st.rng, 4, 8), res: 'mat' });
        m.act = 'trouble';
        emit({ k: 'sfx', name: 'moo' });
        logMsg(st, `${m.name}が赤い物を見て暴れ出した！`, 'warn');
        return;
      }
      break;
    }
    case 'skeleton': {
      const p = 0.035 + 0.04 * unsat;
      if (m.act === 'work' && rnd(st.rng) < per(p)) {
        startTrouble(st, 'crumble', m);
        m.act = 'trouble';
        emit({ k: 'sfx', name: 'bones' });
        logMsg(st, `${m.name}がつまずいて骨がバラバラになった！`, 'warn');
        return;
      }
      break;
    }
    case 'succubus': {
      // まわりで働く魔物が見とれてしまう
      const near = st.monsters.filter((o) => o.id !== m.id && o.floor === m.floor && Math.abs(o.x - m.x) < ROOM_W * 1.1 && o.act === 'work');
      if (near.length > 0 && rnd(st.rng) < per((0.03 + 0.05 * unsat) * Math.min(3, near.length))) {
        startTrouble(st, 'charm', m, { target: room?.id ?? -1 });
        emit({ k: 'sfx', name: 'charm' });
        logMsg(st, `${m.name}にみんなが見とれて、仕事が止まっている…`, 'warn');
        return;
      }
      break;
    }
    case 'nekomata': {
      const p = 0.03 + 0.04 * unsat;
      if (room && room.kind === 'facility' && room.build <= 0 && rnd(st.rng) < per(p)) {
        startTrouble(st, 'scratch', m, { target: room.id, amount: rint(st.rng, 3, 6), res: 'mat' });
        emit({ k: 'sfx', name: 'meow' });
        logMsg(st, `${m.name}が${FACILITIES[room.facility!].name}の柱で爪とぎを始めた！`, 'warn');
        return;
      }
      break;
    }
    default:
      break;
  }
  // ケンカ
  if (m.sat < 30 && room) {
    const foe = st.monsters.find((o) => o.id !== m.id && o.sat < 45 && o.floor === m.floor && Math.abs(o.x - m.x) < ROOM_W && !busy(st, o) && o.act !== 'walk');
    if (foe && rnd(st.rng) < per(0.05)) {
      startTrouble(st, 'fight', m, { target: foe.id });
      m.act = 'trouble';
      foe.act = 'trouble';
      logMsg(st, `${m.name}と${foe.name}がケンカを始めた！`, 'warn');
      return;
    }
  }
  // 居眠り
  if (m.traits.includes('lazy') && m.act === 'work' && rnd(st.rng) < per(0.12)) {
    startTrouble(st, 'nap', m);
    m.act = 'trouble';
    return;
  }
}

function startTheft(st: GameState, m: Monster): void {
  let res: 'gold' | 'mat' = 'gold';
  let amount = clamp(Math.round(st.gold * 0.07), 12, 80);
  if (st.gold < 20) {
    res = 'mat';
    amount = Math.min(Math.floor(st.mat), rint(st.rng, 3, 8));
    if (amount <= 0) return;
    addMat(st, -amount, 'ゴブリンの盗み');
  } else {
    addGold(st, -amount, '盗まれたお金');
  }
  startTrouble(st, 'theft', m, { amount, res });
  m.act = 'trouble';
  // こっそり玄関の方へ向かう
  m.tFloor = m.floor;
  m.tx = 30;
  logMsg(st, `${m.name}が${res === 'gold' ? `${amount}G` : `資材${amount}`}を袋に詰めてこっそり移動中…`, 'warn');
}

/** タイマー進行と、時間切れの処理 */
export function updateTroubles(st: GameState, dtSec: number): void {
  for (const t of [...st.troubles]) {
    const m = monsterById(st, t.monster);
    if (!m) {
      st.troubles.splice(st.troubles.indexOf(t), 1);
      continue;
    }
    // 盗みの最中は袋を抱えてゆっくり歩く
    if (t.kind === 'theft' && m.act === 'trouble' && m.warpT <= 0) {
      const dx = m.tx - m.x;
      if (Math.abs(dx) > 2) {
        m.facing = dx > 0 ? 1 : -1;
        m.x += Math.sign(dx) * Math.min(Math.abs(dx), 26 * dtSec);
      }
    }
    if (t.kind === 'sneeze') {
      const r = roomById(st, t.target);
      if (r) r.fire = Math.max(0, t.t);
    }
    // 見とれている魔物の頭にハート
    if (t.kind === 'charm') {
      for (const o of st.monsters) {
        if (o.id === m.id || o.floor !== m.floor || Math.abs(o.x - m.x) > ROOM_W * 1.1 || o.act !== 'work') continue;
        o.emote = 'heart';
        o.emoteT = 1;
      }
    }
    t.t -= dtSec;
    if (t.t <= 0) expire(st, t, m);
  }
}

function finish(st: GameState, t: Trouble, m: Monster | undefined): void {
  const i = st.troubles.indexOf(t);
  if (i >= 0) st.troubles.splice(i, 1);
  if (m && (m.act === 'trouble' || m.act === 'idle')) {
    m.act = 'idle';
    m.actT = 0;
  }
  if (t.target >= 0 && (t.kind === 'fight' || t.kind === 'eat_ally')) {
    const o = monsterById(st, t.target);
    if (o && o.act === 'trouble') {
      o.act = 'idle';
      o.actT = 0;
    }
  }
}

function expire(st: GameState, t: Trouble, m: Monster): void {
  st.stats.troublesMissed++;
  const y = floorY(m.floor) - 50;
  switch (t.kind) {
    case 'theft': {
      if (hasResearch(st, 'goblin_watch') && chance(st.rng, 0.5)) {
        refund(st, t, 1, m);
        logMsg(st, `監視網が${m.name}の盗みを見つけて取り返した！`, 'good');
      } else {
        logMsg(st, `${m.name}に${t.res === 'gold' ? `${t.amount}G` : `資材${t.amount}`}を持ち逃げされた…`, 'bad');
        m.sat = clamp(m.sat + 4, 0, 100);
      }
      break;
    }
    case 'eat_guest': {
      const g = st.guests.find((x) => x.id === t.target);
      if (g) {
        g.act = 'leave';
        g.happy = 0;
        g.paid = true;
        g.tFloor = 0;
        g.tx = -400;
      }
      addRep(st, -4);
      m.sat = clamp(m.sat + 5, 0, 100);
      emit({ k: 'sfx', name: 'chomp' });
      emit({ k: 'float', x: m.x, y, text: 'ペッ!', color: '#ffd1d1', big: true });
      logMsg(st, `${m.name}がお客様をかじった！ 評判が下がった…（ペッと吐き出した）`, 'bad');
      break;
    }
    case 'eat_ally': {
      const o = monsterById(st, t.target);
      if (o) {
        o.injured = Math.max(o.injured, 1);
        o.sat = clamp(o.sat - 8, 0, 100);
        logMsg(st, `${m.name}が${o.name}をかじった！ ${o.name}は負傷した`, 'bad');
      }
      m.sat = clamp(m.sat + 3, 0, 100);
      emit({ k: 'sfx', name: 'chomp' });
      break;
    }
    case 'prank': {
      if (hasResearch(st, 'imp_detector') && chance(st.rng, 0.6)) {
        logMsg(st, `ウソ発見器が反応！ ${m.name}のいたずらは未遂に終わった`, 'good');
        break;
      }
      if (t.res === 'food') {
        addFood(st, -t.amount, 'インプのいたずら');
        logMsg(st, `${m.name}が食料庫の中身を隠した！ 食料-${t.amount}`, 'bad');
      } else if (t.res === 'gold') {
        addGold(st, -t.amount, 'インプのいたずら');
        logMsg(st, `${m.name}が旅館の金庫で賭け事をした… ${t.amount}G 消えた`, 'bad');
      } else {
        const r = roomOfMonster(st, m);
        if (r) r.dirt = clamp(r.dirt + 60, 0, 100);
        logMsg(st, `${m.name}が壁に落書きをした！ 部屋が汚れて客が嫌がる`, 'bad');
      }
      m.sat = clamp(m.sat + 4, 0, 100);
      emit({ k: 'sfx', name: 'giggle' });
      break;
    }
    case 'sulk': {
      m.sat = clamp(m.sat - 6, 0, 100);
      logMsg(st, `${m.name}はすねたまま昼寝を始めた…`, 'bad');
      finish(st, t, m);
      m.act = 'rest';
      m.actT = 120;
      return;
    }
    case 'sneeze': {
      const r = roomById(st, t.target);
      if (r && r.kind === 'facility' && r.facility) {
        r.fire = 0;
        const c = FACILITIES[r.facility].cost[0][0];
        const fee = Math.round(c * 0.2);
        addGold(st, -fee, '火事の修理費');
        r.build = 60;
        r.buildTotal = 60;
        r.buildKind = 'upgrade';
        r.dirt = 80;
        logMsg(st, `${FACILITIES[r.facility].name}が焼け焦げた… 修理費${fee}G（1時間閉鎖）`, 'bad');
        for (const o of st.monsters) if (o.floor === r.floor && colAt(o.x) === r.col) o.sat = clamp(o.sat - 3, 0, 100);
      }
      break;
    }
    case 'arm':
      logMsg(st, `${m.name}の腕は取れたまま… 仕事の効率が落ちている（魔物画面で直せます）`, 'warn');
      break;
    case 'nibble':
      addFood(st, -t.amount, 'スライムのつまみ食い');
      m.sat = clamp(m.sat + 3, 0, 100);
      m.hunger = clamp(m.hunger + 30, 0, 100);
      logMsg(st, `${m.name}が食料を${t.amount}個つまみ食いした`, 'bad');
      break;
    case 'fight': {
      const o = monsterById(st, t.target);
      m.injured = Math.max(m.injured, 1);
      m.sat = clamp(m.sat - 5, 0, 100);
      if (o) {
        o.injured = Math.max(o.injured, 1);
        o.sat = clamp(o.sat - 5, 0, 100);
      }
      emit({ k: 'sfx', name: 'hit' });
      logMsg(st, `${m.name}${o ? `と${o.name}` : ''}がケンカで負傷した`, 'bad');
      break;
    }
    case 'nap':
      finish(st, t, m);
      m.act = 'rest';
      m.actT = 50;
      m.emote = 'zzz';
      m.emoteT = 6;
      return;
    case 'stone':
      // 夕方まで動かない…ことはないが、しばらく石のまま
      m.sat = clamp(m.sat - 2, 0, 100);
      logMsg(st, `${m.name}は石のまま。しばらく仕事にならない…`, 'bad');
      finish(st, t, m);
      m.act = 'rest';
      m.actT = 90;
      return;
    case 'scream': {
      emit({ k: 'sfx', name: 'scream' });
      emit({ k: 'shake', amp: 5 });
      emit({ k: 'float', x: m.x, y: y - 14, text: 'ギャーーー!!', color: '#d8ffb0', big: true });
      let knocked = 0;
      for (const o of st.monsters) {
        if (o.id === m.id || o.floor !== m.floor || Math.abs(o.x - m.x) > ROOM_W * 1.2 || busy(st, o)) continue;
        if (o.act === 'walk' || o.act === 'warp' || o.act === 'leave') continue;
        o.act = 'rest';
        o.actT = 40;
        o.sat = clamp(o.sat - 3, 0, 100);
        o.emote = 'ko';
        o.emoteT = 4;
        knocked++;
      }
      let fled = 0;
      for (const g of st.guests) {
        if (g.floor !== m.floor || Math.abs(g.x - m.x) > ROOM_W * 1.2 || g.act === 'leave') continue;
        g.act = 'leave';
        g.happy = 0;
        g.paid = true;
        g.tFloor = 0;
        g.tx = -400;
        fled++;
      }
      if (fled > 0) addRep(st, -Math.min(4, fled));
      logMsg(st, `${m.name}が叫んだ！ 魔物${knocked}体が気絶${fled > 0 ? `、お客様${fled}人が逃げ帰った` : ''}`, 'bad');
      break;
    }
    case 'vanish':
      m.sat = clamp(m.sat - 1, 0, 100);
      logMsg(st, `${m.name}が消えてしまった。しばらく戻ってこない…`, 'bad');
      finish(st, t, m);
      m.act = 'rest';
      m.actT = 100;
      m.emote = 'zzz';
      m.emoteT = 6;
      return;
    case 'bite': {
      const g = st.guests.find((x) => x.id === t.target);
      if (g) {
        g.act = 'leave';
        g.happy = 0;
        g.paid = true;
        g.tFloor = 0;
        g.tx = -400;
      }
      addRep(st, -3);
      m.sat = clamp(m.sat + 6, 0, 100);
      emit({ k: 'sfx', name: 'chomp' });
      emit({ k: 'float', x: m.x, y, text: 'カプッ', color: '#ff6b7a', big: true });
      logMsg(st, `${m.name}がお客様の血を吸った！ お客様は青い顔で帰っていった…`, 'bad');
      break;
    }
    case 'heads': {
      const r = roomById(st, t.target);
      if (r) r.dirt = clamp(r.dirt + 40, 0, 100);
      for (const o of st.monsters) {
        if (o.id !== m.id && o.floor === m.floor && Math.abs(o.x - m.x) < ROOM_W) o.sat = clamp(o.sat - 2, 0, 100);
      }
      logMsg(st, `${m.name}の頭どうしが大ゲンカ。部屋がめちゃくちゃになった…`, 'bad');
      finish(st, t, m);
      m.act = 'rest';
      m.actT = 60;
      return;
    }
    case 'rampage': {
      const r = roomById(st, t.target);
      if (r) r.dirt = clamp(r.dirt + 60, 0, 100);
      addMat(st, -Math.min(Math.floor(st.mat), t.amount), 'ミノタウロスが壊した物の修理');
      let fled = 0;
      for (const g of st.guests) {
        if (g.floor !== m.floor || Math.abs(g.x - m.x) > ROOM_W || g.act === 'leave') continue;
        g.act = 'leave';
        g.happy = 0;
        g.paid = true;
        g.tFloor = 0;
        g.tx = -400;
        fled++;
      }
      if (fled > 0) addRep(st, -Math.min(3, fled));
      emit({ k: 'shake', amp: 5 });
      logMsg(st, `${m.name}が大暴れ！ 修理に資材${t.amount}${fled > 0 ? `、お客様${fled}人が逃げ帰った` : ''}`, 'bad');
      finish(st, t, m);
      m.act = 'rest';
      m.actT = 40;
      return;
    }
    case 'crumble':
      logMsg(st, `${m.name}はバラバラのまま。自分で組み立て直すのに時間がかかる…`, 'bad');
      finish(st, t, m);
      m.act = 'rest';
      m.actT = 90;
      return;
    case 'charm': {
      let n = 0;
      for (const o of st.monsters) {
        if (o.id === m.id || o.floor !== m.floor || Math.abs(o.x - m.x) > ROOM_W * 1.1 || o.act !== 'work') continue;
        o.act = 'rest';
        o.actT = 35;
        o.emote = 'heart';
        o.emoteT = 4;
        n++;
      }
      logMsg(st, `${m.name}に見とれて、${n}体がしばらく仕事にならなかった…`, 'bad');
      break;
    }
    case 'scratch': {
      const r = roomById(st, t.target);
      if (r) r.dirt = clamp(r.dirt + 70, 0, 100);
      addMat(st, -Math.min(Math.floor(st.mat), t.amount), '爪とぎの修理');
      m.sat = clamp(m.sat + 4, 0, 100);
      logMsg(st, `${m.name}が柱をボロボロにした… 修理に資材${t.amount}`, 'bad');
      break;
    }
  }
  finish(st, t, m);
}

function refund(st: GameState, t: Trouble, mul: number, m: Monster): void {
  const amt = Math.round(t.amount * mul);
  if (t.res === 'gold') addGold(st, amt, '取り返したお金', m.x, floorY(m.floor) - 50);
  else if (t.res === 'mat') addMat(st, amt, '取り返した資材');
  else if (t.res === 'food') addFood(st, amt, '取り返した食料');
}

/** プレイヤーがタップして解決 */
export function tapTrouble(st: GameState, troubleId: number): boolean {
  const t = st.troubles.find((x) => x.id === troubleId);
  if (!t) return false;
  const m = monsterById(st, t.monster);
  if (!m) {
    finish(st, t, undefined);
    return false;
  }
  st.stats.troublesSolved++;
  const y = floorY(m.floor) - 56;
  emit({ k: 'sfx', name: 'solve' });
  switch (t.kind) {
    case 'theft': {
      const bonus = chance(st.rng, 0.5) ? 0.5 : 0;
      refund(st, t, 1 + bonus, m);
      m.sat = clamp(m.sat - 4, 0, 100);
      m.loyal = clamp(m.loyal + 2, 0, 100);
      emit({ k: 'float', x: m.x, y, text: bonus > 0 ? 'へそくりも没収!' : '取り押さえた!', color: '#ffe58a', big: true });
      logMsg(st, bonus > 0 ? `${m.name}を取り押さえた！ ついでに隠し財産も見つかった` : `${m.name}を取り押さえて取り返した`, 'good');
      break;
    }
    case 'eat_guest': {
      const g = st.guests.find((x) => x.id === t.target);
      if (g) emit({ k: 'hearts', x: g.x, y: floorY(g.floor) - 40 });
      addRep(st, 0.5);
      m.sat = clamp(m.sat - 2, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'ペッしなさい!', color: '#ffe58a', big: true });
      logMsg(st, `間一髪！ ${m.name}を止めた。お客様は「スリルがあった」と喜んでいる`, 'good');
      break;
    }
    case 'eat_ally':
      emit({ k: 'float', x: m.x, y, text: 'ダメ!', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}を止めた。仲間は無事だ`, 'good');
      break;
    case 'prank':
      m.sat = clamp(m.sat - 2, 0, 100);
      m.loyal = clamp(m.loyal + 1, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'バレた!', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}のいたずらを未然に防いだ`, 'good');
      break;
    case 'sulk':
      m.sat = clamp(m.sat + 8, 0, 100);
      emit({ k: 'hearts', x: m.x, y });
      logMsg(st, `${m.name}をなだめた。しぶしぶ仕事に戻るようだ`, 'good');
      break;
    case 'sneeze': {
      const r = roomById(st, t.target);
      if (r) r.fire = 0;
      emit({ k: 'puff', x: m.x, y, color: '#9fd8ff', n: 16 });
      emit({ k: 'sfx', name: 'splash' });
      logMsg(st, `火を消し止めた！`, 'good');
      break;
    }
    case 'arm':
      if (st.mat >= 2) {
        addMat(st, -2, '腕の修理');
        m.armLost = false;
        emit({ k: 'float', x: m.x, y, text: 'チクチク…', color: '#ffe58a' });
        logMsg(st, `${m.name}の腕を縫い付けた`, 'good');
      } else {
        logMsg(st, '資材が足りなくて腕を縫えない…', 'warn');
      }
      break;
    case 'nibble':
      emit({ k: 'float', x: m.x, y, text: 'めっ!', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}のつまみ食いを止めた`, 'good');
      break;
    case 'fight': {
      const o = monsterById(st, t.target);
      m.sat = clamp(m.sat - 2, 0, 100);
      if (o) o.sat = clamp(o.sat - 2, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'やめなさい!', color: '#ffe58a', big: true });
      logMsg(st, `ケンカを仲裁した`, 'good');
      break;
    }
    case 'nap':
      m.sat = clamp(m.sat - 2, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'はっ!', color: '#ffe58a', big: true });
      break;
    case 'stone':
      emit({ k: 'puff', x: m.x, y: y + 20, color: '#b9b4c4', n: 10 });
      emit({ k: 'float', x: m.x, y, text: 'ピキピキ…はっ!', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}をたたき起こした`, 'good');
      break;
    case 'scream':
      m.sat = clamp(m.sat + 3, 0, 100);
      emit({ k: 'hearts', x: m.x, y });
      emit({ k: 'float', x: m.x, y: y - 10, text: 'よしよし…', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}をなだめた。叫ばずにすんだ`, 'good');
      break;
    case 'vanish':
      m.loyal = clamp(m.loyal + 1, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'あ、見つかった…', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}を呼び戻した`, 'good');
      break;
    case 'bite': {
      const g = st.guests.find((x) => x.id === t.target);
      if (g) emit({ k: 'hearts', x: g.x, y: floorY(g.floor) - 40 });
      addRep(st, 0.4);
      m.sat = clamp(m.sat - 2, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'トマトジュースで我慢!', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}を止めた。トマトジュースで我慢してもらった`, 'good');
      break;
    }
    case 'heads':
      m.sat = clamp(m.sat + 4, 0, 100);
      emit({ k: 'hearts', x: m.x, y });
      emit({ k: 'float', x: m.x, y: y - 10, text: 'よしよしよし', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}の三つの頭を順番になでて、仲直りさせた`, 'good');
      break;
    case 'rampage':
      m.sat = clamp(m.sat + 2, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'どうどう…', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}をしずめた。赤い物は片付けておこう`, 'good');
      break;
    case 'crumble':
      emit({ k: 'puff', x: m.x, y: y + 20, color: '#eeeadf', n: 8 });
      emit({ k: 'float', x: m.x, y, text: 'カチャカチャ…完成!', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}の骨を組み立て直した`, 'good');
      break;
    case 'charm':
      emit({ k: 'float', x: m.x, y, text: 'はい、お仕事お仕事!', color: '#ffe58a', big: true });
      logMsg(st, `みんなを仕事に戻した`, 'good');
      break;
    case 'scratch':
      m.sat = clamp(m.sat - 1, 0, 100);
      emit({ k: 'float', x: m.x, y, text: 'こらっ!', color: '#ffe58a', big: true });
      logMsg(st, `${m.name}の爪とぎをやめさせた`, 'good');
      break;
  }
  finish(st, t, m);
  return true;
}

/** 部屋の中心から一番近いトラブル（タップ判定の補助） */
export function troubleNear(st: GameState, floor: number, x: number, radius: number): Trouble | undefined {
  let best: Trouble | undefined;
  let bd = radius;
  for (const t of st.troubles) {
    const m = monsterById(st, t.monster);
    if (!m) continue;
    let tx = m.x;
    let tf = m.floor;
    if (t.kind === 'sneeze') {
      const r = roomById(st, t.target);
      if (r) {
        tx = roomX0(r.col) + ROOM_W / 2;
        tf = r.floor;
      }
    }
    if (tf !== floor) continue;
    const d = Math.abs(tx - x);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

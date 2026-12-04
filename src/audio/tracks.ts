// BGM の楽譜。簡単な記法で書いて、16分音符ごとのイベント列に変換する。
// メロディ記法：音名（C5, F#4, Bb3）で発音、「-」で前の音を伸ばす、「.」で休符、「|」は小節線（無視）。
import { midi } from './notes';

export type TrackName = 'title' | 'morning' | 'day' | 'raid' | 'boss' | 'night' | 'victory' | 'defeat' | 'ending';

export interface Ev {
  note?: number;
  len: number;
  voice?: string;
  vel?: number;
  drum?: string;
}

export interface TrackDef {
  bpm: number;
  stepsPerBar: number;
  bars: number;
  swing?: number;
  vol?: number;
  once?: boolean;
  then?: TrackName;
  events: Ev[][];
}

interface Part {
  at: number; // ステップ
  ev: Ev;
}

/** メロディ・ベース：res = 1トークンあたりの16分音符数 */
function line(src: string, voice: string, res: number, vel = 1, transpose = 0): Part[] {
  const toks = src.split(/\s+/).filter((t) => t && t !== '|');
  const out: Part[] = [];
  let cur: Part | null = null;
  toks.forEach((tk, i) => {
    const at = i * res;
    if (tk === '-') {
      if (cur) cur.ev.len += res;
      return;
    }
    cur = null;
    if (tk === '.') return;
    cur = { at, ev: { note: midi(tk) + transpose, len: res, voice, vel } };
    out.push(cur);
  });
  return out;
}

const QUAL: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  M7: [0, 4, 7, 11],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus4: [0, 5, 7],
};

function chordNotes(name: string, octave: number): number[] {
  const m = /^([A-G][#b]?)(.*)$/.exec(name);
  if (!m) return [];
  const root = midi(`${m[1]}${octave}`);
  return (QUAL[m[2]] ?? QUAL['']).map((i) => root + i);
}

/**
 * コード伴奏。bars は小節ごとのコード（スペース区切りで1小節を分割）。
 * style: pad=のばす / stab=裏拍 / arp=分散和音 / waltz=2・3拍目 / block=頭で鳴らす
 */
function comp(bars: string[], voice: string, octave: number, style: 'pad' | 'stab' | 'arp' | 'waltz' | 'block', spb: number, vel = 1): Part[] {
  const out: Part[] = [];
  bars.forEach((bar, bi) => {
    const cs = bar.split(/\s+/).filter(Boolean);
    const seg = spb / cs.length;
    cs.forEach((c, ci) => {
      const notes = chordNotes(c, octave);
      const s0 = bi * spb + ci * seg;
      if (style === 'pad') for (const n of notes.slice(0, 3)) out.push({ at: s0, ev: { note: n, len: seg, voice, vel } });
      else if (style === 'block') for (const n of notes.slice(0, 3)) out.push({ at: s0, ev: { note: n, len: Math.min(seg, 4), voice, vel } });
      else if (style === 'stab') {
        for (let s = 2; s < seg; s += 4) for (const n of notes.slice(0, 3)) out.push({ at: s0 + s, ev: { note: n, len: 1, voice, vel } });
      } else if (style === 'waltz') {
        for (const s of [4, 8]) if (s < seg) for (const n of notes.slice(1, 3)) out.push({ at: s0 + s, ev: { note: n, len: 2, voice, vel } });
      } else {
        const seq = [notes[0], notes[1], notes[2], notes[1] + 12 - 12, notes[0] + 12, notes[2], notes[1], notes[2]];
        for (let s = 0, k = 0; s < seg; s += 2, k++) out.push({ at: s0 + s, ev: { note: seq[k % seq.length], len: 2, voice, vel } });
      }
    });
  });
  return out;
}

/** ドラム：1小節16文字（または stepsPerBar 文字）。fills で小節ごとに差し替え */
function drums(spb: number, bars: number, base: Record<string, string>, fills: Record<number, Record<string, string>> = {}, vel = 1): Part[] {
  const out: Part[] = [];
  for (let b = 0; b < bars; b++) {
    const pat = fills[b] ?? base;
    for (const [kind, s] of Object.entries(pat)) {
      for (let i = 0; i < spb && i < s.length; i++) {
        const ch = s[i];
        if (ch === '.' || ch === ' ') continue;
        const v = ch === 'X' ? 1.3 : ch === 'x' ? 1 : 0.55;
        out.push({ at: b * spb + i, ev: { drum: kind, len: 1, vel: v * vel } });
      }
    }
  }
  return out;
}

function build(o: { bpm: number; spb: number; bars: number; swing?: number; vol?: number; once?: boolean; then?: TrackName; parts: Part[][] }): TrackDef {
  const total = o.spb * o.bars;
  const events: Ev[][] = Array.from({ length: total }, () => []);
  for (const p of o.parts) for (const x of p) if (x.at < total) events[x.at].push(x.ev);
  return { bpm: o.bpm, stepsPerBar: o.spb, bars: o.bars, swing: o.swing, vol: o.vol, once: o.once, then: o.then, events };
}

// ---------------------------------------------------------------- 曲

const DAY_MEL =
  'G4 C5 E5 G5 E5 C5 D5 E5 | C5 - A4 - B4 C5 B4 A4 | F5 - E5 D5 C5 - A4 - | G4 B4 D5 F5 E5 D5 B4 G4 | ' +
  'G4 C5 E5 G5 A5 G5 E5 C5 | E5 - D5 C5 A4 - C5 E5 | F5 E5 D5 A4 B4 D5 G5 F5 | E5 - C5 - C6 . . .';
const DAY_CH = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm G', 'C'];
const DAY_BASS = 'C2 G2 C3 G2 | A1 E2 A2 E2 | F1 C2 F2 C2 | G1 D2 G2 D2 | C2 G2 C3 G2 | A1 E2 A2 E2 | D2 A2 G1 D2 | C2 G2 C2 .';

const TITLE_MEL =
  'E5 - A5 - C6 - | B5 - G#5 - E5 - | A5 - C6 - E6 - | D6 - - - F5 - | E5 - A5 - C6 B5 | A5 - F5 - C5 - | B4 - D5 - G#5 B5 | A5 - - - - - | ' +
  'C6 - A5 - F5 - | D6 - B5 - G5 - | E6 - D6 - C6 - | B5 - A5 - E5 - | F5 - A5 - D6 - | B5 - G#5 - E5 D5 | C5 - E5 - A5 - | A5 - - - . .';
const TITLE_CH = ['Am', 'E', 'Am', 'Dm', 'Am', 'F', 'E', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'E', 'Am', 'Am'];
const TITLE_BASS = 'A2 - - - - - | E2 - - - - - | A2 - - - - - | D2 - - - - - | A2 - - - - - | F2 - - - - - | E2 - - - - - | A2 - - - - - | F2 - - - - - | G2 - - - - - | C3 - - - - - | A2 - - - - - | D2 - - - - - | E2 - - - - - | A2 - - - - - | A2 - - - - -';

export const TRACKS: Record<TrackName, TrackDef> = {
  title: build({
    bpm: 112,
    spb: 12,
    bars: 16,
    vol: 0.9,
    parts: [
      line(TITLE_MEL, 'bell', 2, 0.9),
      line(TITLE_BASS.replace(/ - - - - -/g, ' . . . . .'), 'pluck', 2, 1),
      comp(TITLE_CH, 'pluck', 4, 'waltz', 12, 0.45),
      drums(12, 16, { j: 'x...........' }, {}, 0.6),
    ],
  }),
  morning: build({
    bpm: 96,
    spb: 16,
    bars: 8,
    swing: 0.08,
    vol: 0.85,
    parts: [
      line('C5 - F5 - A5 - G5 F5 | E5 - G5 - - - . . | D5 - F5 - A5 - C6 - | Bb5 - A5 - G5 - - - | A5 - C6 - A5 - F5 - | G5 - E5 - C5 - . . | D5 - F5 - E5 - G5 - | F5 - - - . . . .', 'soft', 2, 0.9),
      line('C5 - F5 - A5 - G5 F5 | E5 - G5 - - - . . | D5 - F5 - A5 - C6 - | Bb5 - A5 - G5 - - - | A5 - C6 - A5 - F5 - | G5 - E5 - C5 - . . | D5 - F5 - E5 - G5 - | F5 - - - . . . .', 'bell', 2, 0.35, 12),
      comp(['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb C', 'F'], 'pad', 4, 'pad', 16, 0.9),
      line('F2 - - - C3 - - - | C2 - - - G2 - - - | D2 - - - A2 - - - | Bb1 - - - F2 - - - | F2 - - - C3 - - - | C2 - - - G2 - - - | Bb1 - - - C2 - - - | F2 - - - . . . .', 'pluck', 2, 1),
      drums(16, 8, { w: '....x.......x...', h: '..o...o...o...o.' }, {}, 0.8),
    ],
  }),
  day: build({
    bpm: 132,
    spb: 16,
    bars: 8,
    swing: 0.1,
    parts: [
      line(DAY_MEL, 'lead', 2, 1),
      line(DAY_BASS, 'bass', 4, 1),
      comp(DAY_CH, 'stab', 4, 'stab', 16, 1),
      drums(16, 8, { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.' }, { 7: { k: 'x.......x.......', s: '....x.....x.xxxx', h: '..x...x.........' } }),
    ],
  }),
  raid: build({
    bpm: 152,
    spb: 16,
    bars: 8,
    vol: 0.95,
    parts: [
      line('A4 - - C5 E5 - D5 C5 | B4 - G4 - A4 - - - | F4 A4 C5 F5 E5 - C5 - | D5 - B4 G4 D5 - G5 - | A5 - - G5 E5 - C5 - | D5 E5 C5 B4 A4 - - - | C5 F5 A5 - G5 F5 E5 D5 | E5 - - - G#4 - B4 -', 'brass', 2, 1),
      line('A1 A2 A1 A2 A1 A2 G1 G2 | A1 A2 A1 A2 A1 A2 C2 C3 | F1 F2 F1 F2 F1 F2 F1 F2 | G1 G2 G1 G2 G1 G2 G1 G2 | A1 A2 A1 A2 A1 A2 G1 G2 | A1 A2 A1 A2 A1 A2 C2 C3 | F1 F2 F1 F2 F1 F2 F1 F2 | E1 E2 E1 E2 G#1 G#2 B1 B2', 'bass', 2, 1),
      comp(['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E'], 'pad', 3, 'pad', 16, 1),
      drums(16, 8, { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.o.x.o.x.o.x.o.' }, { 7: { k: 'x...x...x...x...', t: 'x.x.x.x.........', T: '........x.x.x.x.', h: 'x.o.x.o.x.o.x.o.' } }),
    ],
  }),
  boss: build({
    bpm: 164,
    spb: 16,
    bars: 8,
    vol: 0.95,
    parts: [
      line('D5 - F5 - A5 - G#5 A5 | Bb5 - A5 - F5 - D5 - | G5 - Bb5 - D6 - C6 Bb5 | A5 - - - C#5 - E5 - | D6 - C6 A5 Bb5 A5 F5 D5 | F5 - D5 Bb4 F5 - Bb5 - | A5 G5 F5 E5 D5 E5 F5 G5 | A5 - C#6 - E6 - - -', 'brass', 2, 1),
      line('D5 - F5 - A5 - G#5 A5 | Bb5 - A5 - F5 - D5 - | G5 - Bb5 - D6 - C6 Bb5 | A5 - - - C#5 - E5 - | D6 - C6 A5 Bb5 A5 F5 D5 | F5 - D5 Bb4 F5 - Bb5 - | A5 G5 F5 E5 D5 E5 F5 G5 | A5 - C#6 - E6 - - -', 'organ', 2, 0.7, -12),
      line('D2 D2 D3 D2 D2 D2 D3 D2 | Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 | G1 G1 G2 G1 G1 G1 G2 G1 | A1 A1 A2 A1 A1 A1 A2 C#2 | D2 D2 D3 D2 D2 D2 D3 D2 | Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 | G1 G1 G2 G1 G1 G1 G2 G1 | A1 A1 A2 A1 C#2 C#2 E2 E2', 'bass', 2, 1.1),
      drums(16, 8, { k: 'x.x...x.x.x...x.', s: '....x.......x...', h: 'xoxoxoxoxoxoxoxo' }, { 7: { k: 'x.x.x.x.x.x.x.x.', s: '....x...x.x.xxxx', c: 'x...............' } }),
    ],
  }),
  night: build({
    bpm: 76,
    spb: 16,
    bars: 8,
    vol: 0.8,
    parts: [
      line('A5 - C6 - A5 - F5 - | D5 - F5 - A5 - - - | Bb5 - A5 - G5 - F5 - | E5 - G5 - C5 - - - | A5 - C6 - F6 - E6 - | D6 - A5 - F5 - - - | G5 - Bb5 - E5 - G5 - | F5 - - - - - . .', 'bell', 2, 0.8),
      comp(['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm C', 'F'], 'pad', 3, 'pad', 16, 1),
      line('F2 - - - - - - - | D2 - - - - - - - | Bb1 - - - - - - - | C2 - - - - - - - | F2 - - - - - - - | D2 - - - - - - - | G1 - - - C2 - - - | F2 - - - - - - -', 'soft', 2, 0.5),
    ],
  }),
  victory: build({
    bpm: 132,
    spb: 16,
    bars: 3,
    once: true,
    vol: 1,
    parts: [
      line('G4 . C5 . E5 . G5 - - - E5 . G5 - - - | A5 - - - F5 . A5 . C6 - - - - - - - | C6 - - - - - - - - - - - . . . .', 'brass', 1, 1.1),
      line('G4 . C5 . E5 . G5 - - - E5 . G5 - - - | A5 - - - F5 . A5 . C6 - - - - - - - | C6 - - - - - - - - - - - . . . .', 'lead', 1, 0.6, -12),
      comp(['C', 'F', 'C'], 'pad', 4, 'pad', 16, 1.3),
      line('C2 . . . C2 . . . C2 . . . C2 . . . | F1 . . . F1 . . . F1 . . . F1 . . . | C2 - - - - - - - - - - - . . . .', 'bass', 1, 1),
      drums(16, 3, { k: 'x...x...x...x...', s: '........x...x.x.' }, { 2: { k: 'x...............', c: 'x...............', s: 'xoxoxoxoxoxo....' } }),
    ],
  }),
  defeat: build({
    bpm: 70,
    spb: 16,
    bars: 3,
    once: true,
    vol: 1,
    parts: [
      line('E5 - D5 - C5 - B4 - | A4 - - - G#4 - - - | A4 - - - - - - .', 'soft', 2, 1),
      comp(['Am', 'E', 'Am'], 'pad', 3, 'pad', 16, 1.2),
      line('A1 - - - - - - - | E1 - - - - - - - | A1 - - - - - - .', 'bass', 2, 0.8),
    ],
  }),
  ending: build({
    bpm: 108,
    spb: 16,
    bars: 8,
    swing: 0.06,
    vol: 0.95,
    parts: [
      line(DAY_MEL, 'brass', 2, 1),
      line(DAY_MEL, 'bell', 2, 0.4, 12),
      comp(DAY_CH, 'pad', 4, 'pad', 16, 1.2),
      line(DAY_BASS, 'bass', 4, 1),
      drums(16, 8, { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }, { 7: { k: 'x.......x.......', s: '....x...x.x.xxxx', c: 'x...............' } }),
    ],
  }),
};

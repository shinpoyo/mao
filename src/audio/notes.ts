// 音名と周波数の変換
const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C#5" → MIDI番号 */
export function midi(n: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) return 60;
  let v = NOTE[m[1]] + (Number(m[3]) + 1) * 12;
  if (m[2] === '#') v++;
  if (m[2] === 'b') v--;
  return v;
}

export const hz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// 決定論的な乱数（mulberry32）。状態はセーブデータに含められるよう数値1個で保持する。

export interface Rng {
  s: number;
}

export function makeRng(seed: number): Rng {
  return { s: seed >>> 0 || 0x9e3779b9 };
}

export function rnd(r: Rng): number {
  let t = (r.s = (r.s + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** [a, b] の整数 */
export function rint(r: Rng, a: number, b: number): number {
  return a + Math.floor(rnd(r) * (b - a + 1));
}

export function rrange(r: Rng, a: number, b: number): number {
  return a + rnd(r) * (b - a);
}

export function chance(r: Rng, p: number): boolean {
  return rnd(r) < p;
}

export function pick<T>(r: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rnd(r) * arr.length)];
}

export function weighted<T>(r: Rng, items: readonly (readonly [T, number])[]): T {
  let total = 0;
  for (const [, w] of items) total += Math.max(0, w);
  if (total <= 0) return items[0][0];
  let x = rnd(r) * total;
  for (const [v, w] of items) {
    x -= Math.max(0, w);
    if (x <= 0) return v;
  }
  return items[items.length - 1][0];
}

export function shuffle<T>(r: Rng, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(r) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

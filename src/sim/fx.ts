// シミュレーションから描画・音・UIへ流す一方向の通知（セーブ対象外）。

export type Tone = 'good' | 'bad' | 'info' | 'warn';

export type Fx =
  | { k: 'coin'; x: number; y: number; n: number }
  | { k: 'float'; x: number; y: number; text: string; color: string; big?: boolean }
  | { k: 'sfx'; name: string; vol?: number }
  | { k: 'puff'; x: number; y: number; color: string; n?: number }
  | { k: 'hit'; x: number; y: number; crit?: boolean; color?: string }
  | { k: 'shake'; amp: number }
  | { k: 'toast'; text: string; tone: Tone }
  | { k: 'trap'; room: number; trap: string }
  | { k: 'spell'; skill: string; x: number; y: number }
  | { k: 'levelup'; x: number; y: number }
  | { k: 'built'; room: number }
  | { k: 'warp'; x: number; y: number }
  | { k: 'hearts'; x: number; y: number }
  | { k: 'flash'; color: string; a: number }
  | { k: 'slowmo'; t: number }
  | { k: 'banner'; text: string; sub?: string; tone: 'raid' | 'boss' | 'win' | 'info' }
  | { k: 'research'; key: string }
  | { k: 'split'; x: number; y: number };

const queue: Fx[] = [];
let enabled = true;

export function setFxEnabled(v: boolean): void {
  enabled = v;
  if (!v) queue.length = 0;
}

export function emit(fx: Fx): void {
  if (!enabled) return;
  queue.push(fx);
  if (queue.length > 600) queue.splice(0, queue.length - 600);
}

export function drainFx(): Fx[] {
  if (queue.length === 0) return [];
  return queue.splice(0, queue.length);
}

export function sfx(name: string, vol?: number): void {
  emit({ k: 'sfx', name, vol });
}

export function toast(text: string, tone: Tone = 'info'): void {
  emit({ k: 'toast', text, tone });
}

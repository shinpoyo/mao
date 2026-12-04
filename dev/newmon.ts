// 開発用：新しい魔物3種のポーズ一覧
import { drawMonster } from '../src/render/chars/monsters';
import type { Anim, Mood } from '../src/render/chars/common';

const c = document.getElementById('c') as HTMLCanvasElement;
const W = 1320, H = 760;
c.width = W; c.height = H;
const ctx = c.getContext('2d')!;
const T = Number(new URLSearchParams(location.search).get('t') ?? 0.7);
ctx.fillStyle = '#e9dcc0'; ctx.fillRect(0, 0, W, H);
const species = ['gargoyle', 'mandrake', 'nekomata'] as const;
const cells: [Anim, Mood | undefined, string][] = [
  ['idle', 'normal', 'idle'], ['walk', 'normal', 'walk'], ['work', 'normal', 'work'], ['eat', 'happy', 'eat'],
  ['fight', 'angry', 'fight'], ['sleep', 'sleep', 'sleep'], ['ko', 'dizzy', 'ko'], ['statue', 'normal', 'statue'],
  ['idle', 'shock', 'shock'], ['idle', 'sad', 'sad'],
];
ctx.font = '12px sans-serif';
species.forEach((sp, i) => {
  cells.forEach(([a, mood, label], j) => {
    const x = 70 + j * 125, y = 200 + i * 230;
    ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(x - 58, y - 170, 116, 186);
    ctx.fillStyle = '#333'; ctx.fillText(label, x - 52, y - 156);
    drawMonster(ctx, x, y, 2.6, { species: sp, variant: i * 3 + j, rare: j === 9 && i !== 1 ? false : j === 3, smell: 0 }, { anim: a, t: T + j * 0.13, facing: 1, tool: 'hoe', swing: 0.1, mood, seed: j });
  });
});
(window as any).__done = true;

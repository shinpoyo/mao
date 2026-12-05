// 開発用：新しい勇者2種（第2弾）のポーズ一覧
import { drawHero } from '../src/render/chars/people';
import type { Anim, Mood } from '../src/render/chars/common';
const c = document.getElementById('c') as HTMLCanvasElement;
c.width = 1100; c.height = 520;
const ctx = c.getContext('2d')!;
ctx.fillStyle = '#e9dcc0'; ctx.fillRect(0, 0, 1100, 520);
const cells: [Anim, Mood][] = [['idle', 'normal'], ['walk', 'normal'], ['fight', 'determined'], ['idle', 'shock'], ['run', 'shock'], ['down', 'normal'], ['idle', 'smug']];
(['archer', 'ninja'] as const).forEach((cls, i) => {
  cells.forEach(([a, m], j) => {
    drawHero(ctx, 80 + j * 150, 220 + i * 250, 2.6, { cls, variant: j, boss: false }, { anim: a, mood: m, t: 0.7 + j * 0.2, facing: 1, swing: 0.3 });
  });
});
(window as any).__done = true;

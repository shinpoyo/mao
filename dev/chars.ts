import { drawMonster } from '../src/render/chars/monsters';
import { drawHero, drawGuest, drawLord, drawNpc } from '../src/render/chars/people';
import { drawEmote } from '../src/render/chars/emotes';
import type { Anim } from '../src/render/chars/common';

const c = document.getElementById('c') as HTMLCanvasElement;
const W = 1400, H = 1000;
c.width = W; c.height = H;
const ctx = c.getContext('2d')!;
const params = new URLSearchParams(location.search);
const T = Number(params.get('t') ?? 0.7);
ctx.fillStyle = '#e9dcc0'; ctx.fillRect(0,0,W,H);
const S = 2.2;
const species = ['slime','goblin','zombie','imp','mimic','dragon'] as const;
const anims: Anim[] = ['idle','walk','work','eat','fight','sleep','ko','carry'];
ctx.font = '12px sans-serif'; ctx.fillStyle='#333';
anims.forEach((a, j) => ctx.fillText(a, 10, 100 + j * 0));
species.forEach((sp, i) => {
  anims.forEach((a, j) => {
    const x = 70 + j * 120, y = 110 + i * 110;
    ctx.fillStyle='rgba(0,0,0,0.08)'; ctx.fillRect(x-55, y-100, 110, 106);
    drawMonster(ctx, x, y, S, { species: sp, variant: i * 3 + j, rare: j === 7, armLost: sp==='zombie' && j===2, smell: 70 }, { anim: a, t: T + j * 0.13, facing: 1, tool: 'hoe', swing: 0.1 });
  });
});
const heroes = ['novice','warrior','thief','mage','cleric','knight','hero','legend','bard','princess','archer','ninja'] as const;
heroes.forEach((h, j) => {
  const x = 1010 + (j % 4) * 95, y = 120 + Math.floor(j / 4) * 120;
  drawHero(ctx, x, y, 2.0, { cls: h, variant: j * 5, boss: false }, { anim: j % 2 ? 'walk' : 'fight', t: T, facing: -1, swing: 0.1 });
});
const guests = ['ghost','skeleton','witch','ogre','bat'] as const;
guests.forEach((g, j) => {
  drawGuest(ctx, 1000 + j * 80, 400, 1.9, g, j, { anim: 'idle', t: T, facing: 1 });
});
drawLord(ctx, 1060, 640, 2.0, { state: 'sit', awakened: false }, { anim: 'idle', t: T, facing: 1 });
drawLord(ctx, 1230, 640, 2.0, { state: 'fight', awakened: true }, { anim: 'idle', t: T, facing: -1 });
(['honegawa','merchant','previous','banker'] as const).forEach((n, j) => drawNpc(ctx, 1000 + j * 95, 820, 2.0, n, { anim: 'idle', t: T, facing: 1 }));
['heart','note','eat','hungry','angry','shock','sad','sweat','zzz','ko','stink'].forEach((e, j) => drawEmote(ctx, e, 60 + j * 70, 900, 2, T, 1));
drawHero(ctx, 900, 980, 2.0, { cls: 'warrior', variant: 3, boss: false, prisoner: true }, { anim: 'sit', t: T, facing: 1 });
(window as any).__done = true;

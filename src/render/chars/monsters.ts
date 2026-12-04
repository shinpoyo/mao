// 魔物6種の描画（スライム・ゴブリン・ゾンビ・インプ・ミミック・ドラゴン）。
import type { SpeciesKey } from '../../sim/types';
import { INK, circ, ell, shade } from '../colors';
import { Painter, arm, blush, eyes, leg, mouth, tool, walkPhase, type Pose } from './common';

export interface MonLook {
  species: SpeciesKey;
  variant: number;
  rare: boolean;
  armLost?: boolean;
  smell?: number;
}

export const SPECIES_SCALE: Record<SpeciesKey, number> = {
  slime: 0.9,
  goblin: 0.95,
  zombie: 1.0,
  imp: 0.9,
  mimic: 0.95,
  dragon: 1.45,
};

/** 頭のてっぺんの高さ（ローカル単位、吹き出し位置用） */
export const SPECIES_TOP: Record<SpeciesKey, number> = {
  slime: 30,
  goblin: 44,
  zombie: 44,
  imp: 46,
  mimic: 34,
  dragon: 52,
};

const SLIME_COLORS = ['#5ec8f0', '#5ec8f0', '#5ec8f0', '#56d0c0', '#7ad98a', '#f59ac8', '#b8a2f7', '#5ec8f0', '#7cb8ff', '#ffb070'];
const GOB_SKIN = ['#7cbd4a', '#8cc85a', '#6aae46', '#93c25a'];
const GOB_TUNIC = ['#a0663a', '#7a8a3a', '#8a4a5a', '#5a6a8a', '#946a3a'];
const ZOM_SKIN = ['#a9c48f', '#9bb8a0', '#b3b88a', '#a2bfa8'];
const ZOM_SHIRT = ['#6f86a3', '#8a6f6f', '#6f8a73', '#857a9a'];
const IMP_SKIN = ['#d94a5a', '#9a5ad9', '#e0703a', '#d9508a'];
const DRAGON_SKIN = ['#e0533d', '#e0533d', '#4fae5a', '#4a86d6', '#8a5ad0', '#4f4a5e', '#e07a2d'];

export function slimeColor(variant: number, rare: boolean): string {
  return rare ? '#ffd447' : SLIME_COLORS[variant % SLIME_COLORS.length];
}

export function monsterColor(look: MonLook): string {
  const v = look.variant;
  switch (look.species) {
    case 'slime':
      return slimeColor(v, look.rare);
    case 'goblin':
      return GOB_SKIN[v % GOB_SKIN.length];
    case 'zombie':
      return ZOM_SKIN[v % ZOM_SKIN.length];
    case 'imp':
      return IMP_SKIN[v % IMP_SKIN.length];
    case 'mimic':
      return '#a5652e';
    case 'dragon':
      return look.rare ? '#f2c43a' : DRAGON_SKIN[v % DRAGON_SKIN.length];
  }
}

export function drawMonster(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, look: MonLook, pose: Pose): void {
  ctx.save();
  ctx.translate(x, y);
  const s = SPECIES_SCALE[look.species] * scale;
  ctx.scale(s * pose.facing, s);
  const p = new Painter(ctx, { ...pose, seed: pose.seed ?? look.variant });
  const lying = pose.anim === 'ko' || pose.anim === 'sleep';
  if (lying && look.species !== 'slime' && look.species !== 'mimic') {
    ctx.translate(-4, -2);
    ctx.rotate(-Math.PI / 2 * 0.92);
    ctx.translate(0, 8);
  }
  switch (look.species) {
    case 'slime':
      slime(p, look);
      break;
    case 'goblin':
      goblin(p, look);
      break;
    case 'zombie':
      zombie(p, look);
      break;
    case 'imp':
      imp(p, look);
      break;
    case 'mimic':
      mimic(p, look);
      break;
    case 'dragon':
      dragon(p, look);
      break;
  }
  if (look.rare && look.species !== 'slime' && !lying) crown(p, look.species);
  ctx.restore();
}

function moving(p: Painter): boolean {
  const a = p.pose.anim;
  return a === 'walk' || a === 'run' || a === 'carry' || a === 'panic';
}

function lungeX(p: Painter): number {
  if (p.pose.anim !== 'fight') return 0;
  const sw = p.pose.swing ?? (p.t * 1.3) % 1;
  if (sw < 0.18) return (sw / 0.18) * 7;
  if (sw < 0.5) return 7 * (1 - (sw - 0.18) / 0.32);
  return 0;
}

function crown(p: Painter, sp: SpeciesKey): void {
  const ctx = p.ctx;
  const top = -SPECIES_TOP[sp] + (sp === 'dragon' ? 4 : 3);
  const x = sp === 'dragon' ? 4 : sp === 'mimic' ? 0 : 1;
  ctx.beginPath();
  ctx.moveTo(x - 6, top);
  ctx.lineTo(x - 6, top - 6);
  ctx.lineTo(x - 3, top - 3);
  ctx.lineTo(x, top - 8);
  ctx.lineTo(x + 3, top - 3);
  ctx.lineTo(x + 6, top - 6);
  ctx.lineTo(x + 6, top);
  ctx.closePath();
  p.fill('#ffd447', 1.2);
  circ(ctx, x, top - 2.5, 1.2);
  ctx.fillStyle = '#e0435a';
  ctx.fill();
}

// ---------------------------------------------------------------- スライム
function slime(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const col = slimeColor(look.variant, look.rare);
  let hop = 0;
  let sq = Math.sin(t * 2.6 + look.variant) * 0.035; // 待機のぷるぷる
  if (moving(p) || a === 'cheer') {
    const ph = (t * (a === 'run' || a === 'panic' ? 4.2 : 3.0) + (look.variant % 7) * 0.13) % 1;
    hop = Math.sin(ph * Math.PI) * (a === 'cheer' ? 14 : 6);
    sq = ph < 0.14 ? 0.18 * (1 - ph / 0.14) : -0.07 * Math.sin(((ph - 0.14) / 0.86) * Math.PI);
  } else if (a === 'work') {
    const ph = (t * 3.6) % 1;
    hop = Math.sin(ph * Math.PI) * 2.5;
    sq = ph < 0.2 ? 0.12 * (1 - ph / 0.2) : -0.04;
  } else if (a === 'sleep' || a === 'ko' || a === 'rest') {
    sq = a === 'ko' ? 0.45 : 0.25 + Math.sin(t * 1.6) * 0.03;
  } else if (a === 'eat') {
    sq = Math.abs(Math.sin(t * 9)) * 0.08;
  } else if (a === 'fight') {
    const lx = lungeX(p);
    sq = -lx * 0.02;
  } else if (a === 'bathe') {
    sq = 0.08 + Math.sin(t * 2) * 0.03;
  }
  const w = 15 * (1 + sq);
  const h = 26 * (1 - sq);
  const lx = lungeX(p);
  ctx.save();
  ctx.translate(lx, -hop);
  // 体
  const tip = Math.sin(t * 3 + look.variant) * 1.8;
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.bezierCurveTo(-w * 1.06, -h * 0.55, -w * 0.5, -h * 0.94, tip, -h);
  ctx.bezierCurveTo(w * 0.5, -h * 0.94, w * 1.06, -h * 0.55, w, 0);
  ctx.quadraticCurveTo(0, h * 0.09, -w, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-w * 0.5, -h, w * 0.4, 0);
  g.addColorStop(0, p.c(shade(col, 0.45)));
  g.addColorStop(0.55, p.c(col));
  g.addColorStop(1, p.c(shade(col, -0.22)));
  ctx.globalAlpha *= 0.94;
  ctx.fillStyle = g;
  ctx.fill();
  ctx.globalAlpha /= 0.94;
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // 中の泡
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  circ(ctx, -w * 0.35, -h * 0.25, 1.6);
  ctx.fill();
  circ(ctx, w * 0.45, -h * 0.18, 1.1);
  ctx.fill();
  // ハイライト
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ell(ctx, -w * 0.45, -h * 0.62, 2.4, 4.4, 0.5);
  ctx.fill();
  // 顔
  const ey = -h * 0.42;
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' || a === 'rest' ? 'sleep' : p.mood;
  const saved = p.mood;
  p.mood = mood;
  eyes(p, -3.5, 5, ey, 2.5);
  blush(p, -7.5, 9, ey + 4.2, 2.2);
  if (a === 'eat') mouth(p, 1, ey + 5.5, 5, 'chew');
  else if (a === 'fight') mouth(p, 1, ey + 5, 6, lungeX(p) > 3 ? 'open' : 'flat');
  else mouth(p, 1, ey + 5.2, 5);
  p.mood = saved;
  // 仕事中は小さな触手で道具を持つ
  if (a === 'work' && p.pose.tool && p.pose.tool !== 'none') {
    const sw = Math.sin(t * 7) * 0.6;
    ctx.beginPath();
    ctx.ellipse(w * 0.9, -h * 0.32, 4.2, 2.6, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = p.c(col);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    tool(p, p.pose.tool, w + 2, -h * 0.35, 0.5 + sw, 0.85);
  }
  // 入浴中は頭にタオル
  if (a === 'bathe') {
    ctx.beginPath();
    ctx.roundRect(-5 + tip * 0.5, -h - 3, 11, 5, 2);
    p.fill('#ffffff', 1.2);
  }
  if (look.rare) {
    ctx.save();
    ctx.translate(tip, -h + 1);
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2.5, -2.5);
    ctx.lineTo(0, -7);
    ctx.lineTo(2.5, -2.5);
    ctx.lineTo(5, -5);
    ctx.lineTo(5, 0);
    ctx.closePath();
    p.fill('#ffd447', 1.1);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- ゴブリン
function goblin(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const skin = GOB_SKIN[look.variant % GOB_SKIN.length];
  const tunic = GOB_TUNIC[(look.variant >> 2) % GOB_TUNIC.length];
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 14 : a === 'carry' ? 6 : 10);
  const legA = mv ? Math.sin(wp) * 0.6 : 0;
  let bob = mv ? -Math.abs(Math.sin(wp)) * 1.6 : Math.sin(t * 2.2) * 0.4;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  if (sit) bob = 4;
  const lean = a === 'carry' ? 0.22 : a === 'fight' ? 0.08 : 0;
  ctx.save();
  ctx.translate(lungeX(p), 0);
  // 盗んだ袋（背中）
  if (a === 'carry') {
    ctx.save();
    ctx.translate(-10, -20 + bob);
    ctx.rotate(-0.2);
    ell(ctx, 0, 0, 9, 10);
    p.fill('#b08850', 1.5);
    ctx.beginPath();
    ctx.moveTo(-3, -9);
    ctx.lineTo(3, -9);
    ctx.lineTo(4, -12);
    ctx.lineTo(-4, -12);
    ctx.closePath();
    p.fill('#9a7440', 1.2);
    circ(ctx, 0, 1, 3.4);
    p.fill('#ffd447', 1.1);
    ctx.restore();
  }
  // 脚
  if (sit) {
    leg(p, -3, -6, 7, 4.4, -1.35, '#6b4a2f', '#3a2a20');
    leg(p, 3, -6, 7, 4.4, -1.25, '#6b4a2f', '#3a2a20');
  } else {
    leg(p, -3, -9, 8.5, 4.4, legA, '#5f4128', '#3a2a20');
    leg(p, 3, -9, 8.5, 4.4, -legA, '#6b4a2f', '#3a2a20');
  }
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(lean);
  // 奥の腕
  arm(p, -4, -19, 8, 3.6, mv ? -legA * 0.8 : 0.25, shade(skin, -0.15), shade(skin, -0.15));
  // 胴体
  ctx.beginPath();
  ctx.roundRect(-7, -21, 14, 13, 5);
  p.fill(tunic, 1.6);
  ctx.beginPath();
  ctx.moveTo(-6.8, -11);
  ctx.lineTo(6.8, -11);
  ctx.strokeStyle = '#3a2618';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(1, -12.5, 3, 3);
  p.fill('#e8c040', 0.8);
  // 耳（奥）と頭
  const hy = -29;
  const earW = Math.sin(t * 1.7 + look.variant) * 0.06;
  ctx.save();
  ctx.translate(-6, hy - 1);
  ctx.rotate(-0.15 + earW);
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.quadraticCurveTo(-9, -8, -14, -10);
  ctx.quadraticCurveTo(-9, -1, 0, 4);
  ctx.closePath();
  p.fill(skin, 1.4);
  ctx.restore();
  circ(ctx, 1, hy, 10);
  p.fill(skin, 1.7);
  // 前の耳
  ctx.save();
  ctx.translate(8, hy - 1);
  ctx.rotate(0.15 - earW);
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.quadraticCurveTo(9, -8, 14, -11);
  ctx.quadraticCurveTo(9, -1, 0, 4);
  ctx.closePath();
  p.fill(skin, 1.4);
  ctx.beginPath();
  ctx.moveTo(2, -2);
  ctx.quadraticCurveTo(8, -6, 11, -8.5);
  ctx.strokeStyle = shade(skin, -0.25);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  // 髪
  ctx.beginPath();
  ctx.moveTo(-5, hy - 7);
  ctx.lineTo(-3, hy - 14);
  ctx.lineTo(0, hy - 9);
  ctx.lineTo(2, hy - 15);
  ctx.lineTo(4, hy - 9);
  ctx.lineTo(7, hy - 12);
  ctx.lineTo(6, hy - 6);
  ctx.closePath();
  p.fill('#3a2a20', 1.2);
  // 顔
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : a === 'carry' ? 'smug' : a === 'fight' ? 'angry' : p.mood;
  const saved = p.mood;
  p.mood = mood;
  eyes(p, -1.5, 5.5, hy - 1.5, 2.2);
  ell(ctx, 9, hy + 2, 3.6, 2.6);
  p.fill(shade(skin, -0.08), 1.3);
  if (a === 'eat') mouth(p, 3, hy + 5.5, 5, 'chew');
  else mouth(p, 3, hy + 5.5, 6, mood === 'normal' ? 'fang' : undefined);
  p.mood = saved;
  // 手前の腕＋道具
  const tk = p.pose.tool ?? 'none';
  let armA = mv ? legA * 0.8 : -0.2;
  if (a === 'work') {
    armA = tk === 'fist' ? -1.4 - Math.max(0, Math.sin(t * 9)) * 0.3 : -0.9 + Math.sin(t * 7) * 0.7;
  } else if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.3) % 1;
    armA = sw < 0.18 ? -2.4 + sw * 6 : sw < 0.5 ? -1.3 : -1.0;
  } else if (a === 'carry') armA = -2.6;
  else if (a === 'guard') armA = -0.4;
  else if (a === 'eat') armA = -1.1 + Math.abs(Math.sin(t * 6)) * 0.4;
  else if (a === 'cheer') armA = -2.8 + Math.sin(t * 10) * 0.3;
  const hand = arm(p, 5, -19, 8, 3.6, armA, skin, skin);
  if (a === 'work') tool(p, tk, hand.x, hand.y, armA + 1.4, 0.9);
  else if (a === 'fight') {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(armA + 1.5);
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(1, 0);
    ctx.lineTo(0.6, -9);
    ctx.lineTo(0, -11);
    ctx.lineTo(-0.6, -9);
    ctx.closePath();
    p.fill('#dfe6ee', 1);
    ctx.restore();
  } else if (a === 'guard') tool(p, 'spear', hand.x, hand.y, 0.05, 0.9);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- ゾンビ
function zombie(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const skin = ZOM_SKIN[look.variant % ZOM_SKIN.length];
  const shirt = ZOM_SHIRT[(look.variant >> 2) % ZOM_SHIRT.length];
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 9 : 5.5);
  const legA = mv ? Math.sin(wp) * 0.35 : 0;
  const sway = mv ? Math.sin(wp) * 0.08 : Math.sin(t * 1.3 + look.variant) * 0.05;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  const bob = sit ? 4 : mv ? -Math.abs(Math.sin(wp)) * 1.0 : 0;
  ctx.save();
  ctx.translate(lungeX(p), 0);
  if (sit) {
    leg(p, -3, -6, 7.5, 4.6, -1.35, '#5a4a3a', '#3a3030');
    leg(p, 3, -6, 7.5, 4.6, -1.25, '#64523f', '#3a3030');
  } else {
    leg(p, -3, -10, 9.5, 4.6, legA, '#54453a', '#3a3030');
    leg(p, 3, -10, 9.5, 4.6, -legA, '#64523f', '#3a3030');
  }
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(sway);
  const reach = a === 'fight' ? -1.55 + Math.sin(t * 8) * 0.1 : a === 'work' ? -1.1 + Math.sin(t * 5) * 0.45 : a === 'eat' ? -1.2 : -1.45 + Math.sin(t * 2) * 0.06;
  // 奥の腕
  arm(p, -3, -21, 10, 4, reach + 0.08, shade(skin, -0.15), shade(skin, -0.15));
  // 胴体（ボロボロのシャツ）
  ctx.beginPath();
  ctx.moveTo(-7.5, -23);
  ctx.lineTo(7.5, -23);
  ctx.lineTo(8, -10);
  ctx.lineTo(5, -8);
  ctx.lineTo(3, -10.5);
  ctx.lineTo(0, -8);
  ctx.lineTo(-3, -10.5);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-8, -10);
  ctx.closePath();
  p.fill(shirt, 1.6);
  ctx.beginPath();
  ctx.rect(-5, -19, 4.5, 4.5);
  p.fill(shade(shirt, 0.25), 1);
  // 頭
  const hy = -31;
  circ(ctx, 1, hy, 10.5);
  p.fill(skin, 1.7);
  // ぼさぼさの髪
  ctx.beginPath();
  ctx.moveTo(-8, hy - 4);
  ctx.quadraticCurveTo(-6, hy - 13, 2, hy - 11);
  ctx.quadraticCurveTo(9, hy - 13, 10, hy - 5);
  ctx.lineTo(7, hy - 7);
  ctx.lineTo(5, hy - 4);
  ctx.lineTo(2, hy - 7);
  ctx.lineTo(-2, hy - 4);
  ctx.lineTo(-4, hy - 7);
  ctx.closePath();
  p.fill('#3d3a35', 1.2);
  // 縫い目
  ctx.strokeStyle = '#4a3a3a';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-6, hy + 1);
  ctx.lineTo(-2, hy - 3);
  for (let i = 0; i < 3; i++) {
    const sx = -5.5 + i * 1.4;
    const sy = hy + 0.6 - i * 1.4;
    ctx.moveTo(sx - 1, sy - 1);
    ctx.lineTo(sx + 1, sy + 1);
  }
  ctx.stroke();
  // 顔
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  if (mood === 'normal') {
    // 左右で大きさの違う目
    circ(ctx, -0.5, hy - 1, 3.2);
    p.fill('#ffffff', 1.1);
    circ(ctx, 0, hy - 0.6, 1.2);
    ctx.fillStyle = INK;
    ctx.fill();
    circ(ctx, 6, hy - 0.5, 2.1);
    p.fill('#ffffff', 1.1);
    circ(ctx, 6.3, hy - 0.3, 0.9);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,60,90,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-0.5, hy - 1, 4.3, Math.PI * 0.2, Math.PI * 0.9);
    ctx.stroke();
  } else {
    const saved = p.mood;
    p.mood = mood;
    eyes(p, -0.5, 6, hy - 1, 2.2);
    p.mood = saved;
  }
  if (a === 'eat') mouth(p, 3, hy + 5.5, 5, 'chew');
  else mouth(p, 3, hy + 5.5, 6, mood === 'normal' ? 'wavy' : undefined);
  // 手前の腕
  if (look.armLost) {
    ctx.beginPath();
    ctx.roundRect(3, -22, 5, 4, 1.5);
    p.fill('#f2ece0', 1.2);
  } else {
    arm(p, 5, -21, 10, 4, reach, skin, skin);
  }
  ctx.restore();
  ctx.restore();
  // 臭い
  if ((look.smell ?? 0) > 50 && a !== 'bathe') {
    ctx.strokeStyle = 'rgba(140,190,90,0.75)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.7 + i / 3) % 1;
      const sx = -8 + i * 8;
      const sy = -46 - ph * 14;
      ctx.globalAlpha = 1 - ph;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 3, sy - 3, sx, sy - 6);
      ctx.quadraticCurveTo(sx - 3, sy - 9, sx, sy - 12);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- インプ
function imp(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const skin = IMP_SKIN[look.variant % IMP_SKIN.length];
  const grounded = a === 'ko' || a === 'sleep' || a === 'bathe' || a === 'sit' || a === 'rest' || a === 'eat';
  const fly = grounded ? 0 : 8 + Math.sin(t * 4 + look.variant) * 2.5;
  ctx.save();
  ctx.translate(lungeX(p), -fly);
  // しっぽ
  ctx.beginPath();
  ctx.moveTo(-5, -10);
  const tw = Math.sin(t * 3) * 3;
  ctx.bezierCurveTo(-14, -6, -16, -14 + tw, -20, -16 + tw);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = p.c(skin);
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.save();
  ctx.translate(-20, -16 + tw);
  ctx.rotate(-0.6);
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(3.5, 1.5);
  ctx.lineTo(-3.5, 1.5);
  ctx.closePath();
  p.fill(skin, 1.1);
  ctx.restore();
  // 羽
  const flap = grounded ? 0.3 : 0.55 + Math.sin(t * 16) * 0.45;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(-3 + side * 1.5, -21);
    ctx.scale(1, side === -1 ? flap : flap * 0.85);
    ctx.rotate(side === -1 ? -0.4 : -0.15);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-15, -9);
    ctx.quadraticCurveTo(-13, -3, -14, 0);
    ctx.quadraticCurveTo(-10, -1, -9, 3);
    ctx.quadraticCurveTo(-5, 0, 0, 3);
    ctx.closePath();
    p.fill(side === -1 ? shade(skin, -0.35) : shade(skin, -0.2), 1.3);
    ctx.restore();
  }
  // 脚
  const dang = Math.sin(t * 5) * 0.25;
  leg(p, -2.5, -9, 6.5, 3.4, grounded ? -1.2 : 0.2 + dang, shade(skin, -0.1), shade(skin, -0.3));
  leg(p, 2.5, -9, 6.5, 3.4, grounded ? -1.1 : 0.1 - dang, skin, shade(skin, -0.3));
  arm(p, -4, -17, 6.5, 3, 0.3, shade(skin, -0.15), shade(skin, -0.15));
  // 胴
  ctx.beginPath();
  ctx.roundRect(-6, -19, 12, 11, 5);
  p.fill(skin, 1.5);
  ell(ctx, 1, -13, 3.6, 3.4);
  ctx.fillStyle = p.c(shade(skin, 0.3));
  ctx.fill();
  // 頭
  const hy = -27;
  // ツノ
  for (const hx of [-4, 5]) {
    ctx.beginPath();
    ctx.moveTo(hx - 2.5, hy - 7);
    ctx.quadraticCurveTo(hx - 1, hy - 15, hx + 2.5, hy - 14);
    ctx.quadraticCurveTo(hx, hy - 11, hx + 2.5, hy - 7);
    ctx.closePath();
    p.fill('#f4e3c0', 1.2);
  }
  circ(ctx, 1, hy, 9.5);
  p.fill(skin, 1.7);
  // とがった耳
  ctx.beginPath();
  ctx.moveTo(9, hy - 2);
  ctx.lineTo(15, hy - 6);
  ctx.lineTo(9.5, hy + 2);
  ctx.closePath();
  p.fill(skin, 1.3);
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  if (mood === 'normal' || mood === 'smug') {
    for (const ex of [-2, 5.5]) {
      ell(ctx, ex, hy - 1, 2.6, 3);
      p.fill('#ffe066', 1.1);
      ell(ctx, ex + 0.6, hy - 0.8, 0.9, 2.1);
      ctx.fillStyle = INK;
      ctx.fill();
    }
  } else {
    const saved = p.mood;
    p.mood = mood;
    eyes(p, -2, 5.5, hy - 1, 2.2);
    p.mood = saved;
  }
  if (a === 'eat') mouth(p, 2.5, hy + 5, 5, 'chew');
  else mouth(p, 2.5, hy + 4.8, 7, mood === 'normal' ? 'grin' : undefined);
  // 手前の腕
  const tk = p.pose.tool ?? 'none';
  let armA = -0.5 + Math.sin(t * 3) * 0.15;
  if (a === 'work') armA = -1.1 + Math.sin(t * 6) * 0.35;
  else if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.3) % 1;
    armA = sw < 0.2 ? -2.6 : -1.5;
  }
  const hand = arm(p, 4.5, -17, 6.5, 3, armA, skin, skin);
  if (a === 'work') tool(p, tk, hand.x, hand.y, armA + 1.3, 0.8);
  if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.3) % 1;
    if (sw < 0.35) {
      circ(ctx, hand.x + 2, hand.y - 2, 3 + Math.sin(t * 30) * 0.8);
      ctx.fillStyle = 'rgba(255,230,120,0.9)';
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- ミミック
function mimic(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const wood = '#a5652e';
  const dark = '#6e3f1c';
  const gold = '#e8b64a';
  const mv = moving(p);
  let hop = 0;
  let lid = 0.1 + Math.max(0, Math.sin(t * 0.9 + look.variant)) * 0.12;
  if (mv) {
    const ph = (t * 2.8 + (look.variant % 5) * 0.2) % 1;
    hop = Math.sin(ph * Math.PI) * 5;
    lid = 0.12 + Math.sin(ph * Math.PI) * 0.35;
  } else if (a === 'chomp' || a === 'fight') {
    lid = 0.35 + (Math.sin(t * 11) * 0.5 + 0.5) * 0.75;
  } else if (a === 'work') {
    lid = 0.15 + Math.abs(Math.sin(t * 4)) * 0.25;
  } else if (a === 'eat') {
    lid = 0.2 + Math.abs(Math.sin(t * 8)) * 0.4;
  } else if (a === 'sleep' || a === 'ko' || a === 'rest') {
    lid = 0.02;
  } else if (a === 'guard') {
    lid = 0.06;
  }
  ctx.save();
  ctx.translate(lungeX(p), -hop);
  if (a === 'ko') ctx.rotate(-0.3);
  // 足
  if (mv || a === 'cheer') {
    const wp = walkPhase(p, 14);
    for (const fx of [-9, 9]) {
      ell(ctx, fx + Math.sin(wp + fx) * 1.5, 0, 3.2, 2);
      p.fill('#5a3418', 1.1);
    }
  }
  // 箱の中（口）
  const W = 17;
  const top = -15;
  if (lid > 0.08) {
    // 暗い口内
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-W, top);
    const lx = -W + Math.cos(-lid) * W * 2;
    const ly = top + Math.sin(-lid) * W * 2;
    ctx.lineTo(lx, ly);
    ctx.lineTo(W, top);
    ctx.closePath();
    ctx.fillStyle = '#3a0f1a';
    ctx.fill();
    // 目（暗がりに光る）
    if (a !== 'sleep' && a !== 'ko') {
      const ex = -W + Math.cos(-lid * 0.5) * W * 1.35;
      const ey = top + Math.sin(-lid * 0.5) * W * 1.35 + 2;
      const blink = p.blink();
      ctx.fillStyle = a === 'chomp' || a === 'fight' ? '#ff5a3a' : '#ffe066';
      if (!blink) {
        ell(ctx, ex - 3, ey, 1.6, 1.9);
        ctx.fill();
        ell(ctx, ex + 3, ey, 1.6, 1.9);
        ctx.fill();
      }
    }
    // 舌
    if (lid > 0.4) {
      ctx.beginPath();
      ctx.moveTo(2, top);
      ctx.quadraticCurveTo(16, top + 2, 15 + Math.sin(t * 7) * 2, top + 11);
      ctx.quadraticCurveTo(10, top + 9, 8, top + 1);
      ctx.closePath();
      p.fill('#ff7a96', 1.2);
    }
    ctx.restore();
  }
  // 本体（下の箱）
  ctx.beginPath();
  ctx.roundRect(-W, top, W * 2, -top, 2.5);
  p.fill(wood, 1.7);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1;
  for (const yy of [top + 5, top + 10]) {
    ctx.beginPath();
    ctx.moveTo(-W + 1, yy);
    ctx.lineTo(W - 1, yy);
    ctx.stroke();
  }
  for (const bx of [-W, W - 4]) {
    ctx.beginPath();
    ctx.rect(bx, top, 4, -top);
    p.fill(gold, 1.1);
  }
  // 下の歯
  if (lid > 0.08) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const x0 = -W + 3 + i * 5.2;
      ctx.moveTo(x0, top);
      ctx.lineTo(x0 + 2.4, top - 3.6);
      ctx.lineTo(x0 + 4.8, top);
    }
    p.fill('#ffffff', 1);
  }
  // ふた
  ctx.save();
  ctx.translate(-W, top);
  ctx.rotate(-lid);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -6);
  ctx.quadraticCurveTo(W, -14, W * 2, -6);
  ctx.lineTo(W * 2, 0);
  ctx.closePath();
  p.fill(shade(wood, 0.08), 1.7);
  ctx.beginPath();
  ctx.moveTo(W * 0.55, -9.6);
  ctx.lineTo(W * 0.55, 0);
  ctx.moveTo(W * 1.45, -9.6);
  ctx.lineTo(W * 1.45, 0);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1;
  ctx.stroke();
  // 上の歯
  if (lid > 0.08) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const x0 = 3 + i * 5.2;
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + 2.4, 3.8);
      ctx.lineTo(x0 + 4.8, 0);
    }
    p.fill('#ffffff', 1);
  }
  // 錠前
  ctx.beginPath();
  ctx.roundRect(W - 3.5, -4, 7, 6, 1.5);
  p.fill(gold, 1.1);
  circ(ctx, W, -1.6, 0.9);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- ドラゴン
function dragon(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const skin = monsterColor(look);
  const belly = '#f6d9a0';
  const horn = '#f4e9d0';
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' ? 11 : 7);
  const legA = mv ? Math.sin(wp) * 0.45 : 0;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'sulk' || a === 'rest';
  const bob = sit ? 3 : mv ? -Math.abs(Math.sin(wp)) * 1.4 : Math.sin(t * 1.8) * 0.6;
  ctx.save();
  ctx.translate(lungeX(p) * 0.8, 0);
  // しっぽ
  const tw = Math.sin(t * 2.2 + look.variant) * 2.5;
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.bezierCurveTo(-20, -4, -24, -10 + tw, -30, -14 + tw);
  ctx.bezierCurveTo(-24, -4 + tw * 0.5, -18, 2, -6, -1);
  ctx.closePath();
  p.fill(skin, 1.6);
  ctx.save();
  ctx.translate(-30, -14 + tw);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-5, -5);
  ctx.lineTo(-2, 2);
  ctx.lineTo(-6, 4);
  ctx.lineTo(1, 3);
  ctx.closePath();
  p.fill(shade(skin, -0.2), 1.2);
  ctx.restore();
  // 奥の翼
  const flap = Math.sin(t * (a === 'fight' ? 9 : 2.2)) * 0.12;
  ctx.save();
  ctx.translate(-4, -32 + bob);
  ctx.rotate(-0.5 + flap);
  wing(p, shade(skin, -0.3), 1);
  ctx.restore();
  // 脚
  if (sit) {
    leg(p, -5, -7, 8, 7, -1.3, shade(skin, -0.12), shade(skin, -0.3));
    leg(p, 5, -7, 8, 7, -1.2, skin, shade(skin, -0.3));
  } else {
    leg(p, -5, -10, 9.5, 7, legA, shade(skin, -0.12), shade(skin, -0.3));
    leg(p, 5, -10, 9.5, 7, -legA, skin, shade(skin, -0.3));
  }
  ctx.save();
  ctx.translate(0, bob);
  // 胴
  ell(ctx, 0, -19, 13, 14);
  p.fill(skin, 1.8);
  ell(ctx, 3, -17, 8, 10.5);
  p.fill(belly, 1.2);
  ctx.strokeStyle = shade(belly, -0.25);
  ctx.lineWidth = 0.9;
  for (const yy of [-22, -17, -12]) {
    ctx.beginPath();
    ctx.moveTo(-3, yy);
    ctx.quadraticCurveTo(3, yy + 1.5, 9, yy);
    ctx.stroke();
  }
  // 頭
  const hx = 5;
  const hy = -38;
  const headTilt = a === 'sulk' ? 0.25 : a === 'fight' ? -0.1 : Math.sin(t * 1.5) * 0.04;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(headTilt);
  // ツノ
  for (const [bx, len] of [
    [-5, 1],
    [2, 0.9],
  ] as [number, number][]) {
    ctx.beginPath();
    ctx.moveTo(bx - 2.5, -8);
    ctx.quadraticCurveTo(bx - 7 * len, -18 * len, bx - 10 * len, -19 * len);
    ctx.quadraticCurveTo(bx - 3, -14, bx + 2.5, -8);
    ctx.closePath();
    p.fill(horn, 1.3);
  }
  // 後頭部のトゲ
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.lineTo(-15, -2);
  ctx.lineTo(-10, 1);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-8, 5);
  ctx.closePath();
  p.fill(shade(skin, -0.2), 1.2);
  circ(ctx, 0, 0, 11.5);
  p.fill(skin, 1.8);
  // 鼻先
  ell(ctx, 9, 3.5, 7.5, 5.8);
  p.fill(shade(skin, 0.08), 1.6);
  circ(ctx, 13.5, 1.8, 0.9);
  ctx.fillStyle = INK;
  ctx.fill();
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : a === 'sulk' ? 'angry' : a === 'fight' ? 'determined' : p.mood;
  const saved = p.mood;
  p.mood = mood;
  eyes(p, -1.5, 5.5, -3, 2.6);
  if (a === 'eat') mouth(p, 9, 7.5, 6, 'chew');
  else if (a === 'fight') mouth(p, 9, 7, 7, 'teeth');
  else if (a === 'sulk') mouth(p, 9, 8, 5, 'frown');
  else mouth(p, 9, 7, 6, mood === 'normal' ? 'fang' : undefined);
  p.mood = saved;
  blush(p, -4, 4, 3, 2.2, '#ff9a7a');
  // すねた鼻息
  if (a === 'sulk') {
    const ph = (t * 1.2) % 1;
    ctx.fillStyle = `rgba(200,200,210,${0.7 * (1 - ph)})`;
    circ(ctx, 17 + ph * 8, 1 - ph * 4, 2 + ph * 3);
    ctx.fill();
  }
  ctx.restore();
  // 手前の腕
  let armA = -0.4 + Math.sin(t * 2) * 0.1;
  const tk = p.pose.tool ?? 'none';
  if (a === 'work') armA = tk === 'fist' ? -1.5 - Math.max(0, Math.sin(t * 8)) * 0.3 : -1.0 + Math.sin(t * 6) * 0.6;
  else if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.3) % 1;
    armA = sw < 0.2 ? -2.4 : -1.3;
  } else if (a === 'sulk') armA = 0.4;
  else if (a === 'eat') armA = -1.2 + Math.abs(Math.sin(t * 5)) * 0.3;
  const hand = arm(p, 7, -24, 7, 4.5, armA, skin, shade(skin, 0.05));
  if (a === 'work') tool(p, tk, hand.x, hand.y, armA + 1.4, 1.1);
  // 手前の翼（小さく）
  ctx.save();
  ctx.translate(-2, -30);
  ctx.rotate(-0.2 - flap);
  ctx.scale(0.72, 0.72);
  wing(p, shade(skin, -0.12), 1);
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function wing(p: Painter, color: string, s: number): void {
  const ctx = p.ctx;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6 * s, -14 * s);
  ctx.lineTo(-20 * s, -12 * s);
  ctx.quadraticCurveTo(-16 * s, -7 * s, -19 * s, -2 * s);
  ctx.quadraticCurveTo(-13 * s, -3 * s, -12 * s, 2 * s);
  ctx.quadraticCurveTo(-6 * s, -1 * s, 0, 4 * s);
  ctx.closePath();
  p.fill(color, 1.4);
  ctx.strokeStyle = 'rgba(42,29,46,0.5)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-6 * s, -14 * s);
  ctx.lineTo(-12 * s, 1 * s);
  ctx.moveTo(-6 * s, -14 * s);
  ctx.lineTo(-18 * s, -3 * s);
  ctx.stroke();
}

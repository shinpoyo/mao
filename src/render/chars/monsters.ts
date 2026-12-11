// 魔物15種の描画（ミノタウロス・スケルトン・サキュバスを含む。スライム・ゴブリン・ゾンビ・インプ・ミミック・ドラゴン・ガーゴイル・マンドラゴラ・ネコマタ・ゴースト・ヴァンパイア・ケルベロス）。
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
  gargoyle: 1.05,
  mandrake: 0.9,
  nekomata: 0.95,
  ghost: 0.95,
  vampire: 1.0,
  cerberus: 1.2,
  minotaur: 1.2,
  skeleton: 0.95,
  succubus: 0.97,
};

/** 頭のてっぺんの高さ（ローカル単位、吹き出し位置用） */
export const SPECIES_TOP: Record<SpeciesKey, number> = {
  slime: 30,
  goblin: 44,
  zombie: 44,
  imp: 46,
  mimic: 34,
  dragon: 52,
  gargoyle: 54,
  mandrake: 53,
  nekomata: 46,
  ghost: 46,
  vampire: 50,
  cerberus: 48,
  minotaur: 56,
  skeleton: 44,
  succubus: 48,
};

const SLIME_COLORS = ['#5ec8f0', '#5ec8f0', '#5ec8f0', '#56d0c0', '#7ad98a', '#f59ac8', '#b8a2f7', '#5ec8f0', '#7cb8ff', '#ffb070'];
const GOB_SKIN = ['#7cbd4a', '#8cc85a', '#6aae46', '#93c25a'];
const GOB_TUNIC = ['#a0663a', '#7a8a3a', '#8a4a5a', '#5a6a8a', '#946a3a'];
const ZOM_SKIN = ['#a9c48f', '#9bb8a0', '#b3b88a', '#a2bfa8'];
const ZOM_SHIRT = ['#6f86a3', '#8a6f6f', '#6f8a73', '#857a9a'];
const IMP_SKIN = ['#d94a5a', '#9a5ad9', '#e0703a', '#d9508a'];
const GARG_STONE = ['#8f8aa0', '#7f8c86', '#a89a82', '#6e7088', '#9a8f9e'];
const MANDRAKE_ROOT = ['#f1e2c6', '#f0a25a', '#b65a8a', '#e9d6f0', '#e8c890'];
const NEKO_FUR: [string, string][] = [
  ['#fbf6ec', '#f0a050'], // 三毛
  ['#3a3442', '#2a2430'], // 黒
  ['#f2a65a', '#d07a30'], // 茶トラ
  ['#a8a8b6', '#7a7a8c'], // 灰
  ['#fbf6ec', '#3a3442'], // 白黒
];
const NEKO_HAPPI = ['#3f6fbf', '#c8404a', '#3f8f5a', '#7a4fb0'];
const GHOST_BODY = ['#f4f6ff', '#e6f0ff', '#efe6ff', '#e4fbf2', '#f4f6ff'];
const VAMP_SKIN = ['#e9e4f0', '#f1e2dc', '#dcdcec', '#e6d8e8'];
const VAMP_LINING = ['#c8243a', '#7a2ab0', '#1e6ab0', '#c8243a', '#2a8a5a'];
const VAMP_HAIR = ['#1e1626', '#3a2a4a', '#f0e6d0', '#6a1e2a'];
const CERB_FUR = ['#3a3442', '#6a4a36', '#5a5866', '#3a3442', '#8a5a3a'];
const MINO_FUR = ['#8a5a3a', '#6a4a36', '#a8784a', '#4a3a32', '#9a6a4a'];
const SKEL_BONE = ['#f2eee2', '#ece6d4', '#f4f0ea', '#e6e0cc'];
const SKEL_CLOTH = ['#6a5a7a', '#5a6a5a', '#7a4a4a', '#4a5a7a'];
const SUCC_HAIR = ['#b05ad0', '#e05a9a', '#5a4ac8', '#463868', '#d04a5a'];
const SUCC_DRESS = ['#4b3668', '#6a2a5a', '#3f3478', '#8a2a4a'];
const SUCC_SKIN = ['#f9dcd0', '#f0c8c8', '#e8d0f0'];
const DRAGON_SKIN = ['#e0533d', '#e0533d', '#4fae5a', '#4a86d6', '#8a5ad0', '#605a76', '#e07a2d'];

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
    case 'gargoyle':
      return look.rare ? '#d8c27a' : GARG_STONE[v % GARG_STONE.length];
    case 'mandrake':
      return look.rare ? '#ffd447' : MANDRAKE_ROOT[v % MANDRAKE_ROOT.length];
    case 'nekomata':
      return look.rare ? '#ffe9a0' : NEKO_FUR[v % NEKO_FUR.length][0];
    case 'ghost':
      return look.rare ? '#fff1b0' : GHOST_BODY[v % GHOST_BODY.length];
    case 'vampire':
      return look.rare ? '#e0a020' : VAMP_LINING[(v >> 1) % VAMP_LINING.length];
    case 'cerberus':
      return look.rare ? '#e8c060' : CERB_FUR[v % CERB_FUR.length];
    case 'minotaur':
      return look.rare ? '#e0b050' : MINO_FUR[v % MINO_FUR.length];
    case 'skeleton':
      return look.rare ? '#ffe9a0' : SKEL_BONE[v % SKEL_BONE.length];
    case 'succubus':
      return look.rare ? '#e0a020' : SUCC_DRESS[(v >> 1) % SUCC_DRESS.length];
  }
}

export function drawMonster(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, look: MonLook, pose: Pose): void {
  ctx.save();
  ctx.translate(x, y);
  const s = SPECIES_SCALE[look.species] * scale;
  ctx.scale(s * pose.facing, s);
  const p = new Painter(ctx, { ...pose, seed: pose.seed ?? look.variant });
  const lying = pose.anim === 'ko' || pose.anim === 'sleep';
  if (lying && look.species !== 'slime' && look.species !== 'mimic' && look.species !== 'mandrake' && look.species !== 'ghost' && look.species !== 'cerberus') {
    const liftY = look.species === 'dragon' ? -13 : look.species === 'minotaur' || look.species === 'gargoyle' ? -11 : -9;
    ctx.translate(6, liftY);
    ctx.rotate(-Math.PI / 2 * 0.92);
    ctx.translate(0, 14);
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
    case 'gargoyle':
      gargoyle(p, look);
      break;
    case 'mandrake':
      mandrake(p, look);
      break;
    case 'nekomata':
      nekomata(p, look);
      break;
    case 'ghost':
      ghost(p, look);
      break;
    case 'vampire':
      vampire(p, look);
      break;
    case 'cerberus':
      cerberus(p, look);
      break;
    case 'minotaur':
      minotaur(p, look);
      break;
    case 'skeleton':
      skeleton(p, look);
      break;
    case 'succubus':
      succubus(p, look);
      break;
  }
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

function isLying(p: Painter): boolean {
  return p.pose.anim === 'ko' || p.pose.anim === 'sleep';
}

/** レア個体の王冠を、頭の現在座標 (x, top) に直接乗せる */
function crownAt(p: Painter, x: number, top: number, s = 1): void {
  if (isLying(p) || p.pose.anim === 'crumble') return;
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(x, top);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, -3);
  ctx.lineTo(0, -8);
  ctx.lineTo(3, -3);
  ctx.lineTo(6, -6);
  ctx.lineTo(6, 0);
  ctx.closePath();
  p.fill('#ffd447', 1.2);
  circ(ctx, 0, -2.5, 1.2);
  ctx.fillStyle = '#e0435a';
  ctx.fill();
  ctx.restore();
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
  if (look.rare) crownAt(p, 1, hy - 11.5);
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
  else if (isLying(p)) armA = 0.25;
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
  const lying = isLying(p);
  const sway = lying ? 0 : mv ? Math.sin(wp) * 0.08 : Math.sin(t * 1.3 + look.variant) * 0.05;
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
  const reach = lying
    ? 0.25
    : a === 'fight'
      ? -1.55 + Math.sin(t * 8) * 0.1
      : a === 'work'
        ? -1.1 + Math.sin(t * 5) * 0.45
        : a === 'eat'
          ? -1.2
          : -1.45 + Math.sin(t * 2) * 0.06;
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
  if (look.rare) crownAt(p, 1, hy - 10);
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
  const lying = isLying(p);
  const grounded = lying || a === 'bathe' || a === 'sit' || a === 'rest' || a === 'eat';
  const fly = grounded ? 0 : 8 + Math.sin(t * 4 + look.variant) * 2.5;
  ctx.save();
  ctx.translate(lungeX(p), -fly);
  // しっぽ
  ctx.beginPath();
  ctx.moveTo(-5, -10);
  const tw = lying ? 0 : Math.sin(t * 3) * 3;
  const tx = lying ? -12 : -20;
  const ty = lying ? -6 : -16 + tw;
  ctx.bezierCurveTo(-11, -6, lying ? -11 : -16, lying ? -5 : -14 + tw, tx, ty);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = p.c(skin);
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(lying ? -1.4 : -0.6);
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(3.5, 1.5);
  ctx.lineTo(-3.5, 1.5);
  ctx.closePath();
  p.fill(skin, 1.1);
  ctx.restore();
  // 羽
  const flap = lying ? 0.25 : grounded ? 0.3 : 0.55 + Math.sin(t * 16) * 0.45;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(-3 + side * 1.5, -21);
    ctx.scale(lying ? 0.65 : 1, side === -1 ? flap : flap * 0.85);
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
  const dang = lying ? 0 : Math.sin(t * 5) * 0.25;
  leg(p, -2.5, -9, 6.5, 3.4, lying ? 0.05 : grounded ? -1.2 : 0.2 + dang, shade(skin, -0.1), shade(skin, -0.3));
  leg(p, 2.5, -9, 6.5, 3.4, lying ? -0.05 : grounded ? -1.1 : 0.1 - dang, skin, shade(skin, -0.3));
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
  if (look.rare) crownAt(p, 0.5, hy - 9, 0.9);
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
  let armA = lying ? 0.25 : -0.5 + Math.sin(t * 3) * 0.15;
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
  if (look.rare) crownAt(p, W, -10.2, 0.95);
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
  const lying = isLying(p);
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' ? 11 : 7);
  const legA = mv ? Math.sin(wp) * 0.45 : 0;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'sulk' || a === 'rest';
  const bob = lying ? 0 : sit ? 3 : mv ? -Math.abs(Math.sin(wp)) * 1.4 : Math.sin(t * 1.8) * 0.6;
  ctx.save();
  ctx.translate(lungeX(p) * 0.8, 0);
  // しっぽ（寝ているときは体の下に丸めて床めり込みを防ぐ）
  const tw = lying ? 0 : Math.sin(t * 2.2 + look.variant) * 2.5;
  ctx.beginPath();
  if (lying) {
    ctx.moveTo(-6, -4);
    ctx.bezierCurveTo(-10, 4, -8, 12, -2, 16);
    ctx.bezierCurveTo(-3, 8, -2, 2, -2, -1);
  } else {
    ctx.moveTo(-8, -6);
    ctx.bezierCurveTo(-20, -4, -24, -10 + tw, -30, -14 + tw);
    ctx.bezierCurveTo(-24, -4 + tw * 0.5, -18, 2, -6, -1);
  }
  ctx.closePath();
  p.fill(skin, 1.6);
  if (!lying) {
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
  }
  // 奥の翼
  const flap = lying ? 0 : Math.sin(t * (a === 'fight' ? 9 : 2.2)) * 0.12;
  ctx.save();
  ctx.translate(-4, -32 + bob);
  if (lying) {
    ctx.rotate(-1.35);
    ctx.scale(0.55, 0.55);
  } else {
    ctx.rotate(-0.5 + flap);
  }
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
  const headTilt = lying ? 0 : a === 'sulk' ? 0.25 : a === 'fight' ? -0.1 : Math.sin(t * 1.5) * 0.04;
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
  if (look.rare) crownAt(p, 1.5, -10.8, 0.95);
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
  let armA = lying ? 0.25 : -0.4 + Math.sin(t * 2) * 0.1;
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
  if (lying) {
    ctx.rotate(-1.2);
    ctx.scale(0.5, 0.5);
  } else {
    ctx.rotate(-0.2 - flap);
    ctx.scale(0.72, 0.72);
  }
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

// ---------------------------------------------------------------- ガーゴイル
function gargoyle(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const statue = a === 'statue';
  const base = look.rare ? '#d8c27a' : GARG_STONE[look.variant % GARG_STONE.length];
  const stone = statue ? shade(base, 0.12) : base;
  const dark = shade(stone, -0.22);
  const mv = moving(p) && !statue;
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 11 : 7);
  const legA = mv ? Math.sin(wp) * 0.45 : 0;
  const lying = isLying(p);
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest' || statue;
  let bob = lying ? 0 : mv ? -Math.abs(Math.sin(wp)) * 1.2 : statue ? 0 : Math.sin(t * 1.6) * 0.3;
  if (sit) bob = 3;
  ctx.save();
  ctx.translate(lungeX(p), 0);
  // 翼（奥）：歩くときと戦うときは少し広げる
  const spread = statue || lying ? 0 : a === 'fight' ? 0.35 + Math.sin(t * 9) * 0.1 : mv ? 0.12 : 0.04 + Math.sin(t * 1.3) * 0.03;
  ctx.save();
  ctx.translate(-6, -30 + bob);
  if (lying) {
    ctx.rotate(-1.25);
    ctx.scale(0.58, 0.58);
  } else {
    ctx.rotate(-0.35 - spread);
    ctx.scale(0.95, 0.95);
  }
  wing(p, dark, 1);
  ctx.restore();
  // 太い脚（しゃがみ気味）
  if (sit) {
    leg(p, -5, -8, 8, 6, -1.3, dark, shade(dark, -0.15));
    leg(p, 5, -8, 8, 6, -1.2, stone, shade(dark, -0.15));
  } else {
    leg(p, -5, -12, 11, 6, legA, dark, shade(dark, -0.15));
    leg(p, 5, -12, 11, 6, -legA, stone, shade(dark, -0.15));
  }
  // しっぽ
  ctx.beginPath();
  ctx.moveTo(-8, -12 + bob);
  if (lying) ctx.quadraticCurveTo(-11, -2, -6, 6);
  else ctx.quadraticCurveTo(-20, -8 + bob, -22, -18 + bob + (statue ? 0 : Math.sin(t * 2) * 2));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = p.c(dark);
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.save();
  ctx.translate(0, bob);
  // 胴：ずんぐりした石の塊
  ctx.beginPath();
  ctx.moveTo(-11, -12);
  ctx.quadraticCurveTo(-13, -30, -4, -33);
  ctx.lineTo(6, -33);
  ctx.quadraticCurveTo(13, -30, 11, -12);
  ctx.closePath();
  p.fill(stone, 1.7);
  // 胸のレリーフ
  ctx.beginPath();
  ctx.moveTo(-4, -27);
  ctx.quadraticCurveTo(1, -22, 6, -27);
  ctx.moveTo(-3, -21);
  ctx.quadraticCurveTo(1, -17, 5, -21);
  ctx.strokeStyle = p.c(dark);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // ひび
  ctx.beginPath();
  ctx.moveTo(7, -16);
  ctx.lineTo(4, -19);
  ctx.lineTo(6, -22);
  ctx.strokeStyle = 'rgba(42,29,46,0.45)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // 奥の腕
  arm(p, -7, -29, 10, 4.6, statue ? 0.5 : mv ? -legA : 0.3, dark, dark);
  // 頭
  const hy = -40;
  // ツノ
  for (const [hx, dir] of [[-5, -1], [6, 1]] as const) {
    ctx.beginPath();
    ctx.moveTo(hx - 2.5, hy - 5);
    ctx.quadraticCurveTo(hx + dir * 4, hy - 13, hx + dir * 7, hy - 14);
    ctx.quadraticCurveTo(hx + dir * 3, hy - 9, hx + 2.5, hy - 5);
    ctx.closePath();
    p.fill(shade(stone, -0.32), 1.2);
  }
  // とがった耳
  ctx.beginPath();
  ctx.moveTo(-8, hy - 2);
  ctx.lineTo(-15, hy - 7);
  ctx.lineTo(-9, hy + 3);
  ctx.closePath();
  p.fill(dark, 1.3);
  ctx.beginPath();
  ctx.roundRect(-9, hy - 8, 19, 16, 6);
  p.fill(stone, 1.7);
  if (look.rare) crownAt(p, 0.5, hy - 7.5);
  // 鼻づら（少し前に出た口）
  ctx.beginPath();
  ctx.roundRect(4, hy - 1, 9, 8, 3.5);
  p.fill(shade(stone, 0.08), 1.4);
  circ(ctx, 11, hy + 1, 0.9);
  ctx.fillStyle = INK;
  ctx.fill();
  // 眉の出っ張り
  ctx.beginPath();
  ctx.moveTo(-6, hy - 4);
  ctx.lineTo(9, hy - 4.5);
  ctx.strokeStyle = p.c(dark);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // 目：ふだんは琥珀色に光る、石化中は閉じる
  if (statue || a === 'sleep' || a === 'rest') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    for (const ex of [-2, 5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2, hy - 1);
      ctx.lineTo(ex + 2, hy - 1);
      ctx.stroke();
    }
  } else if (p.mood === 'normal' || p.mood === 'determined' || p.mood === 'angry') {
    const glow = 0.75 + Math.sin(t * 3 + look.variant) * 0.25;
    for (const ex of [-2, 5]) {
      ctx.fillStyle = `rgba(255,190,70,${0.35 * glow})`;
      circ(ctx, ex, hy - 0.5, 4);
      ctx.fill();
      ell(ctx, ex, hy - 0.5, 2.2, 1.6);
      p.fill('#ffc94a', 0.9);
    }
  } else eyes(p, -2, 5, hy - 0.5, 2.1);
  if (a === 'eat') mouth(p, 8, hy + 4.5, 4, 'chew');
  else if (!statue) mouth(p, 8.5, hy + 4.5, 5, p.mood === 'angry' || a === 'fight' ? 'fang' : 'flat');
  // 苔（ふつうの石色のときだけ少し）
  if (look.variant % 3 === 1) {
    ctx.fillStyle = 'rgba(110,160,90,0.55)';
    ell(ctx, -6, hy - 7, 3.5, 1.4);
    ctx.fill();
    ell(ctx, -8, -14, 2.5, 1.2);
    ctx.fill();
  }
  // 手前の腕
  const tk = p.pose.tool ?? 'none';
  let armA = statue ? 0.9 : lying ? 0.3 : -0.35 + Math.sin(t * 2) * 0.08;
  if (a === 'work') armA = -1.2 + Math.sin(t * 4.5) * 0.35;
  else if (a === 'guard') armA = -0.6;
  else if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.1) % 1;
    armA = sw < 0.22 ? -2.5 : -1.2;
  } else if (mv) armA = legA * 0.8;
  const hand = arm(p, 7, -29, 10, 4.8, armA, stone, stone);
  if (a === 'work') tool(p, tk, hand.x, hand.y, armA + 1.3, 0.9);
  // 石化中は全体に砂ぼこりと「ピキッ」の線
  if (statue) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, -36);
    ctx.lineTo(-6, -30);
    ctx.lineTo(-9, -25);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- マンドラゴラ
function mandrake(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const root = look.rare ? '#ffd447' : MANDRAKE_ROOT[look.variant % MANDRAKE_ROOT.length];
  const leafA = '#5fbf4a';
  const leafB = '#3f9a3a';
  const shock = p.mood === 'shock';
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 15 : 11);
  const legA = mv ? Math.sin(wp) * 0.7 : 0;
  const lying = a === 'ko' || a === 'sleep';
  let bob = mv ? -Math.abs(Math.sin(wp)) * 2 : Math.sin(t * 2.4 + look.variant) * 0.5;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  if (sit) bob = 3;
  const tremble = shock ? Math.sin(t * 60) * 1.2 : 0;
  ctx.save();
  ctx.translate(lungeX(p) + tremble, 0);
  if (lying) {
    // 寝るときは地面に刺さって葉っぱだけゆれる
    ctx.translate(0, 12);
  }
  // 根っこの足（細い2本＋ひげ根）
  if (!lying) {
    for (const [hx, ang, col] of [[-3, legA, shade(root, -0.15)], [3, -legA, root]] as const) {
      ctx.save();
      ctx.translate(hx, -9);
      ctx.rotate(sit ? (hx < 0 ? -1.3 : -1.2) : ang);
      ctx.beginPath();
      ctx.moveTo(-1.8, 0);
      ctx.quadraticCurveTo(-1.2, 6, 0, 9.5);
      ctx.quadraticCurveTo(1.2, 6, 1.8, 0);
      ctx.closePath();
      p.fill(col, 1.3);
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(0, bob);
  // 奥の腕（根っこ）
  arm(p, -6, -20, 7, 2.6, mv ? -legA : 0.5 + Math.sin(t * 2) * 0.1, shade(root, -0.18), shade(root, -0.18));
  // 胴（かぶ型）
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.bezierCurveTo(13, -35, 13, -18, 6, -11);
  ctx.quadraticCurveTo(0, -6, -6, -11);
  ctx.bezierCurveTo(-13, -18, -13, -35, 0, -36);
  ctx.closePath();
  p.fill(root, 1.7);
  // しわ
  ctx.strokeStyle = p.c(shade(root, -0.28));
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, -18);
  ctx.quadraticCurveTo(-5, -17, -3, -19);
  ctx.moveTo(5, -15);
  ctx.quadraticCurveTo(7, -16, 8, -18);
  ctx.stroke();
  // ひげ根
  ctx.beginPath();
  ctx.moveTo(-9, -22);
  ctx.lineTo(-12, -21);
  ctx.moveTo(9, -24);
  ctx.lineTo(12, -24.5);
  ctx.stroke();
  // 顔
  const fy = -27;
  if (shock) {
    // 叫ぶ寸前：目をぎゅっと、口を大きく
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, fy - 3);
    ctx.lineTo(-2, fy - 1.5);
    ctx.lineTo(-5, fy);
    ctx.moveTo(7, fy - 3);
    ctx.lineTo(4, fy - 1.5);
    ctx.lineTo(7, fy);
    ctx.stroke();
    ell(ctx, 1, fy + 6, 3.6, 4.6 + Math.sin(t * 20) * 0.6);
    p.fill('#5a2030', 1.2);
  } else {
    eyes(p, -2.5, 4.5, fy - 1, 1.9);
    blush(p, -5.5, 7.5, fy + 2.5, 1.8);
    if (a === 'eat') mouth(p, 1, fy + 4.5, 4, 'chew');
    else mouth(p, 1, fy + 4.5, 5, p.mood === 'sad' || p.mood === 'angry' ? 'frown' : 'smile');
  }
  // 葉っぱ（頭の上で元気にゆれる）
  const sway = Math.sin(t * (mv ? 7 : 2.2) + look.variant) * (shock ? 0.35 : 0.15);
  const leaves: [number, number, string][] = [
    [-0.55, 15, leafB],
    [0.5, 14, leafB],
    [-0.15, 18, leafA],
    [0.2, 16, leafA],
  ];
  for (const [ang, len, col] of leaves) {
    ctx.save();
    ctx.translate(0, -35);
    ctx.rotate(ang + sway * (ang < 0 ? 1 : -1));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-5, -len * 0.5, 0, -len);
    ctx.quadraticCurveTo(5, -len * 0.5, 0, 0);
    ctx.closePath();
    p.fill(col, 1.2);
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(0, -len * 0.8);
    ctx.strokeStyle = 'rgba(30,70,30,0.5)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
  // レア：葉っぱの花＋頭頂の王冠
  if (look.rare) {
    circ(ctx, 7, -47, 3);
    p.fill('#ff8fb8', 1);
    circ(ctx, 7, -47, 1.2);
    ctx.fillStyle = '#ffe066';
    ctx.fill();
    crownAt(p, 0, -35, 0.85);
  }
  // 手前の腕
  const tk = p.pose.tool ?? 'none';
  let armA = -0.4 + Math.sin(t * 2.5) * 0.12;
  if (shock) armA = -2.6 + Math.sin(t * 30) * 0.2;
  else if (a === 'work') armA = -1.1 + Math.sin(t * 6) * 0.4;
  else if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.2) % 1;
    armA = sw < 0.2 ? -2.4 : -1.3;
  } else if (mv) armA = legA;
  const hand = arm(p, 6, -20, 7, 2.6, armA, root, root);
  if (a === 'work') tool(p, tk, hand.x, hand.y, armA + 1.3, 0.75);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- ネコマタ
function nekomata(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const [fur, patch] = look.rare ? ['#ffe9a0', '#f2b640'] : NEKO_FUR[look.variant % NEKO_FUR.length];
  const happi = NEKO_HAPPI[(look.variant >> 2) % NEKO_HAPPI.length];
  const darkFur = fur === '#3a3442';
  const lineCol = darkFur ? '#d8d0e8' : INK;
  const lying = isLying(p);
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 15 : 10);
  const legA = mv ? Math.sin(wp) * 0.6 : 0;
  let bob = lying ? 0 : mv ? -Math.abs(Math.sin(wp)) * 1.6 : Math.sin(t * 2) * 0.4;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  if (sit) bob = 4;
  ctx.save();
  ctx.translate(lungeX(p), 0);
  // 二股のしっぽ
  for (const k of [0, 1]) {
    const w = lying ? 0 : Math.sin(t * 2.6 + k * 1.7 + look.variant) * 3;
    ctx.beginPath();
    ctx.moveTo(-6, -12 + bob);
    if (lying) {
      ctx.bezierCurveTo(-10, -4, -10 - k * 2, 2, -6 - k * 4, 8);
    } else {
      ctx.bezierCurveTo(-16, -12 + bob, -18 - k * 3, -24 + w, -12 - k * 7, -32 + w - k * 2);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = p.c(k === 0 ? fur : patch);
    ctx.lineWidth = 3.2;
    ctx.stroke();
    // 先端に小さな鬼火
    if (!lying) {
      const fx = -12 - k * 7;
      const fyy = -34 + w - k * 2;
      ctx.fillStyle = `rgba(140,200,255,${0.5 + Math.sin(t * 6 + k) * 0.2})`;
      ell(ctx, fx, fyy - 2, 2.4, 3.4);
      ctx.fill();
    }
  }
  // 脚
  if (sit) {
    leg(p, -3, -7, 7, 4.4, -1.35, shade(fur, -0.12), shade(fur, -0.12));
    leg(p, 3, -7, 7, 4.4, -1.25, fur, fur);
  } else {
    leg(p, -3, -10, 9.5, 4.4, legA, shade(fur, -0.12), shade(fur, -0.12));
    leg(p, 3, -10, 9.5, 4.4, -legA, fur, fur);
  }
  ctx.save();
  ctx.translate(0, bob);
  arm(p, -4, -21, 8, 3.4, mv ? -legA * 0.8 : 0.3, shade(fur, -0.12), shade(fur, -0.12));
  // 胴：はっぴ
  ctx.beginPath();
  ctx.roundRect(-7, -23, 14, 14, 5);
  p.fill(happi, 1.6);
  ctx.beginPath();
  ctx.moveTo(-3, -23);
  ctx.lineTo(1, -15);
  ctx.lineTo(5, -23);
  ctx.strokeStyle = '#fff3dc';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, -12);
  ctx.lineTo(7, -12);
  ctx.strokeStyle = '#f4d35a';
  ctx.lineWidth = 2;
  ctx.stroke();
  // 頭
  const hy = -31;
  for (const ex of [-6, 6]) {
    ctx.beginPath();
    ctx.moveTo(ex - 4.5, hy - 4);
    ctx.lineTo(ex + (ex < 0 ? -1.5 : 1.5), hy - 15 + (ex < 0 ? Math.sin(t * 1.3) * 0.8 : 0));
    ctx.lineTo(ex + 4.5, hy - 5);
    ctx.closePath();
    p.fill(ex < 0 ? patch : fur, 1.4);
    ctx.beginPath();
    ctx.moveTo(ex - 2, hy - 5);
    ctx.lineTo(ex + (ex < 0 ? -1 : 1), hy - 11);
    ctx.lineTo(ex + 2, hy - 5.5);
    ctx.closePath();
    ctx.fillStyle = p.c('#ffb3c4');
    ctx.fill();
  }
  ell(ctx, 1, hy, 11, 9.5);
  p.fill(fur, 1.7);
  // 柄（ブチ）
  if (patch !== fur && !darkFur) {
    ctx.save();
    ell(ctx, 1, hy, 11, 9.5);
    ctx.clip();
    ell(ctx, -6, hy - 5, 6, 5);
    ctx.fillStyle = p.c(patch);
    ctx.fill();
    ctx.restore();
    ell(ctx, 1, hy, 11, 9.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }
  if (look.rare) crownAt(p, 1, hy - 9, 0.9);
  // 顔
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  if (mood === 'normal' && !p.blink()) {
    for (const ex of [-3, 5.5]) {
      ell(ctx, ex, hy, 2.4, 2.8);
      p.fill('#9fe06a', 1);
      ell(ctx, ex + 0.3, hy, 0.7, 2.2);
      ctx.fillStyle = INK;
      ctx.fill();
    }
  } else {
    const saved = p.mood;
    p.mood = mood;
    eyes(p, -3, 5.5, hy, 2.1, lineCol);
    p.mood = saved;
  }
  // 鼻と口（ω）
  ctx.fillStyle = '#ff8fa8';
  ell(ctx, 1.5, hy + 3, 1.3, 0.9);
  ctx.fill();
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  if (a === 'eat') {
    ctx.arc(1.5, hy + 5.5, 1.6, 0, Math.PI);
  } else {
    ctx.arc(0.3, hy + 4.2, 1.2, 0.1, Math.PI - 0.1);
    ctx.arc(2.7, hy + 4.2, 1.2, 0.1, Math.PI - 0.1);
  }
  ctx.stroke();
  // ひげ
  ctx.beginPath();
  for (const s of [-1, 1]) {
    const bx = s < 0 ? -5 : 8;
    ctx.moveTo(bx, hy + 3);
    ctx.lineTo(bx + s * 7, hy + 1.5);
    ctx.moveTo(bx, hy + 4.2);
    ctx.lineTo(bx + s * 7, hy + 5);
  }
  ctx.strokeStyle = darkFur ? 'rgba(230,220,240,0.7)' : 'rgba(42,29,46,0.6)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  if (p.mood === 'happy' || p.mood === 'smug') blush(p, -5, 8, hy + 2.5, 1.7);
  // 手前の腕（招き猫ポーズで客寄せ）
  const tk = p.pose.tool ?? 'none';
  let armA = -2.6 + Math.sin(t * 5) * 0.35; // おいでおいで
  if (mv) armA = legA * 0.9;
  else if (a === 'work') armA = -1.1 + Math.sin(t * 6) * 0.35;
  else if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.8) % 1;
    armA = sw < 0.25 ? -2.7 : -1.0;
  } else if (sit || a === 'sleep' || a === 'ko') armA = 0.4;
  const hand = arm(p, 5, -21, 8, 3.4, armA, fur, fur);
  if (a === 'work' && tk !== 'none') tool(p, tk, hand.x, hand.y, armA + 1.3, 0.8);
  // 爪（戦闘・爪とぎ）
  if (a === 'fight') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(hand.x + 1, hand.y + i * 2);
      ctx.lineTo(hand.x + 4, hand.y + i * 2.4 - 1);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- ゴースト
function ghost(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const body = look.rare ? '#fff1b0' : GHOST_BODY[look.variant % GHOST_BODY.length];
  const mv = moving(p);
  const lying = a === 'ko' || a === 'sleep';
  // ふわふわ浮く（寝ているときは床に近い）
  const float = lying ? 2 : 6 + Math.sin(t * 2.4 + look.variant) * 2;
  const lean = mv ? -0.12 : 0;
  ctx.save();
  ctx.translate(lungeX(p), -float);
  ctx.rotate(lean);
  ctx.globalAlpha *= a === 'ko' ? 0.55 : 0.92;
  // 影っぽいオーラ
  const g = ctx.createRadialGradient(0, -18, 2, 0, -18, 22);
  g.addColorStop(0, 'rgba(220,235,255,0.35)');
  g.addColorStop(1, 'rgba(200,220,255,0)');
  ctx.fillStyle = g;
  circ(ctx, 0, -18, 22);
  ctx.fill();
  // 体（しずく形・すそがひらひら）
  const hem = -2;
  ctx.beginPath();
  ctx.moveTo(-12, hem);
  ctx.bezierCurveTo(-14, -18, -12, -36, 0, -37);
  ctx.bezierCurveTo(12, -36, 14, -18, 12, hem);
  const waves = 4;
  for (let i = 0; i < waves; i++) {
    const x1 = 12 - ((i + 0.5) * 24) / waves;
    const x2 = 12 - ((i + 1) * 24) / waves;
    const w = Math.sin(t * 5 + i * 1.6) * 1.6;
    ctx.quadraticCurveTo(x1, hem + 5 + w, x2, hem);
  }
  ctx.closePath();
  p.fill(body, 1.7);
  // 手（ちょこんと）
  const wave = a === 'work' ? Math.sin(t * 6) * 0.5 : a === 'fight' ? -1.2 : Math.sin(t * 2) * 0.2;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 11, -16);
    ctx.rotate(s * (0.6 + (s > 0 ? wave : 0)));
    ell(ctx, s * 3, 0, 4.2, 2.6);
    p.fill(body, 1.3);
    ctx.restore();
  }
  // 三角の額あて（日本の幽霊らしく）
  if (look.variant % 3 === 0) {
    ctx.beginPath();
    ctx.moveTo(-4, -33);
    ctx.lineTo(0, -40);
    ctx.lineTo(4, -33);
    ctx.closePath();
    p.fill('#ffffff', 1.1);
  }
  if (look.rare) crownAt(p, 0, -36.5, 0.9);
  // 顔
  const hy = -24;
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  const saved = p.mood;
  p.mood = mood;
  eyes(p, -4.5, 4.5, hy, 2.4);
  p.mood = saved;
  if (mood === 'happy' || mood === 'smug' || mood === 'normal') {
    // ぺろっと舌
    ctx.beginPath();
    ctx.ellipse(0, hy + 5, 3.2, 2.2, 0, 0, Math.PI);
    p.fill('#3a2a3e', 1);
    ell(ctx, 0.8, hy + 6.6, 1.6, 1.4);
    ctx.fillStyle = '#ff7f9a';
    ctx.fill();
  } else mouth(p, 0, hy + 5, 5);
  blush(p, -7.5, 7.5, hy + 3, 1.8, '#c8b8ff');
  ctx.restore();
}

// ---------------------------------------------------------------- ヴァンパイア
function vampire(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const skin = look.rare ? '#f6e3b0' : VAMP_SKIN[look.variant % VAMP_SKIN.length];
  const lining = look.rare ? '#e0a020' : VAMP_LINING[(look.variant >> 1) % VAMP_LINING.length];
  const hair = VAMP_HAIR[(look.variant >> 2) % VAMP_HAIR.length];
  const coat = '#3a2d4c';
  const cape = '#2e223d';
  const lying = isLying(p);
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 14 : 9);
  const legA = mv ? Math.sin(wp) * 0.55 : 0;
  let bob = lying ? 0 : mv ? -Math.abs(Math.sin(wp)) * 1.4 : Math.sin(t * 1.8) * 0.4;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  if (sit) bob = 4;
  const capeFlap = lying ? 0 : Math.sin(t * (mv ? 9 : 2.2)) * (mv ? 3 : 1);
  ctx.save();
  ctx.translate(lungeX(p), 0);
  // マント（背面）
  ctx.beginPath();
  ctx.moveTo(-8, -27 + bob);
  ctx.quadraticCurveTo(-17 - capeFlap, -12, -14 - capeFlap * 1.4, -1);
  ctx.lineTo(9, -1);
  ctx.quadraticCurveTo(12, -12, 8, -27 + bob);
  ctx.closePath();
  p.fill(cape, 1.6);
  // マントの肩ハイライトと鮮やかな裏地（暗い壁でも輪郭が沈まないように）
  ctx.beginPath();
  ctx.moveTo(-7, -25 + bob);
  ctx.quadraticCurveTo(-14 - capeFlap, -12, -12 - capeFlap * 1.4, -2.5);
  ctx.lineTo(-4, -2.5);
  ctx.closePath();
  ctx.fillStyle = p.c(lining);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,205,245,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, -26 + bob);
  ctx.quadraticCurveTo(-15 - capeFlap, -12, -13 - capeFlap * 1.4, -2);
  ctx.stroke();
  // 脚
  if (sit) {
    leg(p, -3, -9, 8, 4.2, -1.35, coat, '#1a1224');
    leg(p, 3, -9, 8, 4.2, -1.25, coat, '#1a1224');
  } else {
    leg(p, -3, -12, 11, 4.2, legA, coat, '#1a1224');
    leg(p, 3, -12, 11, 4.2, -legA, coat, '#1a1224');
  }
  ctx.save();
  ctx.translate(0, bob);
  arm(p, -5, -24, 9, 3.4, mv ? -legA * 0.8 : 0.25, coat, skin);
  // 胴：ベストとシャツ
  ctx.beginPath();
  ctx.roundRect(-7, -27, 14, 16, 4);
  p.fill(coat, 1.6);
  // 銀のボタンライン（暗い部屋でも胴体を視認しやすく）
  ctx.fillStyle = '#d8d0e8';
  circ(ctx, 0, -16, 0.9);
  ctx.fill();
  circ(ctx, 0, -13, 0.9);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-3.4, -27);
  ctx.lineTo(0, -18.5);
  ctx.lineTo(3.4, -27);
  ctx.closePath();
  ctx.fillStyle = p.c('#f4ecd8');
  ctx.fill();
  // 赤いブローチ
  circ(ctx, 0, -22, 1.7);
  ctx.fillStyle = '#e0304a';
  ctx.fill();
  // 立てえり
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 4, -27);
    ctx.lineTo(s * 12, -37);
    ctx.lineTo(s * 8, -27);
    ctx.closePath();
    p.fill(lining, 1.2);
  }
  // 頭
  const hy = -34;
  ell(ctx, 0, hy, 8.5, 8.8);
  p.fill(skin, 1.7);
  // 尖った耳
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 7.5, hy - 1);
    ctx.lineTo(s * 12, hy - 4.5);
    ctx.lineTo(s * 7.8, hy + 2.5);
    ctx.closePath();
    p.fill(skin, 1.2);
  }
  // オールバックの髪（富士額）
  ctx.beginPath();
  ctx.moveTo(-8.6, hy - 1);
  ctx.quadraticCurveTo(-9, hy - 10, 0, hy - 10.5);
  ctx.quadraticCurveTo(9, hy - 10, 8.6, hy - 1);
  ctx.lineTo(5, hy - 5);
  ctx.lineTo(0, hy - 2.5);
  ctx.lineTo(-5, hy - 5);
  ctx.closePath();
  p.fill(hair, 1.4);
  if (look.rare) crownAt(p, 0, hy - 9.8, 0.9);
  // 顔
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  if ((mood === 'normal' || mood === 'smug' || mood === 'evil' || mood === 'determined') && !p.blink()) {
    for (const ex of [-3.2, 3.2]) {
      ell(ctx, ex, hy + 0.5, 1.9, 1.5);
      ctx.fillStyle = '#e0304a';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    // 眉
    ctx.beginPath();
    ctx.moveTo(-5.5, hy - 2.6);
    ctx.lineTo(-1.5, hy - 1.6);
    ctx.moveTo(5.5, hy - 2.6);
    ctx.lineTo(1.5, hy - 1.6);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else {
    const saved = p.mood;
    p.mood = mood;
    eyes(p, -3.2, 3.2, hy + 0.5, 1.9);
    p.mood = saved;
  }
  // 口元と牙
  ctx.beginPath();
  ctx.moveTo(-2.4, hy + 4.4);
  ctx.quadraticCurveTo(0, hy + (mood === 'sad' ? 3.6 : 5.6), 2.4, hy + 4.4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const fx of [-1.4, 1.4]) {
    ctx.beginPath();
    ctx.moveTo(fx - 0.7, hy + 4.7);
    ctx.lineTo(fx, hy + 6.6);
    ctx.lineTo(fx + 0.7, hy + 4.7);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  // 手前の腕（マントをひるがえす）
  const tk = p.pose.tool ?? 'none';
  let armA = 0.3;
  if (mv) armA = legA * 0.9;
  else if (a === 'work') armA = -1.0 + Math.sin(t * 5) * 0.3;
  else if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.6) % 1;
    armA = sw < 0.25 ? -2.4 : -1.2;
  } else if (a === 'idle' || a === 'guard') armA = -0.9 + Math.sin(t * 1.2) * 0.15;
  const hand = arm(p, 5, -24, 9, 3.4, armA, coat, skin);
  if (a === 'work' && tk !== 'none') tool(p, tk, hand.x, hand.y, armA + 1.3, 0.8);
  if (a === 'fight') {
    // 赤い斬撃
    ctx.strokeStyle = 'rgba(255,80,110,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(hand.x + 2, hand.y, 6, -1.2, 0.6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- ケルベロス
function cerberus(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const fur = look.rare ? '#e8c060' : CERB_FUR[look.variant % CERB_FUR.length];
  const dark = shade(fur, -0.22);
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 15 : 10);
  const legA = mv ? Math.sin(wp) * 0.55 : 0;
  const bob = mv ? -Math.abs(Math.sin(wp)) * 1.4 : Math.sin(t * 2) * 0.4;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  ctx.save();
  ctx.translate(lungeX(p), 0);
  // しっぽ（へびのように揺れる）
  const tw = Math.sin(t * 4 + look.variant) * 3;
  ctx.beginPath();
  ctx.moveTo(-15, -17 + bob);
  ctx.quadraticCurveTo(-25, -22 + tw, -24, -32 + tw);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = p.c(dark);
  ctx.lineWidth = 3.2;
  ctx.stroke();
  // 脚（4本）
  const legs: [number, number, string][] = [
    [-12, legA, dark],
    [6, -legA, dark],
    [-8, -legA, fur],
    [10, legA, fur],
  ];
  for (const [lx, la, c] of legs) {
    if (sit && lx < 0) leg(p, lx, -9, 6, 5, -1.3, c, shade(c, -0.15));
    else leg(p, lx, -11, 10, 5, la, c, shade(c, -0.15));
  }
  // 胴
  ctx.save();
  ctx.translate(0, bob + (sit ? 3 : 0));
  ell(ctx, -2, -17, 17, 9.5);
  p.fill(fur, 1.8);
  ell(ctx, 2, -13, 9, 4.5);
  ctx.fillStyle = p.c(shade(fur, 0.12));
  ctx.fill();
  // 三つの頭（奥・左、奥・右、手前・中央）
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  const quarrel = mood === 'angry';
  const heads: [number, number, number, number][] = [
    [6, -36, 0.85, quarrel ? -0.35 : 0.15], // 奥
    [17, -30, 0.85, quarrel ? 0.35 : 0.05], // 右
    [10, -26, 1, 0], // 手前
  ];
  heads.forEach(([hx, hy, s, rot], i) => {
    const nod = Math.sin(t * 3 + i * 1.9) * (a === 'fight' ? 1.6 : 0.6);
    ctx.save();
    ctx.translate(hx, hy + nod);
    ctx.rotate(rot);
    ctx.scale(s, s);
    // 首輪（トゲつき）
    ctx.beginPath();
    ctx.roundRect(-6, 5, 12, 3.4, 1.5);
    p.fill('#c43a4a', 1.1);
    ctx.fillStyle = '#e8e0d0';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 3.6 - 1.1, 5);
      ctx.lineTo(k * 3.6, 2.6);
      ctx.lineTo(k * 3.6 + 1.1, 5);
      ctx.fill();
    }
    // 耳
    ctx.beginPath();
    ctx.moveTo(-5.5, -4);
    ctx.lineTo(-4, -12);
    ctx.lineTo(0, -6);
    ctx.closePath();
    p.fill(dark, 1.2);
    ctx.beginPath();
    ctx.moveTo(1, -6);
    ctx.lineTo(4.5, -12.5);
    ctx.lineTo(6, -3.5);
    ctx.closePath();
    p.fill(dark, 1.2);
    // 頭とマズル
    ell(ctx, 0, -1, 7.2, 6.6);
    p.fill(fur, 1.5);
    if (look.rare && i === 0) crownAt(p, 0, -7.2, 0.9);
    ell(ctx, 5.5, 1.6, 4.6, 3.4);
    p.fill(shade(fur, 0.1), 1.3);
    ell(ctx, 9.3, 0.6, 1.5, 1.2);
    ctx.fillStyle = INK;
    ctx.fill();
    // 目
    const saved = p.mood;
    p.mood = i === 2 ? mood : quarrel ? 'angry' : mood;
    if (p.mood === 'normal' && !p.blink()) {
      ell(ctx, 1.5, -2.5, 1.5, 1.7);
      ctx.fillStyle = '#ffcf3a';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ell(ctx, 1.8, -2.5, 0.6, 1.2);
      ctx.fillStyle = INK;
      ctx.fill();
    } else eyes(p, 1.5, 1.5, -2.5, 1.6);
    p.mood = saved;
    // 口（戦闘・ケンカ中は牙をむく）
    if (a === 'fight' || quarrel || a === 'eat') {
      ctx.beginPath();
      ctx.moveTo(3, 3.4);
      ctx.lineTo(9.5, 3.2);
      ctx.lineTo(8.5, 5.6);
      ctx.lineTo(3.5, 5.4);
      ctx.closePath();
      p.fill('#7a1e2e', 1);
      ctx.fillStyle = '#ffffff';
      for (const fx of [5, 7.5]) {
        ctx.beginPath();
        ctx.moveTo(fx - 0.7, 3.3);
        ctx.lineTo(fx, 4.8);
        ctx.lineTo(fx + 0.7, 3.3);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(4, 3.6);
      ctx.quadraticCurveTo(6.5, 4.8, 9, 3);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      if (i === 2 && (mood === 'happy' || mood === 'normal')) {
        ell(ctx, 6.5, 5.2, 1.4, 1.8);
        ctx.fillStyle = '#ff7f9a';
        ctx.fill();
      }
    }
    ctx.restore();
  });
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- 第2弾：ミノタウロス・スケルトン・サキュバス
function faceEyes(p: Painter, x1: number, x2: number, y: number, r: number, a: Pose['anim']): void {
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  const saved = p.mood;
  p.mood = mood;
  eyes(p, x1, x2, y, r);
  p.mood = saved;
}

function armAngle(p: Painter, mv: boolean, legA: number): number {
  const a = p.pose.anim;
  const t = p.t;
  if (mv) return legA * 0.9;
  if (a === 'work') return -1.0 + Math.sin(t * 5) * 0.35;
  if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.6) % 1;
    return sw < 0.25 ? -2.5 : -1.1;
  }
  if (a === 'cheer') return -2.8;
  if (a === 'idle' || a === 'guard') return 0.2 + Math.sin(t * 1.2) * 0.1;
  return 0.3;
}

function minotaur(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const lying = isLying(p);
  const fur = look.rare ? '#e0b050' : MINO_FUR[look.variant % MINO_FUR.length];
  const dark = shade(fur, -0.25);
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 13 : 8);
  const legA = mv ? Math.sin(wp) * 0.5 : 0;
  let bob = lying ? 0 : mv ? -Math.abs(Math.sin(wp)) * 1.6 : Math.sin(t * 1.6) * 0.5;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  if (sit) bob = 5;
  ctx.save();
  ctx.translate(lungeX(p) * 1.4, 0);
  // しっぽ
  const tw = lying ? 0 : Math.sin(t * 3 + look.variant) * 2;
  ctx.beginPath();
  if (lying) {
    ctx.moveTo(-7, -14);
    ctx.quadraticCurveTo(-9.5, -10, -7, -4);
  } else {
    ctx.moveTo(-9, -14 + bob);
    ctx.quadraticCurveTo(-17, -10 + tw, -16, -2 + tw);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = p.c(dark);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  circ(ctx, lying ? -7 : -16, lying ? -3 : -1 + tw, 2.2);
  p.fill(shade(dark, -0.2), 1);
  // 脚（ひづめ）
  if (sit) {
    leg(p, -5, -10, 9, 6, -1.35, dark, '#2a2220');
    leg(p, 5, -10, 9, 6, -1.25, dark, '#2a2220');
  } else {
    leg(p, -5, -13, 12, 6, legA, dark, '#2a2220');
    leg(p, 5, -13, 12, 6, -legA, dark, '#2a2220');
  }
  ctx.save();
  ctx.translate(0, bob);
  arm(p, -10, -30, 12, 5.5, mv ? -legA * 0.8 : 0.25, fur, dark);
  // 胴：たくましい上半身と腰布
  ctx.beginPath();
  ctx.roundRect(-11, -34, 22, 23, 8);
  p.fill(fur, 1.7);
  ctx.beginPath();
  ctx.ellipse(0, -24, 7, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = p.c(shade(fur, 0.15));
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11, -15);
  ctx.lineTo(11, -15);
  ctx.lineTo(8, -7);
  ctx.lineTo(-8, -7);
  ctx.closePath();
  p.fill('#7a5a3a', 1.3);
  ctx.fillStyle = '#c8a040';
  ctx.fillRect(-11, -16.5, 22, 2.5);
  // 頭（牛）
  const hy = -40;
  // 角
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 6, hy - 5);
    ctx.quadraticCurveTo(s * 16, hy - 6, s * 15, hy - 15);
    ctx.quadraticCurveTo(s * 12, hy - 9, s * 5, hy - 2);
    ctx.closePath();
    p.fill('#f2e6c8', 1.2);
  }
  // 耳
  for (const s of [-1, 1]) {
    ell(ctx, s * 10.5, hy - 1, 4, 2);
    p.fill(fur, 1.1);
  }
  ell(ctx, 0, hy, 9, 9);
  p.fill(fur, 1.7);
  // 鼻づら
  ell(ctx, 1, hy + 5, 6.5, 4.2);
  p.fill('#e8b0a0', 1.3);
  ctx.fillStyle = INK;
  circ(ctx, -1.2, hy + 5, 0.9);
  ctx.fill();
  circ(ctx, 3.2, hy + 5, 0.9);
  ctx.fill();
  // 鼻輪
  ctx.beginPath();
  ctx.arc(1, hy + 8, 2.4, 0.2, Math.PI - 0.2);
  ctx.strokeStyle = '#e8c040';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  faceEyes(p, -3.5, 4.5, hy - 2, 1.7, a);
  // 前髪（もじゃ）
  ctx.beginPath();
  ctx.moveTo(-5, hy - 8);
  ctx.quadraticCurveTo(-2, hy - 4, 0, hy - 8);
  ctx.quadraticCurveTo(2, hy - 4, 5, hy - 8);
  ctx.quadraticCurveTo(0, hy - 11, -5, hy - 8);
  p.fill(dark, 1);
  if (look.rare) crownAt(p, 0, hy - 9.5);
  // 手前の腕（斧）
  const armA = armAngle(p, mv, legA);
  const hand = arm(p, 10, -30, 12, 5.5, armA, fur, dark);
  const tk = p.pose.tool ?? 'none';
  if (a === 'work' && tk !== 'none') tool(p, tk, hand.x, hand.y, armA + 1.3, 1);
  else if (a === 'fight' || a === 'guard') {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(armA + 1.5);
    ctx.beginPath();
    ctx.roundRect(-1.2, -16, 2.4, 22, 1);
    p.fill('#7a5030', 1);
    ctx.beginPath();
    ctx.moveTo(1, -15);
    ctx.quadraticCurveTo(10, -16, 9, -7);
    ctx.lineTo(1, -8);
    ctx.closePath();
    p.fill('#cfd6e0', 1.1);
    ctx.restore();
  }
  // 暴れているときは鼻息
  if (p.mood === 'angry' && Math.sin(t * 6) > 0) {
    for (const s of [-1, 1]) {
      circ(ctx, 1 + s * 6, hy + 7, 1.8);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.restore();
}

function skeleton(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const bone = look.rare ? '#ffe9a0' : SKEL_BONE[look.variant % SKEL_BONE.length];
  const cloth = SKEL_CLOTH[(look.variant >> 1) % SKEL_CLOTH.length];
  // 骨がバラバラ（crumbleトラブル専用：床に散らばった骨とガタガタ震える頭蓋骨）
  if (a === 'crumble') {
    const j = Math.sin(t * 22) * 0.55;
    const looseBone = (x: number, y: number, len: number, ang: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(len / 2, 0);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = p.c(bone);
      ctx.lineWidth = 2.1;
      ctx.stroke();
      circ(ctx, -len / 2, 0, 1.9);
      p.fill(bone, 0.95);
      circ(ctx, len / 2, 0, 1.9);
      p.fill(bone, 0.95);
      ctx.restore();
    };
    // 落ちた腰布
    ctx.beginPath();
    ctx.moveTo(-13, -3);
    ctx.quadraticCurveTo(-3, -8, 6, -4);
    ctx.lineTo(4, -1);
    ctx.lineTo(-11, -1);
    ctx.closePath();
    p.fill(cloth, 1.1);
    // 散らばった手足の骨
    looseBone(-13, -3.5, 11, -0.22);
    looseBone(13, -3, 10, 0.25);
    looseBone(-2, -2.5, 12, 0.08);
    // 転がったあばら骨
    ctx.save();
    ctx.translate(-6, -7.5);
    ctx.rotate(-0.42);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.strokeStyle = p.c(bone);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const ry = -4.5 + i * 3.2;
      ctx.beginPath();
      ctx.moveTo(-5 + i * 0.5, ry + 1);
      ctx.quadraticCurveTo(0, ry - 2, 5 - i * 0.5, ry + 1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.strokeStyle = p.c(bone);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
    // 転がった頭蓋骨（目を回している）
    ctx.save();
    ctx.translate(6 + j * 0.6, -10.5);
    ctx.rotate(0.28 + Math.sin(t * 9) * 0.06);
    ell(ctx, 0, 0, 8.5, 8);
    p.fill(bone, 1.7);
    ctx.beginPath();
    ctx.roundRect(-5, 4, 10, 4.5, 2);
    p.fill(bone, 1.3);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 2.5, 5);
      ctx.lineTo(i * 2.5, 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    faceEyes(p, -3.2, 3.2, 0, 1.8, 'ko');
    ctx.beginPath();
    ctx.moveTo(0, 2.2);
    ctx.lineTo(-1, 3.8);
    ctx.lineTo(1, 3.8);
    ctx.closePath();
    ctx.fillStyle = '#2a2430';
    ctx.fill();
    ctx.restore();
    return;
  }
  const lying = isLying(p);
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 14 : 9);
  const legA = mv ? Math.sin(wp) * 0.55 : 0;
  let bob = lying ? 0 : mv ? -Math.abs(Math.sin(wp)) * 1.2 : Math.sin(t * 2) * 0.3;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  if (sit) bob = 4;
  const rattle = !lying && mv ? Math.sin(t * 30) * 0.4 : 0;
  ctx.save();
  ctx.translate(lungeX(p), 0);
  const boneLimb = (x: number, y: number, len: number, ang: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = p.c(bone);
    ctx.lineWidth = 2;
    ctx.stroke();
    circ(ctx, 0, len, 2);
    p.fill(bone, 1);
    ctx.restore();
  };
  // 脚
  if (sit) {
    boneLimb(-3, -9, 9, -1.35);
    boneLimb(3, -9, 9, -1.25);
  } else {
    boneLimb(-3, -12, 11, legA);
    boneLimb(3, -12, 11, -legA);
  }
  ctx.save();
  ctx.translate(rattle, bob);
  boneLimb(-5, -25, 10, mv ? -legA * 0.8 + 0.3 : 0.3);
  // 骨盤
  ctx.beginPath();
  ctx.roundRect(-5, -15, 10, 4, 2);
  p.fill(bone, 1.2);
  // 背骨とあばら
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.lineTo(0, -14);
  ctx.stroke();
  ctx.strokeStyle = p.c(bone);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const y = -25 + i * 3.5;
    ctx.beginPath();
    ctx.moveTo(-5.5 + i * 0.6, y + 1);
    ctx.quadraticCurveTo(0, y - 2, 5.5 - i * 0.6, y + 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = p.c(bone);
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  // ぼろぼろの腰布
  ctx.beginPath();
  ctx.moveTo(-6, -14);
  ctx.lineTo(6, -14);
  ctx.lineTo(5, -8);
  ctx.lineTo(2, -10);
  ctx.lineTo(0, -7);
  ctx.lineTo(-3, -10);
  ctx.lineTo(-6, -8);
  ctx.closePath();
  p.fill(cloth, 1.1);
  // ずがいこつ
  const hy = -34;
  ell(ctx, 0, hy, 8.5, 8);
  p.fill(bone, 1.7);
  ctx.beginPath();
  ctx.roundRect(-5, hy + 4, 10, 5, 2);
  p.fill(bone, 1.3);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 2.5, hy + 5);
    ctx.lineTo(i * 2.5, hy + 8.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  // 目の穴（気分で変わる）
  const mood = a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : p.mood;
  if (mood === 'sleep' || mood === 'dizzy') {
    faceEyes(p, -3.2, 3.2, hy, 1.8, a);
  } else {
    for (const ex of [-3.2, 3.2]) {
      ell(ctx, ex, hy, 2.4, mood === 'shock' ? 2.8 : 2.2);
      ctx.fillStyle = '#2a2430';
      ctx.fill();
      circ(ctx, ex + 0.5, hy - 0.4, 0.8);
      ctx.fillStyle = mood === 'angry' ? '#ff6a5a' : '#bfe8ff';
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.moveTo(0, hy + 2.2);
  ctx.lineTo(-1, hy + 3.8);
  ctx.lineTo(1, hy + 3.8);
  ctx.closePath();
  ctx.fillStyle = '#2a2430';
  ctx.fill();
  if (look.rare) crownAt(p, 0, hy - 7.8, 0.9);
  // 手前の腕
  const armA = armAngle(p, mv, legA);
  boneLimb(5, -25, 10, armA);
  const hx = 5 - Math.sin(armA) * 10;
  const hyy = -25 + Math.cos(armA) * 10;
  const tk = p.pose.tool ?? 'none';
  if (a === 'work' && tk !== 'none') tool(p, tk, hx, hyy, armA + 1.3, 0.8);
  else if (a === 'fight' || a === 'guard') {
    ctx.save();
    ctx.translate(hx, hyy);
    ctx.rotate(armA + 1.4);
    ctx.beginPath();
    ctx.moveTo(-1.2, 2);
    ctx.lineTo(-1.2, -14);
    ctx.lineTo(0, -16);
    ctx.lineTo(1.2, -14);
    ctx.lineTo(1.2, 2);
    ctx.closePath();
    p.fill('#b8bec8', 1);
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(-3, 0, 6, 1.6);
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

function succubus(p: Painter, look: MonLook): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const lying = isLying(p);
  const hair = look.rare ? '#ffe070' : SUCC_HAIR[look.variant % SUCC_HAIR.length];
  const dress = look.rare ? '#e0a020' : SUCC_DRESS[(look.variant >> 1) % SUCC_DRESS.length];
  const skin = SUCC_SKIN[(look.variant >> 2) % SUCC_SKIN.length];
  const mv = moving(p);
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 14 : 9);
  const legA = mv ? Math.sin(wp) * 0.45 : 0;
  let bob = lying ? 0 : mv ? -Math.abs(Math.sin(wp)) * 1.2 : Math.sin(t * 2) * 0.6;
  const sit = a === 'eat' || a === 'bathe' || a === 'sit' || a === 'rest';
  if (sit) bob = 4;
  ctx.save();
  ctx.translate(lungeX(p), 0);
  // コウモリの羽（ぱたぱた／寝ているときはたたむ）
  const flap = lying ? 0 : Math.sin(t * (mv ? 10 : 3)) * 0.25;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * (lying ? 2 : 3), -24 + bob);
    if (lying) {
      ctx.rotate(s * -0.55);
      ctx.scale(0.45, 0.65);
    } else {
      ctx.rotate(s * (0.2 + flap));
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * 8, -12, s * 16, -10);
    ctx.lineTo(s * 13, -5);
    ctx.lineTo(s * 15, -1);
    ctx.lineTo(s * 10, 1);
    ctx.lineTo(s * 9, 5);
    ctx.closePath();
    p.fill('#56346a', 1.2);
    ctx.restore();
  }
  // しっぽ（先がハート）
  const tw = lying ? 0 : Math.sin(t * 2.5 + look.variant) * 3;
  ctx.beginPath();
  if (lying) {
    ctx.moveTo(-3, -12);
    ctx.quadraticCurveTo(-7.5, -7, -6, -14);
  } else {
    ctx.moveTo(-3, -12 + bob);
    ctx.quadraticCurveTo(-14, -6 + tw, -15, -16 + tw);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#56346a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.save();
  ctx.translate(lying ? -6 : -15, lying ? -16 : -19 + tw);
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.bezierCurveTo(-4, 0, -2.5, -3, 0, -1.2);
  ctx.bezierCurveTo(2.5, -3, 4, 0, 0, 3);
  p.fill('#ff5a9a', 0.9);
  ctx.restore();
  // 脚（ブーツ）
  if (sit) {
    leg(p, -2.5, -9, 8, 3.4, -1.35, skin, '#3a1e3a');
    leg(p, 2.5, -9, 8, 3.4, -1.25, skin, '#3a1e3a');
  } else {
    leg(p, -2.5, -12, 11, 3.4, legA, skin, '#3a1e3a');
    leg(p, 2.5, -12, 11, 3.4, -legA, skin, '#3a1e3a');
  }
  ctx.save();
  ctx.translate(0, bob);
  arm(p, -5, -25, 9, 3, mv ? -legA * 0.8 : 0.3, dress, skin);
  // ワンピース
  ctx.beginPath();
  ctx.moveTo(-5.5, -27);
  ctx.lineTo(5.5, -27);
  ctx.lineTo(9, -10);
  ctx.quadraticCurveTo(0, -8, -9, -10);
  ctx.closePath();
  p.fill(dress, 1.6);
  ctx.fillStyle = 'rgba(255,235,245,0.34)';
  ctx.fillRect(-5, -19, 10, 1.5);
  // 裾と襟のアクセント（暗い部屋でもシルエットが立つように）
  ctx.strokeStyle = 'rgba(255,215,240,0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-8, -11);
  ctx.quadraticCurveTo(0, -9.2, 8, -11);
  ctx.stroke();
  // 頭
  const hy = -34;
  // 後ろ髪
  ctx.beginPath();
  ctx.moveTo(-9, hy - 2);
  ctx.quadraticCurveTo(-11, hy + 12, -6, hy + 14);
  ctx.lineTo(6, hy + 14);
  ctx.quadraticCurveTo(11, hy + 12, 9, hy - 2);
  ctx.closePath();
  p.fill(hair, 1.4);
  ell(ctx, 0, hy, 8, 8.2);
  p.fill(skin, 1.6);
  // 前髪
  ctx.beginPath();
  ctx.moveTo(-8.5, hy + 1);
  ctx.quadraticCurveTo(-9, hy - 10, 0, hy - 9.5);
  ctx.quadraticCurveTo(9, hy - 10, 8.5, hy + 1);
  ctx.quadraticCurveTo(4, hy - 5, 1, hy - 3);
  ctx.quadraticCurveTo(-3, hy - 5, -8.5, hy + 1);
  p.fill(hair, 1.3);
  // 小さな角
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 3.5, hy - 8.5);
    ctx.quadraticCurveTo(s * 6, hy - 14, s * 8, hy - 15);
    ctx.quadraticCurveTo(s * 7, hy - 11, s * 6.5, hy - 7.5);
    ctx.closePath();
    p.fill('#3a2440', 1);
  }
  if (look.rare) crownAt(p, 0, hy - 9, 0.9);
  faceEyes(p, -3, 3, hy + 0.5, 1.9, a);
  blush(p, -5, 5, hy + 3.5, 1.8);
  if (a === 'eat') mouth(p, 0, hy + 5, 3.5, 'chew');
  else if (p.mood === 'smug' || p.mood === 'happy' || p.mood === 'normal') mouth(p, 0, hy + 4.6, 3.5);
  else mouth(p, 0, hy + 4.8, 3.2);
  // 手前の腕
  const armA = armAngle(p, mv, legA);
  const hand = arm(p, 5, -25, 9, 3, armA, dress, skin);
  const tk = p.pose.tool ?? 'none';
  if (a === 'work' && tk !== 'none') tool(p, tk, hand.x, hand.y, armA + 1.3, 0.8);
  if (a === 'fight') {
    // 投げキッス
    ctx.save();
    ctx.translate(hand.x + 6, hand.y - 3);
    ctx.beginPath();
    ctx.moveTo(0, 2.5);
    ctx.bezierCurveTo(-3.5, 0, -2, -3, 0, -1);
    ctx.bezierCurveTo(2, -3, 3.5, 0, 0, 2.5);
    ctx.fillStyle = '#ff5a9a';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

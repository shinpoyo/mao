// 人型キャラクター：勇者たち、魔界の客、魔王、執事ホネガワなどの登場人物。
import type { GuestKind, HeroClassKey } from '../../sim/types';
import { INK, circ, ell, rgba, shade } from '../colors';
import { Painter, arm, blush, eyes, leg, mouth, walkPhase, type Pose } from './common';

const SKINS = ['#f6d2b0', '#eec39a', '#d9a57a', '#f9dcc4', '#b07a52', '#e8b896'];
const HAIRS = ['#5a3a2a', '#2a2a35', '#c9772e', '#e8c46a', '#7a4a2a', '#a33a2a', '#c8c8d8'];

type HairStyle = 'spiky' | 'short' | 'long' | 'bob' | 'none';
type Hat = 'wizard' | 'mitre' | 'hood' | 'bandana' | 'circlet' | 'crown' | 'beret' | 'tiara' | 'none';
type Helmet = 'horned' | 'full' | 'none';
type Weapon = 'sword' | 'greatsword' | 'dagger' | 'staff' | 'holystaff' | 'woodsword' | 'holysword' | 'lute' | 'rapier' | 'bow' | 'none';
type Shield = 'pot' | 'kite' | 'round' | 'none';

interface HumanSpec {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  top: string;
  trim: string;
  pants: string;
  shoes: string;
  robe: boolean;
  cape: string | null;
  helmet: Helmet;
  hat: Hat;
  hatColor: string;
  weapon: Weapon;
  orb: string;
  shield: Shield;
  shieldColor: string;
  mask: string | null;
  pack: boolean;
  size: number;
  aura: string | null;
}

export const HERO_SCALE: Record<HeroClassKey, number> = {
  novice: 0.95,
  warrior: 1.02,
  thief: 0.97,
  mage: 0.97,
  cleric: 0.97,
  knight: 1.08,
  hero: 1.06,
  legend: 1.16,
  bard: 0.98,
  princess: 1.04,
  archer: 0.98,
  ninja: 0.96,
};

export function heroSpec(cls: HeroClassKey, variant: number): HumanSpec {
  const skin = SKINS[variant % SKINS.length];
  const hair = HAIRS[(variant >> 3) % HAIRS.length];
  const base: HumanSpec = {
    skin,
    hair,
    hairStyle: 'short',
    top: '#c9a06a',
    trim: '#8a6a40',
    pants: '#6a5a4a',
    shoes: '#4a3a2a',
    robe: false,
    cape: null,
    helmet: 'none',
    hat: 'none',
    hatColor: '#d9463a',
    weapon: 'sword',
    orb: '#8af0ff',
    shield: 'none',
    shieldColor: '#3a5ad0',
    mask: null,
    pack: false,
    size: HERO_SCALE[cls],
    aura: null,
  };
  switch (cls) {
    case 'novice':
      return { ...base, hat: 'bandana', weapon: 'woodsword', shield: 'pot' };
    case 'warrior':
      return { ...base, helmet: 'horned', top: '#9aa6b8', trim: '#5f6a80', pants: '#5a4a3a', cape: '#c23a3a', weapon: 'greatsword' };
    case 'thief':
      return { ...base, hat: 'hood', hatColor: '#4a7a4a', mask: '#2f4f3a', top: '#3f5f45', trim: '#2a3a2a', pants: '#2f3f35', weapon: 'dagger', pack: true };
    case 'mage':
      return {
        ...base,
        hat: 'wizard',
        hatColor: ['#3a5ad0', '#7a3ad0', '#2a8a7a'][variant % 3],
        robe: true,
        top: ['#3a5ad0', '#7a3ad0', '#2a8a7a'][variant % 3],
        trim: '#ffd447',
        hairStyle: 'long',
        hair: ['#c8c8d8', '#7a4a9a', '#3a3a5a', '#e8c46a'][variant % 4],
        weapon: 'staff',
        orb: ['#8af0ff', '#ff9af0', '#aaff8a'][variant % 3],
      };
    case 'cleric':
      return { ...base, hat: 'mitre', hatColor: '#ffffff', robe: true, top: '#f4f0e6', trim: '#e8b64a', hairStyle: 'bob', weapon: 'holystaff' };
    case 'knight':
      return {
        ...base,
        helmet: 'full',
        top: '#c9d1dc',
        trim: '#e8b64a',
        pants: '#8a93a3',
        shoes: '#5a6070',
        cape: '#3a5ad0',
        weapon: 'sword',
        shield: 'kite',
        shieldColor: '#3a5ad0',
      };
    case 'hero':
      return {
        ...base,
        hairStyle: 'spiky',
        hair: ['#f2c43a', '#c9772e', '#2a2a35', '#a33a2a'][variant % 4],
        hat: 'circlet',
        top: '#3a6ad0',
        trim: '#e8e8f0',
        pants: '#4a4a5a',
        cape: '#d0303a',
        weapon: 'sword',
        shield: 'round',
        shieldColor: '#c9d1dc',
      };
    case 'legend':
      return {
        ...base,
        hairStyle: 'spiky',
        hair: '#fff1a8',
        hat: 'circlet',
        top: '#f2c43a',
        trim: '#ffffff',
        pants: '#e8e0c8',
        shoes: '#a88a3a',
        cape: '#ffffff',
        weapon: 'holysword',
        aura: '#fff3b0',
      };
    case 'bard':
      return {
        ...base,
        hat: 'beret',
        hatColor: ['#2a8a5a', '#a33a7a', '#3a5ad0'][variant % 3],
        top: ['#e8a23a', '#d0504a', '#5a8ad0'][variant % 3],
        trim: '#fff1c8',
        pants: '#5a3a5a',
        shoes: '#6a3a2a',
        cape: '#7a3ad0',
        weapon: 'lute',
        hairStyle: 'bob',
      };
    case 'princess':
      return {
        ...base,
        hairStyle: 'long',
        hair: ['#f2c43a', '#e8c46a', '#c9772e'][variant % 3],
        skin: '#f9dcc4',
        hat: 'tiara',
        top: '#e8eef6',
        trim: '#ff8ac0',
        pants: '#d8dfe8',
        shoes: '#b06a8a',
        cape: '#ff7ab0',
        weapon: 'rapier',
        shield: 'kite',
        shieldColor: '#ff7ab0',
      };
    case 'archer':
      return {
        ...base,
        hat: 'hood',
        hatColor: ['#7a5a2a', '#3a6a3a', '#8a3a2a'][variant % 3],
        top: ['#5a8a4a', '#8a6a3a', '#4a6a8a'][variant % 3],
        trim: '#d8c090',
        pants: '#5a4a32',
        shoes: '#4a3020',
        weapon: 'bow',
        pack: true,
      };
    case 'ninja':
      return {
        ...base,
        hat: 'hood',
        hatColor: '#2a2a3a',
        mask: '#2a2a3a',
        top: '#2e3446',
        trim: '#c83a3a',
        pants: '#262a38',
        shoes: '#1a1c24',
        weapon: 'dagger',
        hairStyle: 'none',
      };
  }
}

export interface HeroLook {
  cls: HeroClassKey;
  variant: number;
  boss: boolean;
  prisoner?: boolean;
}

export function drawHero(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, look: HeroLook, pose: Pose): void {
  const spec = heroSpec(look.cls, look.variant);
  if (look.prisoner) {
    spec.top = '#e8e8e8';
    spec.trim = '#3a3a3a';
    spec.weapon = 'none';
    spec.shield = 'none';
    spec.cape = null;
    spec.pack = false;
    spec.aura = null;
    if (spec.helmet !== 'none') {
      spec.helmet = 'none';
      spec.hairStyle = 'short';
    }
    if (spec.hat === 'wizard' || spec.hat === 'mitre') spec.hat = 'none';
  }
  ctx.save();
  ctx.translate(x, y);
  const s = spec.size * scale;
  ctx.scale(s * pose.facing, s);
  const p = new Painter(ctx, { ...pose, seed: pose.seed ?? look.variant });
  human(p, spec, look.prisoner === true);
  ctx.restore();
}

function human(p: Painter, sp: HumanSpec, prisoner: boolean): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  const mv = a === 'walk' || a === 'run' || a === 'panic' || a === 'carry';
  const wp = walkPhase(p, a === 'run' || a === 'panic' ? 15 : 10);
  const legA = mv ? Math.sin(wp) * 0.6 : 0;
  const sit = a === 'sit' || a === 'bathe' || a === 'eat' || a === 'rest';
  const lying = a === 'down' || a === 'ko' || a === 'sleep';
  let bob = mv ? -Math.abs(Math.sin(wp)) * 1.6 : Math.sin(t * 2.4 + p.seed) * 0.4;
  if (sit) bob = 4;
  if (lying) {
    ctx.translate(-4, -2);
    ctx.rotate(-Math.PI / 2 * 0.94);
    ctx.translate(0, 8);
  }
  let lx = 0;
  if (a === 'fight' || a === 'cast') {
    const sw = p.pose.swing ?? (t * 1.2) % 1;
    lx = sw < 0.14 ? (sw / 0.14) * 5 : sw < 0.45 ? 5 * (1 - (sw - 0.14) / 0.31) : 0;
  }
  ctx.save();
  ctx.translate(lx, 0);
  // オーラ
  if (sp.aura) {
    const r = 30 + Math.sin(t * 4) * 2;
    const g = ctx.createRadialGradient(0, -22, 4, 0, -22, r);
    g.addColorStop(0, rgba(sp.aura, 0.55));
    g.addColorStop(1, rgba(sp.aura, 0));
    ctx.fillStyle = g;
    circ(ctx, 0, -22, r);
    ctx.fill();
  }
  // マント
  if (sp.cape) {
    const fl = mv ? Math.sin(wp * 0.5) * 2 + 3 : Math.sin(t * 1.8) * 1;
    ctx.beginPath();
    ctx.moveTo(-5, -23 + bob);
    ctx.quadraticCurveTo(-10 - fl, -12 + bob, -12 - fl * 1.4, -1);
    ctx.lineTo(-3, -2);
    ctx.lineTo(3, -22 + bob);
    ctx.closePath();
    p.fill(sp.cape, 1.5);
  }
  // 背中の袋
  if (sp.pack) {
    ell(ctx, -8, -17 + bob, 5.5, 6.5);
    p.fill('#9a7a4a', 1.4);
  }
  // 脚
  if (!sp.robe || sit) {
    if (sit) {
      leg(p, -3, -6, 7.5, 4.4, -1.35, shade(sp.pants, -0.1), sp.shoes);
      leg(p, 3, -6, 7.5, 4.4, -1.25, sp.pants, sp.shoes);
    } else {
      leg(p, -3, -10, 9, 4.4, legA, shade(sp.pants, -0.1), sp.shoes);
      leg(p, 3, -10, 9, 4.4, -legA, sp.pants, sp.shoes);
    }
  } else {
    // ローブの裾から足先だけ
    const f = mv ? Math.sin(wp) * 2.5 : 0;
    ell(ctx, -2 + f, -0.5, 3, 1.8);
    p.fill(sp.shoes, 1.2);
    ell(ctx, 3 - f, -0.5, 3, 1.8);
    p.fill(sp.shoes, 1.2);
  }
  ctx.save();
  ctx.translate(0, bob);
  // 奥の腕と盾
  const backA = mv ? -legA * 0.7 : 0.3;
  const bh = arm(p, -5, -20, 8.5, 3.8, a === 'fight' ? -0.9 : backA, shade(sp.top, -0.15), shade(sp.skin, -0.1));
  // 胴
  if (sp.robe) {
    ctx.beginPath();
    ctx.moveTo(-6.5, -23);
    ctx.lineTo(6.5, -23);
    ctx.lineTo(9.5, -1);
    ctx.lineTo(-9.5, -1);
    ctx.closePath();
    p.fill(sp.top, 1.6);
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(0, -1);
    ctx.moveTo(-9.3, -3);
    ctx.lineTo(9.3, -3);
    ctx.strokeStyle = sp.trim;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(-7, -23, 14, 14, 5);
    p.fill(sp.top, 1.6);
    ctx.beginPath();
    ctx.moveTo(-6.8, -12);
    ctx.lineTo(6.8, -12);
    ctx.strokeStyle = sp.trim;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (prisoner) {
      ctx.strokeStyle = '#3a3a3a';
      ctx.lineWidth = 1.2;
      for (const yy of [-20, -16]) {
        ctx.beginPath();
        ctx.moveTo(-6.5, yy);
        ctx.lineTo(6.5, yy);
        ctx.stroke();
      }
    }
  }
  if (sp.shield !== 'none') shield(p, sp, bh.x + 3, bh.y - 4);
  // 頭
  const hy = -32;
  head(p, sp, hy);
  // 手前の腕と武器
  let armA = mv ? legA * 0.7 : -0.25;
  let wA = 0.4;
  if (a === 'fight') {
    const sw = p.pose.swing ?? (t * 1.2) % 1;
    if (sw < 0.14) {
      armA = -2.7 + (sw / 0.14) * 2.2;
      wA = armA + 1.4;
    } else if (sw < 0.45) {
      armA = -0.5;
      wA = 1.3;
    } else {
      armA = -2.4 + ((sw - 0.45) / 0.55) * 0.1;
      wA = -0.6;
    }
    if (sp.weapon === 'staff' || sp.weapon === 'holystaff' || sp.weapon === 'lute') {
      armA = -1.6;
      wA = 0.1;
    }
  } else if (a === 'cheer') {
    armA = -2.9;
    wA = 0;
  } else if (a === 'eat') {
    armA = -1.3 + Math.abs(Math.sin(t * 6)) * 0.4;
  } else if (a === 'carry') {
    armA = -0.2;
  } else if (a === 'panic') {
    armA = -2.6 + Math.sin(t * 20) * 0.4;
  }
  const hand = arm(p, 5, -20, 8.5, 3.8, armA, sp.top, sp.skin);
  if (!sit && !lying) weapon(p, sp, hand.x, hand.y, wA, a);
  if (a === 'eat') {
    // 骨付き肉
    ctx.save();
    ctx.translate(hand.x + 1, hand.y - 2);
    ctx.rotate(-0.6);
    ell(ctx, 0, -3, 3.5, 4.5);
    p.fill('#b5652d', 1.1);
    ctx.beginPath();
    ctx.roundRect(-0.8, 0, 1.6, 4, 0.8);
    p.fill('#f4ecd8', 0.8);
    ctx.restore();
  }
  if (a === 'carry') {
    ell(ctx, hand.x + 2, hand.y + 3, 5, 5.5);
    p.fill('#b08850', 1.3);
    circ(ctx, hand.x + 2, hand.y + 4, 2);
    p.fill('#ffd447', 0.9);
  }
  ctx.restore();
  ctx.restore();
}

function head(p: Painter, sp: HumanSpec, hy: number): void {
  const ctx = p.ctx;
  const a = p.pose.anim;
  const t = p.t;
  // 後ろ髪
  if (sp.hairStyle === 'long' && sp.helmet === 'none') {
    ctx.beginPath();
    ctx.moveTo(-9, hy - 4);
    ctx.quadraticCurveTo(-12, hy + 8, -8, hy + 13);
    ctx.lineTo(4, hy + 10);
    ctx.lineTo(4, hy - 6);
    ctx.closePath();
    p.fill(sp.hair, 1.3);
  }
  // フード（後ろ）
  if (sp.hat === 'hood') {
    circ(ctx, 0.5, hy, 12.5);
    p.fill(sp.hatColor, 1.6);
  }
  circ(ctx, 1, hy, 10.5);
  p.fill(sp.skin, 1.7);
  // 顔
  const mood = a === 'down' || a === 'ko' ? 'dizzy' : a === 'sleep' ? 'sleep' : a === 'panic' ? 'shock' : a === 'fight' ? 'determined' : p.mood;
  const saved = p.mood;
  p.mood = mood;
  if (sp.helmet === 'full') {
    // フルフェイスの兜
    ctx.beginPath();
    ctx.arc(1, hy, 11.2, 0, Math.PI * 2);
    p.fill(sp.top, 1.7);
    ctx.beginPath();
    ctx.roundRect(-3, hy - 3, 13, 3.2, 1.5);
    ctx.fillStyle = '#1e1a28';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ell(ctx, -3, hy - 6, 3, 2, -0.5);
    ctx.fill();
    // 羽飾り
    const sw = Math.sin(t * 3) * 1.5;
    ctx.beginPath();
    ctx.moveTo(0, hy - 10);
    ctx.quadraticCurveTo(-6, hy - 20 + sw, -14, hy - 15 + sw);
    ctx.quadraticCurveTo(-7, hy - 13, 0, hy - 8);
    ctx.closePath();
    p.fill('#d0303a', 1.2);
    p.mood = saved;
    return;
  }
  eyes(p, -1.5, 5, hy - 0.5, 2.2);
  if (sp.mask) {
    ctx.beginPath();
    ctx.moveTo(-6, hy + 2);
    ctx.lineTo(11, hy + 2);
    ctx.lineTo(10, hy + 7);
    ctx.quadraticCurveTo(2, hy + 11, -5, hy + 7);
    ctx.closePath();
    p.fill(sp.mask, 1.3);
  } else {
    if (a === 'eat') mouth(p, 2.5, hy + 5.5, 5, 'chew');
    else if (a === 'bathe') mouth(p, 2.5, hy + 5.5, 5, 'smile');
    else mouth(p, 2.5, hy + 5.5, 5.5);
    blush(p, -4.5, 8.5, hy + 3.5, 1.9);
  }
  p.mood = saved;
  // 髪
  if (sp.helmet === 'none') {
    switch (sp.hairStyle) {
      case 'spiky':
        ctx.beginPath();
        ctx.moveTo(-10, hy + 1);
        ctx.lineTo(-13, hy - 6);
        ctx.lineTo(-8, hy - 7);
        ctx.lineTo(-9, hy - 14);
        ctx.lineTo(-3, hy - 10);
        ctx.lineTo(0, hy - 16);
        ctx.lineTo(3, hy - 10);
        ctx.lineTo(9, hy - 13);
        ctx.lineTo(8, hy - 7);
        ctx.lineTo(12, hy - 5);
        ctx.lineTo(8, hy - 3);
        ctx.lineTo(4, hy - 6);
        ctx.lineTo(1, hy - 3);
        ctx.lineTo(-3, hy - 6);
        ctx.lineTo(-6, hy - 2);
        ctx.closePath();
        p.fill(sp.hair, 1.3);
        break;
      case 'short':
      case 'long':
      case 'bob':
        ctx.beginPath();
        ctx.moveTo(-10.5, hy + (sp.hairStyle === 'bob' ? 5 : 1));
        ctx.quadraticCurveTo(-12, hy - 13, 1, hy - 11.5);
        ctx.quadraticCurveTo(12, hy - 11, 11.5, hy - 2);
        ctx.quadraticCurveTo(7, hy - 7, 3, hy - 5);
        ctx.quadraticCurveTo(-1, hy - 8, -4, hy - 4);
        ctx.quadraticCurveTo(-6, hy - 2, -7, hy + 3);
        ctx.closePath();
        p.fill(sp.hair, 1.3);
        break;
      default:
        break;
    }
  }
  switch (sp.helmet) {
    case 'horned':
      ctx.beginPath();
      ctx.arc(1, hy - 1, 11.3, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      p.fill(sp.top, 1.6);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(1 + s * 8, hy - 7);
        ctx.quadraticCurveTo(1 + s * 15, hy - 10, 1 + s * 15, hy - 18);
        ctx.quadraticCurveTo(1 + s * 11, hy - 11, 1 + s * 5, hy - 10);
        ctx.closePath();
        p.fill('#f4ecd8', 1.2);
      }
      break;
    default:
      break;
  }
  switch (sp.hat) {
    case 'beret': {
      ctx.beginPath();
      ctx.ellipse(0, hy - 8, 13, 5, -0.15, 0, Math.PI * 2);
      p.fill(sp.hatColor, 1.4);
      const fl = Math.sin(t * 4) * 1.2;
      ctx.beginPath();
      ctx.moveTo(6, hy - 11);
      ctx.quadraticCurveTo(14, hy - 22 + fl, 20, hy - 20 + fl);
      ctx.quadraticCurveTo(14, hy - 15, 8, hy - 9);
      ctx.closePath();
      p.fill('#fff1c8', 1.1);
      break;
    }
    case 'tiara':
      ctx.beginPath();
      ctx.moveTo(-7, hy - 8.5);
      ctx.lineTo(-4, hy - 12);
      ctx.lineTo(-1, hy - 10);
      ctx.lineTo(1, hy - 15);
      ctx.lineTo(3, hy - 10);
      ctx.lineTo(6, hy - 12);
      ctx.lineTo(9, hy - 8.5);
      ctx.closePath();
      p.fill('#ffd447', 1.1);
      circ(ctx, 1, hy - 11.5, 1.6);
      p.fill('#ff5a9a', 0.8);
      break;
    case 'bandana': {
      ctx.beginPath();
      ctx.roundRect(-10, hy - 8, 21, 4.5, 2);
      p.fill(sp.hatColor, 1.3);
      const fl = Math.sin(t * 6) * 1.5;
      ctx.beginPath();
      ctx.moveTo(-9, hy - 6);
      ctx.lineTo(-15, hy - 3 + fl);
      ctx.lineTo(-14, hy - 8 + fl);
      ctx.closePath();
      p.fill(sp.hatColor, 1.1);
      break;
    }
    case 'circlet':
      ctx.beginPath();
      ctx.roundRect(-9.5, hy - 8.5, 20, 3, 1.5);
      p.fill('#ffd447', 1.1);
      circ(ctx, 6, hy - 7, 1.7);
      p.fill('#e0435a', 0.9);
      break;
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(-6, hy - 9);
      ctx.lineTo(-6, hy - 16);
      ctx.lineTo(-2, hy - 12);
      ctx.lineTo(1, hy - 18);
      ctx.lineTo(4, hy - 12);
      ctx.lineTo(8, hy - 16);
      ctx.lineTo(8, hy - 9);
      ctx.closePath();
      p.fill('#ffd447', 1.2);
      break;
    case 'wizard': {
      const bend = Math.sin(t * 2) * 1.5;
      ctx.beginPath();
      ctx.ellipse(1, hy - 7, 15, 3.6, 0, 0, Math.PI * 2);
      p.fill(sp.hatColor, 1.5);
      ctx.beginPath();
      ctx.moveTo(-8, hy - 8);
      ctx.quadraticCurveTo(-3, hy - 22, -6 + bend, hy - 30);
      ctx.quadraticCurveTo(4, hy - 22, 10, hy - 8);
      ctx.closePath();
      p.fill(sp.hatColor, 1.5);
      ctx.beginPath();
      ctx.moveTo(-8, hy - 9.5);
      ctx.quadraticCurveTo(1, hy - 12, 10, hy - 9.5);
      ctx.strokeStyle = sp.trim;
      ctx.lineWidth = 2;
      ctx.stroke();
      star(ctx, 2, hy - 16, 2.2, '#ffd447');
      break;
    }
    case 'mitre':
      ctx.beginPath();
      ctx.moveTo(-7, hy - 7);
      ctx.lineTo(-5, hy - 20);
      ctx.quadraticCurveTo(1, hy - 25, 7, hy - 20);
      ctx.lineTo(9, hy - 7);
      ctx.closePath();
      p.fill(sp.hatColor, 1.5);
      ctx.strokeStyle = '#e8b64a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(1, hy - 19);
      ctx.lineTo(1, hy - 10);
      ctx.moveTo(-2, hy - 15.5);
      ctx.lineTo(4, hy - 15.5);
      ctx.stroke();
      break;
    case 'hood':
      ctx.beginPath();
      ctx.moveTo(-11, hy + 4);
      ctx.quadraticCurveTo(-13, hy - 14, 2, hy - 12.5);
      ctx.quadraticCurveTo(13, hy - 12, 12, hy - 4);
      ctx.quadraticCurveTo(6, hy - 9, -1, hy - 8);
      ctx.quadraticCurveTo(-7, hy - 6, -8, hy + 4);
      ctx.closePath();
      p.fill(sp.hatColor, 1.4);
      break;
    default:
      break;
  }
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function shield(p: Painter, sp: HumanSpec, x: number, y: number): void {
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(x, y);
  switch (sp.shield) {
    case 'pot':
      ell(ctx, 0, 0, 6.5, 6.5);
      p.fill('#9aa0aa', 1.4);
      circ(ctx, 0, 0, 1.6);
      p.fill('#6a707a', 1);
      break;
    case 'round':
      circ(ctx, 0, 0, 7);
      p.fill(sp.shieldColor, 1.5);
      circ(ctx, 0, 0, 3);
      p.fill('#ffd447', 1.1);
      break;
    case 'kite':
      ctx.beginPath();
      ctx.moveTo(-6.5, -7);
      ctx.lineTo(6.5, -7);
      ctx.lineTo(6, 2);
      ctx.lineTo(0, 9.5);
      ctx.lineTo(-6, 2);
      ctx.closePath();
      p.fill(sp.shieldColor, 1.5);
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 5);
      ctx.moveTo(-4, -1.5);
      ctx.lineTo(4, -1.5);
      ctx.stroke();
      break;
    default:
      break;
  }
  ctx.restore();
}

function weapon(p: Painter, sp: HumanSpec, x: number, y: number, ang: number, a: Pose['anim']): void {
  const ctx = p.ctx;
  if (sp.weapon === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const blade = (len: number, w: number, color: string, glow: string | null) => {
    if (glow) {
      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.moveTo(-w / 2, -3);
    ctx.lineTo(-w / 2, -len);
    ctx.lineTo(0, -len - w * 0.9);
    ctx.lineTo(w / 2, -len);
    ctx.lineTo(w / 2, -3);
    ctx.closePath();
    p.fill(color, 1.2);
    if (glow) ctx.restore();
    ctx.beginPath();
    ctx.roundRect(-4.5, -3.6, 9, 2.4, 1);
    p.fill('#e8b64a', 1);
    ctx.beginPath();
    ctx.roundRect(-1.2, -1.4, 2.4, 5, 1);
    p.fill('#6a4a2a', 0.9);
  };
  switch (sp.weapon) {
    case 'sword':
      blade(17, 3.4, '#e8eef6', null);
      break;
    case 'greatsword':
      blade(22, 5, '#dfe6ee', null);
      break;
    case 'woodsword':
      blade(14, 3.2, '#c08a52', null);
      break;
    case 'holysword':
      blade(21, 4, '#fffbe0', '#fff3a0');
      break;
    case 'dagger':
      blade(8, 2.8, '#e8eef6', null);
      break;
    case 'bow': {
      ctx.rotate(-ang * 0.8);
      ctx.beginPath();
      ctx.arc(-4, -6, 14, -1.2, 1.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.strokeStyle = '#8a5a2a';
      ctx.lineWidth = 2;
      ctx.stroke();
      const pull = a === 'fight' ? 5 : 0;
      ctx.beginPath();
      ctx.moveTo(-4 + 14 * Math.cos(-1.2), -6 + 14 * Math.sin(-1.2));
      ctx.lineTo(-4 - pull, -6);
      ctx.lineTo(-4 + 14 * Math.cos(1.2), -6 + 14 * Math.sin(1.2));
      ctx.strokeStyle = '#f4ecd6';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      if (a === 'fight') {
        ctx.beginPath();
        ctx.moveTo(-4 - pull, -6);
        ctx.lineTo(14, -6);
        ctx.strokeStyle = '#6a4a2a';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(14, -8);
        ctx.lineTo(18, -6);
        ctx.lineTo(14, -4);
        ctx.closePath();
        ctx.fillStyle = '#d8dde6';
        ctx.fill();
      }
      break;
    }
    case 'rapier':
      blade(20, 2.2, '#f4f6fa', null);
      circ(ctx, 0, -2.4, 3.2);
      ctx.strokeStyle = '#e8b64a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      break;
    case 'lute': {
      ctx.rotate(-ang * 0.6 + 0.5);
      ctx.beginPath();
      ctx.roundRect(-1.4, -22, 2.8, 16, 1);
      p.fill('#6a4a2a', 1);
      ctx.beginPath();
      ctx.roundRect(-2.6, -26, 5.2, 5, 1.2);
      p.fill('#4a3020', 1);
      ctx.beginPath();
      ctx.ellipse(0, -1, 7.5, 9, 0, 0, Math.PI * 2);
      p.fill('#c9863a', 1.3);
      circ(ctx, 0, -2, 2.4);
      p.fill('#3a2414', 0.6);
      ctx.strokeStyle = '#fff1c8';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(-1, -22);
      ctx.lineTo(-1, 5);
      ctx.moveTo(1, -22);
      ctx.lineTo(1, 5);
      ctx.stroke();
      break;
    }
    case 'staff':
    case 'holystaff': {
      ctx.rotate(-ang * 0.7);
      ctx.beginPath();
      ctx.roundRect(-1.2, -24, 2.4, 32, 1.2);
      p.fill('#8a5a32', 1.1);
      if (sp.weapon === 'staff') {
        const g = ctx.createRadialGradient(0, -27, 0.5, 0, -27, a === 'fight' ? 9 : 6);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, sp.orb);
        g.addColorStop(1, rgba(sp.orb, 0));
        ctx.fillStyle = g;
        circ(ctx, 0, -27, a === 'fight' ? 9 : 6);
        ctx.fill();
        circ(ctx, 0, -27, 3.2);
        p.fill(sp.orb, 1.1);
      } else {
        ctx.beginPath();
        ctx.arc(0, -28, 4.2, 0, Math.PI * 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = '#ffd447';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 魔界の客
export const GUEST_SCALE: Record<GuestKind, number> = { ghost: 0.95, skeleton: 0.95, witch: 0.95, ogre: 1.18, bat: 0.9 };

export function drawGuest(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, kind: GuestKind, variant: number, pose: Pose): void {
  ctx.save();
  ctx.translate(x, y);
  const s = GUEST_SCALE[kind] * scale;
  ctx.scale(s * pose.facing, s);
  const p = new Painter(ctx, { ...pose, seed: pose.seed ?? variant });
  switch (kind) {
    case 'ghost':
      ghost(p, variant);
      break;
    case 'skeleton':
      skeleton(p, variant, false);
      break;
    case 'witch':
      witch(p, variant);
      break;
    case 'ogre':
      ogre(p, variant);
      break;
    case 'bat':
      bat(p, variant);
      break;
  }
  ctx.restore();
}

function ghost(p: Painter, variant: number): void {
  const ctx = p.ctx;
  const t = p.t;
  const a = p.pose.anim;
  const fl = (a === 'bathe' || a === 'sit' ? 2 : 9) + Math.sin(t * 3 + variant) * 2.5;
  ctx.save();
  ctx.translate(0, -fl);
  ctx.globalAlpha *= 0.92;
  ctx.beginPath();
  ctx.moveTo(-12, -2);
  ctx.bezierCurveTo(-14, -26, -8, -36, 1, -36);
  ctx.bezierCurveTo(10, -36, 15, -26, 13, -2);
  for (let i = 0; i < 5; i++) {
    const x0 = 13 - i * 5;
    ctx.quadraticCurveTo(x0 - 2.5, 4 + Math.sin(t * 6 + i) * 1.5, x0 - 5, -2);
  }
  ctx.closePath();
  p.fill('#f4f2ff', 1.6);
  ctx.globalAlpha /= 0.92;
  // 手
  const wave = Math.sin(t * 4) * 0.3;
  ctx.save();
  ctx.translate(12, -16);
  ctx.rotate(-0.4 + wave);
  ell(ctx, 3, 0, 4, 2.6);
  p.fill('#f4f2ff', 1.3);
  ctx.restore();
  eyes(p, -2, 5.5, -22, 2.4);
  blush(p, -5.5, 9, -17.5, 2);
  if (a === 'eat') mouth(p, 2, -15, 5, 'chew');
  else mouth(p, 2, -15.5, 5, a === 'panic' ? 'o' : 'smile');
  // 小物
  const acc = variant % 3;
  if (acc === 0) {
    ctx.beginPath();
    ctx.moveTo(-6, -33);
    ctx.lineTo(-10, -37);
    ctx.lineTo(-10, -30);
    ctx.closePath();
    ctx.moveTo(-6, -33);
    ctx.lineTo(-2, -37);
    ctx.lineTo(-2, -30);
    ctx.closePath();
    p.fill('#ff8fb8', 1.1);
  } else if (acc === 1) {
    ctx.beginPath();
    ctx.ellipse(1, -36, 7, 2, 0, 0, Math.PI * 2);
    p.fill('#3a3550', 1.1);
    ctx.beginPath();
    ctx.roundRect(-3.5, -44, 9, 8, 1.5);
    p.fill('#3a3550', 1.1);
  }
  if (a === 'bathe') {
    ctx.beginPath();
    ctx.roundRect(-5, -39, 12, 5, 2);
    p.fill('#ffffff', 1.1);
  }
  ctx.restore();
}

function skeleton(p: Painter, variant: number, butler: boolean): void {
  const ctx = p.ctx;
  const t = p.t;
  const a = p.pose.anim;
  const mv = a === 'walk' || a === 'run' || a === 'panic';
  const wp = walkPhase(p, 10);
  const legA = mv ? Math.sin(wp) * 0.6 : 0;
  const sit = a === 'sit' || a === 'bathe' || a === 'eat';
  const bob = sit ? 4 : mv ? -Math.abs(Math.sin(wp)) * 1.5 : 0;
  const bone = '#f4efe2';
  const shirt = butler ? '#2a2633' : ['#ff9a5a', '#5ad0c0', '#ffd45a', '#c08aff'][variant % 4];
  const boneLeg = (hx: number, ang: number) => {
    ctx.save();
    ctx.translate(hx, sit ? -6 : -10);
    ctx.rotate(sit ? -1.3 : ang);
    ctx.beginPath();
    ctx.roundRect(-1.3, 0, 2.6, 9, 1.3);
    p.fill(butler ? '#2a2633' : bone, 1.2);
    ell(ctx, 1.2, 9, 3, 1.8);
    p.fill(butler ? '#111' : bone, 1.2);
    ctx.restore();
  };
  boneLeg(-3, legA);
  boneLeg(3, -legA);
  ctx.save();
  ctx.translate(0, bob);
  arm(p, -5, -20, 8.5, 2.6, mv ? -legA * 0.7 : 0.3, bone, bone);
  // 胴：シャツ
  ctx.beginPath();
  ctx.roundRect(-7, -23, 14, 14, 4);
  p.fill(shirt, 1.6);
  if (butler) {
    ctx.beginPath();
    ctx.moveTo(-2, -23);
    ctx.lineTo(0, -15);
    ctx.lineTo(2, -23);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3, -22);
    ctx.lineTo(0, -20.5);
    ctx.lineTo(-3, -19);
    ctx.closePath();
    ctx.moveTo(3, -22);
    ctx.lineTo(0, -20.5);
    ctx.lineTo(3, -19);
    ctx.closePath();
    p.fill('#c0303a', 0.9);
  } else {
    // 花柄
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [fx, fy] of [
      [-3, -19],
      [3, -14],
      [-2, -12],
    ]) {
      circ(ctx, fx, fy, 1.3);
      ctx.fill();
    }
    // カメラ
    ctx.beginPath();
    ctx.roundRect(-1, -16, 7, 5, 1);
    p.fill('#3a3a44', 1);
    circ(ctx, 2.5, -13.5, 1.5);
    ctx.fillStyle = '#9ad0ff';
    ctx.fill();
  }
  // 頭蓋骨
  const hy = -31;
  circ(ctx, 1, hy - 1, 10);
  p.fill(bone, 1.7);
  ctx.beginPath();
  ctx.roundRect(-3, hy + 4, 9, 5, 2);
  p.fill(bone, 1.4);
  // 目の穴
  const blinkNow = p.blink();
  for (const ex of [-2.2, 5]) {
    ell(ctx, ex, hy - 1, 2.6, blinkNow ? 0.6 : 3);
    ctx.fillStyle = '#2a1d2e';
    ctx.fill();
  }
  if (!blinkNow) {
    ctx.fillStyle = butler ? '#ffd447' : '#ffffff';
    circ(ctx, -1.7, hy - 1.6, 0.8);
    ctx.fill();
    circ(ctx, 5.5, hy - 1.6, 0.8);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(1.4, hy + 2);
  ctx.lineTo(0.4, hy + 3.6);
  ctx.lineTo(2.4, hy + 3.6);
  ctx.closePath();
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8;
  for (const tx of [-1, 1.5, 4]) {
    ctx.beginPath();
    ctx.moveTo(tx, hy + 4.5);
    ctx.lineTo(tx, hy + 8.5);
    ctx.stroke();
  }
  if (butler) {
    // 片眼鏡
    circ(ctx, 5, hy - 1, 4);
    ctx.strokeStyle = '#e8b64a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8.5, hy + 1);
    ctx.quadraticCurveTo(10, hy + 8, 7, hy + 14);
    ctx.lineWidth = 0.7;
    ctx.stroke();
  } else if (variant % 2 === 0) {
    // 麦わら帽子
    ctx.beginPath();
    ctx.ellipse(1, hy - 8, 13, 3, 0, 0, Math.PI * 2);
    p.fill('#f2d27a', 1.3);
    ctx.beginPath();
    ctx.roundRect(-5, hy - 15, 12, 7, 3);
    p.fill('#f2d27a', 1.3);
    ctx.beginPath();
    ctx.rect(-5, hy - 10.5, 12, 2);
    ctx.fillStyle = '#d0303a';
    ctx.fill();
  }
  const ar = a === 'eat' ? -1.3 + Math.abs(Math.sin(t * 6)) * 0.4 : mv ? legA * 0.7 : butler ? -0.9 : -0.2;
  arm(p, 5, -20, 8.5, 2.6, ar, butler ? '#2a2633' : bone, butler ? '#ffffff' : bone);
  ctx.restore();
}

function witch(p: Painter, variant: number): void {
  const ctx = p.ctx;
  const t = p.t;
  const a = p.pose.anim;
  const mv = a === 'walk' || a === 'run';
  const wp = walkPhase(p, 10);
  const sit = a === 'sit' || a === 'bathe' || a === 'eat';
  const bob = sit ? 4 : mv ? -Math.abs(Math.sin(wp)) * 1.4 : 0;
  const hair = ['#8a3ad0', '#d04a6a', '#3a8a6a', '#f2c43a'][variant % 4];
  const dress = ['#3a2a4a', '#2a3a4a', '#4a2a3a'][variant % 3];
  // ほうき（背中）
  ctx.save();
  ctx.translate(-6, -18 + bob);
  ctx.rotate(0.9);
  ctx.beginPath();
  ctx.roundRect(-1, -14, 2, 24, 1);
  p.fill('#9a6a3a', 1);
  ctx.beginPath();
  ctx.moveTo(-4, 10);
  ctx.lineTo(4, 10);
  ctx.lineTo(5, 17);
  ctx.lineTo(-5, 17);
  ctx.closePath();
  p.fill('#d9b060', 1.1);
  ctx.restore();
  const f = mv ? Math.sin(wp) * 2.5 : 0;
  ell(ctx, -2 + f, -0.5, 3, 1.8);
  p.fill('#2a1d2e', 1.1);
  ell(ctx, 3 - f, -0.5, 3, 1.8);
  p.fill('#2a1d2e', 1.1);
  ctx.save();
  ctx.translate(0, bob);
  ctx.beginPath();
  ctx.moveTo(-6, -22);
  ctx.lineTo(6, -22);
  ctx.lineTo(10, -1);
  ctx.lineTo(-10, -1);
  ctx.closePath();
  p.fill(dress, 1.6);
  const hy = -31;
  // 髪（後ろ）
  ctx.beginPath();
  ctx.moveTo(-9, hy - 2);
  ctx.quadraticCurveTo(-13, hy + 9, -7, hy + 12);
  ctx.lineTo(6, hy + 8);
  ctx.closePath();
  p.fill(hair, 1.3);
  circ(ctx, 1, hy, 10);
  p.fill('#f6dcc8', 1.7);
  eyes(p, -1.5, 5, hy - 0.5, 2.2);
  mouth(p, 2.5, hy + 5, 5, a === 'eat' ? 'chew' : 'smile');
  blush(p, -4.5, 8.5, hy + 3.5, 1.9);
  // 帽子
  ctx.beginPath();
  ctx.ellipse(1, hy - 7, 15, 3.4, 0, 0, Math.PI * 2);
  p.fill('#2a2236', 1.4);
  ctx.beginPath();
  ctx.moveTo(-7, hy - 8);
  ctx.lineTo(4 + Math.sin(t * 2) * 1.5, hy - 30);
  ctx.lineTo(9, hy - 8);
  ctx.closePath();
  p.fill('#2a2236', 1.4);
  ctx.beginPath();
  ctx.rect(-6.5, hy - 11, 15, 2.6);
  ctx.fillStyle = hair;
  ctx.fill();
  arm(p, 5, -19, 8, 3.4, a === 'eat' ? -1.3 + Math.abs(Math.sin(t * 6)) * 0.4 : mv ? Math.sin(wp) * 0.5 : -0.2, dress, '#f6dcc8');
  ctx.restore();
}

function ogre(p: Painter, variant: number): void {
  const ctx = p.ctx;
  const t = p.t;
  const a = p.pose.anim;
  const mv = a === 'walk' || a === 'run';
  const wp = walkPhase(p, 8);
  const legA = mv ? Math.sin(wp) * 0.45 : 0;
  const sit = a === 'sit' || a === 'bathe' || a === 'eat';
  const bob = sit ? 4 : mv ? -Math.abs(Math.sin(wp)) * 1.6 : Math.sin(t * 2) * 0.5;
  const skin = ['#6a9ad0', '#d07a6a', '#7ab05a'][variant % 3];
  if (sit) {
    leg(p, -4, -6, 8, 6, -1.3, shade(skin, -0.15), shade(skin, -0.35));
    leg(p, 4, -6, 8, 6, -1.2, skin, shade(skin, -0.35));
  } else {
    leg(p, -4, -10, 9.5, 6, legA, shade(skin, -0.15), shade(skin, -0.35));
    leg(p, 4, -10, 9.5, 6, -legA, skin, shade(skin, -0.35));
  }
  ctx.save();
  ctx.translate(0, bob);
  arm(p, -8, -24, 10, 5, mv ? -legA * 0.8 : 0.3, shade(skin, -0.15), shade(skin, -0.15));
  ell(ctx, 0, -19, 11.5, 12);
  p.fill(skin, 1.8);
  // 腰布
  ctx.beginPath();
  ctx.moveTo(-10, -13);
  ctx.lineTo(10, -13);
  ctx.lineTo(8, -6);
  ctx.lineTo(-8, -6);
  ctx.closePath();
  p.fill('#8a6a4a', 1.4);
  // タオル
  ctx.beginPath();
  ctx.moveTo(-6, -30);
  ctx.quadraticCurveTo(0, -24, 7, -30);
  ctx.lineTo(8, -20);
  ctx.lineTo(4, -21);
  ctx.closePath();
  p.fill('#ffffff', 1.2);
  const hy = -36;
  circ(ctx, 1, hy, 10);
  p.fill(skin, 1.7);
  // ツノ
  ctx.beginPath();
  ctx.moveTo(-2, hy - 8);
  ctx.lineTo(1, hy - 17);
  ctx.lineTo(4, hy - 8);
  ctx.closePath();
  p.fill('#f4e9d0', 1.2);
  eyes(p, -2, 5, hy - 1, 2.1);
  mouth(p, 2, hy + 5, 7, a === 'eat' ? 'chew' : 'smile');
  // 牙
  ctx.beginPath();
  ctx.moveTo(-1, hy + 6);
  ctx.lineTo(0, hy + 3);
  ctx.lineTo(1, hy + 6);
  ctx.moveTo(4, hy + 6);
  ctx.lineTo(5, hy + 3);
  ctx.lineTo(6, hy + 6);
  p.fill('#ffffff', 0.8);
  arm(p, 8, -24, 10, 5, a === 'eat' ? -1.3 + Math.abs(Math.sin(t * 5)) * 0.3 : mv ? legA * 0.8 : -0.2, skin, skin);
  ctx.restore();
}

function bat(p: Painter, variant: number): void {
  const ctx = p.ctx;
  const t = p.t;
  const a = p.pose.anim;
  const fl = (a === 'sit' || a === 'bathe' ? 6 : 16) + Math.sin(t * 5 + variant) * 3;
  ctx.save();
  ctx.translate(0, -fl);
  const body = ['#5a4a6a', '#6a4a4a', '#4a5a6a'][variant % 3];
  const flap = Math.sin(t * 18) * 0.6;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 5, -12);
    ctx.scale(s, 1);
    ctx.rotate(-0.2 + flap * 0.6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(16, -8);
    ctx.quadraticCurveTo(15, -2, 17, 2);
    ctx.quadraticCurveTo(12, 0, 11, 4);
    ctx.quadraticCurveTo(7, 1, 4, 5);
    ctx.closePath();
    p.fill(shade(body, -0.15), 1.3);
    ctx.restore();
  }
  ell(ctx, 0, -12, 9, 9.5);
  p.fill(body, 1.7);
  // 耳
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 3, -19);
    ctx.lineTo(s * 7, -27);
    ctx.lineTo(s * 8, -17);
    ctx.closePath();
    p.fill(body, 1.3);
  }
  ell(ctx, 1, -10, 6, 5);
  ctx.fillStyle = p.c('#d8c8e0');
  ctx.fill();
  eyes(p, -2, 4, -14, 2);
  mouth(p, 1, -9, 4, a === 'eat' ? 'chew' : 'fang');
  // 蝶ネクタイ
  ctx.beginPath();
  ctx.moveTo(1, -4);
  ctx.lineTo(-3, -6.5);
  ctx.lineTo(-3, -1.5);
  ctx.closePath();
  ctx.moveTo(1, -4);
  ctx.lineTo(5, -6.5);
  ctx.lineTo(5, -1.5);
  ctx.closePath();
  p.fill('#d0303a', 1);
  ctx.restore();
}

// ---------------------------------------------------------------- 魔王（悪ガキ覇王 v4 準拠）
export interface LordLook {
  state: 'sit' | 'stand' | 'fight' | 'down';
  awakened: boolean;
}

export function drawLord(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, look: LordLook, pose: Pose): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * pose.facing, scale);
  const p = new Painter(ctx, { ...pose, seed: 7 });
  const t = p.t;
  const st = look.state;
  const sitting = st === 'sit';
  const down = st === 'down';
  const cloak = look.awakened ? '#3b0e20' : '#261c34';
  const inner = look.awakened ? '#ff3648' : '#b82832';
  const tunic = look.awakened ? '#4a1b30' : '#3e314a';
  const skin = '#ecd6c8';
  if (look.awakened) {
    const r = 64 + Math.sin(t * 8) * 4;
    const g = ctx.createRadialGradient(0, -38, 8, 0, -38, r);
    g.addColorStop(0, 'rgba(255,60,80,0.55)');
    g.addColorStop(1, 'rgba(255,60,80,0)');
    ctx.fillStyle = g;
    circ(ctx, 0, -38, r);
    ctx.fill();
  }
  if (down) {
    ctx.translate(0, 10);
    ctx.rotate(0.25);
  }
  const lift = sitting ? -11 : 0;
  const breath = Math.sin(t * 2.1) * 0.7;
  // 広がる漆黒マント（赤裏地＋ギザ裾）
  const flare = st === 'fight' ? 7 + Math.sin(t * 7) * 3 : st === 'stand' ? 3.5 + Math.sin(t * 3) * 1.5 : 1.5;
  const hemY = sitting ? -7 : 0;
  ctx.beginPath();
  ctx.moveTo(-11, -43 + lift);
  ctx.quadraticCurveTo(-29 - flare, -22 + lift, -33 - flare, hemY - 2);
  ctx.lineTo(-22 - flare * 0.5, hemY - 7);
  ctx.lineTo(-14, hemY - 1);
  ctx.lineTo(14, hemY - 1);
  ctx.lineTo(22 + flare * 0.5, hemY - 7);
  ctx.lineTo(33 + flare, hemY - 2);
  ctx.quadraticCurveTo(29 + flare, -22 + lift, 11, -43 + lift);
  ctx.closePath();
  p.fill(cloak, 2.2);
  // 真紅の裏地
  ctx.beginPath();
  ctx.moveTo(-9, -41 + lift);
  ctx.quadraticCurveTo(-23 - flare, -20 + lift, -27 - flare, hemY - 3);
  ctx.lineTo(-17, hemY - 7);
  ctx.lineTo(17, hemY - 7);
  ctx.lineTo(27 + flare, hemY - 3);
  ctx.quadraticCurveTo(23 + flare, -20 + lift, 9, -41 + lift);
  ctx.closePath();
  ctx.fillStyle = p.c(inner);
  ctx.fill();

  // 脚（やや短めの悪ガキ等身＋ゴツめブーツ）
  if (sitting) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(s * 6.5 - 3.4, -25, 6.8, 12, 3);
      p.fill('#231a2c', 1.6);
      ell(ctx, s * 8.2, -13, 5.2, 3.4, s * 0.14);
      p.fill('#2c2136', 1.6);
    }
  } else {
    leg(p, -6, -14, 13, 6.2, 0.12, '#231a2c', '#2c2136');
    leg(p, 6, -14, 13, 6.2, -0.12, '#231a2c', '#2c2136');
  }

  ctx.save();
  ctx.translate(0, lift + breath * 0.35);
  // 立ち襟（赤裏地つき）
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 5, -39);
    ctx.lineTo(s * 22, -55);
    ctx.lineTo(s * 15, -36);
    ctx.closePath();
    p.fill(cloak, 1.8);
    ctx.beginPath();
    ctx.moveTo(s * 7, -40);
    ctx.lineTo(s * 18.5, -51);
    ctx.lineTo(s * 14, -38);
    ctx.closePath();
    ctx.fillStyle = p.c(inner);
    ctx.fill();
  }
  // 胴（チュニック＋紫ダイヤ＋金バックルベルト）
  ctx.beginPath();
  ctx.moveTo(-11, -39);
  ctx.lineTo(11, -39);
  ctx.lineTo(12, -14);
  ctx.lineTo(-12, -14);
  ctx.closePath();
  p.fill(tunic, 2);
  // ベルト
  ctx.beginPath();
  ctx.roundRect(-11.5, -24, 23, 5.2, 1.5);
  p.fill('#4c3426', 1.4);
  ctx.beginPath();
  ctx.roundRect(-3.6, -24.8, 7.2, 6.8, 1.5);
  p.fill('#e8ba42', 1.4);
  ctx.fillStyle = '#4c3426';
  ctx.fillRect(-1.4, -22.8, 2.8, 2.8);
  // 胸の紫ダイヤ紋章
  ctx.beginPath();
  ctx.moveTo(0, -37);
  ctx.lineTo(5.2, -31);
  ctx.lineTo(0, -25.5);
  ctx.lineTo(-5.2, -31);
  ctx.closePath();
  p.fill(look.awakened ? '#ff3a4a' : '#8c52cc', 1.4);

  // 腕（片手は腰、もう片手は紫の魔力スパークを帯びる）
  let armA = sitting ? -0.75 + Math.sin(t * 2.2) * 0.08 : -0.85 + Math.sin(t * 2.5) * 0.1;
  let armB = sitting ? 0.52 : 0.48;
  if (st === 'fight') {
    armA = -2.45 + Math.sin(t * 10) * 0.22;
    armB = 0.55;
  } else if (down) {
    armA = 0.35;
    armB = -0.35;
  }
  const hand = arm(p, 10, -35, 11.5, 5.2, armA, tunic, skin);
  arm(p, -10, -35, 11.5, 5.2, armB, tunic, skin);
  // 魔力スパーク（戦闘中は常時、待機中もときどきパチパチ光る）
  const idleSpark = !down && Math.sin(t * 1.4) > 0.35;
  if (st === 'fight' || idleSpark) {
    const sc = st === 'fight' ? 1.35 : 0.78;
    const spX = hand.x + 2;
    const spY = hand.y - 5;
    const g = ctx.createRadialGradient(spX, spY, 0, spX, spY, 13 * sc);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, look.awakened ? 'rgba(255,75,95,0.9)' : 'rgba(185,105,255,0.88)');
    g.addColorStop(1, 'rgba(160,80,255,0)');
    ctx.fillStyle = g;
    circ(ctx, spX, spY, 13 * sc);
    ctx.fill();
    // ギザギザ紫スパーク線
    ctx.strokeStyle = look.awakened ? '#ff8a96' : '#d69aff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(spX - 4 * sc, spY + 2 * sc);
    ctx.lineTo(spX - 1 * sc, spY - 6 * sc);
    ctx.lineTo(spX + 2 * sc, spY - 3 * sc);
    ctx.lineTo(spX + 5 * sc, spY - 10 * sc);
    ctx.stroke();
  }

  // 頭（大きめの悪ガキ等身）
  const hy = -51;
  // 尖った耳
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 12, hy - 1);
    ctx.lineTo(s * 19.5, hy - 3.5);
    ctx.lineTo(s * 13, hy + 4.5);
    ctx.closePath();
    p.fill(skin, 1.5);
  }
  // でっかい縞模様のツノ
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 8, hy - 7);
    ctx.bezierCurveTo(s * 23, hy - 9, s * 28, hy - 24, s * 20, hy - 38);
    ctx.bezierCurveTo(s * 19, hy - 25, s * 15, hy - 17, s * 4, hy - 13);
    ctx.closePath();
    p.fill('#efe6d2', 1.8);
    // ツノの縞ライン
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    for (const [bx, by, ex, ey] of [
      [11, -13, 14, -9],
      [16, -18, 20, -14],
      [19, -24, 23, -21],
    ]) {
      ctx.beginPath();
      ctx.moveTo(s * bx, hy + by);
      ctx.lineTo(s * ex, hy + ey);
      ctx.stroke();
    }
  }
  // 顔ベース
  circ(ctx, 0, hy, 14);
  p.fill(skin, 2.1);
  // 目元の濃い影（悪ガキ覇王の迫力！）
  ctx.save();
  circ(ctx, 0, hy, 13.2);
  ctx.clip();
  const sg = ctx.createLinearGradient(0, hy - 12, 0, hy + 5);
  sg.addColorStop(0, 'rgba(20,12,26,0.92)');
  sg.addColorStop(0.65, 'rgba(20,12,26,0.72)');
  sg.addColorStop(1, 'rgba(20,12,26,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(-15, hy - 14, 30, 19);
  ctx.restore();
  // ボサボサ黒髪（トゲトゲシルエット）
  ctx.beginPath();
  ctx.moveTo(-14.5, hy + 2);
  ctx.lineTo(-17, hy - 4);
  ctx.lineTo(-13.5, hy - 8);
  ctx.lineTo(-16, hy - 13);
  ctx.lineTo(-9, hy - 14);
  ctx.lineTo(-6, hy - 19);
  ctx.lineTo(-1, hy - 15);
  ctx.lineTo(5, hy - 19);
  ctx.lineTo(9, hy - 14);
  ctx.lineTo(16, hy - 12);
  ctx.lineTo(13.5, hy - 7);
  ctx.lineTo(17, hy - 3);
  ctx.lineTo(14.5, hy + 2);
  ctx.quadraticCurveTo(10, hy - 6, 6, hy - 3);
  ctx.lineTo(2, hy - 8);
  ctx.lineTo(-1, hy - 2.5);
  ctx.lineTo(-5, hy - 8);
  ctx.quadraticCurveTo(-10, hy - 5, -14.5, hy + 2);
  ctx.closePath();
  p.fill('#191220', 1.7);

  // 斜めに乗った金とルビーの王冠
  ctx.save();
  ctx.translate(4.5, hy - 16.5);
  ctx.rotate(0.28);
  ctx.beginPath();
  ctx.moveTo(-6.5, 1);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-3, -4);
  ctx.lineTo(0, -11);
  ctx.lineTo(3, -4);
  ctx.lineTo(8, -8);
  ctx.lineTo(6.5, 1);
  ctx.closePath();
  p.fill('#f6c945', 1.5);
  ctx.beginPath();
  ctx.moveTo(0, -6.5);
  ctx.lineTo(2.1, -3.5);
  ctx.lineTo(0, -0.5);
  ctx.lineTo(-2.1, -3.5);
  ctx.closePath();
  p.fill('#d83042', 0.9);
  ctx.restore();

  // 光るつり目（影の中で鋭く輝く黄色！）
  const eyeCol = look.awakened ? '#ff4a5a' : '#ffe047';
  if (down) {
    const saved = p.mood;
    p.mood = 'dizzy';
    eyes(p, -5, 5, hy + 1, 2.6);
    p.mood = saved;
  } else if (p.blink() && st === 'sit') {
    ctx.strokeStyle = eyeCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, hy + 0.5);
    ctx.lineTo(-2, hy + 1.5);
    ctx.moveTo(2, hy + 1.5);
    ctx.lineTo(8, hy + 0.5);
    ctx.stroke();
  } else {
    ctx.save();
    ctx.shadowColor = eyeCol;
    ctx.shadowBlur = 7;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, hy - 2.2);
      ctx.quadraticCurveTo(s * 5, hy - 3.6, s * 1.8, hy + 0.4);
      ctx.quadraticCurveTo(s * 5.2, hy + 4, s * 9, hy - 2.2);
      ctx.closePath();
      ctx.fillStyle = eyeCol;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();
  }
  // ニヤリ牙笑い
  if (down) {
    mouth(p, 0, hy + 7.5, 6, 'wavy');
  } else {
    ctx.beginPath();
    ctx.moveTo(-6.5, hy + 6);
    ctx.quadraticCurveTo(0, hy + 12.2, 6.5, hy + 6);
    ctx.quadraticCurveTo(0, hy + 8, -6.5, hy + 6);
    ctx.closePath();
    p.fill('#ffffff', 1.3);
  }
  if (p.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${p.flash * 0.5})`;
    circ(ctx, 0, hy, 14);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- 執事ホネガワ（高頭身スマート執事 v3 準拠）
function honegawaButler(p: Painter): void {
  const ctx = p.ctx;
  const t = p.t;
  const panic = p.pose.anim === 'panic';
  const bone = '#f4ede0';
  const coat = '#2d2638';
  const bob = panic ? Math.abs(Math.sin(t * 14)) * -3 : Math.sin(t * 1.7) * 0.5;

  // スラッと長い脚（高頭身シルエット）
  const legSway = panic ? Math.sin(t * 14) * 0.35 : 0;
  for (const [hx, ang] of [
    [-3.2, legSway],
    [3.2, -legSway],
  ] as [number, number][]) {
    ctx.save();
    ctx.translate(hx, -28);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-2.1, 0);
    ctx.lineTo(2.1, 0);
    ctx.lineTo(1.5, 25);
    ctx.lineTo(-1.5, 25);
    ctx.closePath();
    p.fill(coat, 1.5);
    // とがった革靴
    ctx.beginPath();
    ctx.moveTo(-2, 24.5);
    ctx.lineTo(5.5, 26.5);
    ctx.lineTo(4.2, 28.5);
    ctx.lineTo(-2.5, 28);
    ctx.closePath();
    p.fill('#16111c', 1.3);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, bob);
  // 燕尾服の後ろ裾
  ctx.beginPath();
  ctx.moveTo(-7, -30);
  ctx.lineTo(-10.5, -14);
  ctx.lineTo(-4.5, -19);
  ctx.lineTo(0, -25);
  ctx.lineTo(4.5, -19);
  ctx.lineTo(10.5, -14);
  ctx.lineTo(7, -30);
  ctx.closePath();
  p.fill('#201a2a', 1.5);

  // 細身の燕尾服ジャケット
  ctx.beginPath();
  ctx.moveTo(-8.5, -51);
  ctx.lineTo(8.5, -51);
  ctx.lineTo(6.2, -28);
  ctx.lineTo(-6.2, -28);
  ctx.closePath();
  p.fill(coat, 1.7);
  // 白シャツのVゾーン
  ctx.beginPath();
  ctx.moveTo(-3.2, -51);
  ctx.lineTo(0, -39);
  ctx.lineTo(3.2, -51);
  ctx.closePath();
  ctx.fillStyle = '#fff9ee';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  // 赤い蝶ネクタイ
  ctx.beginPath();
  ctx.moveTo(-5, -52.5);
  ctx.lineTo(0, -50);
  ctx.lineTo(-5, -47.5);
  ctx.closePath();
  ctx.moveTo(5, -52.5);
  ctx.lineTo(0, -50);
  ctx.lineTo(5, -47.5);
  ctx.closePath();
  p.fill('#c62f3b', 1.2);
  circ(ctx, 0, -50, 1.4);
  p.fill('#a8202c', 0.9);

  // 首の骨
  ctx.beginPath();
  ctx.roundRect(-2, -57, 4, 6.5, 1.5);
  p.fill(bone, 1.2);

  // 頭蓋骨（少し礼儀正しく傾けたスマートな頭）
  ctx.save();
  ctx.translate(0.5, -65);
  ctx.rotate(panic ? Math.sin(t * 16) * 0.12 : 0.05);
  ell(ctx, 0, -1, 9.5, 10.2);
  p.fill(bone, 1.8);
  ctx.beginPath();
  ctx.roundRect(-5.2, 4.5, 10.4, 5.8, 2.2);
  p.fill(bone, 1.5);
  // 深い眼窩＋小さな黄金の瞳
  const blinkNow = p.blink();
  for (const ex of [-3.2, 3.8]) {
    ell(ctx, ex, -0.5, 2.8, blinkNow ? 0.6 : 3.2);
    ctx.fillStyle = '#1c1422';
    ctx.fill();
    if (!blinkNow) {
      circ(ctx, ex + 0.3, -0.7, 1.05);
      ctx.fillStyle = '#ffd447';
      ctx.fill();
    }
  }
  // 鼻腔
  ctx.beginPath();
  ctx.moveTo(0.4, 2.2);
  ctx.lineTo(-0.9, 4.4);
  ctx.lineTo(1.7, 4.4);
  ctx.closePath();
  ctx.fillStyle = INK;
  ctx.fill();
  // 歯並び
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-4, 7.2);
  ctx.lineTo(4, 7.2);
  for (const tx of [-2.2, 0, 2.2]) {
    ctx.moveTo(tx, 5.5);
    ctx.lineTo(tx, 9.4);
  }
  ctx.stroke();
  ctx.restore();

  // 腕＋赤い封蝋付き革台帳＆羽ペン
  const writeBob = panic ? Math.sin(t * 22) * 0.45 : Math.sin(t * 5.2) * 0.14;
  arm(p, -7, -48, 12, 3.2, panic ? -2.2 + writeBob : -0.45, coat, bone);
  const rh = arm(p, 7, -48, 12, 3.2, panic ? -2.5 - writeBob : -1.05 + writeBob, coat, bone);
  // 封蝋付き台帳
  const bx = panic ? 1 : 5;
  const by = panic ? -42 : -37;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(panic ? -0.25 : -0.18);
  ctx.beginPath();
  ctx.roundRect(-7, -6, 14, 10, 1.5);
  p.fill('#7e5238', 1.4);
  ctx.beginPath();
  ctx.rect(-5.5, -5.2, 11, 2.4);
  ctx.fillStyle = '#f5ead2';
  ctx.fill();
  // 赤い封蝋スタンプ
  circ(ctx, 2.6, -0.2, 2.4);
  p.fill('#c82c38', 0.9);
  ctx.restore();
  // 羽ペン
  ctx.save();
  ctx.translate(rh.x, rh.y);
  ctx.rotate(panic ? 0.5 : -0.65 + writeBob * 0.8);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-3, -8, -1, -14);
  ctx.quadraticCurveTo(3, -8, 0, 0);
  p.fill('#f2e6cc', 1.1);
  ctx.restore();

  ctx.restore();
}

// ---------------------------------------------------------------- 登場人物（会話用）
export type NpcKind = 'honegawa' | 'merchant' | 'previous' | 'banker';

export function drawNpc(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, kind: NpcKind, pose: Pose): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * pose.facing, scale);
  const p = new Painter(ctx, pose);
  switch (kind) {
    case 'honegawa':
      honegawaButler(p);
      break;
    case 'merchant':
      merchant(p);
      break;
    case 'previous':
      previousLord(p);
      break;
    case 'banker':
      banker(p);
      break;
  }
  ctx.restore();
}

function merchant(p: Painter): void {
  const ctx = p.ctx;
  const t = p.t;
  // 大きな荷物
  ctx.beginPath();
  ctx.roundRect(-18, -40, 16, 30, 4);
  p.fill('#a07a4a', 1.6);
  ctx.beginPath();
  ctx.roundRect(-20, -46, 13, 8, 3);
  p.fill('#7a5a8a', 1.3);
  circ(ctx, -9, -30, 3);
  p.fill('#ffd447', 1.1);
  ctx.beginPath();
  ctx.moveTo(-8, -26);
  ctx.lineTo(9, -26);
  ctx.lineTo(11, -1);
  ctx.lineTo(-10, -1);
  ctx.closePath();
  p.fill('#6a4a3a', 1.6);
  // スカーフ
  ctx.beginPath();
  ctx.roundRect(-7, -28, 15, 5, 2);
  p.fill('#d0303a', 1.2);
  const hy = -35;
  circ(ctx, 1, hy, 9.5);
  p.fill('#3a2a30', 1.6);
  // 帽子
  ctx.beginPath();
  ctx.ellipse(1, hy - 6, 15, 3.6, 0, 0, Math.PI * 2);
  p.fill('#5a3a2a', 1.4);
  ctx.beginPath();
  ctx.roundRect(-6, hy - 15, 14, 9, 4);
  p.fill('#5a3a2a', 1.4);
  // 光る目
  ctx.save();
  ctx.shadowColor = '#ffe066';
  ctx.shadowBlur = 5;
  ctx.fillStyle = '#ffe066';
  const bl = p.blink();
  for (const ex of [-1.5, 5]) {
    ell(ctx, ex, hy - 0.5, 1.8, bl ? 0.3 : 1.8);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(2, hy + 2.5, 3, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  arm(p, 7, -23, 8, 3.6, -1.0 + Math.sin(t * 3) * 0.2, '#6a4a3a', '#3a2a30');
}

function previousLord(p: Painter): void {
  const ctx = p.ctx;
  // アロハシャツの元魔王
  leg(p, -4, -12, 11, 5.5, 0.05, '#e8e0c8', '#8a5a3a');
  leg(p, 4, -12, 11, 5.5, -0.05, '#e8e0c8', '#8a5a3a');
  ctx.beginPath();
  ctx.roundRect(-10, -34, 20, 23, 6);
  p.fill('#ff8a3a', 1.7);
  ctx.fillStyle = 'rgba(255,240,200,0.85)';
  for (const [fx, fy] of [
    [-5, -28],
    [4, -24],
    [-3, -17],
    [6, -16],
  ]) {
    circ(ctx, fx, fy, 2);
    ctx.fill();
  }
  const hy = -44;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 6, hy - 7);
    ctx.bezierCurveTo(s * 18, hy - 8, s * 20, hy - 20, s * 13, hy - 27);
    ctx.bezierCurveTo(s * 13, hy - 18, s * 10, hy - 13, s * 2, hy - 11);
    ctx.closePath();
    p.fill('#d8cfc0', 1.5);
  }
  circ(ctx, 0, hy, 11);
  p.fill('#d8cfe8', 1.8);
  // ひげ
  ctx.beginPath();
  ctx.moveTo(-9, hy + 1);
  ctx.quadraticCurveTo(-10, hy + 18, 0, hy + 22);
  ctx.quadraticCurveTo(10, hy + 18, 9, hy + 1);
  ctx.quadraticCurveTo(4, hy + 7, 0, hy + 5);
  ctx.quadraticCurveTo(-4, hy + 7, -9, hy + 1);
  ctx.closePath();
  p.fill('#f4f4f4', 1.4);
  // サングラス
  ctx.beginPath();
  ctx.roundRect(-8, hy - 4, 7, 5, 2);
  ctx.roundRect(1, hy - 4, 7, 5, 2);
  p.fill('#1e1a28', 1.1);
  ctx.beginPath();
  ctx.moveTo(-1, hy - 2);
  ctx.lineTo(1, hy - 2);
  ctx.stroke();
  arm(p, 9, -31, 10, 4.5, -2.4, '#ff8a3a', '#d8cfe8');
  arm(p, -9, -31, 10, 4.5, 0.3, '#ff8a3a', '#d8cfe8');
}

function banker(p: Painter): void {
  const ctx = p.ctx;
  leg(p, -3, -10, 9, 4.4, 0.03, '#1e1a28', '#111');
  leg(p, 3, -10, 9, 4.4, -0.03, '#1e1a28', '#111');
  ctx.beginPath();
  ctx.roundRect(-7.5, -24, 15, 15, 4);
  p.fill('#2a2633', 1.6);
  ctx.beginPath();
  ctx.moveTo(-2.5, -24);
  ctx.lineTo(0, -16);
  ctx.lineTo(2.5, -24);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1, -22);
  ctx.lineTo(1, -22);
  ctx.lineTo(1.5, -14);
  ctx.lineTo(0, -12.5);
  ctx.lineTo(-1.5, -14);
  ctx.closePath();
  p.fill('#c0303a', 0.9);
  const hy = -33;
  circ(ctx, 1, hy, 10);
  p.fill('#e0e4ee', 1.7);
  ctx.beginPath();
  ctx.moveTo(-9.5, hy - 1);
  ctx.quadraticCurveTo(-10, hy - 12, 2, hy - 11);
  ctx.quadraticCurveTo(12, hy - 11, 11, hy - 2);
  ctx.lineTo(2, hy - 7);
  ctx.closePath();
  p.fill('#1e1a28', 1.3);
  // 丸眼鏡
  for (const ex of [-1.5, 5.5]) {
    circ(ctx, ex, hy, 3.2);
    ctx.fillStyle = 'rgba(200,230,255,0.5)';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    circ(ctx, ex, hy, 1);
    ctx.fillStyle = INK;
    ctx.fill();
  }
  mouth(p, 2.5, hy + 5.5, 5, 'smile');
  // 帳簿
  arm(p, 5, -21, 8.5, 3.6, -0.9, '#2a2633', '#e0e4ee');
  ctx.beginPath();
  ctx.roundRect(6, -20, 9, 11, 1);
  p.fill('#8a3a3a', 1.2);
}

// キャラクター描画の共通部品：目・口・手足・アニメーションのポーズ。
import { INK, circ, ell, mix } from '../colors';

export type Mood = 'normal' | 'happy' | 'sad' | 'angry' | 'hurt' | 'sleep' | 'shock' | 'dizzy' | 'evil' | 'smug' | 'determined';

export type Anim =
  | 'idle'
  | 'walk'
  | 'run'
  | 'work'
  | 'eat'
  | 'bathe'
  | 'rest'
  | 'sleep'
  | 'guard'
  | 'fight'
  | 'ko'
  | 'sulk'
  | 'carry'
  | 'cheer'
  | 'chomp'
  | 'sit'
  | 'panic'
  | 'down'
  | 'cast'
  | 'statue'
  | 'crumble';

export type Tool = 'hoe' | 'ladle' | 'brush' | 'book' | 'hammer' | 'pick' | 'fist' | 'coin' | 'keys' | 'spear' | 'flask' | 'none';

export interface Pose {
  anim: Anim;
  t: number; // 経過時間（秒）
  facing: 1 | -1;
  swing?: number; // 攻撃モーションの進行 0..1（0=振りかぶり前、~0.3で打撃）
  hit?: number; // 被弾フラッシュ 0..1
  tool?: Tool;
  mood?: Mood;
  seed?: number;
}

/** 描画中の共通状態 */
export class Painter {
  ctx: CanvasRenderingContext2D;
  t: number;
  flash: number;
  seed: number;
  pose: Pose;
  mood: Mood;
  private cache = new Map<string, string>();
  constructor(ctx: CanvasRenderingContext2D, pose: Pose) {
    this.ctx = ctx;
    this.pose = pose;
    this.t = pose.t;
    this.flash = Math.max(0, Math.min(1, pose.hit ?? 0));
    this.seed = pose.seed ?? 0;
    this.mood = pose.mood ?? 'normal';
  }
  /** 被弾時は白っぽく */
  c(hex: string): string {
    if (this.flash <= 0) return hex;
    let v = this.cache.get(hex);
    if (!v) {
      v = mix(hex, '#ffffff', this.flash * 0.85);
      this.cache.set(hex, v);
    }
    return v;
  }
  fill(hex: string, lw = 1.6, stroke = INK): void {
    const ctx = this.ctx;
    ctx.fillStyle = this.c(hex);
    ctx.fill();
    if (lw > 0) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }
  blink(): boolean {
    const period = 2.7 + (this.seed % 17) * 0.14;
    const ph = (this.t + (this.seed % 101) * 0.37) % period;
    return ph < 0.12;
  }
}

/** 0..1 の三角波 */
export function tri(x: number): number {
  const f = x - Math.floor(x);
  return f < 0.5 ? f * 2 : 2 - f * 2;
}

export function walkPhase(p: Painter, speed = 9): number {
  return p.t * speed + (p.seed % 13);
}

/** 2つの目。x1/x2 は目の中心、y は高さ、r は大きさ */
export function eyes(p: Painter, x1: number, x2: number, y: number, r = 2.4, color = INK): void {
  const ctx = p.ctx;
  let mood = p.mood;
  if (mood === 'normal' && p.blink()) mood = 'sleep';
  ctx.lineCap = 'round';
  switch (mood) {
    case 'happy':
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      for (const x of [x1, x2]) {
        ctx.beginPath();
        ctx.arc(x, y + r * 0.5, r * 0.95, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      return;
    case 'sleep':
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      for (const x of [x1, x2]) {
        ctx.beginPath();
        ctx.arc(x, y - r * 0.3, r * 0.9, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
      return;
    case 'hurt':
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1 - r, y - r);
      ctx.lineTo(x1 + r * 0.6, y);
      ctx.lineTo(x1 - r, y + r);
      ctx.moveTo(x2 + r, y - r);
      ctx.lineTo(x2 - r * 0.6, y);
      ctx.lineTo(x2 + r, y + r);
      ctx.stroke();
      return;
    case 'dizzy': {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.7, Math.min(1.2, r * 0.44));
      const turns = r < 2 ? Math.PI * 3.2 : Math.PI * 3.8;
      for (const x of [x1, x2]) {
        ctx.beginPath();
        for (let a = 0; a <= turns; a += 0.35) {
          const rr = (a / turns) * r * 1.25;
          const px = x + Math.cos(a + p.t * 8) * rr;
          const py = y + Math.sin(a + p.t * 8) * rr;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      return;
    }
    case 'shock':
      for (const x of [x1, x2]) {
        ell(ctx, x, y, r * 1.15, r * 1.35);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        circ(ctx, x + 0.3, y + 0.2, r * 0.42);
        ctx.fillStyle = color;
        ctx.fill();
      }
      return;
    case 'evil':
    case 'smug':
      for (const x of [x1, x2]) {
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.9, r * 1.1, 0, Math.PI * 0.05, Math.PI * 0.95);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x1 - r * 1.2, y - r * 0.2);
      ctx.lineTo(x1 + r * 1.1, y + r * 0.1);
      ctx.moveTo(x2 + r * 1.2, y - r * 0.2);
      ctx.lineTo(x2 - r * 1.1, y + r * 0.1);
      ctx.stroke();
      return;
    default:
      break;
  }
  // 通常の目（黒目＋ハイライト）
  for (const x of [x1, x2]) {
    ell(ctx, x, y, r * 0.82, r * 1.12);
    ctx.fillStyle = color;
    ctx.fill();
    circ(ctx, x + r * 0.28, y - r * 0.42, r * 0.36);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  if (mood === 'angry' || mood === 'determined') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1 - r * 1.1, y - r * 2.0);
    ctx.lineTo(x1 + r * 0.9, y - r * 1.3);
    ctx.moveTo(x2 + r * 1.1, y - r * 2.0);
    ctx.lineTo(x2 - r * 0.9, y - r * 1.3);
    ctx.stroke();
  } else if (mood === 'sad') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x1 - r * 1.0, y - r * 1.3);
    ctx.lineTo(x1 + r * 0.9, y - r * 2.0);
    ctx.moveTo(x2 + r * 1.0, y - r * 1.3);
    ctx.lineTo(x2 - r * 0.9, y - r * 2.0);
    ctx.stroke();
  }
}

export type MouthKind = 'smile' | 'grin' | 'open' | 'frown' | 'o' | 'flat' | 'teeth' | 'wavy' | 'chew' | 'fang';

export function mouth(p: Painter, x: number, y: number, w: number, kind?: MouthKind): void {
  const ctx = p.ctx;
  let k: MouthKind = kind ?? 'smile';
  if (!kind) {
    const m = p.mood;
    if (m === 'sad') k = 'frown';
    else if (m === 'angry' || m === 'determined') k = 'flat';
    else if (m === 'hurt') k = 'wavy';
    else if (m === 'shock') k = 'o';
    else if (m === 'happy') k = 'open';
    else if (m === 'evil' || m === 'smug') k = 'grin';
    else if (m === 'sleep') k = 'o';
    else if (m === 'dizzy') k = 'wavy';
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  switch (k) {
    case 'smile':
      ctx.beginPath();
      ctx.arc(x, y - w * 0.35, w * 0.55, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
      break;
    case 'grin':
      ctx.beginPath();
      ctx.moveTo(x - w * 0.6, y - w * 0.15);
      ctx.quadraticCurveTo(x, y + w * 0.55, x + w * 0.65, y - w * 0.3);
      ctx.stroke();
      break;
    case 'open':
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y - w * 0.1);
      ctx.quadraticCurveTo(x, y + w * 0.75, x + w * 0.5, y - w * 0.1);
      ctx.closePath();
      ctx.fillStyle = '#7a2b3a';
      ctx.fill();
      ctx.stroke();
      break;
    case 'frown':
      ctx.beginPath();
      ctx.arc(x, y + w * 0.4, w * 0.45, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
      break;
    case 'o':
      ell(ctx, x, y + w * 0.1, w * 0.22, w * 0.3);
      ctx.fillStyle = '#7a2b3a';
      ctx.fill();
      ctx.stroke();
      break;
    case 'flat':
      ctx.beginPath();
      ctx.moveTo(x - w * 0.35, y);
      ctx.lineTo(x + w * 0.35, y);
      ctx.stroke();
      break;
    case 'wavy':
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y);
      for (let i = 1; i <= 4; i++) ctx.lineTo(x - w * 0.5 + (w * i) / 4, y + (i % 2 ? -w * 0.15 : w * 0.15));
      ctx.stroke();
      break;
    case 'teeth': {
      ctx.beginPath();
      ctx.moveTo(x - w * 0.6, y - w * 0.2);
      ctx.quadraticCurveTo(x, y + w * 0.7, x + w * 0.6, y - w * 0.2);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - w * 0.25, y - w * 0.05);
      ctx.lineTo(x - w * 0.25, y + w * 0.25);
      ctx.moveTo(x + w * 0.2, y - w * 0.05);
      ctx.lineTo(x + w * 0.2, y + w * 0.25);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      break;
    }
    case 'chew': {
      const o = Math.abs(Math.sin(p.t * 12));
      ell(ctx, x, y + w * 0.05, w * 0.3, w * (0.08 + o * 0.22));
      ctx.fillStyle = '#7a2b3a';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'fang':
      ctx.beginPath();
      ctx.arc(x, y - w * 0.35, w * 0.55, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y + 0.1);
      ctx.lineTo(x + w * 0.24, y + w * 0.38);
      ctx.lineTo(x + w * 0.36, y + 0.0);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.stroke();
      break;
  }
}

export function blush(p: Painter, x1: number, x2: number, y: number, r = 2.4, color = '#ff8fa8'): void {
  const ctx = p.ctx;
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.55;
  ell(ctx, x1, y, r * 1.2, r * 0.7);
  ctx.fill();
  ell(ctx, x2, y, r * 1.2, r * 0.7);
  ctx.fill();
  ctx.globalAlpha /= 0.55;
}

/** 脚（腰の位置から回転）。len は脚の長さ */
export function leg(p: Painter, hx: number, hy: number, len: number, w: number, ang: number, color: string, shoe: string): void {
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.roundRect(-w / 2, 0, w, len, w * 0.4);
  p.fill(color, 1.4);
  ell(ctx, w * 0.35, len - 0.5, w * 0.85, w * 0.55);
  p.fill(shoe, 1.4);
  ctx.restore();
}

/** 腕（肩から回転）。戻り値は手先の位置（ローカル） */
export function arm(p: Painter, sx: number, sy: number, len: number, w: number, ang: number, color: string, hand: string): { x: number; y: number } {
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.roundRect(-w / 2, 0, w, len, w * 0.45);
  p.fill(color, 1.3);
  circ(ctx, 0, len, w * 0.62);
  p.fill(hand, 1.3);
  ctx.restore();
  return { x: sx - Math.sin(ang) * len, y: sy + Math.cos(ang) * len };
}

/** 道具（手の位置に、角度 ang で） */
export function tool(p: Painter, kind: Tool, x: number, y: number, ang: number, s = 1): void {
  if (kind === 'none' || kind === 'fist') return;
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  const wood = '#a9744a';
  const metal = '#c9d1dc';
  switch (kind) {
    case 'hoe':
      ctx.beginPath();
      ctx.roundRect(-1.2, -14, 2.4, 22, 1);
      p.fill(wood, 1.1);
      ctx.beginPath();
      ctx.moveTo(-1, -14);
      ctx.lineTo(7, -15);
      ctx.lineTo(7, -10);
      ctx.closePath();
      p.fill(metal, 1.1);
      break;
    case 'ladle':
      ctx.beginPath();
      ctx.roundRect(-1, -12, 2, 16, 1);
      p.fill('#d9b37a', 1.1);
      ell(ctx, 0, -13, 3.5, 2.5);
      p.fill(metal, 1.1);
      break;
    case 'brush':
      ctx.beginPath();
      ctx.roundRect(-1, -8, 2, 12, 1);
      p.fill(wood, 1.1);
      ctx.beginPath();
      ctx.roundRect(-4, -11, 8, 4, 1.5);
      p.fill('#f2d27a', 1.1);
      break;
    case 'book':
      ctx.beginPath();
      ctx.roundRect(-5, -9, 10, 8, 1);
      p.fill('#4f6fd0', 1.1);
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(0, -1);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      break;
    case 'flask':
      ctx.beginPath();
      ctx.moveTo(-1.5, -10);
      ctx.lineTo(1.5, -10);
      ctx.lineTo(1.5, -6);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(-4.5, 0);
      ctx.lineTo(-1.5, -6);
      ctx.closePath();
      p.fill('#9ef0c8', 1.1);
      break;
    case 'hammer':
      ctx.beginPath();
      ctx.roundRect(-1.1, -11, 2.2, 15, 1);
      p.fill(wood, 1.1);
      ctx.beginPath();
      ctx.roundRect(-4.5, -15, 9, 5, 1);
      p.fill('#8a93a3', 1.1);
      break;
    case 'pick':
      ctx.beginPath();
      ctx.roundRect(-1.1, -13, 2.2, 18, 1);
      p.fill(wood, 1.1);
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.quadraticCurveTo(0, -17, 8, -10);
      ctx.quadraticCurveTo(0, -14, -8, -10);
      p.fill(metal, 1.1);
      break;
    case 'coin':
      circ(ctx, 0, -2, 3.2);
      p.fill('#ffd447', 1.1);
      break;
    case 'keys':
      circ(ctx, 0, -1, 2.6);
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 1.6);
      ctx.lineTo(0, 7);
      ctx.lineTo(2, 7);
      ctx.stroke();
      break;
    case 'spear':
      ctx.beginPath();
      ctx.roundRect(-1, -26, 2, 34, 1);
      p.fill(wood, 1.1);
      ctx.beginPath();
      ctx.moveTo(0, -33);
      ctx.lineTo(2.8, -25);
      ctx.lineTo(-2.8, -25);
      ctx.closePath();
      p.fill(metal, 1.1);
      break;
  }
  ctx.restore();
}

/** 簡易な影（足元） */
export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, a = 0.22): void {
  ctx.fillStyle = `rgba(20,10,30,${a})`;
  ell(ctx, x, y, w, w * 0.28);
  ctx.fill();
}

// エフェクト：パーティクル、ダメージ数字、魔法・罠の演出、画面を横切るバナー、HUDへ飛ぶ金貨。
import { COLS, ROOM_W, floorY, roomX0 } from '../sim/layout';
import type { Camera } from './camera';
import { INK, circ, ell, hash, rgba, rr } from './colors';
import { heartPath, notePath, starPath } from './chars/emotes';
import { FLOOR_TOP, RH, flame } from './rooms';

type PKind = 'puff' | 'spark' | 'star' | 'heart' | 'note' | 'confetti' | 'drop' | 'rock' | 'ember' | 'goo' | 'z' | 'coin';

interface Particle {
  k: PKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  drag: number;
}

interface Floater {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  big: boolean;
  dx: number;
}

type SpellKind =
  | 'thunder'
  | 'roar'
  | 'sleep'
  | 'inferno'
  | 'breath'
  | 'bomb'
  | 'wave'
  | 'levelup'
  | 'built'
  | 'warp'
  | 'trap_spike'
  | 'trap_rock'
  | 'trap_sticky'
  | 'trap_flame'
  | 'split'
  | 'hit';

interface Spell {
  k: SpellKind;
  x: number;
  y: number;
  t: number;
  max: number;
  dir: number;
  seed: number;
  color: string;
  crit: boolean;
}

interface FlyCoin {
  wx: number;
  wy: number;
  t: number;
  delay: number;
  max: number;
  sx0: number;
  sy0: number;
  arc: number;
}

export interface Banner {
  text: string;
  sub: string;
  tone: 'raid' | 'boss' | 'win' | 'info' | 'lose';
  t: number;
  max: number;
}

export class Effects {
  parts: Particle[] = [];
  floats: Floater[] = [];
  spells: Spell[] = [];
  coins: FlyCoin[] = [];
  banners: Banner[] = [];
  flashColor = '#ffffff';
  flashA = 0;
  /** HUD の所持金表示の画面座標（UI が設定） */
  coinTarget: () => { x: number; y: number } | null = () => null;
  onCoinArrive: () => void = () => {};
  private seed = 1;

  clear(): void {
    this.parts = [];
    this.floats = [];
    this.spells = [];
    this.coins = [];
    this.banners = [];
    this.flashA = 0;
  }

  private rnd(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  burst(k: PKind, x: number, y: number, n: number, color: string, speed = 60, up = 40, g = 120, size = 3, life = 0.8): void {
    for (let i = 0; i < n; i++) {
      if (this.parts.length > 900) this.parts.shift();
      const a = this.rnd() * Math.PI * 2;
      const sp = speed * (0.3 + this.rnd() * 0.9);
      this.parts.push({
        k,
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.6 - up * (0.5 + this.rnd()),
        g,
        life: life * (0.6 + this.rnd() * 0.6),
        max: life,
        size: size * (0.7 + this.rnd() * 0.6),
        color,
        rot: this.rnd() * 6,
        vr: (this.rnd() - 0.5) * 10,
        drag: 1.8,
      });
    }
  }

  floatText(x: number, y: number, text: string, color: string, big = false): void {
    // 同じ場所に重なりすぎないよう少しずらす
    let dx = 0;
    for (const f of this.floats) if (Math.abs(f.x - x) < 10 && Math.abs(f.y - y) < 12 && f.life > f.max * 0.6) dx += 9;
    this.floats.push({ text, x, y, life: big ? 1.5 : 1.1, max: big ? 1.5 : 1.1, color, big, dx });
    if (this.floats.length > 60) this.floats.shift();
  }

  spell(k: SpellKind, x: number, y: number, max: number, dir = 1, color = '#ffffff', crit = false): void {
    this.spells.push({ k, x, y, t: 0, max, dir, seed: Math.floor(this.rnd() * 9999), color, crit });
    if (this.spells.length > 80) this.spells.shift();
  }

  coin(x: number, y: number, amount: number): void {
    this.floatText(x, y - 6, `+${amount}G`, '#ffd447', amount >= 50);
    const n = Math.min(7, 1 + Math.floor(Math.log2(Math.max(1, amount))));
    for (let i = 0; i < n; i++) {
      this.coins.push({ wx: x + (this.rnd() - 0.5) * 14, wy: y, t: 0, delay: i * 0.06, max: 0.95, sx0: 0, sy0: 0, arc: 30 + this.rnd() * 50 });
    }
  }

  banner(text: string, sub: string, tone: Banner['tone']): void {
    this.banners.push({ text, sub, tone, t: 0, max: tone === 'boss' ? 2.8 : 2.3 });
  }

  flash(color: string, a: number): void {
    this.flashColor = color;
    this.flashA = Math.max(this.flashA, a);
  }

  /** 罠の演出（部屋ID） */
  trap(roomId: number, trap: string): void {
    const floor = Math.floor(roomId / COLS);
    const col = roomId % COLS;
    const x = roomX0(col) + ROOM_W / 2;
    const y = floorY(floor);
    const k = (['spike', 'rock', 'sticky', 'flame'].includes(trap) ? `trap_${trap}` : 'trap_spike') as SpellKind;
    this.spell(k, x, y, 1.1);
    if (trap === 'rock') {
      for (let i = 0; i < 9; i++) {
        this.parts.push({
          k: 'rock',
          x: x - 60 + this.rnd() * 120,
          y: y - RH + 8 - this.rnd() * 30,
          vx: (this.rnd() - 0.5) * 20,
          vy: 40 + this.rnd() * 60,
          g: 900,
          life: 0.9,
          max: 0.9,
          size: 5 + this.rnd() * 5,
          color: '#7a7080',
          rot: this.rnd() * 6,
          vr: (this.rnd() - 0.5) * 8,
          drag: 0,
        });
      }
      this.burst('puff', x, y - 10, 14, '#b8a898', 90, 30, -10, 8, 1.1);
    } else if (trap === 'sticky') {
      this.burst('goo', x, y - 6, 20, '#7ae05a', 110, 80, 400, 4, 0.9);
    } else if (trap === 'flame') {
      this.burst('ember', x, y - 30, 30, '#ffb03a', 120, 90, -60, 3, 1.0);
    } else {
      this.burst('spark', x, y - 8, 14, '#e8eef6', 120, 80, 300, 2, 0.5);
    }
  }

  update(dt: number): void {
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.g * dt;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      if (p.k === 'puff' || p.k === 'heart' || p.k === 'note' || p.k === 'z') p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const f of this.floats) f.life -= dt;
    this.floats = this.floats.filter((f) => f.life > 0);
    for (const s of this.spells) s.t += dt;
    this.spells = this.spells.filter((s) => s.t < s.max);
    for (const b of this.banners) b.t += dt;
    if (this.banners.length && this.banners[0].t >= this.banners[0].max) this.banners.shift();
    // 次のバナーは前のが終わるまで待つ
    for (let i = 1; i < this.banners.length; i++) this.banners[i].t = Math.min(this.banners[i].t, 0);
    for (const c of this.coins) c.t += dt;
    const arrived = this.coins.filter((c) => c.t - c.delay >= c.max);
    if (arrived.length) {
      this.coins = this.coins.filter((c) => c.t - c.delay < c.max);
      this.onCoinArrive();
    }
    this.flashA = Math.max(0, this.flashA - dt * 2.2);
  }

  // ---------------------------------------------------------------- ワールド空間
  drawWorld(ctx: CanvasRenderingContext2D, t: number): void {
    for (const s of this.spells) this.drawSpell(ctx, s, t);
    for (const p of this.parts) this.drawParticle(ctx, p);
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    const a = Math.max(0, Math.min(1, p.life / (p.max * 0.5)));
    ctx.globalAlpha = a;
    switch (p.k) {
      case 'puff': {
        const r = p.size * (1 + (1 - p.life / p.max) * 1.6);
        circ(ctx, p.x, p.y, r);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a * 0.7;
        ctx.fill();
        break;
      }
      case 'spark':
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        ctx.stroke();
        break;
      case 'ember':
        circ(ctx, p.x, p.y, p.size * a);
        ctx.fillStyle = p.color;
        ctx.fill();
        break;
      case 'star':
        starPath(ctx, p.x, p.y, p.size, p.rot);
        ctx.fillStyle = p.color;
        ctx.fill();
        break;
      case 'heart':
        heartPath(ctx, p.x, p.y, p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        break;
      case 'note':
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        notePath(ctx, p.x, p.y, p.size);
        break;
      case 'confetti':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        ctx.restore();
        break;
      case 'drop':
      case 'goo':
        ell(ctx, p.x, p.y, p.size * 0.8, p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        break;
      case 'rock':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const r = p.size * (0.75 + hash(i + Math.floor(p.size * 10)) * 0.4);
          ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        break;
      case 'z':
        ctx.fillStyle = '#e8ecff';
        ctx.font = `bold ${p.size}px "M PLUS Rounded 1c", sans-serif`;
        ctx.fillText('Z', p.x, p.y);
        break;
      case 'coin':
        ell(ctx, p.x, p.y, p.size * Math.abs(Math.cos(p.rot)), p.size);
        ctx.fillStyle = '#ffd447';
        ctx.fill();
        ctx.strokeStyle = '#a8761a';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        break;
    }
    ctx.globalAlpha = 1;
  }

  private drawSpell(ctx: CanvasRenderingContext2D, s: Spell, t: number): void {
    const p = s.t / s.max;
    ctx.save();
    switch (s.k) {
      case 'hit': {
        const r = (s.crit ? 18 : 11) * (0.5 + p * 0.9);
        ctx.globalAlpha = 1 - p;
        starPath(ctx, s.x, s.y, r, s.seed);
        ctx.fillStyle = s.crit ? '#fff2a8' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (s.crit) {
          ctx.strokeStyle = '#ffd447';
          ctx.lineWidth = 2;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + s.seed;
            ctx.beginPath();
            ctx.moveTo(s.x + Math.cos(a) * r * 1.1, s.y + Math.sin(a) * r * 1.1);
            ctx.lineTo(s.x + Math.cos(a) * r * 1.9, s.y + Math.sin(a) * r * 1.9);
            ctx.stroke();
          }
        }
        break;
      }
      case 'thunder': {
        const top = s.y - 520;
        ctx.globalAlpha = p < 0.5 ? 1 : 1 - (p - 0.5) * 2;
        ctx.lineJoin = 'round';
        for (const [w, c] of [
          [12, 'rgba(255,240,140,0.35)'],
          [6, '#fff27a'],
          [2.5, '#ffffff'],
        ] as [number, string][]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(s.x + (hash(s.seed) - 0.5) * 40, top);
          const segs = 9;
          for (let i = 1; i <= segs; i++) {
            const jitter = i === segs ? 0 : (hash(s.seed * 7 + i + Math.floor(t * 30)) - 0.5) * 36;
            ctx.lineTo(s.x + jitter, top + ((s.y - 20 - top) * i) / segs);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = (1 - p) * 0.8;
        ell(ctx, s.x, s.y - 4, 40 * (0.5 + p), 10 * (0.5 + p));
        ctx.fillStyle = '#fff6c8';
        ctx.fill();
        break;
      }
      case 'roar': {
        for (let i = 0; i < 3; i++) {
          const q = p * 1.4 - i * 0.18;
          if (q <= 0 || q > 1) continue;
          ctx.globalAlpha = 1 - q;
          circ(ctx, s.x, s.y - 30, 20 + q * 160);
          ctx.strokeStyle = '#ff8a4a';
          ctx.lineWidth = 6 * (1 - q) + 1;
          ctx.stroke();
        }
        break;
      }
      case 'sleep': {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + p * 2;
          const r = 16 + p * 26;
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.6;
          circ(ctx, s.x + Math.cos(a) * r, s.y - 24 + Math.sin(a) * r * 0.4, 12 + p * 10);
          ctx.fillStyle = '#b8a0f0';
          ctx.fill();
        }
        break;
      }
      case 'inferno': {
        const h = 140 * Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5) * (p > 0.75 ? (1 - p) / 0.25 : 1);
        const g = ctx.createLinearGradient(0, s.y - h, 0, s.y);
        g.addColorStop(0, 'rgba(255,120,40,0)');
        g.addColorStop(0.4, 'rgba(255,140,50,0.8)');
        g.addColorStop(1, 'rgba(255,230,120,0.95)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(s.x - 26, s.y);
        for (let i = 0; i <= 8; i++) {
          const x = s.x - 26 + i * 6.5;
          ctx.lineTo(x, s.y - h * (0.6 + hash(s.seed + i + Math.floor(t * 20)) * 0.4));
        }
        ctx.lineTo(s.x + 26, s.y);
        ctx.closePath();
        ctx.fill();
        for (let i = 0; i < 4; i++) flame(ctx, s.x - 18 + i * 12, s.y, 10 + Math.sin(t * 9 + i) * 3, t + i, 1 - p);
        break;
      }
      case 'breath': {
        const len = 160 * Math.min(1, p * 3);
        ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
        const g = ctx.createLinearGradient(s.x, 0, s.x + s.dir * len, 0);
        g.addColorStop(0, 'rgba(255,240,150,0.95)');
        g.addColorStop(0.5, 'rgba(255,140,40,0.85)');
        g.addColorStop(1, 'rgba(255,80,30,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 6);
        ctx.quadraticCurveTo(s.x + s.dir * len * 0.5, s.y - 40, s.x + s.dir * len, s.y - 24);
        ctx.lineTo(s.x + s.dir * len, s.y + 26);
        ctx.quadraticCurveTo(s.x + s.dir * len * 0.5, s.y + 26, s.x, s.y + 6);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'bomb': {
        ctx.globalAlpha = 1 - p;
        circ(ctx, s.x, s.y, 10 + p * 30);
        ctx.fillStyle = p < 0.3 ? '#fff2a8' : '#ff9a4a';
        ctx.fill();
        break;
      }
      case 'wave': {
        ctx.globalAlpha = 1 - p;
        ell(ctx, s.x, s.y, 30 + p * 320, 14 + p * 50);
        ctx.strokeStyle = '#c08aff';
        ctx.lineWidth = 10 * (1 - p) + 2;
        ctx.stroke();
        ell(ctx, s.x, s.y, 20 + p * 240, 10 + p * 36);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * (1 - p);
        ctx.stroke();
        break;
      }
      case 'levelup': {
        ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
        const g = ctx.createLinearGradient(0, s.y - 90, 0, s.y + 30);
        g.addColorStop(0, 'rgba(255,240,150,0)');
        g.addColorStop(1, 'rgba(255,240,150,0.6)');
        ctx.fillStyle = g;
        ctx.fillRect(s.x - 16, s.y - 90, 32, 120);
        break;
      }
      case 'built': {
        ctx.globalAlpha = 1 - p;
        rr(ctx, s.x - ROOM_W / 2 - p * 10, s.y - RH - p * 10, ROOM_W + p * 20, RH + p * 20, 8);
        ctx.strokeStyle = '#ffe58a';
        ctx.lineWidth = 6 * (1 - p) + 1;
        ctx.stroke();
        break;
      }
      case 'warp': {
        ctx.globalAlpha = 1 - p;
        const g = ctx.createLinearGradient(0, s.y - 80, 0, s.y);
        g.addColorStop(0, 'rgba(210,170,255,0)');
        g.addColorStop(1, 'rgba(230,200,255,0.9)');
        ctx.fillStyle = g;
        const w = 14 * (1 - p * 0.6);
        ctx.fillRect(s.x - w, s.y - 80, w * 2, 80);
        ell(ctx, s.x, s.y - 2, 12 + p * 22, 3 + p * 5);
        ctx.strokeStyle = '#e8d8ff';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
      case 'split': {
        ctx.globalAlpha = 1 - p;
        circ(ctx, s.x, s.y - 12, 8 + p * 26);
        ctx.strokeStyle = '#8ae0ff';
        ctx.lineWidth = 3 * (1 - p) + 0.5;
        ctx.stroke();
        break;
      }
      case 'trap_spike': {
        const up = p < 0.15 ? p / 0.15 : p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1;
        ctx.fillStyle = '#d8dee8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        for (let i = 0; i < 12; i++) {
          const x = s.x - 60 + i * 11;
          ctx.beginPath();
          ctx.moveTo(x - 4, s.y);
          ctx.lineTo(x, s.y - 26 * up);
          ctx.lineTo(x + 4, s.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }
      case 'trap_sticky': {
        ctx.globalAlpha = p > 0.6 ? (1 - p) / 0.4 : 1;
        ell(ctx, s.x, s.y - 2, 70 * Math.min(1, p * 4), 8);
        ctx.fillStyle = 'rgba(110,220,80,0.8)';
        ctx.fill();
        break;
      }
      case 'trap_flame': {
        const k = p < 0.1 ? p / 0.1 : p > 0.75 ? (1 - p) / 0.25 : 1;
        for (const sd of [-1, 1]) {
          const x0 = s.x + sd * 60;
          const len = 70 * k;
          const g = ctx.createLinearGradient(x0, 0, x0 - sd * len, 0);
          g.addColorStop(0, 'rgba(255,240,160,0.95)');
          g.addColorStop(0.6, 'rgba(255,130,40,0.85)');
          g.addColorStop(1, 'rgba(255,60,20,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x0, s.y - 16);
          ctx.quadraticCurveTo(x0 - sd * len * 0.6, s.y - 34 - Math.sin(t * 30) * 4, x0 - sd * len, s.y - 20);
          ctx.quadraticCurveTo(x0 - sd * len * 0.6, s.y + 2, x0, s.y - 6);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'trap_rock':
        break;
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- 画面空間
  drawFloaters(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const base = Math.max(12, Math.min(20, 15 * Math.sqrt(cam.zoom * 1.6)));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const f of this.floats) {
      const age = f.max - f.life;
      const rise = age * (f.big ? 22 : 30);
      const s = cam.worldToScreen(f.x, f.y);
      const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.6 : age < 0.22 ? 1.2 - ((age - 0.12) / 0.1) * 0.2 : 1;
      const size = (f.big ? base * 1.5 : base) * pop;
      ctx.globalAlpha = Math.min(1, f.life / 0.35);
      ctx.font = `900 ${size}px "M PLUS Rounded 1c", sans-serif`;
      const x = s.x + f.dx * cam.zoom;
      const y = s.y - rise;
      ctx.strokeStyle = 'rgba(20,10,30,0.42)';
      ctx.lineWidth = Math.max(3, size * 0.24);
      ctx.strokeText(f.text, x, y + 2);
      ctx.strokeStyle = 'rgba(30,18,40,0.95)';
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
    }
    ctx.globalAlpha = 1;
  }

  drawCoins(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const tgt = this.coinTarget();
    for (const c of this.coins) {
      const tt = c.t - c.delay;
      if (tt < 0) continue;
      const p = Math.min(1, tt / c.max);
      const start = cam.worldToScreen(c.wx, c.wy);
      let x: number;
      let y: number;
      if (!tgt || p < 0.28) {
        const q = Math.min(1, p / 0.28);
        x = start.x;
        y = start.y - Math.sin(q * Math.PI * 0.5) * c.arc * 0.6;
        if (p < 0.28) {
          c.sx0 = x;
          c.sy0 = y;
        }
      } else {
        const q = (p - 0.28) / 0.72;
        const e = q * q * (3 - 2 * q);
        x = c.sx0 + (tgt.x - c.sx0) * e;
        y = c.sy0 + (tgt.y - c.sy0) * e - Math.sin(e * Math.PI) * 40;
      }
      const r = 7 * (1 - p * 0.35);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(Math.abs(Math.cos(tt * 12)) * 0.7 + 0.3, 1);
      circ(ctx, 0, 0, r);
      ctx.fillStyle = '#ffd447';
      ctx.fill();
      ctx.strokeStyle = '#6e450a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      circ(ctx, 0, 0, r * 0.58);
      ctx.strokeStyle = 'rgba(160,110,20,0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
      circ(ctx, -r * 0.25, -r * 0.28, r * 0.22);
      ctx.fillStyle = 'rgba(255,252,230,0.85)';
      ctx.fill();
      ctx.restore();
    }
  }

  drawBanners(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const b = this.banners[0];
    if (!b || b.t < 0) return;
    const p = b.t / b.max;
    const inT = 0.14;
    const outT = 0.82;
    let slide = 0;
    if (p < inT) slide = 1 - easeOut(p / inT);
    else if (p > outT) slide = -easeIn((p - outT) / (1 - outT));
    const cy = h * 0.38;
    const bandH = Math.min(124, Math.max(82, h * 0.155));
    const pal = {
      raid: ['#9a1428', '#e6394c', '#fff6dc', '#ffd0c8', '#ffc93c'],
      boss: ['#1a0c1e', '#c91c34', '#ffd85a', '#ffc0c8', '#ffd85a'],
      win: ['#9c6a10', '#f6c43a', '#ffffff', '#fff7d6', '#fff2a8'],
      info: ['#2e204c', '#6e56b0', '#fff8e8', '#e6dcff', '#f0cf70'],
      lose: ['#24222c', '#545262', '#f2eef6', '#c8c4d4', '#9a96a8'],
    }[b.tone];
    ctx.save();
    ctx.globalAlpha = p > outT ? 1 - (p - outT) / (1 - outT) : Math.min(1, p / inT + 0.2);
    // 背景の帯
    const off = slide * w * 1.1;
    ctx.translate(off, 0);
    ctx.fillStyle = 'rgba(10,5,20,0.52)';
    ctx.fillRect(-w, cy - bandH / 2 - 12, w * 3, bandH + 24);
    ctx.beginPath();
    ctx.moveTo(-w, cy - bandH / 2);
    ctx.lineTo(w * 2, cy - bandH / 2 - 14);
    ctx.lineTo(w * 2, cy + bandH / 2 - 14);
    ctx.lineTo(-w, cy + bandH / 2);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - bandH / 2, 0, cy + bandH / 2);
    g.addColorStop(0, pal[1]);
    g.addColorStop(1, pal[0]);
    ctx.fillStyle = g;
    ctx.fill();
    // 帯内の斜めスピードストライプ
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    const shift = (b.t * 90) % 44;
    for (let sx = -w - 60 + shift; sx < w * 2; sx += 44) {
      ctx.beginPath();
      ctx.moveTo(sx, cy - bandH);
      ctx.lineTo(sx + 18, cy - bandH);
      ctx.lineTo(sx - 10, cy + bandH);
      ctx.lineTo(sx - 28, cy + bandH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // 外枠＋内側の金ピンストライプ
    ctx.strokeStyle = '#180c20';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w, cy - bandH / 2 + 5);
    ctx.lineTo(w * 2, cy - bandH / 2 - 9);
    ctx.moveTo(-w, cy + bandH / 2 - 5);
    ctx.lineTo(w * 2, cy + bandH / 2 - 19);
    ctx.strokeStyle = pal[4];
    ctx.lineWidth = 2;
    ctx.stroke();
    // 文字
    const fs = Math.min(w * 0.12, bandH * 0.6);
    ctx.font = `${fs}px "Dela Gothic One", "M PLUS Rounded 1c", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shake = b.tone === 'boss' && p < 0.5 ? Math.sin(b.t * 70) * 2 : 0;
    ctx.lineJoin = 'round';
    ctx.lineWidth = fs * 0.16;
    const ty = cy - (b.sub ? bandH * 0.1 : 0) - 7;
    ctx.strokeStyle = 'rgba(14,6,22,0.5)';
    ctx.strokeText(b.text, w / 2 + shake, ty + 4);
    ctx.strokeStyle = '#1a0c1e';
    ctx.strokeText(b.text, w / 2 + shake, ty);
    ctx.fillStyle = pal[2];
    ctx.fillText(b.text, w / 2 + shake, ty);
    if (b.sub) {
      const ss = Math.max(13, fs * 0.28);
      ctx.font = `800 ${ss}px "M PLUS Rounded 1c", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeText(b.sub, w / 2, cy + bandH * 0.32 - 7);
      ctx.fillStyle = pal[3];
      ctx.fillText(b.sub, w / 2, cy + bandH * 0.32 - 7);
    }
    ctx.restore();
  }

  drawFlash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.flashA <= 0.01) return;
    ctx.fillStyle = rgba(this.flashColor, Math.min(0.85, this.flashA));
    ctx.fillRect(0, 0, w, h);
  }

  /** ワールド座標での光源（ライティング用） */
  lights(): { x: number; y: number; r: number; color: string; a: number }[] {
    const out: { x: number; y: number; r: number; color: string; a: number }[] = [];
    for (const s of this.spells) {
      const p = s.t / s.max;
      if (s.k === 'thunder') out.push({ x: s.x, y: s.y - 40, r: 200, color: '#fff6c8', a: 1 - p });
      else if (s.k === 'inferno' || s.k === 'trap_flame' || s.k === 'breath') out.push({ x: s.x, y: s.y - 40, r: 150, color: '#ff9a4a', a: 1 - p });
      else if (s.k === 'wave' || s.k === 'warp') out.push({ x: s.x, y: s.y - 30, r: 120, color: '#c08aff', a: 1 - p });
      else if (s.k === 'levelup' || s.k === 'built') out.push({ x: s.x, y: s.y - 40, r: 110, color: '#ffe58a', a: 1 - p });
    }
    return out;
  }
}

function easeOut(x: number): number {
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function easeIn(x: number): number {
  return x * x * x;
}

export { FLOOR_TOP };

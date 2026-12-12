// 空・遠景の山・雲・地面などの背景。
import { CASTLE_W, X_OUT } from '../sim/layout';
import type { Camera } from './camera';
import { circ, ell, hash, mix, rgba, seeded, shade } from './colors';

type Sky3 = [string, string, string];

const SKY_KEYS: [number, Sky3][] = [
  [0, ['#070a1e', '#10163a', '#1f2550']],
  [4.5, ['#0e1232', '#232858', '#3e3a6a']],
  [6.2, ['#33427e', '#b0719a', '#ffae7a']],
  [7.6, ['#4f8fd6', '#86bdec', '#d6ecf6']],
  [12, ['#3f8ee2', '#74b2ee', '#c6e4f8']],
  [15.8, ['#4f83cc', '#94acdc', '#efd7b2']],
  [17.3, ['#3f4d98', '#c77e86', '#ffae5c']],
  [18.4, ['#23245e', '#9a3f66', '#ff7242']],
  [19.6, ['#151640', '#3e2556', '#7d3f62']],
  [21, ['#0b0e2a', '#171a3e', '#272a52']],
  [24, ['#070a1e', '#10163a', '#1f2550']],
];

export const RAID_SKY: Sky3 = ['#1a0820', '#6e1834', '#f0503a'];

export interface Atmos {
  hour: number;
  sky: Sky3;
  /** 0=昼 1=真夜中。夜の暗さ */
  night: number;
  raid: boolean;
  /** 地平線の色（山や霞の色合わせ用） */
  horizon: string;
}

export function skyAt(hour: number): Sky3 {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < SKY_KEYS.length; i++) {
    const [h1, c1] = SKY_KEYS[i];
    const [h0, c0] = SKY_KEYS[i - 1];
    if (h <= h1) {
      const t = (h - h0) / (h1 - h0);
      return [mix(c0[0], c1[0], t), mix(c0[1], c1[1], t), mix(c0[2], c1[2], t)];
    }
  }
  return SKY_KEYS[0][1];
}

export function nightness(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7.5 && h <= 16.5) return 0;
  if (h > 16.5 && h < 20.5) return (h - 16.5) / 4;
  if (h >= 20.5 || h < 4.5) return 1;
  return 1 - (h - 4.5) / 3;
}

export function makeAtmos(hour: number, raid: boolean): Atmos {
  const sky = raid ? RAID_SKY : skyAt(hour);
  return { hour, sky, night: raid ? 0.55 : nightness(hour), raid, horizon: sky[2] };
}

// ---------------------------------------------------------------- 星（画面空間）
const STARS: { x: number; y: number; r: number; tw: number }[] = [];
{
  const r = seeded(77);
  for (let i = 0; i < 140; i++) STARS.push({ x: r(), y: r() * 0.75, r: 0.4 + r() * 1.3, tw: r() * 6 });
}

export function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, at: Atmos, t: number, cam: Camera): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, at.sky[0]);
  g.addColorStop(0.55, at.sky[1]);
  g.addColorStop(1, at.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 星（明るい星は繊細な十字のきらめき）
  const starA = Math.max(0, at.night - 0.25) / 0.75;
  if (starA > 0.01) {
    const ox = -cam.x * 0.02;
    for (const s of STARS) {
      const tw = 0.52 + 0.48 * Math.sin(t * 2 + s.tw);
      ctx.globalAlpha = starA * tw;
      ctx.fillStyle = s.r > 1.3 ? '#fff6cc' : '#fff8e0';
      const sx = ((((s.x * w * 1.2 + ox) % (w * 1.2)) + w * 1.2) % (w * 1.2)) - w * 0.1;
      const sy = s.y * h;
      const sz = s.r * 1.4;
      ctx.fillRect(sx, sy, sz, sz);
      if (s.r > 1.35 && tw > 0.72) {
        const arm = s.r * 2.6 * (tw - 0.35);
        ctx.globalAlpha = starA * (tw - 0.5) * 1.1;
        ctx.fillRect(sx + sz / 2 - arm, sy + sz / 2 - 0.5, arm * 2, 1);
        ctx.fillRect(sx + sz / 2 - 0.5, sy + sz / 2 - arm, 1, arm * 2);
      }
    }
    ctx.globalAlpha = 1;
  }
  // 太陽・月
  const hr = at.hour;
  if (at.raid) {
    const sx = w * 0.18;
    const sy = h * 0.62;
    const r = Math.min(w, h) * 0.11;
    const gg = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, r * 3.2);
    gg.addColorStop(0, 'rgba(255,190,120,0.75)');
    gg.addColorStop(1, 'rgba(255,90,60,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, 0, w, h);
    circ(ctx, sx, sy, r);
    ctx.fillStyle = '#ff9a5a';
    ctx.fill();
    // 襲撃の夜空を舞う火の粉
    for (let i = 0; i < 20; i++) {
      const sp = 0.045 + hash(i * 19 + 3) * 0.06;
      const prog = (hash(i * 11 + 7) + t * sp) % 1;
      const ex = (hash(i * 23 + 1) * 1.1 - 0.05) * w + Math.sin(t * 1.8 + i * 2.1) * 18;
      const ey = (1 - prog) * h * 0.92;
      const er = 1.1 + hash(i * 7 + 5) * 1.6;
      ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.72;
      ctx.fillStyle = i % 3 === 0 ? '#ffe48a' : '#ff864a';
      circ(ctx, ex, ey, er);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (hr >= 5.5 && hr <= 19) {
    const p = (hr - 5.5) / 13.5;
    const sx = w * (0.08 + p * 0.84);
    const sy = h * (0.68 - Math.sin(p * Math.PI) * 0.55);
    const r = Math.min(w, h) * 0.06;
    const warm = 1 - Math.sin(p * Math.PI);
    const col = mix('#fff6c8', '#ff9050', warm);
    const gg = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 4);
    gg.addColorStop(0, rgba(col, 0.6));
    gg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = gg;
    circ(ctx, sx, sy, r * 4);
    ctx.fill();
    circ(ctx, sx, sy, r);
    ctx.fillStyle = col;
    ctx.fill();
  }
  if (at.night > 0.35 && !at.raid) {
    const sx = w * 0.13;
    const sy = h * 0.16;
    const r = Math.min(w, h) * 0.055;
    ctx.globalAlpha = Math.min(1, (at.night - 0.35) * 2);
    const gg = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 4);
    gg.addColorStop(0, 'rgba(255,248,220,0.42)');
    gg.addColorStop(1, 'rgba(255,248,220,0)');
    ctx.fillStyle = gg;
    circ(ctx, sx, sy, r * 4);
    ctx.fill();
    const mc = moonImage(r);
    ctx.drawImage(mc, sx - mc.width / 4, sy - mc.height / 4, mc.width / 2, mc.height / 2);
    ctx.globalAlpha = 1;
  }
}

let moonCache: { r: number; c: HTMLCanvasElement } | null = null;
/** 三日月（欠けは透明に抜く）を2倍解像度でキャッシュ */
function moonImage(r: number): HTMLCanvasElement {
  const rr0 = Math.max(4, Math.round(r));
  if (moonCache && moonCache.r === rr0) return moonCache.c;
  const c = document.createElement('canvas');
  const size = Math.ceil(rr0 * 2 + 6) * 2;
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  const cx = size / 4;
  const cy = size / 4;
  circ(g, cx, cy, rr0);
  g.fillStyle = '#fff4d6';
  g.fill();
  g.fillStyle = 'rgba(220,200,160,0.5)';
  circ(g, cx - rr0 * 0.45, cy + rr0 * 0.25, rr0 * 0.16);
  g.fill();
  circ(g, cx - rr0 * 0.2, cy + rr0 * 0.55, rr0 * 0.1);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  circ(g, cx + rr0 * 0.48, cy - rr0 * 0.22, rr0 * 0.9);
  g.fill();
  moonCache = { r: rr0, c };
  return c;
}

// ---------------------------------------------------------------- 山並み（ワールド空間・視差あり）
interface Ridge {
  pts: number[];
  x0: number;
  step: number;
  base: number;
  k: number;
}

function makeRidge(seed: number, base: number, amp: number, step: number, k: number, rough: number): Ridge {
  const r = seeded(seed);
  const x0 = -3600;
  const n = Math.ceil(8000 / step);
  const pts: number[] = [];
  let v = 0;
  let dv = 0;
  for (let i = 0; i <= n; i++) {
    dv += (r() - 0.5) * rough;
    dv *= 0.86;
    v += dv;
    v *= 0.97;
    pts.push(v * amp + Math.sin(i * 0.11 + seed) * amp * 0.6);
  }
  return { pts, x0, step, base, k };
}

const RIDGES = [makeRidge(11, -300, 110, 60, 0.18, 1.2), makeRidge(23, -170, 80, 45, 0.35, 1.4), makeRidge(37, -60, 50, 34, 0.6, 1.6)];

/** 視差レイヤーの変換を適用 */
function parallax(ctx: CanvasRenderingContext2D, cam: Camera, k: number, dpr: number): void {
  const ox = (cam.x - CASTLE_W / 2) * (1 - k);
  const oy = (cam.y + 400) * (1 - k) * 0.6;
  const z = cam.zoom;
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * ((ox - cam.x) * z + cam.cx() + cam.shakeX), dpr * ((oy - cam.y) * z + cam.cy() + cam.shakeY));
}

export function drawMountains(ctx: CanvasRenderingContext2D, cam: Camera, at: Atmos, dpr: number): void {
  const tints = [0.62, 0.45, 0.28];
  const dark = at.raid ? '#2a0f22' : mix('#1e1830', '#2a3050', 1 - at.night);
  const mistA = at.raid ? 0.24 : 0.22 - 0.08 * at.night;
  RIDGES.forEach((rg, i) => {
    parallax(ctx, cam, rg.k, dpr);
    const col = mix(dark, at.horizon, tints[i] * (at.night > 0.7 ? 0.35 : 1));
    ctx.beginPath();
    ctx.moveTo(rg.x0, 2000);
    for (let j = 0; j < rg.pts.length; j++) ctx.lineTo(rg.x0 + j * rg.step, rg.base + rg.pts[j]);
    ctx.lineTo(rg.x0 + rg.pts.length * rg.step, 2000);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    // 遠景の小さな城や木
    if (i === 2) {
      ctx.fillStyle = shade(col, -0.12);
      for (let j = 0; j < rg.pts.length; j += 3) {
        const hx = hash(j * 13 + 5);
        if (hx > 0.55) continue;
        const tx = rg.x0 + j * rg.step;
        const ty = rg.base + rg.pts[j];
        const th = 18 + hx * 30;
        ctx.beginPath();
        ctx.moveTo(tx - 7, ty + 4);
        ctx.lineTo(tx, ty - th);
        ctx.lineTo(tx + 7, ty + 4);
        ctx.fill();
      }
    }
    // 空気遠近の霞帯（山の層ごとに柔らかな奥行きを出す）
    if (i < 2) {
      const my = rg.base - 40;
      const mh = 260;
      const mg = ctx.createLinearGradient(0, my, 0, my + mh);
      mg.addColorStop(0, rgba(at.horizon, 0));
      mg.addColorStop(0.65, rgba(at.horizon, mistA * (i === 0 ? 1 : 0.75)));
      mg.addColorStop(1, rgba(at.horizon, 0));
      ctx.fillStyle = mg;
      ctx.fillRect(rg.x0, my, rg.pts.length * rg.step, mh);
    }
  });
}

// ---------------------------------------------------------------- 雲
const CLOUDS: { x: number; y: number; s: number; sp: number }[] = [];
{
  const r = seeded(5);
  for (let i = 0; i < 9; i++) CLOUDS.push({ x: -2400 + r() * 5600, y: -1250 + r() * 700, s: 0.7 + r() * 1.1, sp: 4 + r() * 8 });
}

let cloudCache: { key: string; c: HTMLCanvasElement } | null = null;
const CLOUD_W = 190;
const CLOUD_H = 96;
const CLOUD_OX = 76;
const CLOUD_OY = 46;

function cloudImage(base: string, shadeCol: string): HTMLCanvasElement {
  const key = `${base}|${shadeCol}`;
  if (cloudCache && cloudCache.key === key) return cloudCache.c;
  const c = document.createElement('canvas');
  c.width = CLOUD_W * 2;
  c.height = CLOUD_H * 2;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  g.translate(CLOUD_OX, CLOUD_OY);
  g.fillStyle = shadeCol;
  for (const [cx, cy, r] of [
    [-40, 8, 26],
    [0, 0, 36],
    [44, 6, 28],
    [80, 12, 20],
  ]) {
    circ(g, cx, cy + 6, r);
    g.fill();
  }
  g.fillStyle = base;
  for (const [cx, cy, r] of [
    [-40, 4, 24],
    [0, -6, 34],
    [44, 2, 26],
    [80, 8, 18],
  ]) {
    circ(g, cx, cy, r);
    g.fill();
  }
  cloudCache = { key, c };
  return c;
}

export function drawClouds(ctx: CanvasRenderingContext2D, cam: Camera, at: Atmos, t: number, dpr: number): void {
  parallax(ctx, cam, 0.12, dpr);
  const base = at.raid ? '#6a2a40' : mix('#ffffff', '#3a3a6a', at.night * 0.85);
  const shadeCol = at.raid ? '#3a1028' : mix('#c8d4ec', '#24264a', at.night * 0.85);
  const img = cloudImage(base, shadeCol);
  ctx.globalAlpha = 0.85;
  for (const c of CLOUDS) {
    const x = ((c.x + t * c.sp + 3000) % 6000) - 3000;
    ctx.save();
    ctx.translate(x, c.y);
    ctx.scale(c.s, c.s);
    ctx.drawImage(img, -CLOUD_OX, -CLOUD_OY, CLOUD_W, CLOUD_H);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- 地面（ワールド空間）
const TREES: { x: number; s: number; v: number }[] = [];
{
  const r = seeded(91);
  for (let i = 0; i < 26; i++) {
    const x = -1500 + r() * 3600;
    if (x > -380 && x < 880) continue;
    TREES.push({ x, s: 0.7 + r() * 0.7, v: r() });
  }
}
const GRAVES = [900, 955, 1015, 1075, 1150];

export function drawGround(ctx: CanvasRenderingContext2D, at: Atmos, t: number): void {
  const night = at.night;
  const grass = at.raid ? '#3a4a2a' : mix('#6aa84a', '#24402e', night);
  const grassDark = shade(grass, -0.25);
  const soil = at.raid ? '#3a2a24' : mix('#7a5a3a', '#2e2430', night);
  // 地面の帯
  ctx.fillStyle = soil;
  ctx.fillRect(-4000, 8, 8000, 3000);
  const g = ctx.createLinearGradient(0, 0, 0, 260);
  g.addColorStop(0, rgba(soil, 0));
  g.addColorStop(1, 'rgba(20,10,30,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(-4000, 8, 8000, 400);
  // 草の縁
  ctx.fillStyle = grass;
  ctx.beginPath();
  ctx.moveTo(-4000, 14);
  for (let x = -4000; x <= 4000; x += 40) ctx.lineTo(x, 2 + Math.sin(x * 0.03) * 2 + (hash(x) - 0.5) * 3);
  ctx.lineTo(4000, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = grassDark;
  ctx.fillRect(-4000, 10, 8000, 5);
  // 土の中の石
  for (let i = 0; i < 70; i++) {
    const x = -1800 + hash(i * 7) * 3600;
    const y = 40 + hash(i * 11) * 300;
    ctx.fillStyle = shade(soil, -0.15 - hash(i) * 0.15);
    ell(ctx, x, y, 8 + hash(i * 3) * 14, 5 + hash(i * 5) * 7);
    ctx.fill();
  }
  // 骨（魔界の地層）
  ctx.strokeStyle = mix('#d8cfc0', soil, 0.4 + night * 0.4);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const x = -1500 + hash(i * 31) * 3000;
    const y = 90 + hash(i * 17) * 200;
    const a = hash(i * 19) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9);
    ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    ctx.stroke();
  }
  // 石畳の参道（キービジュアル準拠の手描き石畳）
  const road = at.raid ? '#5a4a3a' : mix('#c9ad84', '#4a3e48', night);
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(X_OUT - 900, 3);
  ctx.lineTo(-18, 3);
  ctx.lineTo(-18, 13);
  ctx.lineTo(X_OUT - 900, 13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(42,29,46,0.52)';
  ctx.lineWidth = 1.3;
  for (let rx = -38; rx > X_OUT - 900; rx -= 22) {
    const rw = 16 + (hash(rx * 7) - 0.5) * 4;
    const tone = (hash(rx * 13) - 0.5) * 0.14;
    ctx.fillStyle = shade(road, tone);
    ctx.beginPath();
    ctx.roundRect(rx, 4, rw, 7.5, 2.5);
    ctx.fill();
    ctx.stroke();
  }
  // 城の基礎まわりの草むら（ジオラマの接地感）
  ctx.fillStyle = grass;
  ctx.strokeStyle = 'rgba(30,20,35,0.65)';
  ctx.lineWidth = 1.4;
  for (const gx of [-32, -52, CASTLE_W + 24, CASTLE_W + 42, CASTLE_W + 64]) {
    ctx.beginPath();
    ctx.moveTo(gx - 8, 6);
    ctx.quadraticCurveTo(gx - 5, -6, gx - 2, 2);
    ctx.quadraticCurveTo(gx + 1, -10, gx + 4, 2);
    ctx.quadraticCurveTo(gx + 7, -5, gx + 9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // 木
  for (const tr of TREES) drawTree(ctx, tr.x, 6, tr.s, tr.v, at, t);
  // 墓地（右側）
  for (let i = 0; i < GRAVES.length; i++) {
    const x = GRAVES[i];
    const hgt = 22 + hash(i * 3) * 10;
    ctx.fillStyle = mix('#8a8698', '#3a3848', night);
    ctx.beginPath();
    ctx.moveTo(x - 9, 6);
    ctx.lineTo(x - 9, 6 - hgt + 8);
    ctx.arc(x, 6 - hgt + 8, 9, Math.PI, 0);
    ctx.lineTo(x + 9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,29,46,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(42,29,46,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 6 - hgt + 4);
    ctx.lineTo(x, 6 - hgt + 14);
    ctx.moveTo(x - 4, 6 - hgt + 8);
    ctx.lineTo(x + 4, 6 - hgt + 8);
    ctx.stroke();
  }
  // 立て札
  drawSign(ctx, -230, 6, at);
  // 街灯（提灯）
  for (const lx of [-120, -300]) drawLamp(ctx, lx, 6, at, t);
  // 昼の草花（城の両脇）
  if (night < 0.7 && !at.raid) {
    const flCols = ['#ffe88a', '#ff9ab8', '#b8e8ff', '#fff6dc'];
    ctx.globalAlpha = Math.max(0, 1 - night * 1.2);
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const fx = side < 0 ? -50 - hash(i * 41 + 3) * 760 : CASTLE_W + 46 + hash(i * 43 + 7) * 620;
      const fy = 4 + (hash(i * 17) - 0.5) * 3;
      ctx.fillStyle = flCols[i % flCols.length];
      circ(ctx, fx, fy, 2.2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // 夕暮れ〜夜のホタル（草原や墓地のあたりをふわりと漂う）
  if (night > 0.35 && !at.raid) {
    const fa = Math.min(1, (night - 0.35) * 1.8);
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bx = side < 0 ? -60 - hash(i * 29 + 5) * 620 : CASTLE_W + 45 + hash(i * 31 + 11) * 520;
      const by = -12 - hash(i * 13 + 2) * 70;
      const fx = bx + Math.sin(t * (0.7 + hash(i * 7) * 0.6) + i * 2.3) * 16;
      const fy = by + Math.cos(t * (0.9 + hash(i * 5) * 0.5) + i * 1.7) * 9;
      const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.9), 2);
      ctx.globalAlpha = fa * pulse * 0.35;
      ctx.fillStyle = '#d8ff7a';
      circ(ctx, fx, fy, 6.5);
      ctx.fill();
      ctx.globalAlpha = fa * pulse;
      ctx.fillStyle = '#fff9c4';
      circ(ctx, fx, fy, 1.8);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, v: number, at: Atmos, t: number): void {
  const night = at.night;
  const dead = v > 0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const trunk = mix('#5a3a2a', '#1e1622', night);
  ctx.fillStyle = trunk;
  ctx.strokeStyle = 'rgba(30,20,35,0.85)';
  ctx.lineWidth = 2;
  if (dead) {
    // 枯れ木
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-3, -50);
    ctx.lineTo(-16, -72);
    ctx.lineTo(-12, -74);
    ctx.lineTo(-1, -58);
    ctx.lineTo(2, -86);
    ctx.lineTo(6, -85);
    ctx.lineTo(4, -60);
    ctx.lineTo(16, -70);
    ctx.lineTo(18, -66);
    ctx.lineTo(5, -48);
    ctx.lineTo(5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(-5, -40, 10, 40, 3);
    ctx.fill();
    ctx.stroke();
    const leaf = at.raid ? '#3a3a24' : mix(v > 0.3 ? '#4a8a4a' : '#5a7a3a', '#1a2a26', night);
    const sway = Math.sin(t * 1.2 + v * 9) * 1.5;
    for (const [cx, cy, r] of [
      [0, -62, 26],
      [-16, -46, 20],
      [16, -46, 20],
      [0, -84, 18],
    ]) {
      circ(ctx, cx + sway * (cy < -60 ? 1 : 0.5), cy, r);
      ctx.fillStyle = leaf;
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = shade(leaf, 0.15);
    circ(ctx, -6 + sway, -70, 9);
    ctx.fill();
  }
  ctx.restore();
}

function drawSign(ctx: CanvasRenderingContext2D, x: number, y: number, at: Atmos): void {
  const wood = mix('#a8743c', '#3c2b2c', at.night * 0.8);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = shade(wood, -0.15);
  ctx.strokeStyle = 'rgba(30,20,35,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-3.5, -62, 7, 62, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(-36, -60);
  ctx.lineTo(28, -60);
  ctx.lineTo(41, -48);
  ctx.lineTo(28, -36);
  ctx.lineTo(-36, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 小さな木の屋根
  ctx.fillStyle = shade(wood, -0.28);
  ctx.beginPath();
  ctx.moveTo(-40, -59);
  ctx.lineTo(-2, -69);
  ctx.lineTo(36, -59);
  ctx.lineTo(32, -55);
  ctx.lineTo(-2, -63);
  ctx.lineTo(-36, -55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = mix('#fff4dc', '#c8b8a8', at.night * 0.6);
  ctx.font = 'bold 13px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('魔王城 →', 0, -47.5);
  ctx.restore();
}

function drawLamp(ctx: CanvasRenderingContext2D, x: number, y: number, at: Atmos, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = mix('#4a3a4a', '#1e1622', at.night);
  ctx.strokeStyle = 'rgba(30,20,35,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-2, -62, 4, 62, 1);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -62);
  ctx.quadraticCurveTo(14, -68, 16, -60);
  ctx.stroke();
  const glow = 0.65 + Math.sin(t * 7 + x) * 0.08;
  const sway = Math.sin(t * 2.3 + x * 0.05) * 0.06;
  ctx.save();
  ctx.translate(16, -60);
  ctx.rotate(sway);
  // 柔らかな灯りハロー
  const halo = ctx.createRadialGradient(0, 10, 2, 0, 10, 24);
  halo.addColorStop(0, `rgba(255,190,96,${(0.24 + at.night * 0.45) * glow})`);
  halo.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = halo;
  circ(ctx, 0, 10, 24);
  ctx.fill();
  ell(ctx, 0, 10, 7, 9);
  ctx.fillStyle = mix('#d63a3e', '#ff9a52', Math.min(1, (0.3 + at.night * 0.7) * glow));
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,248,210,0.55)';
  ell(ctx, -1.6, 8.5, 2.2, 3.8);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** 背景の灯り（ライティング用） */
export const OUTDOOR_LIGHTS: { x: number; y: number; r: number }[] = [
  { x: -26, y: -74, r: 82 },
  { x: -104, y: -48, r: 78 },
  { x: -284, y: -48, r: 78 },
];

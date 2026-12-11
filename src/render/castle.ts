// 城の構造：塔（階段・転移陣）、玉座の間、床スラブ、外壁、屋根。静的部分はキャッシュする。
import {
  CASTLE_W,
  COLS,
  FLOOR_H,
  LT_L,
  LT_R,
  ROOM_FLOORS,
  ROOM_H,
  ROOM_W,
  RT_L,
  RT_R,
  SLAB,
  THRONE_FLOOR,
  THRONE_H,
  THRONE_X,
  TOWER_W,
  WARP_X,
  floorY,
} from '../sim/layout';
import { INK, circ, ell, hash, rgba, rr, shade } from './colors';
import { flame } from './rooms';

export const CASTLE_TOP = floorY(THRONE_FLOOR) - THRONE_H; // -800
const STONE = '#5e5672';
const STONE_DARK = '#3d364e';
const STONE_LIGHT = '#7c7494';
const ROOF = '#3b2c4e';

/** キャッシュ範囲（ワールド座標） */
export const BACK_BOX = { x0: -30, y0: CASTLE_TOP - 10, x1: CASTLE_W + 30, y1: 10 };
export const FRAME_BOX = { x0: -60, y0: CASTLE_TOP - 230, x1: CASTLE_W + 60, y1: 60 };

function blockWall(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, seed: number, bw = 26, bh = 14): void {
  ctx.fillStyle = shade(base, -0.32);
  ctx.fillRect(x, y, w, h);
  let row = 0;
  for (let yy = y; yy < y + h; yy += bh) {
    const off = row % 2 ? bw / 2 : 0;
    for (let xx = x - off; xx < x + w; xx += bw) {
      const v = (hash(seed + row * 131 + Math.floor(xx * 3)) - 0.5) * 0.16;
      const x0 = Math.max(x, xx + 1);
      const x1 = Math.min(x + w, xx + bw - 1);
      const y1 = Math.min(y + h, yy + bh - 1);
      if (x1 <= x0) continue;
      ctx.fillStyle = shade(base, v);
      ctx.fillRect(x0, yy + 1, x1 - x0, y1 - yy - 1);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(x0, yy + 1, x1 - x0, 1.2);
    }
    row++;
  }
}

// ---------------------------------------------------------------- 奥（塔の内部・玉座の間）
export function paintBack(ctx: CanvasRenderingContext2D): void {
  // 塔の内壁
  for (const tx of [0, CASTLE_W - TOWER_W]) {
    blockWall(ctx, tx, CASTLE_TOP, TOWER_W, -CASTLE_TOP, '#4c4560', tx + 7, 22, 12);
    // 窓（矢狭間）
    for (let f = 0; f <= THRONE_FLOOR; f++) {
      const y = floorY(f) - 92;
      const wx = tx === 0 ? 24 : CASTLE_W - 24;
      rr(ctx, wx - 4, y, 8, 22, 4);
      ctx.fillStyle = '#1a1838';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  // 階段
  for (const tower of ['L', 'R'] as const) {
    for (let f = 0; f < THRONE_FLOOR; f++) stairFlight(ctx, tower, f);
  }
  // 玉座の間
  paintThroneRoom(ctx);
}

function stairFlight(ctx: CanvasRenderingContext2D, tower: 'L' | 'R', f: number): void {
  const right = f % 2 === 0;
  let xs: number;
  let xe: number;
  if (tower === 'L') {
    xs = right ? LT_R : LT_L;
    xe = right ? LT_L : LT_R;
  } else {
    xs = right ? RT_R : RT_L;
    xe = right ? RT_L : RT_R;
  }
  const ys = floorY(f);
  const ye = floorY(f + 1);
  const steps = 11;
  const dx = (xe - xs) / steps;
  const dy = (ye - ys) / steps;
  // 階段の側面（厚み）
  ctx.beginPath();
  ctx.moveTo(xs, ys);
  for (let i = 0; i < steps; i++) {
    const x = xs + dx * i;
    const y = ys + dy * (i + 1);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx, y);
  }
  ctx.lineTo(xe, ye + 12);
  ctx.lineTo(xs + dx * 0.5, ys + 4);
  ctx.closePath();
  ctx.fillStyle = '#6a6080';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // 段のハイライト
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < steps; i++) {
    const x = xs + dx * i;
    const y = ys + dy * (i + 1);
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x + dx, y + 1);
    ctx.stroke();
  }
  // 手すりの支柱
  ctx.strokeStyle = 'rgba(42,29,46,0.6)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i < steps; i += 3) {
    const x = xs + dx * i;
    const y = ys + dy * (i + 1);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 14);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(xs + dx, ys + dy * 2 - 14);
  ctx.lineTo(xe - dx, ye - dy * 0 - 14 + dy * 0.2);
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function paintThroneRoom(ctx: CanvasRenderingContext2D): void {
  const x0 = TOWER_W;
  const x1 = CASTLE_W - TOWER_W;
  const y0 = CASTLE_TOP;
  const y1 = floorY(THRONE_FLOOR);
  blockWall(ctx, x0, y0, x1 - x0, y1 - y0, '#4a2c48', 501, 30, 15);
  // 柱
  for (const px of [170, 290, 530, 650]) {
    const g = ctx.createLinearGradient(px - 12, 0, px + 12, 0);
    g.addColorStop(0, '#3a2a40');
    g.addColorStop(0.5, '#6a5070');
    g.addColorStop(1, '#3a2a40');
    ctx.fillStyle = g;
    ctx.fillRect(px - 11, y0, 22, y1 - y0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px - 11, y0, 22, y1 - y0);
    ctx.fillStyle = '#2e2236';
    ctx.fillRect(px - 15, y0, 30, 10);
    ctx.fillRect(px - 15, y1 - 12, 30, 12);
  }
  // 旗（垂れ幕）
  for (const bx of [230, 590]) {
    ctx.beginPath();
    ctx.moveTo(bx - 20, y0 + 12);
    ctx.lineTo(bx + 20, y0 + 12);
    ctx.lineTo(bx + 20, y0 + 92);
    ctx.lineTo(bx, y0 + 104);
    ctx.lineTo(bx - 20, y0 + 92);
    ctx.closePath();
    ctx.fillStyle = '#9a1f34';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = '#e8b64a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx - 16, y0 + 16);
    ctx.lineTo(bx - 16, y0 + 89);
    ctx.lineTo(bx, y0 + 99);
    ctx.lineTo(bx + 16, y0 + 89);
    ctx.lineTo(bx + 16, y0 + 16);
    ctx.stroke();
    emblem(ctx, bx, y0 + 52, 11, '#e8b64a', '#9a1f34');
    ctx.fillStyle = '#5a3a2a';
    ctx.fillRect(bx - 24, y0 + 9, 48, 4);
  }
  // ステンドグラスの丸窓
  const wx = THRONE_X;
  const wy = y0 + 46;
  circ(ctx, wx, wy, 38);
  ctx.fillStyle = '#2a1830';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  const cols = ['#c0304a', '#7a3ad0', '#e8b64a', '#3a6ad0', '#c0304a', '#7a3ad0', '#e8b64a', '#3a6ad0'];
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.arc(wx, wy, 33, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = rgba(cols[i], 0.85);
    ctx.fill();
    ctx.strokeStyle = '#1e1622';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  circ(ctx, wx, wy, 13);
  ctx.fillStyle = '#ffd447';
  ctx.fill();
  ctx.stroke();
  emblem(ctx, wx, wy, 8, '#2a1d2e', '#ffd447');
  // カーテン
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(wx + s * 30, y0 + 4);
    ctx.quadraticCurveTo(wx + s * 46, y0 + 50, wx + s * 70, y0 + 96);
    ctx.lineTo(wx + s * 82, y0 + 96);
    ctx.quadraticCurveTo(wx + s * 74, y0 + 40, wx + s * 84, y0 + 4);
    ctx.closePath();
    ctx.fillStyle = '#7a1a2e';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(wx - 92, y0 + 2, 184, 5);
  // 床（大理石）
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = i % 2 ? '#2a1e2e' : '#3e2e40';
    ctx.fillRect(x0 + i * 20, y1 - 12, 20.5, 12);
  }
  // 赤じゅうたん
  ctx.fillStyle = '#a01f34';
  ctx.fillRect(x0, y1 - 8, x1 - x0, 8);
  ctx.fillStyle = '#e8b64a';
  ctx.fillRect(x0, y1 - 8, x1 - x0, 1.5);
  // 玉座の台座
  ctx.beginPath();
  ctx.moveTo(THRONE_X - 62, y1);
  ctx.lineTo(THRONE_X - 52, y1 - 6);
  ctx.lineTo(THRONE_X - 42, y1 - 12);
  ctx.lineTo(THRONE_X + 42, y1 - 12);
  ctx.lineTo(THRONE_X + 52, y1 - 6);
  ctx.lineTo(THRONE_X + 62, y1);
  ctx.closePath();
  ctx.fillStyle = '#5a4060';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // 玉座
  const ty = y1 - 12;
  ctx.beginPath();
  ctx.moveTo(THRONE_X - 30, ty);
  ctx.lineTo(THRONE_X - 32, ty - 80);
  ctx.lineTo(THRONE_X - 22, ty - 96);
  ctx.lineTo(THRONE_X - 12, ty - 88);
  ctx.lineTo(THRONE_X, ty - 108);
  ctx.lineTo(THRONE_X + 12, ty - 88);
  ctx.lineTo(THRONE_X + 22, ty - 96);
  ctx.lineTo(THRONE_X + 32, ty - 80);
  ctx.lineTo(THRONE_X + 30, ty);
  ctx.closePath();
  ctx.fillStyle = '#3a2a4a';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(THRONE_X - 22, ty - 20);
  ctx.lineTo(THRONE_X - 22, ty - 78);
  ctx.lineTo(THRONE_X, ty - 92);
  ctx.lineTo(THRONE_X + 22, ty - 78);
  ctx.lineTo(THRONE_X + 22, ty - 20);
  ctx.closePath();
  ctx.fillStyle = '#7a2a9a';
  ctx.fill();
  ctx.strokeStyle = '#e8b64a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  emblem(ctx, THRONE_X, ty - 66, 7, '#e8b64a', '#7a2a9a');
  // ひじ掛け
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(THRONE_X + s * 30 - 8, ty - 30, 16, 30, 3);
    ctx.fillStyle = '#4a3a5a';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    circ(ctx, THRONE_X + s * 30, ty - 32, 6);
    ctx.fillStyle = '#e8b64a';
    ctx.fill();
    ctx.stroke();
  }
  // 座面
  ctx.beginPath();
  ctx.roundRect(THRONE_X - 24, ty - 22, 48, 10, 3);
  ctx.fillStyle = '#9a3ac0';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // 火鉢の台
  for (const bx of [THRONE_X - 112, THRONE_X + 112]) {
    ctx.beginPath();
    ctx.moveTo(bx - 4, y1);
    ctx.lineTo(bx - 2, y1 - 30);
    ctx.lineTo(bx + 2, y1 - 30);
    ctx.lineTo(bx + 4, y1);
    ctx.closePath();
    ctx.fillStyle = '#3a3044';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 13, y1 - 40);
    ctx.lineTo(bx + 13, y1 - 40);
    ctx.lineTo(bx + 8, y1 - 30);
    ctx.lineTo(bx - 8, y1 - 30);
    ctx.closePath();
    ctx.fillStyle = '#c9a03a';
    ctx.fill();
    ctx.stroke();
  }
  // 薄い陰影
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(10,5,20,0.35)');
  g.addColorStop(0.4, 'rgba(10,5,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

/** 魔王軍の紋章（角の生えたドクロ） */
export function emblem(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, hole = INK): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, s, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(s * 0.55, s * 1.05);
  ctx.lineTo(-s * 0.55, s * 1.05);
  ctx.closePath();
  ctx.fill();
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * s * 0.55, -s * 0.7);
    ctx.quadraticCurveTo(sd * s * 1.5, -s * 0.9, sd * s * 1.35, -s * 1.8);
    ctx.quadraticCurveTo(sd * s * 1.15, -s * 1.1, sd * s * 0.2, -s * 0.95);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = hole;
  for (const sd of [-1, 1]) {
    ell(ctx, sd * s * 0.42, -s * 0.05, s * 0.28, s * 0.32);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, s * 0.3);
  ctx.lineTo(s * 0.15, s * 0.55);
  ctx.lineTo(-s * 0.15, s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- 骨組み（床・柱・外壁・屋根）
export function paintFrame(ctx: CanvasRenderingContext2D): void {
  const W = CASTLE_W;
  // 基礎
  blockWall(ctx, -18, 0, W + 36, 46, '#4e475e', 9001, 34, 15);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-18, 0, W + 36, 4);
  // 床スラブ
  for (let f = 1; f <= THRONE_FLOOR; f++) slab(ctx, floorY(f));
  // 玉座の間の天井
  slab(ctx, CASTLE_TOP - SLAB);
  // 柱
  for (let f = 0; f < ROOM_FLOORS; f++) {
    for (let c = 0; c <= COLS; c++) pillar(ctx, TOWER_W + c * ROOM_W, floorY(f) - ROOM_H, 78);
  }
  for (const px of [TOWER_W, W - TOWER_W]) pillar(ctx, px, CASTLE_TOP, 90, 12);
  // 外壁
  outerWall(ctx, -16, 0);
  outerWall(ctx, W, 1);
  // 城門の奥（暗いアーチ穴。手前の縁石と落とし格子はキャラの上に drawGateFront で描く）
  gateBack(ctx);
  // 胸壁
  battlement(ctx, -16, CASTLE_TOP - SLAB, TOWER_W + 16);
  battlement(ctx, W - TOWER_W, CASTLE_TOP - SLAB, TOWER_W + 16);
  battlement(ctx, TOWER_W, CASTLE_TOP - SLAB, W - TOWER_W * 2, true);
  // 中央の大屋根
  mainRoof(ctx);
  // 塔の屋根
  towerRoof(ctx, TOWER_W / 2 - 8, CASTLE_TOP - SLAB - 18);
  towerRoof(ctx, W - TOWER_W / 2 + 8, CASTLE_TOP - SLAB - 18);
  // 外壁の垂れ幕
  for (const [bx, s] of [
    [-16, -1],
    [W + 16, 1],
  ] as [number, number][]) {
    for (const f of [1, 3]) {
      const y = floorY(f) - 108;
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx + s * 26, y);
      ctx.lineTo(bx + s * 26, y + 74);
      ctx.lineTo(bx + s * 13, y + 64);
      ctx.lineTo(bx, y + 74);
      ctx.closePath();
      ctx.fillStyle = '#8a1a30';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      emblem(ctx, bx + s * 13, y + 30, 7, '#e8b64a', '#8a1a30');
    }
  }
}

function slab(ctx: CanvasRenderingContext2D, y: number): void {
  const W = CASTLE_W;
  // ジオラマ断面図の立体感：スラブ直下に柔らかな落ち影を焼き込む
  const ao = ctx.createLinearGradient(0, y + SLAB, 0, y + SLAB + 9);
  ao.addColorStop(0, 'rgba(18,10,28,0.34)');
  ao.addColorStop(1, 'rgba(18,10,28,0)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, y + SLAB, W, 9);
  ctx.fillStyle = STONE_DARK;
  ctx.fillRect(-16, y, W + 32, SLAB);
  ctx.fillStyle = STONE;
  ctx.fillRect(-16, y, W + 32, SLAB - 4);
  ctx.fillStyle = STONE_LIGHT;
  ctx.fillRect(-16, y, W + 32, 2.2);
  ctx.fillStyle = 'rgba(255,244,220,0.12)';
  ctx.fillRect(-16, y, W + 32, 1);
  ctx.strokeStyle = 'rgba(30,20,40,0.5)';
  ctx.lineWidth = 1;
  for (let x = -16; x < W + 16; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x + ((y / 13) % 2 ? 17 : 0), y + 2);
    ctx.lineTo(x + ((y / 13) % 2 ? 17 : 0), y + SLAB - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-16, y, W + 32, SLAB);
}

function pillar(ctx: CanvasRenderingContext2D, x: number, top: number, len: number, w = 10): void {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, top);
  ctx.lineTo(x + w / 2, top);
  ctx.lineTo(x + w / 2, top + len - 14);
  ctx.quadraticCurveTo(x + w / 2, top + len - 4, x + w / 2 + 8, top + len);
  ctx.lineTo(x - w / 2 - 8, top + len);
  ctx.quadraticCurveTo(x - w / 2, top + len - 4, x - w / 2, top + len - 14);
  ctx.closePath();
  ctx.fillStyle = STONE;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x - w / 2 + 1.5, top + 1, 2, len - 16);
}

function outerWall(ctx: CanvasRenderingContext2D, x: number, side: 0 | 1): void {
  const top = CASTLE_TOP - SLAB;
  blockWall(ctx, x, top, 16, -top, STONE, side ? 777 : 333, 16, 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, top, 16, -top);
  // 控え壁（左側は1Fに城門があるため右側のみに設ける）
  if (side === 1) {
    ctx.beginPath();
    const bx = x + 16;
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + 22, 0);
    ctx.lineTo(bx + 22, -60);
    ctx.lineTo(bx, -150);
    ctx.closePath();
    ctx.fillStyle = STONE_DARK;
    ctx.fill();
    ctx.stroke();
  }
}

function gateBack(ctx: CanvasRenderingContext2D): void {
  // 城門のアーチ（左の外壁をくり抜いた奥の暗がり）
  const h = 92;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(-20, -h + 26);
  ctx.quadraticCurveTo(-20, -h, 4, -h);
  ctx.lineTo(4, 0);
  ctx.closePath();
  ctx.fillStyle = '#2a2236';
  ctx.fill();
  ctx.restore();
}

/** 城門の手前枠と落とし格子（通過するキャラクターの上に描く） */
export function drawGateFront(ctx: CanvasRenderingContext2D): void {
  const h = 92;
  // 上がった落とし格子
  ctx.fillStyle = '#4a4a54';
  for (let x = -16; x <= 2; x += 6) {
    ctx.fillRect(x, -h + 2, 2.4, 18);
  }
  ctx.fillRect(-18, -h + 10, 22, 2.4);
  ctx.fillRect(-18, -h + 18, 22, 2.4);
  for (let x = -16; x <= 2; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x - 1, -h + 20);
    ctx.lineTo(x + 1.2, -h + 25);
    ctx.lineTo(x + 3.4, -h + 20);
    ctx.closePath();
    ctx.fill();
  }
  // アーチの縁石（外側の石枠）
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(-24, -h + 26);
  ctx.quadraticCurveTo(-24, -h - 6, 6, -h - 6);
  ctx.lineTo(6, -h);
  ctx.quadraticCurveTo(-16, -h, -16, -h + 26);
  ctx.lineTo(-16, 0);
  ctx.closePath();
  ctx.fillStyle = STONE_LIGHT;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // アーチ縁石の目地線
  ctx.strokeStyle = 'rgba(42,29,46,0.4)';
  ctx.lineWidth = 1;
  for (const y of [-22, -44, -66]) {
    ctx.beginPath();
    ctx.moveTo(-24, y);
    ctx.lineTo(-16, y);
    ctx.stroke();
  }
}

function battlement(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, low = false): void {
  const mh = low ? 12 : 18;
  const mw = 14;
  ctx.fillStyle = STONE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.rect(x, y - 8, w, 8);
  ctx.fill();
  ctx.stroke();
  for (let xx = x + 2; xx < x + w - 4; xx += mw * 1.8) {
    ctx.beginPath();
    ctx.rect(xx, y - 8 - mh, mw, mh);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(xx + 1.5, y - 8 - mh + 1.5, mw - 3, 2);
    ctx.fillStyle = STONE;
  }
}

function towerRoof(ctx: CanvasRenderingContext2D, cx: number, base: number): void {
  const w = 74;
  const h = 128;
  ctx.beginPath();
  ctx.moveTo(cx - w, base);
  ctx.quadraticCurveTo(cx - w * 0.4, base - h * 0.4, cx, base - h);
  ctx.quadraticCurveTo(cx + w * 0.4, base - h * 0.4, cx + w, base);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
  g.addColorStop(0, shade(ROOF, -0.2));
  g.addColorStop(0.45, shade(ROOF, 0.25));
  g.addColorStop(1, shade(ROOF, -0.3));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  // 瓦の列
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(20,10,30,0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 9; i++) {
    const y = base - i * 14;
    ctx.beginPath();
    for (let x = cx - w; x < cx + w; x += 9) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 4.5, y + 5, x + 9, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // 軒
  ctx.beginPath();
  ctx.moveTo(cx - w - 8, base + 2);
  ctx.lineTo(cx + w + 8, base + 2);
  ctx.lineTo(cx + w + 2, base - 6);
  ctx.lineTo(cx - w - 2, base - 6);
  ctx.closePath();
  ctx.fillStyle = shade(ROOF, -0.35);
  ctx.fill();
  ctx.stroke();
  // 旗竿
  ctx.beginPath();
  ctx.rect(cx - 1.5, base - h - 46, 3, 48);
  ctx.fillStyle = '#5a4a3a';
  ctx.fill();
  ctx.stroke();
  circ(ctx, cx, base - h - 48, 3.5);
  ctx.fillStyle = '#e8b64a';
  ctx.fill();
  ctx.stroke();
}

function mainRoof(ctx: CanvasRenderingContext2D): void {
  const x0 = TOWER_W + 20;
  const x1 = CASTLE_W - TOWER_W - 20;
  const base = CASTLE_TOP - SLAB - 8;
  const apex = base - 118;
  ctx.beginPath();
  ctx.moveTo(x0, base);
  ctx.lineTo(THRONE_X, apex);
  ctx.lineTo(x1, base);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, apex, 0, base);
  g.addColorStop(0, shade(ROOF, 0.2));
  g.addColorStop(1, shade(ROOF, -0.15));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(20,10,30,0.4)';
  ctx.lineWidth = 1.2;
  for (let y = apex + 14; y < base; y += 13) {
    ctx.beginPath();
    for (let x = x0; x < x1; x += 11) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5.5, y + 5, x + 11, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // 破風の紋章
  circ(ctx, THRONE_X, base - 44, 26);
  ctx.fillStyle = '#2a1d2e';
  ctx.fill();
  ctx.strokeStyle = '#e8b64a';
  ctx.lineWidth = 3;
  ctx.stroke();
  emblem(ctx, THRONE_X, base - 42, 13, '#e8b64a');
  // 尖塔
  ctx.beginPath();
  ctx.moveTo(THRONE_X - 10, apex + 8);
  ctx.lineTo(THRONE_X, apex - 54);
  ctx.lineTo(THRONE_X + 10, apex + 8);
  ctx.closePath();
  ctx.fillStyle = shade(ROOF, 0.1);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  circ(ctx, THRONE_X, apex - 56, 4);
  ctx.fillStyle = '#e8b64a';
  ctx.fill();
  ctx.stroke();
  // 小さなガーゴイル
  for (const s of [-1, 1]) {
    const gx = s < 0 ? x0 - 4 : x1 + 4;
    ctx.save();
    ctx.translate(gx, base - 4);
    ctx.scale(s, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -4);
    ctx.lineTo(20, -12);
    ctx.lineTo(16, -18);
    ctx.lineTo(10, -14);
    ctx.lineTo(4, -16);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fillStyle = STONE_DARK;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    circ(ctx, 14, -12, 1.4);
    ctx.fillStyle = '#ff5a5a';
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- 動く部分
/** 塔の上の旗 */
export function drawFlags(ctx: CanvasRenderingContext2D, t: number, raid: boolean): void {
  const base = CASTLE_TOP - SLAB - 18;
  for (const cx of [TOWER_W / 2 - 8, CASTLE_W - TOWER_W / 2 + 8]) {
    const top = base - 128 - 44;
    ctx.beginPath();
    ctx.moveTo(cx + 1.5, top);
    const L = 44;
    for (let i = 0; i <= 8; i++) {
      const x = cx + 1.5 + (L * i) / 8;
      const y = top + Math.sin(t * 5 - i * 0.7) * (i * 0.45);
      ctx.lineTo(x, y);
    }
    for (let i = 8; i >= 0; i--) {
      const x = cx + 1.5 + (L * i) / 8;
      const y = top + 24 + Math.sin(t * 5 - i * 0.7) * (i * 0.45) - (i === 8 ? 6 : 0);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const flagCol = raid ? '#ff3a4a' : '#b01f38';
    ctx.fillStyle = flagCol;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    emblem(ctx, cx + 20, top + 12 + Math.sin(t * 5 - 3.5) * 1.5, 5, '#ffd447', flagCol);
  }
}

/** 転移陣（各階の塔の床） */
export function drawWarpCircles(ctx: CanvasRenderingContext2D, t: number, active: Map<string, number>): void {
  for (let f = 0; f <= THRONE_FLOOR; f++) {
    for (let i = 0; i < 2; i++) {
      const x = WARP_X[i];
      const y = floorY(f) - 2;
      const k = active.get(`${f}:${i}`) ?? 0;
      const pulse = 0.55 + Math.sin(t * 2.2 + f + i * 2) * 0.15 + k * 0.6;
      // 光の柱
      if (k > 0.01) {
        const g = ctx.createLinearGradient(0, y - 90, 0, y);
        g.addColorStop(0, 'rgba(190,140,255,0)');
        g.addColorStop(1, `rgba(190,140,255,${0.55 * k})`);
        ctx.fillStyle = g;
        ctx.fillRect(x - 18, y - 90, 36, 90);
      }
      ell(ctx, x, y, 26, 6.5);
      ctx.fillStyle = `rgba(120,70,200,${0.35 + k * 0.3})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(210,170,255,${pulse})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ell(ctx, x, y, 18, 4.5);
      ctx.stroke();
      // ルーン
      ctx.fillStyle = `rgba(235,215,255,${pulse})`;
      for (let k2 = 0; k2 < 6; k2++) {
        const a = t * 0.8 + (k2 / 6) * Math.PI * 2 + i;
        const rx = x + Math.cos(a) * 22;
        const ry = y + Math.sin(a) * 5.5;
        ctx.fillRect(rx - 1.2, ry - 1.2, 2.4, 2.4);
      }
    }
  }
}

/** 塔の吊りランプ */
export function towerLamps(): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let f = 0; f <= THRONE_FLOOR; f++) {
    for (const x of WARP_X) out.push({ x, y: floorY(f) - (f === THRONE_FLOOR ? 128 : 100) });
  }
  return out;
}

export function drawTowerLamps(ctx: CanvasRenderingContext2D, t: number): void {
  for (const l of towerLamps()) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y - 14);
    ctx.lineTo(l.x, l.y - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(l.x - 6, l.y - 4);
    ctx.lineTo(l.x + 6, l.y - 4);
    ctx.lineTo(l.x + 4, l.y + 8);
    ctx.lineTo(l.x - 4, l.y + 8);
    ctx.closePath();
    ctx.fillStyle = '#3a3044';
    ctx.fill();
    ctx.stroke();
    flame(ctx, l.x, l.y + 4, 3.2, t + l.y, 1);
  }
}

/** 玉座の間の火鉢 */
export function drawBraziers(ctx: CanvasRenderingContext2D, t: number, raid: boolean): void {
  const y1 = floorY(THRONE_FLOOR);
  for (const bx of [THRONE_X - 112, THRONE_X + 112]) {
    const s = raid ? 9 : 7;
    ctx.save();
    ctx.translate(bx, y1 - 42);
    const f = Math.sin(t * 13 + bx) * 0.15;
    ctx.beginPath();
    ctx.moveTo(0, -s * (2.4 + f));
    ctx.quadraticCurveTo(s * 1.3, -s * 0.6, s * 0.9, s * 0.3);
    ctx.lineTo(-s * 0.9, s * 0.3);
    ctx.quadraticCurveTo(-s * 1.3, -s * 0.6, 0, -s * (2.4 + f));
    ctx.fillStyle = raid ? '#ff4a5a' : '#b06aff';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -s * (1.4 + f));
    ctx.quadraticCurveTo(s * 0.7, -s * 0.3, s * 0.4, s * 0.2);
    ctx.lineTo(-s * 0.4, s * 0.2);
    ctx.quadraticCurveTo(-s * 0.7, -s * 0.3, 0, -s * (1.4 + f));
    ctx.fillStyle = '#ffe8ff';
    ctx.fill();
    ctx.restore();
  }
}

export function throneLights(raid: boolean): { x: number; y: number; r: number; color: string }[] {
  const y1 = floorY(THRONE_FLOOR);
  const c = raid ? '#ff5a6a' : '#c08aff';
  return [
    { x: THRONE_X - 112, y: y1 - 50, r: 110, color: c },
    { x: THRONE_X + 112, y: y1 - 50, r: 110, color: c },
    { x: THRONE_X, y: CASTLE_TOP + 46, r: 70, color: '#ffcf8a' },
  ];
}

export { FLOOR_H };

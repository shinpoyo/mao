// 部屋の内装。静的な部分はオフスクリーンにキャッシュし、動く部分（湯気・炎・作物など）は毎フレーム描く。
import type { FacilityKey, Room } from '../sim/types';
import { INK, circ, ell, hash, mix, rr, shade } from './colors';
import { heartPath, starPath } from './chars/emotes';

export const RW = 150;
export const RH = 116;
export const FLOOR_TOP = 104; // 床の帯の上端（ローカル）

export type RoomArtKey = FacilityKey | 'empty' | 'rubble' | 'locked';

// ---------------------------------------------------------------- 質感ヘルパー
function bricks(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, seed: number, bw = 22, bh = 11, vary = 0.08): void {
  ctx.fillStyle = shade(base, -0.28);
  ctx.fillRect(x, y, w, h);
  let row = 0;
  for (let yy = y; yy < y + h; yy += bh) {
    const off = row % 2 ? bw / 2 : 0;
    for (let xx = x - off; xx < x + w; xx += bw) {
      const v = (hash(seed + row * 97 + Math.floor(xx)) - 0.5) * 2 * vary;
      ctx.fillStyle = shade(base, v);
      const x0 = Math.max(x, xx + 1);
      const x1 = Math.min(x + w, xx + bw - 1);
      const y1 = Math.min(y + h, yy + bh - 1);
      if (x1 > x0) ctx.fillRect(x0, yy + 1, x1 - x0, y1 - yy - 1);
    }
    row++;
  }
}

function planks(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, seed: number, pw = 14, vertical = true): void {
  ctx.fillStyle = shade(base, -0.3);
  ctx.fillRect(x, y, w, h);
  if (vertical) {
    let i = 0;
    for (let xx = x; xx < x + w; xx += pw) {
      ctx.fillStyle = shade(base, (hash(seed + i++) - 0.5) * 0.14);
      ctx.fillRect(xx + 0.8, y, Math.min(pw, x + w - xx) - 1.6, h);
    }
  } else {
    let i = 0;
    for (let yy = y; yy < y + h; yy += pw) {
      ctx.fillStyle = shade(base, (hash(seed + i++) - 0.5) * 0.14);
      ctx.fillRect(x, yy + 0.8, w, Math.min(pw, y + h - yy) - 1.6);
    }
  }
}

function floorBoards(ctx: CanvasRenderingContext2D, base: string, seed: number): void {
  ctx.fillStyle = shade(base, -0.3);
  ctx.fillRect(0, FLOOR_TOP, RW, RH - FLOOR_TOP);
  let i = 0;
  for (let yy = FLOOR_TOP; yy < RH; yy += 4) {
    let xx = -hash(seed + i) * 30;
    while (xx < RW) {
      const len = 26 + hash(seed + i * 7 + xx) * 30;
      ctx.fillStyle = shade(base, (hash(seed + i * 13 + Math.floor(xx)) - 0.5) * 0.16);
      ctx.fillRect(Math.max(0, xx + 0.6), yy + 0.5, Math.min(RW, xx + len) - Math.max(0, xx + 0.6) - 0.6, 3);
      xx += len;
    }
    i++;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, FLOOR_TOP, RW, 1);
}

function floorTiles(ctx: CanvasRenderingContext2D, a: string, b: string): void {
  const n = 12;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? a : b;
      ctx.fillRect((i * RW) / n, FLOOR_TOP + j * 6, RW / n + 0.5, 6.2);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, FLOOR_TOP, RW, 1);
}

function ceilingBeam(ctx: CanvasRenderingContext2D, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, RW, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 5, RW, 3);
}

function vignette(ctx: CanvasRenderingContext2D, a = 0.32): void {
  const g = ctx.createRadialGradient(RW / 2, RH * 0.45, RW * 0.2, RW / 2, RH * 0.5, RW * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(15,8,25,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, RW, RH);
}

function outline(ctx: CanvasRenderingContext2D, lw = 1.4): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function sconce(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 6);
  ctx.lineTo(x + 4, y + 6);
  ctx.lineTo(x + 2, y + 12);
  ctx.lineTo(x - 2, y + 12);
  ctx.closePath();
  ctx.fillStyle = '#4a3a3a';
  ctx.fill();
  outline(ctx, 1);
  ctx.beginPath();
  ctx.roundRect(x - 1.5, y, 3, 7, 1);
  ctx.fillStyle = '#f4ecd8';
  ctx.fill();
}

function shelf(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  ctx.beginPath();
  ctx.rect(x, y, w, 3);
  ctx.fillStyle = '#7a5236';
  ctx.fill();
  outline(ctx, 1);
}

function jar(ctx: CanvasRenderingContext2D, x: number, y: number, c: string, h = 8): void {
  ctx.beginPath();
  ctx.roundRect(x - 3, y - h, 6, h, 1.5);
  ctx.fillStyle = c;
  ctx.fill();
  outline(ctx, 0.9);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x - 2, y - h + 1.5, 1.2, h - 3);
}

// ---------------------------------------------------------------- 施設ごとの内装
function artBed(ctx: CanvasRenderingContext2D, lv: number): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#5d4b72', 11, 26, 13, 0.06);
  // 壁紙の帯
  ctx.fillStyle = 'rgba(255,220,255,0.06)';
  for (let x = 6; x < RW; x += 18) ctx.fillRect(x, 8, 6, FLOOR_TOP - 8);
  ceilingBeam(ctx, '#3a2e4a');
  floorBoards(ctx, '#7a5236', 3);
  // 窓（月）
  ctx.beginPath();
  ctx.roundRect(RW / 2 - 12, 14, 24, 26, [12, 12, 2, 2]);
  ctx.fillStyle = '#1e2450';
  ctx.fill();
  outline(ctx, 1.6);
  circ(ctx, RW / 2 + 3, 24, 5);
  ctx.fillStyle = '#fff4c8';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(RW / 2, 14);
  ctx.lineTo(RW / 2, 40);
  ctx.moveTo(RW / 2 - 12, 28);
  ctx.lineTo(RW / 2 + 12, 28);
  ctx.strokeStyle = '#3a2e4a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // ラグ
  ell(ctx, RW / 2, FLOOR_TOP + 6, 40, 4);
  ctx.fillStyle = '#9a3a5a';
  ctx.fill();
  // 二段ベッド
  const n = lv === 1 ? 2 : lv === 2 ? 3 : 4;
  const bw = 30;
  const gap = (RW - n * bw) / (n + 1);
  const blankets = ['#6a5ad0', '#3a9a9a', '#d05a7a', '#d0a03a'];
  for (let i = 0; i < n; i++) {
    const x = gap + i * (bw + gap);
    const top = 44;
    // 柱
    ctx.fillStyle = '#8a5a3a';
    for (const px of [x, x + bw - 3]) {
      ctx.beginPath();
      ctx.rect(px, top, 3, FLOOR_TOP + 4 - top);
      ctx.fill();
      outline(ctx, 1);
    }
    for (const by of [top + 18, top + 50]) {
      ctx.beginPath();
      ctx.rect(x + 1, by, bw - 2, 5);
      ctx.fillStyle = '#7a4a2e';
      ctx.fill();
      outline(ctx, 1);
      ctx.beginPath();
      ctx.roundRect(x + 2, by - 6, bw - 4, 7, 2);
      ctx.fillStyle = blankets[(i + (by > top + 30 ? 1 : 0)) % blankets.length];
      ctx.fill();
      outline(ctx, 1);
      ctx.beginPath();
      ctx.roundRect(x + 3, by - 8.5, 9, 5, 2);
      ctx.fillStyle = '#f4f0ff';
      ctx.fill();
      outline(ctx, 0.9);
    }
    // はしご
    ctx.strokeStyle = '#6a4a2e';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(x + bw - 8, top + 24 + k * 7);
      ctx.lineTo(x + bw - 3, top + 24 + k * 7);
      ctx.stroke();
    }
  }
  sconce(ctx, 12, 18);
  sconce(ctx, RW - 12, 18);
}

function artFarm(ctx: CanvasRenderingContext2D, lv: number): void {
  // 温室風：上はガラス、下は土壁
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#6a5a44', 21, 24, 12, 0.06);
  const glassBottom = 52;
  ctx.fillStyle = '#25405a';
  ctx.fillRect(4, 8, RW - 8, glassBottom - 8);
  const g = ctx.createLinearGradient(0, 8, 0, glassBottom);
  g.addColorStop(0, 'rgba(160,220,255,0.35)');
  g.addColorStop(1, 'rgba(120,180,220,0.1)');
  ctx.fillStyle = g;
  ctx.fillRect(4, 8, RW - 8, glassBottom - 8);
  ctx.strokeStyle = '#4a3a2a';
  ctx.lineWidth = 2;
  for (let x = 4; x <= RW - 4; x += 28.4) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, glassBottom);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(4, 30);
  ctx.lineTo(RW - 4, 30);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let x = 8; x < RW - 10; x += 28.4) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 6, 12);
    ctx.lineTo(x, 22);
    ctx.closePath();
    ctx.fill();
  }
  ceilingBeam(ctx, '#3a2e24');
  // 育成ランプ
  for (let i = 0; i < (lv >= 2 ? 3 : 2); i++) {
    const x = lv >= 2 ? 30 + i * 45 : 45 + i * 60;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 5);
    ctx.lineTo(x, 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 9, 20);
    ctx.lineTo(x - 5, 14);
    ctx.lineTo(x + 5, 14);
    ctx.lineTo(x + 9, 20);
    ctx.closePath();
    ctx.fillStyle = '#3a3a44';
    ctx.fill();
    outline(ctx, 1);
  }
  // 棚の鉢（Lv2以上）
  if (lv >= 2) {
    shelf(ctx, 8, 66, RW - 16);
    for (let x = 16; x < RW - 12; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x - 6, 58);
      ctx.lineTo(x + 6, 58);
      ctx.lineTo(x + 4, 66);
      ctx.lineTo(x - 4, 66);
      ctx.closePath();
      ctx.fillStyle = '#b5652d';
      ctx.fill();
      outline(ctx, 0.9);
    }
  }
  // 床：土の畝
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(0, FLOOR_TOP - 2, RW, RH - FLOOR_TOP + 2);
  ctx.beginPath();
  ctx.rect(4, FLOOR_TOP - 8, RW - 8, 10);
  ctx.fillStyle = '#7a5236';
  ctx.fill();
  outline(ctx, 1.2);
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(6, FLOOR_TOP - 7, RW - 12, 4);
  // じょうろ
  ctx.beginPath();
  ctx.roundRect(RW - 22, FLOOR_TOP - 18, 12, 10, 2);
  ctx.fillStyle = '#5a9ad0';
  ctx.fill();
  outline(ctx, 1);
  ctx.beginPath();
  ctx.moveTo(RW - 22, FLOOR_TOP - 15);
  ctx.lineTo(RW - 30, FLOOR_TOP - 22);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (lv >= 3) {
    // 魔法のスプリンクラー
    ctx.beginPath();
    ctx.roundRect(RW / 2 - 4, 54, 8, 10, 2);
    ctx.fillStyle = '#9a7ad0';
    ctx.fill();
    outline(ctx, 1);
  }
}

function artKitchen(ctx: CanvasRenderingContext2D, lv: number): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#9a5236', 31, 20, 10, 0.07);
  // タイルの腰壁
  for (let x = 0; x < RW; x += 10) {
    for (let y = 70; y < FLOOR_TOP; y += 10) {
      ctx.fillStyle = (x / 10 + y / 10) % 2 ? '#e8dcc0' : '#d8c8a8';
      ctx.fillRect(x + 0.5, y + 0.5, 9, 9);
    }
  }
  ctceil(ctx);
  floorTiles(ctx, '#3a2a2a', '#c9b89a');
  // かまど
  ctx.beginPath();
  ctx.roundRect(6, 66, 40, FLOOR_TOP - 66, 3);
  ctx.fillStyle = '#6a5a5a';
  ctx.fill();
  outline(ctx, 1.4);
  ctx.beginPath();
  ctx.roundRect(14, 84, 24, 16, [8, 8, 0, 0]);
  ctx.fillStyle = '#1e1418';
  ctx.fill();
  outline(ctx, 1);
  // 大鍋
  ctx.beginPath();
  ctx.moveTo(8, 56);
  ctx.quadraticCurveTo(10, 72, 26, 72);
  ctx.quadraticCurveTo(42, 72, 44, 56);
  ctx.closePath();
  ctx.fillStyle = '#2e2a36';
  ctx.fill();
  outline(ctx, 1.4);
  ell(ctx, 26, 56, 18, 3.5);
  ctx.fillStyle = '#7ad05a';
  ctx.fill();
  outline(ctx, 1.2);
  // 吊るしたフライパン
  for (const [x, r] of [
    [60, 6],
    [74, 5],
  ] as [number, number][]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, 18);
    ctx.stroke();
    circ(ctx, x, 18 + r + 6, r);
    ctx.fillStyle = '#4a4a54';
    ctx.fill();
    outline(ctx, 1);
    ctx.beginPath();
    ctx.rect(x - 1, 18, 2, 6);
    ctx.fillStyle = '#6a4a2e';
    ctx.fill();
  }
  // 棚と瓶
  shelf(ctx, 86, 30, 56);
  jar(ctx, 92, 30, '#e0a040');
  jar(ctx, 101, 30, '#9ad05a', 10);
  jar(ctx, 110, 30, '#d05a5a', 7);
  jar(ctx, 120, 30, '#a07ad0', 9);
  jar(ctx, 131, 30, '#f0e0a0', 8);
  // メニュー黒板
  ctx.beginPath();
  ctx.roundRect(88, 40, 38, 24, 2);
  ctx.fillStyle = '#2e3a32';
  ctx.fill();
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#f4f0e0';
  ctx.font = 'bold 6.5px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('本日の', 107, 49);
  ctx.fillText('毒キノコ鍋', 107, 58);
  // テーブル
  const tables = lv === 1 ? 1 : lv === 2 ? 2 : 2;
  for (let i = 0; i < tables; i++) {
    const tx = tables === 1 ? 104 : 74 + i * 44;
    ctx.beginPath();
    ctx.rect(tx - 15, FLOOR_TOP - 22, 30, 4);
    ctx.fillStyle = '#9a6a42';
    ctx.fill();
    outline(ctx, 1.2);
    ctx.beginPath();
    ctx.rect(tx - 2, FLOOR_TOP - 18, 4, 18);
    ctx.fillStyle = '#7a5236';
    ctx.fill();
    outline(ctx, 1);
    // 皿
    ell(ctx, tx - 6, FLOOR_TOP - 23, 5, 1.6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    outline(ctx, 0.8);
    // ろうそく
    ctx.beginPath();
    ctx.rect(tx + 6, FLOOR_TOP - 30, 2.5, 8);
    ctx.fillStyle = '#f4ecd8';
    ctx.fill();
  }
  if (lv >= 3) {
    // 豪華なシャンデリア
    ctx.strokeStyle = '#c9a03a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(104, 5);
    ctx.lineTo(104, 14);
    ctx.moveTo(92, 20);
    ctx.quadraticCurveTo(104, 26, 116, 20);
    ctx.stroke();
  }
}

function ctceil(ctx: CanvasRenderingContext2D): void {
  ceilingBeam(ctx, '#4a2e24');
}

function artOnsen(ctx: CanvasRenderingContext2D, lv: number): void {
  planks(ctx, 0, 0, RW, FLOOR_TOP, '#8a6a46', 41, 12, true);
  // 壁画（魔界山）
  const mx = 18;
  const my = 12;
  const mw = RW - 36;
  const mh = 40;
  ctx.beginPath();
  ctx.rect(mx, my, mw, mh);
  const g = ctx.createLinearGradient(0, my, 0, my + mh);
  g.addColorStop(0, '#5a6ad0');
  g.addColorStop(1, '#c0a0e0');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(mx, my + mh);
  ctx.lineTo(mx + mw * 0.3, my + 14);
  ctx.lineTo(mx + mw * 0.38, my + 10);
  ctx.lineTo(mx + mw * 0.46, my + 14);
  ctx.lineTo(mx + mw * 0.78, my + mh);
  ctx.closePath();
  ctx.fillStyle = '#4a3a6a';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(mx + mw * 0.3, my + 14);
  ctx.lineTo(mx + mw * 0.38, my + 10);
  ctx.lineTo(mx + mw * 0.46, my + 14);
  ctx.lineTo(mx + mw * 0.42, my + 17);
  ctx.lineTo(mx + mw * 0.38, my + 14);
  ctx.lineTo(mx + mw * 0.34, my + 17);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  circ(ctx, mx + mw * 0.75, my + 12, 6);
  ctx.fillStyle = '#ff6a5a';
  ctx.fill();
  ctx.beginPath();
  ctx.rect(mx, my, mw, mh);
  ctx.strokeStyle = '#5a3a24';
  ctx.lineWidth = 3;
  ctx.stroke();
  ceilingBeam(ctx, '#5a3a24');
  // のれん
  ctx.fillStyle = '#2a4a8a';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.rect(4 + i * 7, 6, 6.4, 18);
    ctx.fill();
    outline(ctx, 0.8);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ゆ', 14.5, 19);
  // 洗い場の桶
  for (const x of [RW - 18, RW - 12]) {
    ctx.beginPath();
    ctx.moveTo(x - 5, 66);
    ctx.lineTo(x + 5, 66);
    ctx.lineTo(x + 4, 74);
    ctx.lineTo(x - 4, 74);
    ctx.closePath();
    ctx.fillStyle = '#c9a06a';
    ctx.fill();
    outline(ctx, 0.9);
  }
  floorTiles(ctx, '#7a8a90', '#9aa8ae');
  // 湯船の奥側（岩）
  const px0 = lv >= 2 ? 10 : 20;
  const px1 = lv >= 2 ? RW - 10 : RW - 24;
  for (let x = px0; x < px1; x += 13) {
    ell(ctx, x + 6, FLOOR_TOP - 16 + hash(x) * 3, 8, 6);
    ctx.fillStyle = shade('#8a8a94', (hash(x * 3) - 0.5) * 0.25);
    ctx.fill();
    outline(ctx, 1);
  }
  // 奥の湯面
  ctx.beginPath();
  ctx.rect(px0, FLOOR_TOP - 14, px1 - px0, 14);
  ctx.fillStyle = '#3aa8b8';
  ctx.fill();
  if (lv >= 3) {
    // 龍の口の湯口
    ctx.beginPath();
    ctx.roundRect(RW - 30, 58, 18, 12, 4);
    ctx.fillStyle = '#c9a03a';
    ctx.fill();
    outline(ctx, 1.2);
    circ(ctx, RW - 27, 62, 1.5);
    ctx.fillStyle = INK;
    ctx.fill();
  }
  // 提灯
  for (const x of [36, RW - 36]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, 56);
    ctx.stroke();
    ell(ctx, x, 62, 5, 6.5);
    ctx.fillStyle = '#e0503a';
    ctx.fill();
    outline(ctx, 1);
  }
}

function artTraining(ctx: CanvasRenderingContext2D, lv: number): void {
  planks(ctx, 0, 0, RW, FLOOR_TOP, '#a5814e', 51, 18, true);
  ceilingBeam(ctx, '#5a3a24');
  // 掛け軸
  ctx.beginPath();
  ctx.rect(RW / 2 - 10, 12, 20, 44);
  ctx.fillStyle = '#f4ecd8';
  ctx.fill();
  outline(ctx, 1.2);
  ctx.fillStyle = '#2a1d2e';
  ctx.font = 'bold 12px "Dela Gothic One", "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('根', RW / 2, 30);
  ctx.fillText('性', RW / 2, 46);
  ctx.beginPath();
  ctx.rect(RW / 2 - 12, 10, 24, 3);
  ctx.rect(RW / 2 - 12, 55, 24, 3);
  ctx.fillStyle = '#6a3a2a';
  ctx.fill();
  // 武器立て
  ctx.beginPath();
  ctx.rect(8, 40, 32, 4);
  ctx.rect(8, 80, 32, 4);
  ctx.fillStyle = '#6a4a2e';
  ctx.fill();
  outline(ctx, 1);
  for (let i = 0; i < 3; i++) {
    const x = 14 + i * 10;
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x + 2, 30);
    ctx.lineTo(x + 4, 34);
    ctx.lineTo(x + 3, 84);
    ctx.lineTo(x + 1, 84);
    ctx.closePath();
    ctx.fillStyle = i === 1 ? '#c9d1dc' : '#a9744a';
    ctx.fill();
    outline(ctx, 0.9);
  }
  // 畳
  ctx.fillStyle = '#9aa86a';
  ctx.fillRect(0, FLOOR_TOP, RW, RH - FLOOR_TOP);
  ctx.strokeStyle = 'rgba(60,70,30,0.5)';
  ctx.lineWidth = 0.6;
  for (let x = 0; x < RW; x += 3) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_TOP);
    ctx.lineTo(x, RH);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a4a2a';
  ctx.fillRect(0, FLOOR_TOP, RW, 2);
  ctx.fillRect(RW / 2, FLOOR_TOP, 2, RH - FLOOR_TOP);
  // わら人形
  const dx = RW - 26;
  ctx.beginPath();
  ctx.rect(dx - 1.5, 60, 3, FLOOR_TOP - 60);
  ctx.fillStyle = '#6a4a2e';
  ctx.fill();
  outline(ctx, 1);
  ctx.beginPath();
  ctx.roundRect(dx - 9, 64, 18, 26, 6);
  ctx.fillStyle = '#e0c070';
  ctx.fill();
  outline(ctx, 1.2);
  circ(ctx, dx, 56, 8);
  ctx.fillStyle = '#e0c070';
  ctx.fill();
  outline(ctx, 1.2);
  circ(ctx, dx, 76, 5);
  ctx.strokeStyle = '#d0303a';
  ctx.lineWidth = 2;
  ctx.stroke();
  circ(ctx, dx, 76, 1.6);
  ctx.fillStyle = '#d0303a';
  ctx.fill();
  if (lv >= 2) {
    // ダンベル
    ctx.beginPath();
    ctx.rect(48, FLOOR_TOP - 4, 16, 3);
    ctx.fillStyle = '#5a5a64';
    ctx.fill();
    for (const x of [46, 62]) {
      ctx.beginPath();
      ctx.roundRect(x, FLOOR_TOP - 8, 5, 8, 1);
      ctx.fillStyle = '#3a3a44';
      ctx.fill();
      outline(ctx, 0.9);
    }
  }
  if (lv >= 3) {
    // 魔物像
    ctx.beginPath();
    ctx.roundRect(RW / 2 + 18, 66, 14, 10, 2);
    ctx.fillStyle = '#c9a03a';
    ctx.fill();
    outline(ctx, 1);
    starPath(ctx, RW / 2 + 25, 60, 6);
    ctx.fillStyle = '#ffd447';
    ctx.fill();
    outline(ctx, 1);
  }
}

function artLab(ctx: CanvasRenderingContext2D, lv: number): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#46557a', 61, 24, 12, 0.07);
  ceilingBeam(ctx, '#2a3048');
  floorBoards(ctx, '#4a3a4a', 61);
  // 魔法陣の絨毯
  ell(ctx, RW / 2 + 10, FLOOR_TOP + 6, 34, 4.5);
  ctx.fillStyle = '#3a2a5a';
  ctx.fill();
  ell(ctx, RW / 2 + 10, FLOOR_TOP + 6, 26, 3);
  ctx.strokeStyle = '#a08af0';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // 本棚
  ctx.beginPath();
  ctx.rect(6, 16, 34, FLOOR_TOP - 16);
  ctx.fillStyle = '#5a3a2a';
  ctx.fill();
  outline(ctx, 1.4);
  const bookCols = ['#d05a5a', '#5a8ad0', '#e0c050', '#5ab07a', '#a05ad0', '#e08a3a'];
  for (let r = 0; r < 4; r++) {
    const sy = 20 + r * 21;
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(8, sy, 30, 18);
    let x = 9;
    let k = r * 3;
    while (x < 36) {
      const w = 3 + hash(k * 7) * 3;
      const hgt = 12 + hash(k * 11) * 5;
      ctx.fillStyle = bookCols[k % bookCols.length];
      ctx.fillRect(x, sy + 18 - hgt, Math.min(w, 37 - x), hgt);
      x += w + 0.6;
      k++;
    }
    ctx.fillStyle = '#6a4a32';
    ctx.fillRect(7, sy + 18, 32, 3);
  }
  // 黒板
  ctx.beginPath();
  ctx.rect(50, 14, 56, 34);
  ctx.fillStyle = '#2e3a40';
  ctx.fill();
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,240,230,0.8)';
  ctx.lineWidth = 0.9;
  circ(ctx, 66, 30, 9);
  ctx.stroke();
  starPath(ctx, 66, 30, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(80, 22);
  ctx.lineTo(100, 22);
  ctx.moveTo(80, 28);
  ctx.lineTo(96, 28);
  ctx.moveTo(80, 34);
  ctx.lineTo(101, 34);
  ctx.moveTo(80, 40);
  ctx.lineTo(90, 40);
  ctx.stroke();
  // 実験台
  ctx.beginPath();
  ctx.rect(56, FLOOR_TOP - 26, 60, 5);
  ctx.fillStyle = '#7a5236';
  ctx.fill();
  outline(ctx, 1.2);
  for (const x of [60, 108]) {
    ctx.beginPath();
    ctx.rect(x, FLOOR_TOP - 21, 4, 21);
    ctx.fillStyle = '#5a3a24';
    ctx.fill();
    outline(ctx, 1);
  }
  // フラスコ
  const flasks: [number, string][] = [
    [66, '#7af0b0'],
    [80, '#f07ad0'],
    [94, '#7ad0f0'],
  ];
  for (const [x, c] of flasks) {
    ctx.beginPath();
    ctx.moveTo(x - 2, FLOOR_TOP - 40);
    ctx.lineTo(x + 2, FLOOR_TOP - 40);
    ctx.lineTo(x + 2, FLOOR_TOP - 34);
    ctx.lineTo(x + 6, FLOOR_TOP - 26);
    ctx.lineTo(x - 6, FLOOR_TOP - 26);
    ctx.lineTo(x - 2, FLOOR_TOP - 34);
    ctx.closePath();
    ctx.fillStyle = 'rgba(230,240,255,0.5)';
    ctx.fill();
    outline(ctx, 1);
    ctx.beginPath();
    ctx.moveTo(x - 4.2, FLOOR_TOP - 30);
    ctx.lineTo(x + 4.2, FLOOR_TOP - 30);
    ctx.lineTo(x + 5.6, FLOOR_TOP - 27);
    ctx.lineTo(x - 5.6, FLOOR_TOP - 27);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
  }
  // 水晶玉の台
  ctx.beginPath();
  ctx.moveTo(RW - 22, FLOOR_TOP);
  ctx.lineTo(RW - 18, FLOOR_TOP - 30);
  ctx.lineTo(RW - 10, FLOOR_TOP - 30);
  ctx.lineTo(RW - 6, FLOOR_TOP);
  ctx.closePath();
  ctx.fillStyle = '#5a5a74';
  ctx.fill();
  outline(ctx, 1.2);
  if (lv >= 2) {
    // 配管
    ctx.strokeStyle = '#9a7a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(110, 8);
    ctx.lineTo(110, 20);
    ctx.lineTo(RW - 8, 20);
    ctx.stroke();
  }
}

function artTrapshop(ctx: CanvasRenderingContext2D, lv: number): void {
  planks(ctx, 0, 0, RW, FLOOR_TOP, '#7a6446', 71, 16, false);
  ceilingBeam(ctx, '#3a2e24');
  floorBoards(ctx, '#6a5236', 71);
  // 有孔ボード
  ctx.beginPath();
  ctx.rect(10, 12, 70, 40);
  ctx.fillStyle = '#b89a6a';
  ctx.fill();
  outline(ctx, 1.2);
  ctx.fillStyle = 'rgba(60,40,20,0.45)';
  for (let x = 14; x < 78; x += 6) for (let y = 16; y < 50; y += 6) ctx.fillRect(x, y, 1.2, 1.2);
  // 工具
  // のこぎり
  ctx.beginPath();
  ctx.moveTo(16, 20);
  ctx.lineTo(34, 20);
  ctx.lineTo(34, 28);
  ctx.lineTo(16, 25);
  ctx.closePath();
  ctx.fillStyle = '#c9d1dc';
  ctx.fill();
  outline(ctx, 0.9);
  ctx.beginPath();
  ctx.roundRect(34, 19, 7, 10, 2);
  ctx.fillStyle = '#a0603a';
  ctx.fill();
  outline(ctx, 0.9);
  // スパナ
  ctx.strokeStyle = '#8a93a3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(50, 18);
  ctx.lineTo(50, 44);
  ctx.stroke();
  circ(ctx, 50, 18, 3.5);
  ctx.lineWidth = 2;
  ctx.stroke();
  // ハンマー
  ctx.beginPath();
  ctx.rect(62, 22, 2.5, 22);
  ctx.fillStyle = '#a0603a';
  ctx.fill();
  ctx.beginPath();
  ctx.rect(57, 18, 12, 6);
  ctx.fillStyle = '#5a5a64';
  ctx.fill();
  outline(ctx, 0.9);
  // 歯車
  for (const [x, y, r] of [
    [104, 28, 11],
    [122, 40, 7],
  ] as [number, number, number][]) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr2 = i % 2 ? r : r * 0.78;
      ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
    }
    ctx.closePath();
    ctx.fillStyle = '#9a8a6a';
    ctx.fill();
    outline(ctx, 1);
    circ(ctx, x, y, r * 0.3);
    ctx.fillStyle = '#5a4a3a';
    ctx.fill();
  }
  // 作業台と万力
  ctx.beginPath();
  ctx.rect(14, FLOOR_TOP - 28, 64, 6);
  ctx.fillStyle = '#8a6a42';
  ctx.fill();
  outline(ctx, 1.2);
  for (const x of [18, 70]) {
    ctx.beginPath();
    ctx.rect(x, FLOOR_TOP - 22, 5, 22);
    ctx.fillStyle = '#6a4a2e';
    ctx.fill();
    outline(ctx, 1);
  }
  ctx.beginPath();
  ctx.rect(26, FLOOR_TOP - 36, 12, 8);
  ctx.fillStyle = '#5a6a7a';
  ctx.fill();
  outline(ctx, 1);
  // トゲ罠の在庫
  for (let i = 0; i < (lv >= 2 ? 3 : 2); i++) {
    const y = FLOOR_TOP - 5 - i * 6;
    ctx.beginPath();
    ctx.rect(RW - 44, y, 30, 5);
    ctx.fillStyle = '#6a6a74';
    ctx.fill();
    outline(ctx, 0.9);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      ctx.moveTo(RW - 42 + k * 6, y);
      ctx.lineTo(RW - 39 + k * 6, y - 3);
      ctx.lineTo(RW - 36 + k * 6, y);
    }
    ctx.fillStyle = '#c9d1dc';
    ctx.fill();
  }
  // 金床
  ctx.beginPath();
  ctx.moveTo(86, FLOOR_TOP - 18);
  ctx.lineTo(108, FLOOR_TOP - 18);
  ctx.lineTo(104, FLOOR_TOP - 12);
  ctx.lineTo(100, FLOOR_TOP - 12);
  ctx.lineTo(102, FLOOR_TOP);
  ctx.lineTo(90, FLOOR_TOP);
  ctx.lineTo(92, FLOOR_TOP - 12);
  ctx.lineTo(88, FLOOR_TOP - 12);
  ctx.closePath();
  ctx.fillStyle = '#3a3a44';
  ctx.fill();
  outline(ctx, 1.2);
}

function artMine(ctx: CanvasRenderingContext2D, lv: number): void {
  // 岩壁
  ctx.fillStyle = '#3a3030';
  ctx.fillRect(0, 0, RW, RH);
  for (let i = 0; i < 46; i++) {
    const x = hash(i * 3 + 1) * RW;
    const y = hash(i * 5 + 2) * FLOOR_TOP;
    const r = 8 + hash(i * 7) * 14;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const rr2 = r * (0.75 + hash(i * 11 + k) * 0.4);
      ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2 * 0.75);
    }
    ctx.closePath();
    ctx.fillStyle = shade('#6a5a4e', (hash(i) - 0.5) * 0.35);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,25,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // 鉱脈
  const ores = lv >= 2 ? 9 : 6;
  for (let i = 0; i < ores; i++) {
    const x = 14 + hash(i * 17 + 3) * (RW - 28);
    const y = 16 + hash(i * 19 + 5) * 60;
    const col = i % 3 === 0 ? '#ffd447' : i % 3 === 1 ? '#b07af0' : '#7ae0f0';
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x + 3, y);
    ctx.lineTo(x, y + 4);
    ctx.lineTo(x - 3, y);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    outline(ctx, 0.8);
  }
  if (lv >= 3) {
    // 大きな水晶
    for (const [x, h, a] of [
      [RW - 40, 26, -0.2],
      [RW - 32, 34, 0],
      [RW - 24, 22, 0.25],
    ] as [number, number, number][]) {
      ctx.save();
      ctx.translate(x, FLOOR_TOP - 4);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-4, -h + 6);
      ctx.lineTo(0, -h);
      ctx.lineTo(4, -h + 6);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fillStyle = '#b07af0';
      ctx.fill();
      outline(ctx, 1);
      ctx.restore();
    }
  }
  // 支柱
  ctx.fillStyle = '#7a5236';
  for (const x of [6, RW - 14]) {
    ctx.beginPath();
    ctx.rect(x, 6, 8, FLOOR_TOP - 6);
    ctx.fill();
    outline(ctx, 1.2);
  }
  ctx.beginPath();
  ctx.rect(2, 6, RW - 4, 8);
  ctx.fill();
  outline(ctx, 1.2);
  // 床：岩とレール
  ctx.fillStyle = '#4a3c34';
  ctx.fillRect(0, FLOOR_TOP, RW, RH - FLOOR_TOP);
  ctx.fillStyle = '#5a4a3e';
  for (let x = 2; x < RW; x += 9) ctx.fillRect(x, FLOOR_TOP + 5, 6, 3);
  ctx.fillStyle = '#9a9aa4';
  ctx.fillRect(0, FLOOR_TOP + 3, RW, 1.5);
  ctx.fillRect(0, FLOOR_TOP + 9, RW, 1.5);
  // トロッコ
  const cx = 32;
  ctx.beginPath();
  ctx.moveTo(cx - 16, FLOOR_TOP - 18);
  ctx.lineTo(cx + 16, FLOOR_TOP - 18);
  ctx.lineTo(cx + 13, FLOOR_TOP - 3);
  ctx.lineTo(cx - 13, FLOOR_TOP - 3);
  ctx.closePath();
  ctx.fillStyle = '#6a6a74';
  ctx.fill();
  outline(ctx, 1.3);
  for (let i = 0; i < 5; i++) {
    circ(ctx, cx - 10 + i * 5, FLOOR_TOP - 19 - (i % 2) * 2, 3.6);
    ctx.fillStyle = i === 2 ? '#ffd447' : '#8a7a6a';
    ctx.fill();
    outline(ctx, 0.8);
  }
  for (const wx of [cx - 9, cx + 9]) {
    circ(ctx, wx, FLOOR_TOP - 2, 3.2);
    ctx.fillStyle = '#3a3a44';
    ctx.fill();
    outline(ctx, 1);
  }
  // つるはし
  ctx.save();
  ctx.translate(RW - 30, FLOOR_TOP);
  ctx.rotate(-0.25);
  ctx.beginPath();
  ctx.rect(-1.2, -28, 2.4, 28);
  ctx.fillStyle = '#a0603a';
  ctx.fill();
  outline(ctx, 0.9);
  ctx.beginPath();
  ctx.moveTo(-9, -24);
  ctx.quadraticCurveTo(0, -32, 9, -24);
  ctx.quadraticCurveTo(0, -28, -9, -24);
  ctx.fillStyle = '#c9d1dc';
  ctx.fill();
  outline(ctx, 0.9);
  ctx.restore();
  // ランタン
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(RW / 2, 14);
  ctx.lineTo(RW / 2, 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(RW / 2 - 4, 22, 8, 10, 2);
  ctx.fillStyle = '#ffcf6a';
  ctx.fill();
  outline(ctx, 1);
}

function artTreasury(ctx: CanvasRenderingContext2D, lv: number): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#6a2a3e', 81, 30, 15, 0.05);
  // 金の縁取り
  ctx.fillStyle = '#c9a03a';
  ctx.fillRect(0, 60, RW, 3);
  ctx.fillRect(0, 10, RW, 2);
  ceilingBeam(ctx, '#3a1a24');
  floorTiles(ctx, '#2a1a24', '#4a2a34');
  // 金庫の扉
  const vx = RW / 2;
  const vy = 36;
  circ(ctx, vx, vy, 22);
  ctx.fillStyle = '#9a7a2e';
  ctx.fill();
  outline(ctx, 2);
  circ(ctx, vx, vy, 17);
  ctx.fillStyle = '#c9a03a';
  ctx.fill();
  outline(ctx, 1.2);
  ctx.strokeStyle = '#7a5a1e';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(vx + Math.cos(a) * 4, vy + Math.sin(a) * 4);
    ctx.lineTo(vx + Math.cos(a) * 12, vy + Math.sin(a) * 12);
    ctx.stroke();
  }
  circ(ctx, vx, vy, 4.5);
  ctx.fillStyle = '#7a5a1e';
  ctx.fill();
  outline(ctx, 1);
  // 台座と宝石
  for (const x of [20, RW - 20]) {
    ctx.beginPath();
    ctx.rect(x - 8, FLOOR_TOP - 30, 16, 30);
    ctx.fillStyle = '#e8dcc8';
    ctx.fill();
    outline(ctx, 1.2);
    ctx.beginPath();
    ctx.rect(x - 10, FLOOR_TOP - 33, 20, 4);
    ctx.fill();
    outline(ctx, 1);
  }
  ctx.beginPath();
  ctx.moveTo(14, FLOOR_TOP - 34);
  ctx.lineTo(14, FLOOR_TOP - 40);
  ctx.lineTo(17, FLOOR_TOP - 37);
  ctx.lineTo(20, FLOOR_TOP - 43);
  ctx.lineTo(23, FLOOR_TOP - 37);
  ctx.lineTo(26, FLOOR_TOP - 40);
  ctx.lineTo(26, FLOOR_TOP - 34);
  ctx.closePath();
  ctx.fillStyle = '#ffd447';
  ctx.fill();
  outline(ctx, 1);
  ctx.beginPath();
  ctx.moveTo(RW - 20, FLOOR_TOP - 46);
  ctx.lineTo(RW - 14, FLOOR_TOP - 40);
  ctx.lineTo(RW - 20, FLOOR_TOP - 34);
  ctx.lineTo(RW - 26, FLOOR_TOP - 40);
  ctx.closePath();
  ctx.fillStyle = '#e0435a';
  ctx.fill();
  outline(ctx, 1);
  // 宝箱
  const chests = lv >= 2 ? 2 : 1;
  for (let i = 0; i < chests; i++) {
    const x = 44 + i * 58;
    rr(ctx, x - 12, FLOOR_TOP - 16, 24, 16, 2);
    ctx.fillStyle = '#a5652e';
    ctx.fill();
    outline(ctx, 1.3);
    ctx.beginPath();
    ctx.moveTo(x - 12, FLOOR_TOP - 16);
    ctx.quadraticCurveTo(x, FLOOR_TOP - 26, x + 12, FLOOR_TOP - 16);
    ctx.closePath();
    ctx.fillStyle = '#b8743a';
    ctx.fill();
    outline(ctx, 1.3);
    ctx.fillStyle = '#e8b64a';
    ctx.fillRect(x - 2, FLOOR_TOP - 18, 4, 6);
  }
}

function artPrison(ctx: CanvasRenderingContext2D, lv: number): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#4a4854', 91, 26, 13, 0.09);
  // 湿った染み
  for (let i = 0; i < 5; i++) {
    const x = hash(i * 9) * RW;
    ell(ctx, x, 20 + hash(i * 13) * 60, 6 + hash(i) * 8, 10 + hash(i * 2) * 10);
    ctx.fillStyle = 'rgba(30,40,30,0.18)';
    ctx.fill();
  }
  ceilingBeam(ctx, '#2a2830');
  floorBoards(ctx, '#4a4440', 91);
  // わら
  for (let i = 0; i < 3; i++) {
    const x = 70 + i * 26;
    ell(ctx, x, FLOOR_TOP + 1, 12, 3.5);
    ctx.fillStyle = '#c9a85a';
    ctx.fill();
    outline(ctx, 0.8);
  }
  // 鉄格子の小窓
  ctx.beginPath();
  ctx.rect(92, 16, 26, 16);
  ctx.fillStyle = '#1a1e3a';
  ctx.fill();
  outline(ctx, 1.4);
  ctx.strokeStyle = '#5a5a64';
  ctx.lineWidth = 2;
  for (let x = 97; x < 118; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, 32);
    ctx.stroke();
  }
  // 鎖
  for (const x of [64, 132]) {
    ctx.strokeStyle = '#7a7a84';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 6; k++) {
      ell(ctx, x, 40 + k * 5, 2, 3);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, 72, 4, 0, Math.PI);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // 看守の机
  ctx.beginPath();
  ctx.rect(4, FLOOR_TOP - 22, 30, 4);
  ctx.fillStyle = '#6a4a2e';
  ctx.fill();
  outline(ctx, 1.1);
  ctx.beginPath();
  ctx.rect(8, FLOOR_TOP - 18, 4, 18);
  ctx.rect(26, FLOOR_TOP - 18, 4, 18);
  ctx.fill();
  // 鍵束
  ctx.strokeStyle = '#ffd447';
  ctx.lineWidth = 1.4;
  circ(ctx, 18, 50, 3.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(18, 53);
  ctx.lineTo(18, 60);
  ctx.lineTo(21, 60);
  ctx.stroke();
  void lv;
}

function artEmpty(ctx: CanvasRenderingContext2D): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#6b6276', 101, 26, 13, 0.08);
  ceilingBeam(ctx, '#3e3850');
  floorBoards(ctx, '#6a5a50', 101);
  // 木箱
  for (const [x, y, s] of [
    [24, FLOOR_TOP, 18],
    [40, FLOOR_TOP, 14],
    [30, FLOOR_TOP - 18, 13],
  ] as [number, number, number][]) {
    ctx.beginPath();
    ctx.rect(x - s / 2, y - s, s, s);
    ctx.fillStyle = '#a0784a';
    ctx.fill();
    outline(ctx, 1.1);
    ctx.beginPath();
    ctx.moveTo(x - s / 2, y - s);
    ctx.lineTo(x + s / 2, y);
    ctx.moveTo(x + s / 2, y - s);
    ctx.lineTo(x - s / 2, y);
    ctx.strokeStyle = '#7a5236';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // クモの巣
  ctx.strokeStyle = 'rgba(240,240,250,0.45)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 4; i++) {
    const a = (i / 3) * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(RW - 2, 8);
    ctx.lineTo(RW - 2 - Math.cos(a) * 22, 8 + Math.sin(a) * 22);
    ctx.stroke();
  }
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    ctx.arc(RW - 2, 8, k * 6.5, Math.PI / 2, Math.PI);
    ctx.stroke();
  }
}

function artRubble(ctx: CanvasRenderingContext2D, dark: boolean): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, dark ? '#3a3444' : '#544c5e', 111, 26, 13, 0.12);
  ceilingBeam(ctx, '#2a2434');
  ctx.fillStyle = '#3a3238';
  ctx.fillRect(0, FLOOR_TOP, RW, RH - FLOOR_TOP);
  // ひび
  ctx.strokeStyle = 'rgba(20,10,20,0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(30, 6);
  ctx.lineTo(38, 24);
  ctx.lineTo(32, 36);
  ctx.lineTo(44, 52);
  ctx.moveTo(110, 8);
  ctx.lineTo(102, 26);
  ctx.lineTo(114, 40);
  ctx.stroke();
  // 折れた梁
  ctx.save();
  ctx.translate(30, 30);
  ctx.rotate(0.5);
  ctx.beginPath();
  ctx.rect(0, 0, 90, 9);
  ctx.fillStyle = '#5a3e2a';
  ctx.fill();
  outline(ctx, 1.3);
  ctx.restore();
  // 瓦礫の山
  for (let i = 0; i < 26; i++) {
    const x = 6 + hash(i * 23 + 7) * (RW - 12);
    const hgt = 30 * Math.sin((x / RW) * Math.PI) + 4;
    const y = FLOOR_TOP + 4 - hash(i * 29) * hgt;
    const r = 5 + hash(i * 31) * 8;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + i;
      const rr2 = r * (0.7 + hash(i * 37 + k) * 0.5);
      ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2 * 0.8);
    }
    ctx.closePath();
    ctx.fillStyle = shade(dark ? '#5a5260' : '#7a7080', (hash(i * 41) - 0.5) * 0.3);
    ctx.fill();
    outline(ctx, 1);
  }
  if (dark) {
    // 板で封鎖
    ctx.save();
    for (const [y, a] of [
      [40, -0.12],
      [62, 0.1],
    ] as [number, number][]) {
      ctx.save();
      ctx.translate(RW / 2, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.rect(-RW / 2 - 4, -6, RW + 8, 12);
      ctx.fillStyle = '#8a6a42';
      ctx.fill();
      outline(ctx, 1.4);
      for (const nx of [-RW / 2 + 6, RW / 2 - 6]) {
        circ(ctx, nx, 0, 1.4);
        ctx.fillStyle = '#3a3a44';
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  vignette(ctx, dark ? 0.7 : 0.45);
}

// ---------------------------------------------------------------- 第1弾の追加施設
function suit(ctx: CanvasRenderingContext2D, kind: number, x: number, y: number, s: number): void {
  ctx.beginPath();
  if (kind === 0) {
    // ハート
    heartPath(ctx, x, y, s);
  } else if (kind === 1) {
    // ダイヤ
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.75, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s * 0.75, y);
    ctx.closePath();
  } else {
    // スペード／クラブは丸3つ＋柄
    const r = s * 0.42;
    circ(ctx, x, y - r * 0.9, r);
    circ(ctx, x - r * 0.95, y + r * 0.3, r);
    circ(ctx, x + r * 0.95, y + r * 0.3, r);
    ctx.rect(x - s * 0.12, y, s * 0.24, s * 0.9);
  }
}

function artCasino(ctx: CanvasRenderingContext2D, lv: number): void {
  // ワインレッドの壁紙に金のひし形模様
  ctx.fillStyle = '#6a1838';
  ctx.fillRect(0, 0, RW, FLOOR_TOP);
  ctx.strokeStyle = 'rgba(232,190,90,0.28)';
  ctx.lineWidth = 1;
  for (let x = -60; x < RW + 60; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 60, FLOOR_TOP);
    ctx.moveTo(x + 60, 0);
    ctx.lineTo(x, FLOOR_TOP);
    ctx.stroke();
  }
  // 腰板
  ctx.fillStyle = '#3a0e20';
  ctx.fillRect(0, 70, RW, FLOOR_TOP - 70);
  ctx.fillStyle = '#d8a83a';
  ctx.fillRect(0, 69, RW, 2);
  ceilingBeam(ctx, '#2a0818');
  // じゅうたん
  ctx.fillStyle = '#4a0a1e';
  ctx.fillRect(0, FLOOR_TOP, RW, RH - FLOOR_TOP);
  ctx.fillStyle = '#d8a83a';
  for (let x = 4; x < RW; x += 10) ctx.fillRect(x, FLOOR_TOP + 5, 4, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, FLOOR_TOP, RW, 1);
  // 看板（トランプのマーク）
  rr(ctx, RW / 2 - 30, 12, 60, 18, 4);
  ctx.fillStyle = '#1e0a14';
  ctx.fill();
  outline(ctx, 1.4);
  const cols = ['#ff4a6a', '#ffd24a', '#f4ecd8', '#ffd24a'];
  for (let i = 0; i < 4; i++) {
    suit(ctx, i % 3, RW / 2 - 19 + i * 12.5, 21, 4.4);
    ctx.fillStyle = cols[i];
    ctx.fill();
  }
  // スロットマシン（左）
  const sx = 8;
  rr(ctx, sx, FLOOR_TOP - 50, 28, 50, 4);
  ctx.fillStyle = '#c43a4a';
  ctx.fill();
  outline(ctx, 1.4);
  rr(ctx, sx + 4, FLOOR_TOP - 42, 20, 14, 2);
  ctx.fillStyle = '#f4ecd8';
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#ffd24a';
  ctx.fillRect(sx + 3, FLOOR_TOP - 22, 22, 4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sx + 28, FLOOR_TOP - 36);
  ctx.lineTo(sx + 33, FLOOR_TOP - 44);
  ctx.stroke();
  circ(ctx, sx + 33, FLOOR_TOP - 45, 2.6);
  ctx.fillStyle = '#ff4a6a';
  ctx.fill();
  outline(ctx, 1);
  // ルーレット台（中央）
  const tx = 86;
  ctx.beginPath();
  ctx.rect(tx - 34, FLOOR_TOP - 22, 68, 6);
  ctx.fillStyle = '#2e7a4a';
  ctx.fill();
  outline(ctx, 1.3);
  ctx.beginPath();
  ctx.rect(tx - 30, FLOOR_TOP - 16, 5, 16);
  ctx.rect(tx + 25, FLOOR_TOP - 16, 5, 16);
  ctx.fillStyle = '#5a2a18';
  ctx.fill();
  outline(ctx, 1);
  // チップの山
  const chips = ['#ff4a6a', '#4aa8ff', '#ffd24a', '#f4ecd8'];
  for (let i = 0; i < (lv >= 2 ? 4 : 2); i++) {
    for (let k = 0; k < 3 + i; k++) {
      ell(ctx, tx + 8 + i * 6, FLOOR_TOP - 24 - k * 2, 2.6, 1.1);
      ctx.fillStyle = chips[(i + k) % 4];
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
  // シャンデリア（Lv2以上）
  if (lv >= 2) {
    ctx.strokeStyle = '#d8a83a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(RW - 30, 5);
    ctx.lineTo(RW - 30, 38);
    ctx.stroke();
    ell(ctx, RW - 30, 40, 12, 3);
    ctx.fillStyle = '#d8a83a';
    ctx.fill();
    outline(ctx, 1);
    for (let i = -1; i <= 1; i++) {
      circ(ctx, RW - 30 + i * 9, 46, 1.8);
      ctx.fillStyle = '#bfe8ff';
      ctx.fill();
    }
  }
  if (lv >= 3) {
    // ポーカーテーブル（右）
    ell(ctx, RW - 22, FLOOR_TOP - 14, 18, 5);
    ctx.fillStyle = '#2e7a4a';
    ctx.fill();
    outline(ctx, 1.2);
    ctx.beginPath();
    ctx.rect(RW - 24, FLOOR_TOP - 10, 4, 10);
    ctx.fillStyle = '#5a2a18';
    ctx.fill();
  }
  vignette(ctx, 0.35);
}

function artHaunted(ctx: CanvasRenderingContext2D, lv: number): void {
  // 古びた紫の壁紙と、はがれかけた板
  planks(ctx, 0, 0, RW, FLOOR_TOP, '#3e3050', 141, 15);
  for (let i = 0; i < 4; i++) {
    const x = 10 + hash(i * 31 + 7) * (RW - 20);
    ctx.save();
    ctx.translate(x, 20 + hash(i * 11) * 50);
    ctx.rotate((hash(i * 5) - 0.5) * 0.6);
    ctx.fillStyle = 'rgba(20,10,30,0.35)';
    ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
  }
  ceilingBeam(ctx, '#1e1428');
  floorBoards(ctx, '#3a2e30', 141);
  // クモの巣（左上・右上）
  for (const [cx, dir] of [
    [0, 1],
    [RW, -1],
  ] as const) {
    ctx.strokeStyle = 'rgba(230,230,240,0.55)';
    ctx.lineWidth = 0.7;
    for (let k = 0; k < 5; k++) {
      const a = (k / 4) * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(cx, 5);
      ctx.lineTo(cx + dir * Math.cos(a) * 26, 5 + Math.sin(a) * 26);
      ctx.stroke();
    }
    for (let r = 8; r <= 24; r += 8) {
      ctx.beginPath();
      for (let k = 0; k <= 4; k++) {
        const a = (k / 4) * (Math.PI / 2);
        const px = cx + dir * Math.cos(a) * r;
        const py = 5 + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.quadraticCurveTo(cx + dir * Math.cos(a - 0.2) * (r - 3), 5 + Math.sin(a - 0.2) * (r - 3), px, py);
      }
      ctx.stroke();
    }
  }
  // かたむいた肖像画（目は live で動く）
  ctx.save();
  ctx.translate(RW / 2 + 8, 34);
  ctx.rotate(-0.08);
  rr(ctx, -15, -18, 30, 36, 2);
  ctx.fillStyle = '#7a5a2a';
  ctx.fill();
  outline(ctx, 1.4);
  ctx.fillStyle = '#2a2236';
  ctx.fillRect(-11, -14, 22, 28);
  ell(ctx, 0, 2, 7, 9);
  ctx.fillStyle = '#c8b8a8';
  ctx.fill();
  ctx.beginPath();
  ctx.rect(-9, 9, 18, 5);
  ctx.fillStyle = '#4a2a3a';
  ctx.fill();
  ctx.restore();
  // ジャック・オ・ランタン
  for (const [x, s] of [
    [18, 1],
    [RW - 18, lv >= 2 ? 1.15 : 0],
  ] as const) {
    if (!s) continue;
    ell(ctx, x, FLOOR_TOP - 7 * s, 10 * s, 7.5 * s);
    ctx.fillStyle = '#e8822a';
    ctx.fill();
    outline(ctx, 1.2);
    ctx.fillStyle = '#4a7a2a';
    ctx.fillRect(x - 1.2, FLOOR_TOP - 16 * s, 2.4, 4 * s);
    ctx.fillStyle = '#ffe27a';
    for (const dx of [-4, 4]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * s - 2 * s, FLOOR_TOP - 8 * s);
      ctx.lineTo(x + dx * s + 2 * s, FLOOR_TOP - 8 * s);
      ctx.lineTo(x + dx * s, FLOOR_TOP - 11 * s);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(x - 5 * s, FLOOR_TOP - 5 * s);
    ctx.lineTo(x + 5 * s, FLOOR_TOP - 5 * s);
    ctx.lineTo(x + 3 * s, FLOOR_TOP - 3 * s);
    ctx.lineTo(x - 3 * s, FLOOR_TOP - 3 * s);
    ctx.fill();
  }
  // 古い棺（Lv3）
  if (lv >= 3) {
    ctx.beginPath();
    ctx.moveTo(40, FLOOR_TOP);
    ctx.lineTo(36, FLOOR_TOP - 34);
    ctx.lineTo(44, FLOOR_TOP - 44);
    ctx.lineTo(56, FLOOR_TOP - 44);
    ctx.lineTo(62, FLOOR_TOP - 34);
    ctx.lineTo(58, FLOOR_TOP);
    ctx.closePath();
    ctx.fillStyle = '#4a2e22';
    ctx.fill();
    outline(ctx, 1.3);
    ctx.fillStyle = '#c9a03a';
    ctx.fillRect(48.5, FLOOR_TOP - 38, 3, 14);
    ctx.fillRect(45, FLOOR_TOP - 33, 10, 3);
  }
  vignette(ctx, 0.55);
}

function tomb(ctx: CanvasRenderingContext2D, x: number, w: number, h: number, kind: number): void {
  const y = FLOOR_TOP;
  ctx.beginPath();
  if (kind === 0) {
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x - w / 2, y - h + w / 2);
    ctx.arc(x, y - h + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w / 2, y);
  } else {
    // 十字架
    ctx.rect(x - w * 0.16, y - h, w * 0.32, h);
    ctx.rect(x - w / 2, y - h * 0.75, w, w * 0.3);
  }
  ctx.closePath();
  ctx.fillStyle = kind === 0 ? '#8a8a96' : '#76767e';
  ctx.fill();
  outline(ctx, 1.3);
  if (kind === 0) {
    ctx.strokeStyle = 'rgba(30,30,40,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.25, y - h * 0.55);
    ctx.lineTo(x + w * 0.25, y - h * 0.55);
    ctx.moveTo(x - w * 0.2, y - h * 0.4);
    ctx.lineTo(x + w * 0.2, y - h * 0.4);
    ctx.stroke();
  }
  // 苔
  ell(ctx, x - w * 0.2, y - 2, w * 0.35, 2);
  ctx.fillStyle = 'rgba(90,140,70,0.75)';
  ctx.fill();
}

function artGraveyard(ctx: CanvasRenderingContext2D, lv: number): void {
  // 夜空が見える崩れた壁
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
  g.addColorStop(0, '#141c30');
  g.addColorStop(1, '#2c3a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, RW, FLOOR_TOP);
  // 星と月
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = `rgba(255,255,240,${0.4 + hash(i * 3) * 0.5})`;
    ctx.fillRect(hash(i * 7 + 1) * RW, 8 + hash(i * 13) * 40, 1.2, 1.2);
  }
  circ(ctx, RW - 30, 24, 9);
  ctx.fillStyle = '#f4ecc8';
  ctx.fill();
  circ(ctx, RW - 26, 21, 8);
  ctx.fillStyle = '#141c30';
  ctx.fill();
  // 左右の崩れた石壁
  bricks(ctx, 0, 0, 18, FLOOR_TOP, '#4a4e58', 151, 18, 10, 0.1);
  bricks(ctx, RW - 14, 40, 14, FLOOR_TOP - 40, '#4a4e58', 152, 14, 10, 0.1);
  ceilingBeam(ctx, '#1a1e28');
  // 土の地面
  ctx.fillStyle = '#3a3226';
  ctx.fillRect(0, FLOOR_TOP, RW, RH - FLOOR_TOP);
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = 'rgba(90,120,60,0.6)';
    ctx.fillRect(hash(i * 17) * RW, FLOOR_TOP + hash(i * 5) * 3, 2, 1.4);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(0, FLOOR_TOP, RW, 1);
  // 枯れ木
  ctx.strokeStyle = '#2a2018';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, FLOOR_TOP);
  ctx.quadraticCurveTo(26, FLOOR_TOP - 30, 32, FLOOR_TOP - 52);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, FLOOR_TOP - 36);
  ctx.quadraticCurveTo(20, FLOOR_TOP - 44, 14, FLOOR_TOP - 56);
  ctx.moveTo(32, FLOOR_TOP - 46);
  ctx.quadraticCurveTo(42, FLOOR_TOP - 54, 46, FLOOR_TOP - 66);
  ctx.moveTo(31, FLOOR_TOP - 52);
  ctx.lineTo(28, FLOOR_TOP - 64);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // 墓石（レベルで増える）
  const stones: [number, number, number, number][] = [
    [62, 16, 26, 0],
    [94, 12, 30, 1],
    [122, 15, 22, 0],
  ];
  if (lv >= 2) stones.push([46, 12, 18, 0]);
  if (lv >= 3) stones.push([108, 14, 18, 0]);
  stones.sort((a, b) => a[2] - b[2]);
  for (const [x, w, h, k] of stones) tomb(ctx, x, w, h, k);
  // 墓守のランタン
  ctx.beginPath();
  ctx.rect(4, FLOOR_TOP - 14, 9, 12);
  ctx.fillStyle = '#ffd98a';
  ctx.fill();
  outline(ctx, 1.1);
  ctx.fillStyle = '#2a2018';
  ctx.fillRect(3, FLOOR_TOP - 16, 11, 2.5);
  vignette(ctx, 0.5);
}

function liveCasino(ctx: CanvasRenderingContext2D, lc: LiveCtx): void {
  const t = lc.t;
  // スロットのリール（回転中は記号が流れる）
  const sx = 12;
  const spin = lc.working > 0;
  const syms = ['7', '★', '◆'];
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const k = spin ? Math.floor(t * 8 + i * 3) % 3 : i;
    ctx.fillStyle = k === 0 ? '#e0304a' : k === 1 ? '#d89a1a' : '#3a7ad8';
    ctx.fillText(syms[k], sx + 3.5 + i * 6.5, FLOOR_TOP - 35);
  }
  // ランプの点滅
  for (let i = 0; i < 5; i++) {
    const on = Math.floor(t * 6 + i) % 2 === 0;
    circ(ctx, 10 + i * 6, FLOOR_TOP - 47, 1.4);
    ctx.fillStyle = on ? '#ffe27a' : '#7a3a2a';
    ctx.fill();
  }
  // ルーレット
  const cx = 74;
  const cy = FLOOR_TOP - 24;
  ell(ctx, cx, cy, 11, 3.4);
  ctx.fillStyle = '#5a2a18';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  const n = 8;
  const rot = t * (spin ? 5 : 0.6);
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#e0304a' : '#1e1e24';
    ell(ctx, cx + Math.cos(a) * 7.5, cy + Math.sin(a) * 2.2, 1.8, 0.9);
    ctx.fill();
  }
  const ba = -rot * 1.7;
  circ(ctx, cx + Math.cos(ba) * 9, cy + Math.sin(ba) * 2.6 - 0.8, 1.1);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function liveHaunted(ctx: CanvasRenderingContext2D, lc: LiveCtx): void {
  const t = lc.t;
  // 肖像画の目がきょろきょろ
  const look = Math.sin(t * 0.9) > 0.6 ? 1.6 : Math.sin(t * 0.9) < -0.6 ? -1.6 : 0;
  ctx.save();
  ctx.translate(RW / 2 + 8, 34);
  ctx.rotate(-0.08);
  for (const dx of [-2.6, 2.6]) {
    circ(ctx, dx, 0, 1.6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    circ(ctx, dx + look * 0.5, 0.2, 0.8);
    ctx.fillStyle = '#e0304a';
    ctx.fill();
  }
  ctx.restore();
  // ふわふわ漂う白い影
  const gx = 40 + Math.sin(t * 0.7) * 22;
  const gy = 30 + Math.sin(t * 1.3) * 5;
  ctx.save();
  ctx.globalAlpha = 0.35 + Math.sin(t * 2) * 0.15;
  ctx.beginPath();
  ctx.arc(gx, gy, 6, Math.PI, 0);
  ctx.lineTo(gx + 6, gy + 8);
  for (let i = 0; i < 4; i++) ctx.lineTo(gx + 6 - (i + 0.5) * 3, gy + 8 + (i % 2 ? 0 : 2.5));
  ctx.lineTo(gx - 6, gy + 8);
  ctx.closePath();
  ctx.fillStyle = '#f4f0ff';
  ctx.fill();
  ctx.fillStyle = '#2a2236';
  circ(ctx, gx - 2, gy, 0.9);
  ctx.fill();
  circ(ctx, gx + 2, gy, 0.9);
  ctx.fill();
  ctx.restore();
  // ランタンの灯がちらつく
  for (const x of [18, RW - 18]) {
    const a = 0.25 + Math.abs(Math.sin(t * 7 + x)) * 0.25;
    const g = ctx.createRadialGradient(x, FLOOR_TOP - 8, 1, x, FLOOR_TOP - 8, 14);
    g.addColorStop(0, `rgba(255,200,90,${a})`);
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g;
    circ(ctx, x, FLOOR_TOP - 8, 14);
    ctx.fill();
  }
}

function liveGraveyard(ctx: CanvasRenderingContext2D, lc: LiveCtx): void {
  const t = lc.t;
  // 地面を這う霧
  for (let i = 0; i < 4; i++) {
    const x = ((t * 6 + i * 45) % (RW + 60)) - 30;
    ell(ctx, x, FLOOR_TOP - 4 - (i % 2) * 3, 30, 6);
    ctx.fillStyle = 'rgba(200,220,220,0.13)';
    ctx.fill();
  }
  // 鬼火
  for (let i = 0; i < 3; i++) {
    const x = 60 + i * 30 + Math.sin(t * 1.1 + i * 2) * 6;
    const y = FLOOR_TOP - 40 - Math.sin(t * 1.7 + i) * 5 - i * 4;
    const a = 0.55 + Math.sin(t * 3 + i) * 0.25;
    const g = ctx.createRadialGradient(x, y, 0.5, x, y, 8);
    g.addColorStop(0, `rgba(190,255,220,${a})`);
    g.addColorStop(1, 'rgba(120,255,200,0)');
    ctx.fillStyle = g;
    circ(ctx, x, y, 8);
    ctx.fill();
    circ(ctx, x, y, 2);
    ctx.fillStyle = `rgba(230,255,240,${a})`;
    ctx.fill();
  }
  flame(ctx, 8.5, FLOOR_TOP - 6, 2.4, t, 0.8);
}

// ---------------------------------------------------------------- 第2弾の追加施設
function bookshelf(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fillStyle = '#5a3a22';
  ctx.fill();
  outline(ctx, 1.3);
  const cols = ['#b8483e', '#4a6ab0', '#d0a640', '#4a9a6a', '#8a4ab0', '#c8783a', '#6a5040'];
  const rows = Math.floor((h - 4) / 19);
  for (let r = 0; r < rows; r++) {
    const sy = y + 3 + r * 19;
    ctx.fillStyle = '#2e1c10';
    ctx.fillRect(x + 2, sy, w - 4, 16);
    let bx = x + 3;
    let k = seed + r * 5;
    while (bx < x + w - 4) {
      const bw = 2.5 + hash(k * 7) * 3;
      const bh = 10 + hash(k * 11) * 5;
      ctx.fillStyle = cols[k % cols.length];
      ctx.fillRect(bx, sy + 16 - bh, Math.min(bw, x + w - 3 - bx), bh);
      ctx.fillStyle = 'rgba(255,240,200,0.35)';
      ctx.fillRect(bx, sy + 16 - bh + 2, Math.min(bw, x + w - 3 - bx), 1);
      bx += bw + 0.5;
      k++;
    }
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(x + 1, sy + 16, w - 2, 3);
  }
}

function artLibrary(ctx: CanvasRenderingContext2D, lv: number): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#5a4a3a', 171, 22, 11, 0.06);
  ceilingBeam(ctx, '#2e2218');
  floorBoards(ctx, '#6a4a2e', 171);
  // 背の高い本棚（レベルで増える）
  bookshelf(ctx, 4, 10, 36, FLOOR_TOP - 10, 3);
  bookshelf(ctx, RW - 40, 10, 36, FLOOR_TOP - 10, 17);
  if (lv >= 2) bookshelf(ctx, 46, 10, 22, 44, 29);
  if (lv >= 3) bookshelf(ctx, RW - 68, 10, 22, 44, 41);
  // 丸い窓
  if (lv < 2) {
    circ(ctx, 58, 30, 12);
    ctx.fillStyle = '#26304a';
    ctx.fill();
    outline(ctx, 1.4);
  }
  // 読書机とランプ
  ctx.beginPath();
  ctx.rect(52, FLOOR_TOP - 22, 50, 5);
  ctx.fillStyle = '#7a4a26';
  ctx.fill();
  outline(ctx, 1.2);
  for (const lx of [56, 96]) {
    ctx.fillStyle = '#5a3418';
    ctx.fillRect(lx, FLOOR_TOP - 17, 3, 17);
  }
  // 開いた本
  ctx.beginPath();
  ctx.moveTo(64, FLOOR_TOP - 22);
  ctx.quadraticCurveTo(70, FLOOR_TOP - 27, 76, FLOOR_TOP - 23);
  ctx.quadraticCurveTo(82, FLOOR_TOP - 27, 88, FLOOR_TOP - 22);
  ctx.closePath();
  ctx.fillStyle = '#f4ecd6';
  ctx.fill();
  outline(ctx, 0.9);
  // ランプ
  ctx.fillStyle = '#c8a040';
  ctx.fillRect(93, FLOOR_TOP - 30, 2, 8);
  ctx.beginPath();
  ctx.moveTo(88, FLOOR_TOP - 30);
  ctx.lineTo(100, FLOOR_TOP - 30);
  ctx.lineTo(96, FLOOR_TOP - 37);
  ctx.lineTo(92, FLOOR_TOP - 37);
  ctx.closePath();
  ctx.fillStyle = '#3a7a5a';
  ctx.fill();
  outline(ctx, 1);
  // 積まれた本
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.rect(108 - i * 0.8, FLOOR_TOP - 5 - i * 4, 14, 4);
    ctx.fillStyle = ['#b8483e', '#4a6ab0', '#d0a640'][i];
    ctx.fill();
    outline(ctx, 0.8);
  }
  // 絨毯
  ell(ctx, RW / 2, FLOOR_TOP + 6, 34, 4);
  ctx.fillStyle = '#6a2a2a';
  ctx.fill();
  vignette(ctx, 0.35);
}

function artWatchtower(ctx: CanvasRenderingContext2D, lv: number): void {
  // 夕空が見える大きな窓
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#5a626e', 181, 20, 10, 0.07);
  const g = ctx.createLinearGradient(0, 14, 0, 70);
  g.addColorStop(0, '#5a7ab0');
  g.addColorStop(1, '#e8b48a');
  ctx.beginPath();
  ctx.rect(36, 14, 78, 52);
  ctx.fillStyle = g;
  ctx.fill();
  // 遠くの山
  ctx.beginPath();
  ctx.moveTo(36, 66);
  ctx.lineTo(54, 48);
  ctx.lineTo(70, 60);
  ctx.lineTo(88, 44);
  ctx.lineTo(114, 62);
  ctx.lineTo(114, 66);
  ctx.closePath();
  ctx.fillStyle = '#4a5a6a';
  ctx.fill();
  // 窓枠
  ctx.strokeStyle = '#3a3026';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 14, 78, 52);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(75, 14);
  ctx.lineTo(75, 66);
  ctx.stroke();
  ceilingBeam(ctx, '#2e2a26');
  floorBoards(ctx, '#5a4a3a', 181);
  // 望遠鏡（三脚つき）
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(98, FLOOR_TOP);
  ctx.lineTo(104, FLOOR_TOP - 26);
  ctx.lineTo(110, FLOOR_TOP);
  ctx.moveTo(104, FLOOR_TOP - 26);
  ctx.lineTo(104, FLOOR_TOP);
  ctx.stroke();
  ctx.save();
  ctx.translate(104, FLOOR_TOP - 28);
  ctx.rotate(-0.45);
  ctx.beginPath();
  ctx.roundRect(-14, -3, 28, 6, 2);
  ctx.fillStyle = '#c8a040';
  ctx.fill();
  outline(ctx, 1.1);
  ctx.restore();
  // 矢の束と弓
  ctx.beginPath();
  ctx.rect(10, FLOOR_TOP - 26, 12, 26);
  ctx.fillStyle = '#7a5030';
  ctx.fill();
  outline(ctx, 1.1);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = '#d8c8a0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12 + i * 2, FLOOR_TOP - 26);
    ctx.lineTo(12 + i * 2, FLOOR_TOP - 38);
    ctx.stroke();
    ctx.fillStyle = '#e8e4dc';
    ctx.fillRect(11 + i * 2, FLOOR_TOP - 40, 2, 3);
  }
  ctx.strokeStyle = '#6a4020';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(30, FLOOR_TOP - 40, 18, -1.1, 1.1);
  ctx.stroke();
  // 警鐘（レベル2以上）
  if (lv >= 2) {
    ctx.beginPath();
    ctx.moveTo(126, 22);
    ctx.quadraticCurveTo(126, 12, 134, 12);
    ctx.quadraticCurveTo(142, 12, 142, 22);
    ctx.lineTo(144, 26);
    ctx.lineTo(124, 26);
    ctx.closePath();
    ctx.fillStyle = '#d0a040';
    ctx.fill();
    outline(ctx, 1.1);
  }
  // 旗（レベル3）
  if (lv >= 3) {
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(122, 30, 2, 40);
    ctx.beginPath();
    ctx.moveTo(124, 30);
    ctx.lineTo(142, 35);
    ctx.lineTo(124, 41);
    ctx.closePath();
    ctx.fillStyle = '#b83040';
    ctx.fill();
    outline(ctx, 1);
  }
  vignette(ctx, 0.3);
}

function flask(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(x - 2, y - r * 2.2);
  ctx.lineTo(x - 2, y - r * 1.2);
  ctx.arc(x, y - r * 0.2, r, -Math.PI / 2 - 0.4, Math.PI * 1.5 + 0.4, false);
  ctx.lineTo(x + 2, y - r * 2.2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(220,240,255,0.5)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - r * 0.2, r - 1, 0.1, Math.PI - 0.1);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 2, y - r * 2.2);
  ctx.lineTo(x - 2, y - r * 1.2);
  ctx.arc(x, y - r * 0.2, r, -Math.PI / 2 - 0.4, Math.PI * 1.5 + 0.4, false);
  ctx.lineTo(x + 2, y - r * 2.2);
  outline(ctx, 1);
}

function artAlchemy(ctx: CanvasRenderingContext2D, lv: number): void {
  bricks(ctx, 0, 0, RW, FLOOR_TOP, '#3e5a52', 191, 22, 11, 0.08);
  ceilingBeam(ctx, '#22302a');
  floorTiles(ctx, '#4a4a42', '#3e3e38');
  // 棚と薬びん
  for (const sy of [26, 50]) {
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(6, sy, 44, 4);
    outline(ctx, 0.8);
  }
  const cols = ['#e05a8a', '#5ae0a0', '#e0c050', '#7a8aff', '#ff8a4a'];
  for (let i = 0; i < 5; i++) flask(ctx, 12 + i * 8.5, 26, 2.8 + hash(i * 3) * 1.2, cols[i]);
  for (let i = 0; i < 4; i++) flask(ctx, 14 + i * 10, 50, 3 + hash(i * 5 + 2) * 1.4, cols[(i + 2) % 5]);
  // 大釜
  const cx = RW / 2 + 8;
  ctx.beginPath();
  ctx.moveTo(cx - 24, FLOOR_TOP - 30);
  ctx.quadraticCurveTo(cx - 26, FLOOR_TOP - 4, cx, FLOOR_TOP - 4);
  ctx.quadraticCurveTo(cx + 26, FLOOR_TOP - 4, cx + 24, FLOOR_TOP - 30);
  ctx.closePath();
  ctx.fillStyle = '#2e2e36';
  ctx.fill();
  outline(ctx, 1.5);
  ell(ctx, cx, FLOOR_TOP - 30, 25, 5);
  ctx.fillStyle = '#3a3a44';
  ctx.fill();
  outline(ctx, 1.3);
  ell(ctx, cx, FLOOR_TOP - 30, 21, 3.5);
  ctx.fillStyle = '#4ad08a';
  ctx.fill();
  // 足と火
  ctx.fillStyle = '#22222a';
  ctx.fillRect(cx - 18, FLOOR_TOP - 6, 4, 6);
  ctx.fillRect(cx + 14, FLOOR_TOP - 6, 4, 6);
  // 蒸留器（レベル2以上）
  if (lv >= 2) {
    flask(ctx, RW - 22, FLOOR_TOP - 30, 7, '#a07aff');
    ctx.strokeStyle = '#c8a040';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(RW - 22, FLOOR_TOP - 46);
    ctx.quadraticCurveTo(RW - 10, FLOOR_TOP - 56, RW - 8, FLOOR_TOP - 40);
    ctx.stroke();
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(RW - 34, FLOOR_TOP - 30, 26, 30);
    outline(ctx, 1);
  }
  // 錬成陣（レベル3）
  if (lv >= 3) {
    ctx.strokeStyle = 'rgba(160,255,200,0.6)';
    ctx.lineWidth = 1;
    circ(ctx, 34, 76, 10);
    ctx.stroke();
    starPath(ctx, 34, 76, 9);
    ctx.stroke();
  }
  vignette(ctx, 0.4);
}

function liveLibrary(ctx: CanvasRenderingContext2D, lc: LiveCtx): void {
  const t = lc.t;
  // ランプの灯
  const a = 0.3 + Math.sin(t * 2) * 0.05;
  const g = ctx.createRadialGradient(94, FLOOR_TOP - 28, 1, 94, FLOOR_TOP - 28, 26);
  g.addColorStop(0, `rgba(255,230,150,${a})`);
  g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g;
  circ(ctx, 94, FLOOR_TOP - 28, 26);
  ctx.fill();
  // 司書がいると本がふわふわ飛ぶ
  if (lc.working > 0) {
    for (let i = 0; i < 2; i++) {
      const x = 70 + Math.sin(t * 0.9 + i * 3) * 22;
      const y = 40 + Math.sin(t * 1.3 + i) * 8 + i * 12;
      const flap = Math.sin(t * 8 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y - 2 - flap);
      ctx.lineTo(x - 6, y + 3 - flap * 0.3);
      ctx.closePath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 6, y - 2 - flap);
      ctx.lineTo(x + 6, y + 3 - flap * 0.3);
      ctx.closePath();
      ctx.fillStyle = i ? '#f4ecd6' : '#e8dcc0';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
}

function liveWatchtower(ctx: CanvasRenderingContext2D, lc: LiveCtx): void {
  const t = lc.t;
  // 窓の外を流れる雲と鳥
  for (let i = 0; i < 2; i++) {
    const x = 36 + ((t * 5 + i * 40) % 90) - 10;
    if (x < 34 || x > 108) continue;
    ell(ctx, x, 24 + i * 12, 9, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }
  const bx = 40 + ((t * 12) % 70);
  const by = 36 + Math.sin(t * 2) * 4;
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx - 3, by - 1 - Math.sin(t * 10));
  ctx.lineTo(bx, by);
  ctx.lineTo(bx + 3, by - 1 - Math.sin(t * 10));
  ctx.stroke();
  // 見張り中は望遠鏡のレンズが光る
  if (lc.working > 0 && Math.sin(t * 1.5) > 0.6) {
    starPath(ctx, 115, FLOOR_TOP - 34, 3, t);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function liveAlchemy(ctx: CanvasRenderingContext2D, lc: LiveCtx): void {
  const t = lc.t;
  const cx = RW / 2 + 8;
  // 釜の下の火
  flame(ctx, cx - 6, FLOOR_TOP - 3, 3, t, 0.9);
  flame(ctx, cx + 6, FLOOR_TOP - 3, 3, t + 1, 0.9);
  // ぶくぶく泡
  const n = lc.working > 0 ? 5 : 2;
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.8 + i / n) % 1;
    const x = cx - 14 + hash(i * 7) * 28 + Math.sin(t * 3 + i) * 2;
    const y = FLOOR_TOP - 32 - ph * 26;
    circ(ctx, x, y, 2 + ph * 2.5);
    ctx.fillStyle = `rgba(110,240,170,${0.7 * (1 - ph)})`;
    ctx.fill();
  }
  // 錬成陣が光る
  if (lc.working > 0) {
    const a = 0.15 + Math.abs(Math.sin(t * 2)) * 0.2;
    const g = ctx.createRadialGradient(cx, FLOOR_TOP - 30, 2, cx, FLOOR_TOP - 30, 30);
    g.addColorStop(0, `rgba(120,255,180,${a})`);
    g.addColorStop(1, 'rgba(120,255,180,0)');
    ctx.fillStyle = g;
    circ(ctx, cx, FLOOR_TOP - 30, 30);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- 客室（和室）
function gCirc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}
function gEll(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}
function artGuestroom(ctx: CanvasRenderingContext2D, lv: number): void {
  // 土壁と柱
  ctx.fillStyle = '#d8c49a';
  ctx.fillRect(0, 0, RW, FLOOR_TOP);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(120,90,50,${0.05 + hash(i * 3) * 0.06})`;
    ctx.fillRect(hash(i * 7) * RW, hash(i * 11) * FLOOR_TOP, 3, 2);
  }
  ctx.fillStyle = '#6a4a2a';
  for (const x of [0, 52, RW - 6]) ctx.fillRect(x, 0, 6, FLOOR_TOP);
  ctx.fillRect(0, 10, RW, 5);
  ceilingBeam(ctx, '#4a3220');
  // 障子窓
  ctx.beginPath();
  ctx.rect(62, 20, 50, 40);
  ctx.fillStyle = '#f6efdc';
  ctx.fill();
  ctx.strokeStyle = '#7a5a3a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(62 + i * 12.5, 20);
    ctx.lineTo(62 + i * 12.5, 60);
    ctx.stroke();
  }
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(62, 20 + i * 13.3);
    ctx.lineTo(112, 20 + i * 13.3);
    ctx.stroke();
  }
  // 床の間と掛け軸
  ctx.fillStyle = '#c8b080';
  ctx.fillRect(8, 16, 42, FLOOR_TOP - 16);
  ctx.beginPath();
  ctx.rect(20, 22, 18, 44);
  ctx.fillStyle = '#f4ecd8';
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#6a4a2a';
  ctx.fillRect(18, 20, 22, 3);
  ctx.fillRect(18, 65, 22, 3);
  // 掛け軸の「湯」
  ctx.fillStyle = '#3a2a2a';
  ctx.font = 'bold 13px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('湯', 29, 42);
  // 生け花
  ctx.beginPath();
  ctx.rect(24, FLOOR_TOP - 12, 10, 8);
  ctx.fillStyle = '#5a7aa0';
  ctx.fill();
  outline(ctx, 0.9);
  ctx.strokeStyle = '#4a7a3a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(29, FLOOR_TOP - 12);
  ctx.quadraticCurveTo(26, FLOOR_TOP - 22, 22, FLOOR_TOP - 26);
  ctx.moveTo(29, FLOOR_TOP - 12);
  ctx.quadraticCurveTo(33, FLOOR_TOP - 20, 36, FLOOR_TOP - 24);
  ctx.stroke();
  gCirc(ctx, 22, FLOOR_TOP - 26, 2.2);
  ctx.fillStyle = '#e05a7a';
  ctx.fill();
  gCirc(ctx, 36, FLOOR_TOP - 24, 2);
  ctx.fill();
  // 畳
  ctx.fillStyle = '#b8b46a';
  ctx.fillRect(0, FLOOR_TOP, RW, RH - FLOOR_TOP);
  ctx.strokeStyle = 'rgba(90,80,30,0.5)';
  ctx.lineWidth = 0.8;
  for (let x = 0; x < RW; x += 37) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_TOP);
    ctx.lineTo(x, RH);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a4a2a';
  ctx.fillRect(0, FLOOR_TOP, RW, 1.5);
  // ふとん（レベルで増える）
  const futons = lv >= 3 ? 3 : lv >= 2 ? 2 : 1;
  const fcol = ['#e86a6a', '#6a8ae0', '#e0a040'];
  for (let i = 0; i < futons; i++) {
    const x = 60 + i * 28;
    ctx.beginPath();
    ctx.roundRect(x, FLOOR_TOP - 7, 26, 7, 2);
    ctx.fillStyle = '#f8f4ec';
    ctx.fill();
    outline(ctx, 1);
    ctx.beginPath();
    ctx.roundRect(x + 7, FLOOR_TOP - 10, 19, 6, 2.5);
    ctx.fillStyle = fcol[i];
    ctx.fill();
    outline(ctx, 1);
    gEll(ctx, x + 4, FLOOR_TOP - 8, 3.5, 2);
    ctx.fillStyle = '#fffaf0';
    ctx.fill();
    outline(ctx, 0.8);
  }
  // ちゃぶ台とお茶
  if (futons < 3) {
    const tx = 130;
    ctx.beginPath();
    ctx.ellipse(tx, FLOOR_TOP - 10, 12, 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a4a26';
    ctx.fill();
    outline(ctx, 1);
    ctx.fillStyle = '#5a3418';
    ctx.fillRect(tx - 8, FLOOR_TOP - 9, 2, 9);
    ctx.fillRect(tx + 6, FLOOR_TOP - 9, 2, 9);
    ctx.beginPath();
    ctx.roundRect(tx - 3, FLOOR_TOP - 17, 6, 6, 1.5);
    ctx.fillStyle = '#e8e4d8';
    ctx.fill();
    outline(ctx, 0.8);
  }
  // ちょうちん
  ctx.beginPath();
  ctx.ellipse(RW - 16, 30, 6, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f4e0b0';
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#3a2a2a';
  ctx.fillRect(RW - 19, 21, 6, 2);
  ctx.fillRect(RW - 19, 37, 6, 2);
  vignette(ctx, 0.28);
}

function liveGuestroom(ctx: CanvasRenderingContext2D, lv: number, lc: LiveCtx): void {
  const t = lc.t;
  // ちょうちんの灯
  const a = 0.28 + Math.sin(t * 2.4) * 0.05;
  const g = ctx.createRadialGradient(RW - 16, 30, 2, RW - 16, 30, 26);
  g.addColorStop(0, `rgba(255,220,150,${a})`);
  g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  gCirc(ctx, RW - 16, 30, 26);
  ctx.fill();
  // お茶の湯気
  if (lv < 3) steam(ctx, 130, FLOOR_TOP - 18, t, 2, '#ffffff', 6);
  // 障子に映る夕日（一日の進み具合）
  ctx.fillStyle = `rgba(255,170,90,${0.12 * lc.dayProgress})`;
  ctx.fillRect(62, 20, 50, 40);
}

const ART: Record<FacilityKey, (ctx: CanvasRenderingContext2D, lv: number) => void> = {
  bed: artBed,
  farm: artFarm,
  kitchen: artKitchen,
  onsen: artOnsen,
  guestroom: artGuestroom,
  training: artTraining,
  lab: artLab,
  trapshop: artTrapshop,
  mine: artMine,
  treasury: artTreasury,
  prison: artPrison,
  casino: artCasino,
  haunted: artHaunted,
  graveyard: artGraveyard,
  library: artLibrary,
  watchtower: artWatchtower,
  alchemy: artAlchemy,
};

/** 部屋の静的な内装を描く（左上が原点） */
export function paintRoomArt(ctx: CanvasRenderingContext2D, key: RoomArtKey, level: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, RW, RH);
  ctx.clip();
  if (key === 'empty') artEmpty(ctx);
  else if (key === 'rubble') artRubble(ctx, false);
  else if (key === 'locked') artRubble(ctx, true);
  else {
    ART[key](ctx, level);
    vignette(ctx, 0.28);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- キャッシュ
export class RoomArtCache {
  private map = new Map<string, HTMLCanvasElement>();
  scale = 2;

  setScale(s: number): void {
    if (Math.abs(s - this.scale) < 0.01) return;
    this.scale = s;
    this.map.clear();
  }

  clear(): void {
    this.map.clear();
  }

  get(key: RoomArtKey, level: number): HTMLCanvasElement {
    const k = `${key}:${level}`;
    let c = this.map.get(k);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil(RW * this.scale);
      c.height = Math.ceil(RH * this.scale);
      const ctx = c.getContext('2d')!;
      ctx.scale(this.scale, this.scale);
      paintRoomArt(ctx, key, level);
      this.map.set(k, c);
    }
    return c;
  }
}

// ---------------------------------------------------------------- 動く部分（ワールド座標、部屋の左上 x0,y0）
export interface LiveCtx {
  t: number;
  dayProgress: number; // 0..1（朝→夕方）
  gold: number;
  working: number; // 働いている人数
  prisoners: { x: number; cls: string }[];
}

export function drawRoomLive(ctx: CanvasRenderingContext2D, r: Room, x0: number, y0: number, lc: LiveCtx): void {
  if (r.kind !== 'facility' || !r.facility || r.build > 0) return;
  const t = lc.t;
  ctx.save();
  ctx.translate(x0, y0);
  switch (r.facility) {
    case 'farm':
      liveFarm(ctx, r.level, lc);
      break;
    case 'guestroom':
      liveGuestroom(ctx, r.level, lc);
      break;
    case 'kitchen': {
      // かまどの火と湯気
      flame(ctx, 26, 98, 8, t, 1);
      steam(ctx, 26, 50, t, 3, '#ffffff');
      // 泡
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.3 + i * 0.37) % 1;
        circ(ctx, 16 + i * 9, 56 - ph * 3, 1.5 + ph * 1.5);
        ctx.fillStyle = `rgba(160,240,120,${1 - ph})`;
        ctx.fill();
      }
      break;
    }
    case 'onsen': {
      steam(ctx, RW / 2 - 20, FLOOR_TOP - 16, t, 5, '#ffffff', 40);
      if (r.level >= 3) {
        ctx.strokeStyle = 'rgba(140,220,240,0.9)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(RW - 30, 66);
        ctx.quadraticCurveTo(RW - 40, 70 + Math.sin(t * 9) * 1, RW - 42, FLOOR_TOP - 12);
        ctx.stroke();
      }
      break;
    }
    case 'lab': {
      // 水晶玉
      const glow = 0.6 + Math.sin(t * 2.4) * 0.25;
      const g = ctx.createRadialGradient(RW - 14, FLOOR_TOP - 38, 1, RW - 14, FLOOR_TOP - 38, 16);
      g.addColorStop(0, `rgba(200,170,255,${glow})`);
      g.addColorStop(1, 'rgba(160,120,255,0)');
      ctx.fillStyle = g;
      circ(ctx, RW - 14, FLOOR_TOP - 38, 16);
      ctx.fill();
      circ(ctx, RW - 14, FLOOR_TOP - 38, 7.5);
      ctx.fillStyle = '#c8b0ff';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      circ(ctx, RW - 16.5, FLOOR_TOP - 41, 2);
      ctx.fill();
      // フラスコの泡
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.8 + i * 0.29) % 1;
        const fx = [66, 80, 94][i % 3];
        circ(ctx, fx + Math.sin(ph * 9 + i) * 1.5, FLOOR_TOP - 40 - ph * 14, 1.2 + ph);
        ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - ph)})`;
        ctx.fill();
      }
      break;
    }
    case 'trapshop':
      if (lc.working > 0) {
        for (let i = 0; i < 5; i++) {
          const ph = (t * 2.2 + i * 0.21) % 1;
          ctx.strokeStyle = `rgba(255,210,90,${1 - ph})`;
          ctx.lineWidth = 1.2;
          const a = -0.4 - i * 0.5;
          ctx.beginPath();
          ctx.moveTo(97 + Math.cos(a) * ph * 14, FLOOR_TOP - 20 + Math.sin(a) * ph * 12);
          ctx.lineTo(97 + Math.cos(a) * (ph * 14 + 4), FLOOR_TOP - 20 + Math.sin(a) * (ph * 12 + 3));
          ctx.stroke();
        }
      }
      break;
    case 'mine':
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.7 + i * 0.25) % 1;
        if (ph > 0.3) continue;
        const sx = 14 + hash(i * 17 + 3) * (RW - 28);
        const sy = 16 + hash(i * 19 + 5) * 60;
        starPath(ctx, sx, sy, 3 * Math.sin((ph / 0.3) * Math.PI), t);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      break;
    case 'treasury':
      liveTreasury(ctx, lc);
      break;
    case 'casino':
      liveCasino(ctx, lc);
      break;
    case 'haunted':
      liveHaunted(ctx, lc);
      break;
    case 'graveyard':
      liveGraveyard(ctx, lc);
      break;
    case 'library':
      liveLibrary(ctx, lc);
      break;
    case 'watchtower':
      liveWatchtower(ctx, lc);
      break;
    case 'alchemy':
      liveAlchemy(ctx, lc);
      break;
    case 'training':
      if (lc.working > 0) {
        // わら人形に一撃が入るたびに衝撃マーク
        const ph = (t * 1.6) % 1;
        if (ph < 0.28) {
          const k = ph / 0.28;
          const cx = RW - 26;
          const cy = 76;
          ctx.save();
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = '#fff4b0';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            const r0 = 8 + k * 6;
            const r1 = 13 + k * 10;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
            ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      break;
    case 'bed': {
      // ろうそくの炎
      flame(ctx, 12, 18, 3, t, 0.6);
      flame(ctx, RW - 12, 18, 3, t + 1, 0.6);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/** 手前のレイヤー（キャラクターの上に描く）：湯船の水面、牢屋の格子 */
export function drawRoomFront(ctx: CanvasRenderingContext2D, r: Room, x0: number, y0: number, t: number): void {
  if (r.kind !== 'facility' || !r.facility || r.build > 0) return;
  if (r.facility === 'onsen') {
    const px0 = x0 + (r.level >= 2 ? 10 : 20);
    const px1 = x0 + (r.level >= 2 ? RW - 10 : RW - 24);
    const top = y0 + FLOOR_TOP - 10;
    ctx.beginPath();
    ctx.moveTo(px0, top);
    for (let x = px0; x <= px1; x += 6) ctx.lineTo(x, top + Math.sin(x * 0.3 + t * 3) * 1.2);
    ctx.lineTo(px1, y0 + RH - 2);
    ctx.lineTo(px0, y0 + RH - 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(70,190,205,0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,250,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = px0; x <= px1; x += 6) {
      const y = top + Math.sin(x * 0.3 + t * 3) * 1.2;
      if (x === px0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 手前の岩
    for (let x = px0 - 6; x < px1 + 4; x += 15) {
      ell(ctx, x + 6, y0 + RH - 4, 8, 5);
      ctx.fillStyle = shade('#7a7a84', (hash(x * 7) - 0.5) * 0.25);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (r.facility === 'prison') {
    const bx0 = x0 + 44;
    const bx1 = x0 + RW - 4;
    ctx.fillStyle = '#3a3a44';
    ctx.fillRect(bx0, y0 + 10, bx1 - bx0, 4);
    ctx.fillRect(bx0, y0 + RH - 14, bx1 - bx0, 3);
    for (let x = bx0; x <= bx1; x += 9) {
      ctx.beginPath();
      ctx.rect(x - 1.3, y0 + 10, 2.6, RH - 20);
      ctx.fillStyle = '#5a5a66';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,25,0.8)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    // 錠前
    ctx.beginPath();
    ctx.roundRect(bx0 + 2, y0 + 58, 7, 8, 1.5);
    ctx.fillStyle = '#c9a03a';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function liveFarm(ctx: CanvasRenderingContext2D, lv: number, lc: LiveCtx): void {
  const t = lc.t;
  const grow = 0.45 + 0.55 * Math.min(1, lc.dayProgress * 1.1);
  // 育成ランプの光
  const n = lv >= 2 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const x = lv >= 2 ? 30 + i * 45 : 45 + i * 60;
    const g = ctx.createLinearGradient(0, 20, 0, FLOOR_TOP);
    g.addColorStop(0, 'rgba(220,140,255,0.35)');
    g.addColorStop(1, 'rgba(220,140,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 8, 20);
    ctx.lineTo(x + 8, 20);
    ctx.lineTo(x + 26, FLOOR_TOP - 6);
    ctx.lineTo(x - 26, FLOOR_TOP - 6);
    ctx.closePath();
    ctx.fill();
    circ(ctx, x, 20, 3);
    ctx.fillStyle = '#ffd0ff';
    ctx.fill();
  }
  // 作物
  const kinds = ['cabbage', 'pumpkin', 'mandrake', 'cabbage', 'pumpkin', 'mandrake', 'cabbage'];
  const cnt = lv === 1 ? 5 : lv === 2 ? 6 : 7;
  for (let i = 0; i < cnt; i++) {
    const x = 14 + (i * (RW - 28)) / (cnt - 1);
    const y = FLOOR_TOP - 7;
    const s = grow * (0.85 + hash(i * 5) * 0.3);
    const sway = Math.sin(t * 2 + i) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.scale(s, s);
    const k = kinds[i % kinds.length];
    if (k === 'cabbage') {
      for (const [lx, ly, r, c] of [
        [-5, -6, 6, '#7a3aa0'],
        [5, -6, 6, '#8a4ab0'],
        [0, -9, 7, '#9a5ac0'],
      ] as [number, number, number, string][]) {
        circ(ctx, lx, ly, r);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.strokeStyle = '#d0a0f0';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(0, -12);
      ctx.stroke();
    } else if (k === 'pumpkin') {
      ell(ctx, 0, -6, 8, 6.5);
      ctx.fillStyle = '#f08a2a';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(1, -15);
      ctx.strokeStyle = '#4a8a3a';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 顔
      ctx.fillStyle = '#5a2a0a';
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(-2, -5.5);
      ctx.lineTo(-5.5, -5.5);
      ctx.closePath();
      ctx.moveTo(4, -8);
      ctx.lineTo(5.5, -5.5);
      ctx.lineTo(2, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, -3.5);
      ctx.quadraticCurveTo(0, -1, 4, -3.5);
      ctx.strokeStyle = '#5a2a0a';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // マンドラゴラの葉
      for (const a of [-0.6, 0, 0.6]) {
        ctx.save();
        ctx.rotate(a + Math.sin(t * 3 + i) * 0.1);
        ell(ctx, 0, -9, 2.6, 8);
        ctx.fillStyle = '#5ab04a';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }
      // ちょっと顔を出す
      ell(ctx, 0, -1, 4, 3);
      ctx.fillStyle = '#e0c090';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      circ(ctx, -1.4, -1.5, 0.6);
      ctx.fill();
      circ(ctx, 1.4, -1.5, 0.6);
      ctx.fill();
    }
    ctx.restore();
  }
  if (lv >= 3) {
    for (let i = 0; i < 6; i++) {
      const ph = (t * 1.5 + i / 6) % 1;
      circ(ctx, RW / 2 + Math.cos(i) * ph * 30, 64 + ph * 30, 1.2);
      ctx.fillStyle = `rgba(160,220,255,${1 - ph})`;
      ctx.fill();
    }
  }
}

function liveTreasury(ctx: CanvasRenderingContext2D, lc: LiveCtx): void {
  const t = lc.t;
  // 所持金に応じて金貨の山が育つ
  const h = Math.min(34, 6 + Math.log10(Math.max(10, lc.gold)) * 7.5 + Math.max(0, lc.gold - 1500) / 300);
  for (const [cx, w] of [
    [RW / 2 - 2, 30],
    [RW / 2 + 30, 16],
  ] as [number, number][]) {
    const hh = cx === RW / 2 - 2 ? h : h * 0.55;
    ctx.beginPath();
    ctx.moveTo(cx - w, FLOOR_TOP + 1);
    ctx.quadraticCurveTo(cx, FLOOR_TOP - hh * 2 + 1, cx + w, FLOOR_TOP + 1);
    ctx.closePath();
    ctx.fillStyle = '#f2c43a';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#ffe58a';
    for (let i = 0; i < 6; i++) {
      const px = cx - w * 0.6 + hash(i * 3 + w) * w * 1.2;
      const py = FLOOR_TOP - hash(i * 7 + w) * hh * 0.9;
      ell(ctx, px, py, 2.6, 1.3);
      ctx.fill();
    }
  }
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.9 + i * 0.27) % 1;
    if (ph > 0.35) continue;
    const sx = RW / 2 - 26 + hash(i * 13) * 60;
    const sy = FLOOR_TOP - 6 - hash(i * 17) * h;
    starPath(ctx, sx, sy, 3.2 * Math.sin((ph / 0.35) * Math.PI), 0);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

export function flame(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, a = 1): void {
  const f = Math.sin(t * 17 + x) * 0.15 + Math.sin(t * 29 + x * 2) * 0.1;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= a;
  ctx.beginPath();
  ctx.moveTo(0, -s * (1.9 + f));
  ctx.quadraticCurveTo(s * 1.1, -s * 0.4, s * 0.6, s * 0.4);
  ctx.quadraticCurveTo(0, s * 0.9, -s * 0.6, s * 0.4);
  ctx.quadraticCurveTo(-s * 1.1, -s * 0.4, 0, -s * (1.9 + f));
  ctx.fillStyle = '#ff7a2a';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -s * (1.1 + f));
  ctx.quadraticCurveTo(s * 0.55, -s * 0.1, s * 0.3, s * 0.35);
  ctx.quadraticCurveTo(0, s * 0.6, -s * 0.3, s * 0.35);
  ctx.quadraticCurveTo(-s * 0.55, -s * 0.1, 0, -s * (1.1 + f));
  ctx.fillStyle = '#ffe066';
  ctx.fill();
  ctx.restore();
}

export function steam(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, n: number, color: string, spread = 14): void {
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.35 + i / n) % 1;
    const sx = x + (hash(i * 7) - 0.5) * spread + Math.sin(ph * 6 + i) * 4 + (i * spread) / n;
    const sy = y - ph * 34;
    ctx.globalAlpha = 0.45 * Math.sin(ph * Math.PI);
    circ(ctx, sx, sy, 3 + ph * 6);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- 工事・火事・罠
export function drawConstruction(ctx: CanvasRenderingContext2D, r: Room, x0: number, y0: number, t: number, ghost: HTMLCanvasElement | null): void {
  ctx.save();
  ctx.translate(x0, y0);
  if (ghost) {
    ctx.globalAlpha = 0.35;
    ctx.drawImage(ghost, 0, 0, RW, RH);
    ctx.globalAlpha = 1;
  }
  // 足場
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 3;
  for (const x of [14, RW / 2, RW - 14]) {
    ctx.beginPath();
    ctx.moveTo(x, 10);
    ctx.lineTo(x, FLOOR_TOP + 4);
    ctx.stroke();
  }
  for (const y of [36, 72]) {
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(RW - 8, y);
    ctx.stroke();
  }
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, 36);
  ctx.lineTo(RW / 2, 72);
  ctx.moveTo(RW / 2, 36);
  ctx.lineTo(RW - 14, 72);
  ctx.stroke();
  // 板
  for (const y of [36, 72]) {
    ctx.beginPath();
    ctx.rect(10, y - 4, RW - 20, 4);
    ctx.fillStyle = '#b08850';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  // 工事中の看板
  ctx.save();
  ctx.translate(RW / 2, 54);
  ctx.rotate(Math.sin(t * 2) * 0.03);
  rr(ctx, -24, -9, 48, 18, 3);
  ctx.fillStyle = '#ffd447';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#2a1d2e';
  for (let i = -4; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(-24 + i * 10, 9);
    ctx.lineTo(-19 + i * 10, 9);
    ctx.lineTo(-9 + i * 10, -9);
    ctx.lineTo(-14 + i * 10, -9);
    ctx.closePath();
    ctx.globalAlpha = 0.18;
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2a1d2e';
  ctx.font = 'bold 9px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(r.buildKind === 'clear' ? '撤去中' : '工事中', 0, 0.5);
  ctx.restore();
  // 進捗バー
  const prog = r.buildTotal > 0 ? 1 - r.build / r.buildTotal : 0;
  rr(ctx, 20, FLOOR_TOP - 14, RW - 40, 7, 3.5);
  ctx.fillStyle = 'rgba(20,10,30,0.7)';
  ctx.fill();
  rr(ctx, 21, FLOOR_TOP - 13, (RW - 42) * prog, 5, 2.5);
  ctx.fillStyle = '#7ae07a';
  ctx.fill();
  // 砂ぼこり
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.8 + i / 5) % 1;
    ctx.globalAlpha = 0.4 * (1 - ph);
    circ(ctx, 20 + hash(i * 9) * (RW - 40) + ph * 6, FLOOR_TOP - ph * 20, 4 + ph * 6);
    ctx.fillStyle = '#d8c8b0';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawFire(ctx: CanvasRenderingContext2D, x0: number, y0: number, t: number, intensity: number): void {
  ctx.save();
  ctx.translate(x0, y0);
  ctx.fillStyle = `rgba(255,90,30,${0.22 * intensity})`;
  ctx.fillRect(0, 0, RW, RH);
  for (let i = 0; i < 7; i++) {
    const x = 10 + i * 21 + Math.sin(t * 3 + i) * 3;
    flame(ctx, x, FLOOR_TOP + 2, 9 + hash(i * 5) * 7 + Math.sin(t * 8 + i) * 2, t + i, 0.95);
  }
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.5 + i / 6) % 1;
    ctx.globalAlpha = 0.5 * (1 - ph);
    circ(ctx, 20 + hash(i * 13) * (RW - 40) + Math.sin(ph * 5) * 8, FLOOR_TOP - 30 - ph * 70, 8 + ph * 14);
    ctx.fillStyle = '#3a2a30';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawDirt(ctx: CanvasRenderingContext2D, x0: number, y0: number, dirt: number, t: number): void {
  if (dirt < 35) return;
  const a = Math.min(1, (dirt - 35) / 50);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.globalAlpha = a * 0.6;
  for (let i = 0; i < 5; i++) {
    ell(ctx, 16 + hash(i * 7) * (RW - 32), FLOOR_TOP + 2 + hash(i) * 6, 8 + hash(i * 3) * 8, 2.5);
    ctx.fillStyle = '#4a3a20';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (dirt > 65) {
    for (let i = 0; i < 3; i++) {
      const fx = 40 + i * 30 + Math.sin(t * 5 + i * 2) * 12;
      const fy = 70 + Math.cos(t * 7 + i) * 8;
      circ(ctx, fx, fy, 1.3);
      ctx.fillStyle = '#1a1a1a';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ell(ctx, fx - 1, fy - 1.5, 1.2, 0.7, Math.sin(t * 60) * 0.5);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawTrapMark(ctx: CanvasRenderingContext2D, trap: string, armed: boolean, x0: number, y0: number, t: number): void {
  ctx.save();
  ctx.translate(x0 + RW / 2, y0);
  ctx.globalAlpha = armed ? 1 : 0.45;
  switch (trap) {
    case 'spike':
      ctx.beginPath();
      ctx.rect(-16, FLOOR_TOP + 1, 32, 3);
      ctx.fillStyle = '#6a6a74';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#2a2a34';
      for (let i = 0; i < 6; i++) ctx.fillRect(-14 + i * 5, FLOOR_TOP + 2, 2, 1);
      break;
    case 'rock':
      // 天井の網に入った岩
      ctx.strokeStyle = '#8a7a5a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.quadraticCurveTo(0, 28, 14, 8);
      ctx.stroke();
      for (const [rx, ry] of [
        [-6, 12],
        [3, 14],
        [-1, 9],
        [8, 10],
      ]) {
        circ(ctx, rx, ry, 4);
        ctx.fillStyle = '#7a7080';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      break;
    case 'sticky':
      ell(ctx, 0, FLOOR_TOP + 3, 20, 3);
      ctx.fillStyle = 'rgba(120,220,90,0.75)';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ell(ctx, -6, FLOOR_TOP + 2, 4, 1);
      ctx.fill();
      break;
    case 'flame':
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(s * 40 - 4, FLOOR_TOP - 10, 8, 10, 2);
        ctx.fillStyle = '#5a5a64';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        if (armed) {
          circ(ctx, s * 40, FLOOR_TOP - 12, 1.6 + Math.sin(t * 9) * 0.4);
          ctx.fillStyle = '#5ab0ff';
          ctx.fill();
        }
      }
      break;
  }
  ctx.restore();
}

/** 好感度の高い部屋に浮かぶハート（シナジー表示） */
export function drawSynergyHeart(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, bad: boolean): void {
  const s = 1 + Math.sin(t * 3) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (bad) {
    ctx.strokeStyle = '#7a6a9a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(4, 4);
    ctx.moveTo(4, -4);
    ctx.lineTo(-4, 4);
    ctx.stroke();
  } else {
    heartPath(ctx, 0, 0, 5);
    ctx.fillStyle = '#ff7aa8';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

export function roomLightSpots(r: Room): { dx: number; dy: number; rad: number; color: string }[] {
  if (r.kind !== 'facility' || r.build > 0) return [{ dx: RW / 2, dy: 30, rad: 60, color: '#ffcf8a' }];
  switch (r.facility) {
    case 'kitchen':
      return [
        { dx: 26, dy: 90, rad: 55, color: '#ff9a4a' },
        { dx: 104, dy: 60, rad: 60, color: '#ffcf8a' },
      ];
    case 'onsen':
      return [
        { dx: 36, dy: 62, rad: 50, color: '#ff8a6a' },
        { dx: RW - 36, dy: 62, rad: 50, color: '#ff8a6a' },
      ];
    case 'guestroom':
      return [{ dx: RW - 16, dy: 30, rad: 55, color: '#ffd89a' }];
    case 'lab':
      return [{ dx: RW - 14, dy: FLOOR_TOP - 38, rad: 70, color: '#c8a0ff' }];
    case 'farm':
      return [
        { dx: 45, dy: 40, rad: 55, color: '#e0a0ff' },
        { dx: 105, dy: 40, rad: 55, color: '#e0a0ff' },
      ];
    case 'mine':
      return [{ dx: RW / 2, dy: 28, rad: 70, color: '#ffcf6a' }];
    case 'treasury':
      return [{ dx: RW / 2, dy: 80, rad: 70, color: '#ffe08a' }];
    case 'prison':
      return [{ dx: 105, dy: 30, rad: 40, color: '#a8b8ff' }];
    case 'casino':
      return [
        { dx: 22, dy: 60, rad: 50, color: '#ff8aa8' },
        { dx: RW - 30, dy: 44, rad: 60, color: '#ffe08a' },
      ];
    case 'haunted':
      return [
        { dx: 18, dy: 96, rad: 40, color: '#ffa04a' },
        { dx: RW - 18, dy: 96, rad: 40, color: '#ffa04a' },
      ];
    case 'library':
      return [{ dx: 94, dy: FLOOR_TOP - 30, rad: 60, color: '#ffd98a' }];
    case 'watchtower':
      return [{ dx: 75, dy: 40, rad: 70, color: '#ffd0a0' }];
    case 'alchemy':
      return [{ dx: RW / 2 + 8, dy: FLOOR_TOP - 30, rad: 60, color: '#8affc0' }];
    case 'graveyard':
      return [
        { dx: 90, dy: 64, rad: 60, color: '#9affd0' },
        { dx: RW - 30, dy: 24, rad: 40, color: '#f4ecc8' },
      ];
    default:
      return [
        { dx: 12, dy: 18, rad: 55, color: '#ffcf8a' },
        { dx: RW - 12, dy: 18, rad: 55, color: '#ffcf8a' },
      ];
  }
}

export { mix };

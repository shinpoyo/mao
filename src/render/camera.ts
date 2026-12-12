// カメラ：ワールド座標（城の断面図）と画面座標の変換、パン・ズーム・揺れ。
import { CASTLE_W, THRONE_FLOOR, THRONE_H, X_OUT, floorY } from '../sim/layout';

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** 城全体が収まる箱（初期表示・全体表示用：門前の日よけ・営業中看板から屋根の尖塔・旗・煙突まで収める） */
export const CASTLE_BOX = { x0: -125, x1: CASTLE_W + 55, y0: floorY(THRONE_FLOOR) - THRONE_H - 224, y1: 42 };
/** カメラが動ける範囲 */
export const WORLD_BOX = { x0: X_OUT - 120, x1: CASTLE_W + 260, y0: floorY(THRONE_FLOOR) - THRONE_H - 420, y1: 110 };

export class Camera {
  x = CASTLE_W / 2;
  y = -400;
  zoom = 0.6;
  tx = this.x;
  ty = this.y;
  tz = this.zoom;
  w = 800;
  h = 600;
  insets: Insets = { top: 0, bottom: 0, left: 0, right: 0 };
  minZoom = 0.25;
  maxZoom = 2.4;
  shakeAmp = 0;
  shakeX = 0;
  shakeY = 0;
  private shakeT = 0;
  private fitted = true;
  /** 追尾対象（襲撃中の先頭の勇者など） */
  follow: { x: number; y: number; zoom?: number } | null = null;

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.updateLimits();
  }

  setInsets(ins: Insets): void {
    const changed =
      ins.top !== this.insets.top ||
      ins.bottom !== this.insets.bottom ||
      ins.left !== this.insets.left ||
      ins.right !== this.insets.right;
    this.insets = ins;
    this.updateLimits();
    if (changed && this.fitted && !this.follow) this.fit(false);
  }

  private viewW(): number {
    return Math.max(100, this.w - this.insets.left - this.insets.right);
  }

  private viewH(): number {
    return Math.max(100, this.h - this.insets.top - this.insets.bottom);
  }

  /** 画面上でカメラ中心が来る位置 */
  cx(): number {
    return this.insets.left + this.viewW() / 2;
  }

  cy(): number {
    return this.insets.top + this.viewH() / 2;
  }

  fitZoom(): number {
    return Math.min(this.viewW() / (CASTLE_BOX.x1 - CASTLE_BOX.x0), this.viewH() / (CASTLE_BOX.y1 - CASTLE_BOX.y0));
  }

  updateLimits(): void {
    const fz = this.fitZoom();
    this.minZoom = fz * 0.85;
    this.maxZoom = Math.max(fz * 3, 2.2);
    this.tz = Math.min(this.maxZoom, Math.max(this.minZoom, this.tz));
    this.clampTarget();
  }

  fit(immediate = false): void {
    // 城の屋根・旗・煙突・玉座から門前の日よけ・営業中看板までバランスよく一望する
    const wide = this.viewW() > this.viewH() * 1.25;
    this.tz = this.fitZoom() * (wide ? 0.99 : 0.985);
    this.tx = (CASTLE_BOX.x0 + CASTLE_BOX.x1) / 2;
    this.ty = (CASTLE_BOX.y0 + CASTLE_BOX.y1) / 2;
    this.fitted = true;
    this.clampTarget();
    if (immediate) this.snap();
  }

  snap(): void {
    this.x = this.tx;
    this.y = this.ty;
    this.zoom = this.tz;
  }

  lookAt(x: number, y: number, zoom?: number, immediate = false): void {
    this.fitted = false;
    this.tx = x;
    this.ty = y;
    if (zoom !== undefined) this.tz = Math.min(this.maxZoom, Math.max(this.minZoom, zoom));
    this.clampTarget();
    if (immediate) this.snap();
  }

  clampTarget(): void {
    const hw = this.viewW() / 2 / this.tz;
    const hh = this.viewH() / 2 / this.tz;
    const bx0 = WORLD_BOX.x0 + hw;
    const bx1 = WORLD_BOX.x1 - hw;
    const by0 = WORLD_BOX.y0 + hh;
    const by1 = WORLD_BOX.y1 - hh;
    this.tx = bx0 > bx1 ? (WORLD_BOX.x0 + WORLD_BOX.x1) / 2 : Math.min(bx1, Math.max(bx0, this.tx));
    this.ty = by0 > by1 ? (WORLD_BOX.y0 + WORLD_BOX.y1) / 2 : Math.min(by1, Math.max(by0, this.ty));
  }

  /** ドラッグでのパン（画面ピクセル単位） */
  panBy(dxScreen: number, dyScreen: number): void {
    this.follow = null;
    this.fitted = false;
    this.tx -= dxScreen / this.zoom;
    this.ty -= dyScreen / this.zoom;
    this.clampTarget();
    this.x = this.tx;
    this.y = this.ty;
  }

  /** 画面上の点を中心にズーム */
  zoomAt(sx: number, sy: number, factor: number, immediate = true): void {
    this.fitted = false;
    const before = this.screenToWorld(sx, sy);
    const nz = Math.min(this.maxZoom, Math.max(this.minZoom, this.tz * factor));
    this.tz = nz;
    this.tx = before.x - (sx - this.cx()) / nz;
    this.ty = before.y - (sy - this.cy()) / nz;
    this.clampTarget();
    if (immediate) this.snap();
  }

  shake(amp: number): void {
    this.shakeAmp = Math.min(22, Math.max(this.shakeAmp, amp));
  }

  update(dt: number): void {
    if (this.follow) {
      this.tx = this.follow.x;
      this.ty = this.follow.y;
      if (this.follow.zoom) this.tz = Math.min(this.maxZoom, Math.max(this.minZoom, this.follow.zoom));
      this.clampTarget();
    }
    const k = 1 - Math.exp(-dt * 7);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    this.zoom += (this.tz - this.zoom) * k;
    if (Math.abs(this.tz - this.zoom) < 0.0005) this.zoom = this.tz;
    this.shakeT += dt;
    if (this.shakeAmp > 0.05) {
      this.shakeX = Math.sin(this.shakeT * 61) * this.shakeAmp * 0.8 + Math.sin(this.shakeT * 37) * this.shakeAmp * 0.4;
      this.shakeY = Math.cos(this.shakeT * 53) * this.shakeAmp * 0.7;
      this.shakeAmp *= Math.exp(-dt * 7);
    } else {
      this.shakeAmp = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: (wx - this.x) * this.zoom + this.cx() + this.shakeX,
      y: (wy - this.y) * this.zoom + this.cy() + this.shakeY,
    };
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: (sx - this.cx() - this.shakeX) / this.zoom + this.x,
      y: (sy - this.cy() - this.shakeY) / this.zoom + this.y,
    };
  }

  /** 画面に見えているワールド範囲 */
  visible(): { x0: number; y0: number; x1: number; y1: number } {
    const a = this.screenToWorld(0, 0);
    const b = this.screenToWorld(this.w, this.h);
    return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
  }
}

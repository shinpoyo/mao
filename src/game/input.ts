// キャンバスの操作：ドラッグでスクロール、ホイール／ピンチでズーム、タップで選択。
import type { Camera } from '../render/camera';

export interface InputHandlers {
  tap(x: number, y: number): void;
  /** カメラを手で動かした（自動追尾を止める） */
  moved(): void;
  hover?(x: number, y: number): void;
}

interface P {
  id: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  t: number;
}

export class Input {
  private pts = new Map<number, P>();
  private dragging = false;
  private pinch: { d: number; cx: number; cy: number } | null = null;
  private moved = 0;
  enabled = true;

  constructor(
    private el: HTMLCanvasElement,
    private cam: () => Camera,
    private h: InputHandlers,
  ) {
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerup', (e) => this.up(e));
    el.addEventListener('pointercancel', (e) => this.cancel(e));
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') this.cancel(e);
    });
    el.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // iOS Safari のジェスチャー（ページ全体の拡大）を止める
    el.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  private local(e: PointerEvent | WheelEvent): { x: number; y: number } {
    const r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private down(e: PointerEvent): void {
    if (!this.enabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = this.local(e);
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    this.pts.set(e.pointerId, { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t: performance.now() });
    if (this.pts.size === 1) {
      this.dragging = false;
      this.moved = 0;
    } else if (this.pts.size === 2) {
      const [a, b] = [...this.pts.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      this.dragging = true;
    }
  }

  private move(e: PointerEvent): void {
    const p = this.local(e);
    const pt = this.pts.get(e.pointerId);
    if (!pt) {
      if (e.pointerType === 'mouse') this.h.hover?.(p.x, p.y);
      return;
    }
    const dx = p.x - pt.x;
    const dy = p.y - pt.y;
    pt.x = p.x;
    pt.y = p.y;
    const cam = this.cam();
    if (this.pts.size >= 2 && this.pinch) {
      const [a, b] = [...this.pts.values()];
      const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      cam.zoomAt(cx, cy, d / this.pinch.d, true);
      cam.panBy(cx - this.pinch.cx, cy - this.pinch.cy);
      this.pinch = { d, cx, cy };
      this.h.moved();
      return;
    }
    this.moved += Math.abs(dx) + Math.abs(dy);
    const thresh = e.pointerType === 'mouse' ? 5 : 9;
    if (!this.dragging && Math.hypot(p.x - pt.sx, p.y - pt.sy) > thresh) {
      this.dragging = true;
      this.el.classList.add('dragging');
      // しきい値を超えるまでの分もまとめて動かす
      cam.panBy(p.x - pt.sx - dx, p.y - pt.sy - dy);
    }
    if (this.dragging) {
      cam.panBy(dx, dy);
      this.h.moved();
    }
  }

  private up(e: PointerEvent): void {
    const pt = this.pts.get(e.pointerId);
    if (!pt) return;
    this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.pinch = null;
    if (this.pts.size === 0) {
      const wasDrag = this.dragging;
      this.dragging = false;
      this.el.classList.remove('dragging');
      if (!wasDrag && performance.now() - pt.t < 700) this.h.tap(pt.x, pt.y);
    } else {
      // ピンチ後に指が1本残ったら、そこからドラッグ扱い
      for (const q of this.pts.values()) {
        q.sx = q.x;
        q.sy = q.y;
      }
    }
  }

  private cancel(e: PointerEvent): void {
    this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.pinch = null;
    if (this.pts.size === 0) {
      this.dragging = false;
      this.el.classList.remove('dragging');
    }
  }

  private wheel(e: WheelEvent): void {
    e.preventDefault();
    if (!this.enabled) return;
    const p = this.local(e);
    const cam = this.cam();
    if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
      cam.zoomAt(p.x, p.y, k, false);
    } else {
      cam.panBy(-e.deltaX, 0);
    }
    this.h.moved();
  }
}

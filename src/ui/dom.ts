// DOM を手早く組み立てるための小さなヘルパー群。
import { ICONS } from './icons';

type Child = Node | string | number | null | undefined | false;
type Props = Record<string, unknown> & {
  class?: string;
  style?: string;
  text?: string;
  html?: string;
};

/** h('div', {class:'x', onclick: fn}, 子要素...) */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = String(v);
      else if (k === 'style') el.setAttribute('style', String(v));
      else if (k === 'text') el.textContent = String(v);
      else if (k === 'html') el.innerHTML = String(v);
      else if (k.startsWith('on') && typeof v === 'function') {
        el.addEventListener(k.slice(2), v as EventListener);
      } else if (k === 'disabled') (el as HTMLButtonElement).disabled = !!v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  append(el, kids);
  return el;
}

export function append(el: HTMLElement, kids: Child[]): void {
  for (const c of kids) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** アイコン（インラインSVG） */
export function ic(name: keyof typeof ICONS | string, cls = ''): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = `ic ${cls}`.trim();
  s.innerHTML = ICONS[name as keyof typeof ICONS] ?? ICONS.warn;
  s.setAttribute('aria-hidden', 'true');
  return s;
}

/** ボタン（44px以上のタップ領域） */
export function btn(label: Child | Child[], onClick: (e: MouseEvent) => void, cls = '', props: Props = {}): HTMLButtonElement {
  const b = h('button', { class: `btn ${cls}`.trim(), type: 'button', ...props });
  append(b, Array.isArray(label) ? label : [label]);
  b.addEventListener('click', (e) => {
    if (b.disabled) return;
    onClick(e);
  });
  return b;
}

/** ゴールド・資材などのコスト表示 */
export function costTag(gold: number, mat = 0, food = 0): HTMLSpanElement {
  const s = h('span', { class: 'cost' });
  if (gold) append(s, [ic('gold', 'sm'), h('b', { text: fmt(gold) })]);
  if (mat) append(s, [ic('mat', 'sm'), h('b', { text: fmt(mat) })]);
  if (food) append(s, [ic('food', 'sm'), h('b', { text: fmt(food) })]);
  if (!gold && !mat && !food) append(s, [h('b', { text: '無料' })]);
  return s;
}

export function fmt(n: number): string {
  const v = Math.round(n);
  return Math.abs(v) >= 10000 ? `${(v / 1000).toFixed(1)}k` : v.toLocaleString('ja-JP');
}

export function signed(n: number): string {
  const v = Math.round(n);
  return v > 0 ? `+${fmt(v)}` : v < 0 ? `−${fmt(-v)}` : '±0';
}

/** 0〜1 のメーター */
export function meter(cls: string): { el: HTMLDivElement; set: (v: number, label?: string) => void } {
  const fill = h('div', { class: 'meter-fill' });
  const lab = h('span', { class: 'meter-label' });
  const el = h('div', { class: `meter ${cls}` }, fill, lab);
  return {
    el,
    set(v: number, label?: string) {
      const p = Math.max(0, Math.min(1, v));
      fill.style.width = `${(p * 100).toFixed(1)}%`;
      el.classList.toggle('low', p < 0.3);
      if (label !== undefined) lab.textContent = label;
    },
  };
}

export function stars(n: number, max = 3): HTMLSpanElement {
  const s = h('span', { class: 'stars', 'aria-label': `レベル${n}` });
  for (let i = 0; i < max; i++) s.append(ic('star', i < n ? 'sm on' : 'sm off'));
  return s;
}

/** 表示中のビュー。構造が変わったら作り直し、それ以外は bind した更新関数だけを走らせる */
export abstract class View {
  root: HTMLElement;
  private binds: (() => void)[] = [];
  private sig: string | null = null;

  constructor(cls = '') {
    this.root = h('div', { class: `view ${cls}`.trim() });
  }

  /** 構造が変わったかどうかを判定する文字列 */
  abstract signature(): string;
  /** this.root の中身を組み立てる */
  abstract build(): void;

  bind(fn: () => void): void {
    this.binds.push(fn);
    fn();
  }

  update(force = false): void {
    const s = this.signature();
    if (force || s !== this.sig) {
      const sc = this.root.closest('.sheet-body') as HTMLElement | null;
      const top = sc?.scrollTop ?? 0;
      this.binds = [];
      this.root.replaceChildren();
      this.build();
      this.sig = s;
      if (sc) sc.scrollTop = top;
    } else {
      for (const b of this.binds) b();
    }
  }

  /** パネルのタイトル */
  title(): string {
    return '';
  }

  destroy(): void {
    this.binds = [];
  }
}

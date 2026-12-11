// パネル共通の部品
import { FACILITIES } from '../../sim/data/facilities';
import { SPECIES } from '../../sim/data/species';
import { TRAITS } from '../../sim/data/traits';
import { aptitude } from '../../sim/monsters';
import { roomById } from '../../sim/state';
import type { GameState, Monster, Room } from '../../sim/types';
import { h, ic, meter } from '../dom';
import { monsterFace } from '../portraits';

export function roomName(st: GameState, id: number): string {
  if (id < 0) return '玉座の間';
  const r = roomById(st, id);
  if (!r) return '?';
  const name = r.kind === 'facility' && r.facility ? FACILITIES[r.facility].name : r.kind === 'rubble' ? '瓦礫' : '空き部屋';
  return `${r.floor + 1}F ${name}`;
}

export function jobLabel(st: GameState, m: Monster): string {
  if (m.quitting) return '退職予定';
  if (m.job.kind === 'none') return '仕事なし';
  if (m.job.kind === 'guard') return `警備：${roomName(st, m.job.room)}`;
  return roomName(st, m.job.room);
}

export function actLabel(m: Monster): string {
  if (m.injured > 0) return `ケガ（あと${m.injured}日）`;
  switch (m.act) {
    case 'work':
      return '仕事中';
    case 'eat':
      return '食事中';
    case 'bathe':
      return '入浴中';
    case 'rest':
      return '休憩中';
    case 'sleep':
      return '睡眠中';
    case 'guard':
      return '警備中';
    case 'fight':
      return '戦闘中！';
    case 'ko':
      return 'のびている';
    case 'trouble':
      return 'トラブル中！';
    case 'leave':
      return '退職…';
    case 'walk':
    case 'warp':
      return '移動中';
    default:
      return 'ひと休み';
  }
}

/** 適性：◎ ○ △ × */
export function aptMark(m: Monster, r: Room): { mark: string; cls: string; v: number } {
  const v = aptitude(m, r);
  if (v >= 1.25) return { mark: '◎', cls: 'good-t', v };
  if (v >= 0.92) return { mark: '○', cls: '', v };
  if (v >= 0.68) return { mark: '△', cls: 'muted', v };
  return { mark: '×', cls: 'bad-t', v };
}

export function portrait(src: string, cls = ''): HTMLElement {
  return h('div', { class: `portrait ${cls}`.trim() }, h('img', { src, alt: '' }));
}

export function satFace(sat: number): string {
  if (sat >= 75) return 'ごきげん';
  if (sat >= 55) return 'ふつう';
  if (sat >= 35) return '不満';
  return '爆発寸前';
}

/** 魔物の一覧行 */
export function monsterRow(st: GameState, m: Monster, opts: { right?: HTMLElement | string; onclick?: () => void; sel?: boolean; sub?: string } = {}): HTMLButtonElement {
  const sat = meter('sat light');
  sat.set(m.sat / 100, `${Math.round(m.sat)}`);
  const b = h(
    'button',
    { class: `item${opts.sel ? ' sel' : ''}`, type: 'button', onclick: opts.onclick },
    portrait(monsterFace(m, 56), m.rare ? 'sm rare' : 'sm'),
    h(
      'div',
      { class: 'grow col', style: 'gap:3px' },
      h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 'name', text: m.name }), m.rare ? h('span', { class: 'chip rare', text: 'レア' }) : null, h('span', { class: 'meta', text: `${SPECIES[m.species].name} Lv${m.level}` })),
      h('div', { class: 'meta', text: opts.sub ?? jobLabel(st, m) }),
      h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 'tiny muted', style: 'font-weight:800', text: '満足' }), sat.el),
    ),
    typeof opts.right === 'string' ? h('span', { class: 'h4', text: opts.right }) : (opts.right ?? null),
  );
  return b;
}

export function traitChips(m: Monster): HTMLElement {
  // スマホには title のツールチップが出ないので、タップで説明を下に出す
  const wrap = h('div', { class: 'traits' });
  const c = h('div', { class: 'chips' });
  const desc = h('div', { class: 'trait-desc', hidden: true });
  let open = '';
  for (const t of m.traits) {
    const d = TRAITS[t];
    const chip = h('button', {
      type: 'button',
      class: `chip tap ${d.rare ? 'rare' : d.good === true ? 'good' : d.good === false ? 'bad' : 'mixed'}`,
      title: d.desc,
      'aria-label': `${d.name}：${d.desc}`,
      text: d.name,
      onclick: (e: Event) => {
        e.stopPropagation();
        open = open === t ? '' : t;
        desc.textContent = open ? `${d.name}：${d.desc}` : '';
        desc.hidden = !open;
        for (const el of c.querySelectorAll('.chip')) el.classList.toggle('on', el === chip && !!open);
      },
    });
    c.append(chip);
  }
  if (m.traits.length === 0) c.append(h('span', { class: 'chip', text: '特性なし' }));
  wrap.append(c, desc);
  return wrap;
}

export function iconLine(icon: string, text: string, cls = ''): HTMLElement {
  return h('div', { class: `row small ${cls}`.trim(), style: 'gap:6px;font-weight:700' }, ic(icon, 'sm'), h('span', { text }));
}

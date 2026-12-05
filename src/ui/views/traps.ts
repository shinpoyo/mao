// 罠の一覧と、次の襲撃の情報
import { rearmAll } from '../../sim/commands';
import { HERO_CLASSES } from '../../sim/data/heroes';
import { TRAPS } from '../../sim/data/research';
import { facilityRooms, nextRaid } from '../../sim/state';
import { btn, costTag, h, ic, View } from '../dom';
import { heroPortrait, roomThumb } from '../portraits';
import type { UI } from '../ui';
import { roomName } from './common';

export class TrapsView extends View {
  tall = true;
  constructor(private ui: UI) {
    super('traps');
  }

  override title(): string {
    return '罠と守り';
  }

  signature(): string {
    const st = this.ui.st;
    if (!st) return '';
    return st.rooms.map((r) => `${r.trap ?? ''}${r.trapArmed ? 1 : 0}${r.kind[0]}`).join('') + `|${st.floorsOpen}|${facilityRooms(st, 'trapshop').length}|${st.day}|${st.phase === 'raid'}`;
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;

    // 次の襲撃
    const nr = nextRaid(st);
    if (nr) {
      const days = nr.day - st.day;
      const party = h('div', { class: 'row wrap', style: 'gap:4px' });
      const counts = new Map<string, number>();
      for (const p of nr.party) counts.set(p.cls, (counts.get(p.cls) ?? 0) + 1);
      for (const [cls, n] of counts) {
        const def = HERO_CLASSES[cls as keyof typeof HERO_CLASSES];
        party.append(h('div', { class: 'row', style: 'gap:2px' }, h('div', { class: 'portrait sm' }, h('img', { src: heroPortrait(def.key, 3, nr.boss && def.key !== 'novice', 48), alt: '' })), h('span', { class: 'small', style: 'font-weight:800', text: `${def.name}×${n}` })));
      }
      this.root.append(
        h(
          'div',
          { class: `card ${days === 0 ? 'alert' : ''} col`, style: 'gap:8px' },
          h('div', { class: 'row between' }, h('span', { class: 'h3', text: days === 0 ? '今夜、勇者が来ます！' : `次の襲撃：${nr.day}日目（あと${days}日）` }), nr.boss ? h('span', { class: 'chip bad', text: nr.final ? '最終決戦' : 'ボス' }) : null),
          h('div', { class: 'small', style: 'font-weight:800', text: `「${nr.title}」` }),
          party,
          h('div', { class: 'tiny muted', style: 'font-weight:700', text: '勇者は1階の門から入り、各階の部屋を通って最上階の玉座を目指します。盗賊は罠を解除することがあります。' }),
        ),
      );
    }

    if (facilityRooms(st, 'trapshop').length === 0) {
      this.root.append(
        h(
          'div',
          { class: 'card alert col', style: 'gap:8px' },
          h('div', { class: 'h4', text: '罠を仕掛けるには「罠工房」が必要です' }),
          h('div', { class: 'small', text: '罠工房を建てると、部屋ごとに罠を設置できます。働き手がいると罠の威力が上がります。' }),
          btn([ic('build', 'sm'), '施設の一覧へ'], () => this.ui.openTab('castle'), 'small'),
        ),
      );
    }

    // まとめて再装填
    const unarmed = st.rooms.filter((r) => r.trap && !r.trapArmed && r.floor < st.floorsOpen);
    const need = unarmed.reduce((a, r) => a + TRAPS[r.trap!].rearm, 0);
    const installed = st.rooms.filter((r) => r.trap && r.floor < st.floorsOpen).length;
    const power = 1 + st.trapTech / 120 + facilityRooms(st, 'trapshop').reduce((a, r) => a + (r.level - 1) * 0.15, 0);
    const re = btn(['まとめて再装填', costTag(0, need)], () => g.cmd(rearmAll(st)), 'gold');
    this.bind(() => (re.disabled = unarmed.length === 0 || st.phase === 'raid' || st.mat < Math.min(...unarmed.map((r) => TRAPS[r.trap!].rearm))));
    this.root.append(
      h(
        'div',
        { class: 'card col', style: 'gap:8px' },
        h('div', { class: 'statgrid' }, stat('設置数', `${installed}`), stat('要再装填', `${unarmed.length}`), stat('罠の威力', `×${power.toFixed(2)}`)),
        re,
      ),
    );

    // 部屋ごと（勇者の通る順）
    this.root.append(h('div', { class: 'section-title' }, ic('trap', 'sm'), '部屋ごとの罠（勇者が通る順）'));
    const list = h('div', { class: 'list' });
    for (let f = 0; f < st.floorsOpen; f++) {
      const cols = f % 2 === 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
      for (const c of cols) {
        const r = st.rooms.find((x) => x.floor === f && x.col === c);
        if (!r || r.kind === 'rubble') continue;
        const chip = r.trap ? h('span', { class: `chip ${r.trapArmed ? 'good' : 'bad'}`, text: `${TRAPS[r.trap].name}${r.trapArmed ? '' : '（空）'}` }) : h('span', { class: 'chip', text: 'なし' });
        const guards = st.monsters.filter((m) => m.job.kind === 'guard' && m.job.room === r.id).length;
        list.append(
          h(
            'button',
            { class: 'item', type: 'button', onclick: () => this.ui.openRoom(r.id, true) },
            h('div', { class: 'thumb', style: 'width:58px;height:45px' }, h('img', { src: roomThumb(r.kind === 'facility' && r.facility ? r.facility : 'empty', r.level, 64), alt: '' })),
            h('div', { class: 'grow col', style: 'gap:2px' }, h('span', { class: 'name', text: roomName(st, r.id) }), h('span', { class: 'meta', text: guards ? `警備 ${guards}体` : '警備なし' })),
            chip,
          ),
        );
      }
    }
    const throneGuards = st.monsters.filter((m) => m.job.kind === 'guard' && m.job.room === -1).length;
    list.append(h('div', { class: 'card flat row' }, ic('crown'), h('span', { class: 'grow h4', text: '玉座の間（魔王様）' }), h('span', { class: 'chip', text: `警備 ${throneGuards}体` })));
    this.root.append(list);
  }
}

function stat(k: string, v: string): HTMLElement {
  return h('div', { class: 'stat' }, h('span', { class: 'k', text: k }), h('span', { class: 'v', text: v }));
}

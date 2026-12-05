// 施設の一覧（階ごと）と、階の修復
import { B } from '../../sim/balance';
import { floorCost, restoreFloor } from '../../sim/commands';
import { FACILITIES, SYNERGIES } from '../../sim/data/facilities';
import { bedNeed } from '../../sim/monsters';
import { bedsTotal, slotsOf, workersOf } from '../../sim/state';
import type { Room } from '../../sim/types';
import { btn, costTag, h, ic, stars, View } from '../dom';
import { roomThumb } from '../portraits';
import type { UI } from '../ui';

export class CastleView extends View {
  tall = true;
  constructor(private ui: UI) {
    super('castle');
  }

  override title(): string {
    return '魔王城の施設';
  }

  subtitle(): string {
    const st = this.ui.st;
    return st ? `${st.floorsOpen}/5階` : '';
  }

  signature(): string {
    const st = this.ui.st;
    if (!st) return '';
    return st.rooms.map((r) => `${r.kind[0]}${r.facility ?? ''}${r.level}${r.build > 0 ? 'b' : ''}`).join(',') + `|${st.floorsOpen}|${st.phase === 'raid'}`;
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const built = st.rooms.filter((r) => r.kind === 'facility' && r.floor < st.floorsOpen).length;
    const upkeep = built * B.UPKEEP_PER_ROOM;
    this.root.append(
      h(
        'div',
        { class: 'statgrid' },
        stat('施設', `${built}`),
        stat('ベッド', `${bedNeed(st)}/${bedsTotal(st)}`),
        stat('維持費/日', `${upkeep}G`),
        stat('評判', `${Math.round(st.reputation)}`),
      ),
    );
    this.root.append(h('div', { class: 'small muted', text: '部屋をタップすると、建設・強化・配置ができます。城の絵の部屋を直接タップしてもOK。' }));

    // 階の修復
    const cost = floorCost(st);
    if (cost) {
      const b = btn([ic('build', 'sm'), `${st.floorsOpen + 1}階を修復`, costTag(cost[0], cost[1])], () => this.ui.askRestore(st.floorsOpen), 'gold wide');
      this.bind(() => (b.disabled = st.phase === 'raid' || st.gold < cost[0] || st.mat < cost[1]));
      this.root.append(b);
    }

    for (let f = st.floorsOpen - 1; f >= 0; f--) {
      this.root.append(h('div', { class: 'section-title' }, `${f + 1}階`));
      const list = h('div', { class: 'list' });
      for (let c = 0; c < 4; c++) {
        const r = st.rooms.find((x) => x.floor === f && x.col === c);
        if (r) list.append(this.row(r));
      }
      this.root.append(list);
    }

    // 隣接ボーナスのヒント
    const det = h('details', { class: 'card flat' });
    det.append(h('summary', { class: 'h4', style: 'cursor:pointer' }, '隣り合わせの相性（左右に並べると発動）'));
    const box = h('div', { class: 'col', style: 'gap:4px;margin-top:8px' });
    for (const s of SYNERGIES) {
      box.append(h('div', { class: `syn ${s.bad ? 'bad' : 'good'}` }, ic(s.bad ? 'warn' : 'heart', 'sm'), `${FACILITIES[s.a].name}＋${FACILITIES[s.b].name}：${s.name}`));
    }
    det.append(box);
    this.root.append(det);
    void g;
    void restoreFloor;
  }

  private row(r: Room): HTMLElement {
    const st = this.ui.st!;
    const key = r.kind === 'facility' && r.facility ? r.facility : r.kind === 'rubble' ? 'rubble' : 'empty';
    const name = r.kind === 'facility' && r.facility ? FACILITIES[r.facility].name : r.kind === 'rubble' ? '瓦礫' : '空き部屋';
    const meta = h('span', { class: 'meta' });
    this.bind(() => {
      let t = '';
      if (r.build > 0) t = r.buildKind === 'clear' ? '撤去中' : r.buildKind === 'upgrade' ? '強化中' : '建設中';
      else if (r.kind === 'facility') {
        const s = slotsOf(r);
        t = s > 0 ? `働き手 ${workersOf(st, r.id).length}/${s}` : r.facility === 'bed' ? `${st.monsters.filter((m) => m.bed === r.id).length}体が寝泊まり` : '';
        if (r.fire > 0) t += '・火事！';
        else if (r.dirt >= 60) t += '・汚れ';
      } else if (r.kind === 'empty') t = 'タップして建設';
      else t = '撤去すると使える';
      if (meta.textContent !== t) meta.textContent = t;
    });
    return h(
      'button',
      { class: 'item', type: 'button', onclick: () => this.ui.openRoom(r.id, true) },
      h('div', { class: 'thumb', style: 'width:64px;height:50px' }, h('img', { src: roomThumb(key, r.level, 64), alt: '' })),
      h('div', { class: 'grow col', style: 'gap:2px' }, h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 'name', text: name }), r.kind === 'facility' && r.build <= 0 ? stars(r.level) : null), meta),
      r.trap ? h('span', { class: `chip ${r.trapArmed ? 'good' : 'bad'}` }, ic('trap'), r.trapArmed ? '罠' : '空') : null,
    );
  }
}

function stat(k: string, v: string): HTMLElement {
  return h('div', { class: 'stat' }, h('span', { class: 'k', text: k }), h('span', { class: 'v', text: v }));
}

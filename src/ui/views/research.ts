// 研究：テーマを選ぶ
import { researchAvailable, setResearch } from '../../sim/commands';
import { RESEARCH, RESEARCH_ORDER } from '../../sim/data/research';
import { facilityRooms, workersOf } from '../../sim/state';
import type { ResearchKey } from '../../sim/types';
import { btn, h, ic, meter, View } from '../dom';
import type { UI } from '../ui';

const CATS = ['罠', '支配人スキル', '魔物対策', '経営', '旅館'] as const;
const CAT_ICON: Record<string, string> = { 罠: 'trap', 支配人スキル: 'thunder', 魔物対策: 'monster', 経営: 'gold', 旅館: 'build' };

export class ResearchView extends View {
  tall = true;
  constructor(private ui: UI) {
    super('research');
  }

  override title(): string {
    return '研究';
  }

  subtitle(): string {
    const st = this.ui.st;
    return st ? `${st.researchDone.length}/${RESEARCH_ORDER.length} 完了` : '';
  }

  signature(): string {
    const st = this.ui.st;
    return st ? `${st.researchCur}|${st.researchDone.join()}|${facilityRooms(st, 'lab').length}` : '';
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const labs = facilityRooms(st, 'lab');
    if (labs.length === 0) {
      this.root.append(
        h(
          'div',
          { class: 'card alert col', style: 'gap:8px' },
          h('div', { class: 'h4', text: '研究には「研究室」が必要です' }),
          h('div', { class: 'small', text: '空き部屋に研究室を建てて魔物を働かせると、研究ポイントがたまります。新しい罠や支配人スキルが使えるようになります。' }),
          btn([ic('build', 'sm'), '施設の一覧へ'], () => this.ui.openTab('castle'), 'small'),
        ),
      );
    }
    const cur = st.researchCur;
    if (cur) {
      const def = RESEARCH[cur];
      const m = meter('prog light');
      this.bind(() => m.set(st.rp / def.cost, `${Math.floor(st.rp)} / ${def.cost}`));
      const workers = labs.reduce((a, r) => a + workersOf(st, r.id).length, 0);
      this.root.append(
        h(
          'div',
          { class: 'card good col', style: 'gap:6px' },
          h('div', { class: 'row between' }, h('span', { class: 'h3', text: `研究中：${def.name}` }), h('span', { class: 'chip', text: def.cat })),
          h('div', { class: 'desc small', text: def.desc }),
          m.el,
          h('div', { class: 'tiny muted', style: 'font-weight:700', text: workers > 0 ? `研究室で${workers}体が研究中。魔物の頭の良さ（労働力）で進み方が変わります。` : '研究室に働き手がいません！' }),
        ),
      );
    } else if (labs.length > 0) {
      this.root.append(h('div', { class: 'card alert small', style: 'font-weight:800', text: '研究テーマが決まっていません。下から選びましょう。' }));
    }

    for (const cat of CATS) {
      const keys = RESEARCH_ORDER.filter((k) => RESEARCH[k].cat === cat);
      if (keys.length === 0) continue;
      this.root.append(h('div', { class: 'section-title' }, ic(CAT_ICON[cat], 'sm'), cat));
      const list = h('div', { class: 'list' });
      for (const k of keys) list.append(this.row(k));
      this.root.append(list);
    }
    void g;
  }

  private row(k: ResearchKey): HTMLElement {
    const st = this.ui.st!;
    const g = this.ui.g;
    const def = RESEARCH[k];
    const done = st.researchDone.includes(k);
    const cur = st.researchCur === k;
    const avail = researchAvailable(st, k);
    let right: HTMLElement;
    if (done) right = h('span', { class: 'chip good' }, ic('check'), '完了');
    else if (cur) right = h('span', { class: 'chip', style: 'background:#cfe6ff', text: '研究中' });
    else if (avail) right = btn('研究する', () => g.cmd(setResearch(st, k)), 'blue small');
    else right = h('span', { class: 'chip', text: '未解放' });
    const req = !done && !avail ? def.req.filter((r) => !st.researchDone.includes(r)).map((r) => RESEARCH[r].name) : [];
    return h(
      'div',
      { class: `card col${done ? ' dim' : ''}`, style: 'gap:4px;padding:8px 10px' },
      h('div', { class: 'row between' }, h('div', { class: 'col', style: 'gap:0' }, h('span', { class: 'h4', text: def.name }), h('span', { class: 'tiny muted', style: 'font-weight:800', text: `必要ポイント ${def.cost}` })), right),
      h('div', { class: 'small desc', text: def.desc }),
      req.length ? h('div', { class: 'tiny bad-t', text: `先に「${req.join('」「')}」が必要` }) : null,
    );
  }
}

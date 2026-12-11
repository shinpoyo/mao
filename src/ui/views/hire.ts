// 求人：応募者を採用する
import { B } from '../../sim/balance';
import { hireCandidate, refreshHire } from '../../sim/commands';
import { SPECIES, SPECIES_ORDER } from '../../sim/data/species';
import { appetiteOf, bedNeed } from '../../sim/monsters';
import { bedsTotal } from '../../sim/state';
import { btn, costTag, h, ic, View } from '../dom';
import { monsterPortrait } from '../portraits';
import type { UI } from '../ui';
import { portrait, traitChips } from './common';

export class HireView extends View {
  tall = true;
  constructor(private ui: UI) {
    super('hire');
  }

  override title(): string {
    return '求人';
  }

  subtitle(): string {
    return '魔界ハローワーク';
  }

  signature(): string {
    const st = this.ui.st;
    return st ? st.candidates.map((c) => c.id).join(',') + `|${st.phase === 'raid'}|${Math.floor(st.reputation / 5)}` : '';
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const need = bedNeed(st);
    const total = bedsTotal(st);
    const beds = h('div', { class: `card ${need >= total ? 'alert' : 'flat'} row` }, ic('bed'), h('div', { class: 'grow small', style: 'font-weight:800' }));
    this.bind(() => {
      const n = bedNeed(st);
      const t = bedsTotal(st);
      (beds.lastElementChild as HTMLElement).textContent = n >= t ? `ベッドが満杯です（${n}/${t}）。宿舎がないと床で寝ることになり、満足度が下がります。` : `ベッドの空き ${t - n}（${n}/${t}）。ドラゴンは2台分使います。`;
    });
    this.root.append(beds);

    const list = h('div', { class: 'list' });
    for (const c of st.candidates) {
      const m = c.monster;
      const sp = SPECIES[m.species];
      const hire = btn([ic('hire', 'sm'), '採用する'], () => {
        if (g.cmd(hireCandidate(st, c.id), false)) {
          g.ui.toast(`${m.name}が仲間になった！`, 'good');
          this.ui.coach.onHire();
        }
      }, 'red');
      this.bind(() => (hire.disabled = st.gold < c.fee || st.phase === 'raid'));
      const fee = costTag(c.fee);
      this.bind(() => fee.classList.toggle('short', st.gold < c.fee));
      list.append(
        h(
          'div',
          { class: 'card col', style: 'gap:8px' },
          h(
            'div',
            { class: 'row top' },
            portrait(monsterPortrait(m.species, m.variant, m.rare, 'happy', false, 88), m.rare ? 'lg rare' : 'lg'),
            h(
              'div',
              { class: 'grow col', style: 'gap:4px' },
              h('div', { class: 'row wrap', style: 'gap:6px' }, h('span', { class: 'h3', text: m.name }), m.rare ? h('span', { class: 'chip rare', text: 'レア' }) : null),
              h('div', { class: 'small', style: 'font-weight:800', text: `${sp.name}　Lv${m.level}` }),
              traitChips(m),
            ),
          ),
          h('div', { class: 'desc small', style: 'font-style:normal' }, `「${c.pr}」`),
          h(
            'div',
            { class: 'statgrid' },
            stat('労働力', m.work.toFixed(1)),
            stat('戦闘力', m.power.toFixed(1)),
            stat('日給', `${m.wage}G`),
            stat('食事/日', `${Math.round(appetiteOf(m) * 10) / 10}`),
          ),
          h('div', { class: 'small', style: 'font-weight:700' }, h('span', { class: 'good-t', text: `得意：${sp.strength}` }), '　', h('span', { class: 'bad-t', text: `癖：${sp.problem}` })),
          h('div', { class: 'row between' }, h('span', { class: 'small', style: 'font-weight:800' }, '支度金 ', fee), hire),
        ),
      );
    }
    if (st.candidates.length === 0) list.append(h('div', { class: 'empty-note', text: '今日の応募者はもういません。明日の朝にまた来ます。' }));
    this.root.append(list);

    const again = btn(['別の応募者を募集', costTag(B.CANDIDATE_REFRESH)], () => g.cmd(refreshHire(st)), 'wide');
    this.bind(() => (again.disabled = st.gold < B.CANDIDATE_REFRESH || st.phase === 'raid'));
    this.root.append(again);

    // 評判と応募してくる種族
    const rep = h('div', { class: 'card dim col', style: 'gap:6px' }, h('div', { class: 'h4', text: '評判が上がると、珍しい魔物が応募してきます' }));
    const row = h('div', { class: 'row wrap top', style: 'gap:8px' });
    for (const k of SPECIES_ORDER) {
      const d = SPECIES[k];
      const ok = st.reputation >= d.repReq;
      row.append(
        h(
          'div',
          { class: 'col', style: `align-items:center;gap:2px;width:62px;text-align:center;opacity:${ok ? 1 : 0.45}` },
          portrait(monsterPortrait(k, 1, false, ok ? 'happy' : 'normal', false, 48), 'sm'),
          h('span', { class: 'tiny', style: 'font-weight:800;line-height:1.25', text: d.name }),
          h('span', { class: 'tiny muted', text: ok ? '応募あり' : `評判${d.repReq}` }),
        ),
      );
    }
    rep.append(row);
    this.root.append(rep);
  }
}

function stat(k: string, v: string): HTMLElement {
  return h('div', { class: 'stat' }, h('span', { class: 'k', text: k }), h('span', { class: 'v', text: v }));
}

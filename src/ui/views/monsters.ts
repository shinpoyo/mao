// 魔物の一覧と詳細
import { assignJob, autoAssign, fireMonster, fixArm, praise, scold, toggleSlimeSplit } from '../../sim/commands';
import { FACILITIES } from '../../sim/data/facilities';
import { SPECIES } from '../../sim/data/species';
import { appetiteOf, bedNeed, xpNeeded } from '../../sim/monsters';
import { bedsTotal, facilityRooms, hasResearch, slotsOf, workersOf } from '../../sim/state';
import type { Job, Monster } from '../../sim/types';
import { btn, fmt, h, ic, meter, View } from '../dom';
import { monsterFace } from '../portraits';
import type { UI } from '../ui';
import { actLabel, aptMark, jobLabel, monsterRow, portrait, satFace, traitChips } from './common';

export class MonstersView extends View {
  tall = true;
  private filter: 'all' | 'free' | 'unhappy' = 'all';
  constructor(private ui: UI) {
    super('monsters');
  }

  override title(): string {
    return '魔物たち';
  }

  subtitle(): string {
    const st = this.ui.st;
    return st ? `${st.monsters.length}体` : '';
  }

  signature(): string {
    const st = this.ui.st;
    if (!st) return '';
    return this.filter + '|' + st.monsters.map((m) => `${m.id}:${m.job.kind}${m.job.kind !== 'none' ? m.job.room : ''}:${m.level}:${m.quitting}:${m.sat < 35}`).join(',') + `|${st.flags.slimeSplitOff ?? 0}`;
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const n = st.monsters.length;
    const avg = n ? st.monsters.reduce((a, m) => a + m.sat, 0) / n : 0;
    const wage = st.monsters.reduce((a, m) => a + m.wage, 0);
    const food = st.monsters.reduce((a, m) => a + appetiteOf(m), 0);
    const stats = h(
      'div',
      { class: 'statgrid' },
      stat('平均満足度', `${Math.round(avg)}`, satFace(avg), avg >= 75 ? 'good-t' : avg < 45 ? 'bad-t' : 'muted'),
      stat('ベッド', `${bedNeed(st)}/${bedsTotal(st)}`, bedNeed(st) > bedsTotal(st) ? '足りない！' : '', 'bad-t'),
      stat('1日の給料', `${fmt(wage)}G`),
      stat('1日の食事', `${Math.round(food)}`),
    );
    this.root.append(stats);
    const auto = btn([ic('users', 'sm'), 'おまかせ配置'], () => {
      if (g.cmd(autoAssign(st))) this.ui.coach.onAutoAssign();
    }, 'blue', { 'data-tut': 'auto' });
    const row = h('div', { class: 'row wrap' }, auto);
    if (hasResearch(st, 'slime_control')) row.append(btn(st.flags.slimeSplitOff ? 'スライム分裂：停止中' : 'スライム分裂：許可', () => g.cmd(toggleSlimeSplit(st)), 'small'));
    row.append(h('span', { class: 'tiny muted grow', style: 'font-weight:700', text: '空いた持ち場に、相性のいい魔物を自動で配置' }));
    this.root.append(row);

    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    for (const [k, label] of [
      ['all', 'みんな'],
      ['free', '仕事なし'],
      ['unhappy', '不満あり'],
    ] as const) {
      tabs.append(h('button', { type: 'button', class: this.filter === k ? 'on' : '', onclick: () => ((this.filter = k), this.update(true)) }, label));
    }
    this.root.append(tabs);

    let ms = [...st.monsters];
    if (this.filter === 'free') ms = ms.filter((m) => m.job.kind === 'none');
    if (this.filter === 'unhappy') ms = ms.filter((m) => m.sat < 45 || m.quitting);
    ms.sort((a, b) => (a.job.kind === 'none' ? 0 : 1) - (b.job.kind === 'none' ? 0 : 1) || a.sat - b.sat);
    const list = h('div', { class: 'list' });
    for (const m of ms) {
      const right = h('span', { class: 'tiny muted', style: 'font-weight:800;text-align:right;max-width:5.5em' });
      this.bind(() => (right.textContent = actLabel(m)));
      list.append(monsterRow(st, m, { right, onclick: () => this.ui.openMonster(m.id, true) }));
    }
    if (ms.length === 0) list.append(h('div', { class: 'empty-note', text: this.filter === 'all' ? '魔物がいません。「求人」から採用しましょう。' : '該当する魔物はいません' }));
    this.root.append(list);
  }
}

function stat(k: string, v: string, note = '', cls = 'muted'): HTMLElement {
  return h('div', { class: 'stat' }, h('span', { class: 'k', text: k }), h('span', { class: 'v', text: v }), note ? h('span', { class: `tiny ${cls}`, style: 'font-weight:800', text: note }) : null);
}

export class MonsterView extends View {
  id: number;
  constructor(
    private ui: UI,
    id: number,
  ) {
    super('monster');
    this.id = id;
  }

  private get m(): Monster | undefined {
    return this.ui.st?.monsters.find((x) => x.id === this.id);
  }

  override title(): string {
    return this.m?.name ?? '';
  }

  subtitle(): string {
    const m = this.m;
    return m ? `${SPECIES[m.species].name}・Lv${m.level}` : '';
  }

  signature(): string {
    const m = this.m;
    const st = this.ui.st;
    if (!m || !st) return 'gone';
    return [m.level, m.job.kind, m.job.kind !== 'none' ? m.job.room : '', m.armLost, m.quitting, m.praisedDay === st.day, m.traits.join(), st.phase === 'raid', m.rare].join('|');
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const m = this.m;
    if (!m) {
      this.root.append(h('div', { class: 'empty-note', text: 'この魔物はもう城にいません' }));
      return;
    }
    const sp = SPECIES[m.species];
    const face = h('img', { src: monsterFace(m, 88), alt: '' });
    this.bind(() => {
      const src = monsterFace(m, 88);
      if (face.getAttribute('src') !== src) face.setAttribute('src', src);
    });
    const xp = meter('prog light');
    this.bind(() => xp.set(m.xp / xpNeeded(m), `経験値 ${Math.floor(m.xp)}/${xpNeeded(m)}`));
    const status = h('span', { class: 'chip dark' });
    this.bind(() => (status.textContent = actLabel(m)));
    this.root.append(
      h(
        'div',
        { class: 'card row top' },
        h('div', { class: `portrait lg${m.rare ? ' rare' : ''}` }, face),
        h(
          'div',
          { class: 'grow col', style: 'gap:6px' },
          h('div', { class: 'row wrap', style: 'gap:6px' }, h('span', { class: 'h3', text: m.name }), m.rare ? h('span', { class: 'chip rare', text: 'レア' }) : null, status),
          h('div', { class: 'small', style: 'font-weight:800', text: `${sp.name}　Lv${m.level}　勤続${m.days}日` }),
          xp.el,
          traitChips(m),
        ),
      ),
    );
    if (m.quitting) this.root.append(h('div', { class: 'card alert small', style: 'font-weight:800', text: `${m.name}は城を辞めることにしたようです…` }));

    // ゲージ
    const bars = h('div', { class: 'bars card flat' });
    const gauges: [string, string, () => number, () => string][] = [
      ['満足度', 'sat', () => m.sat / 100, () => `${Math.round(m.sat)}　${satFace(m.sat)}`],
      ['おなか', 'hunger', () => m.hunger / 100, () => `${Math.round(m.hunger)}　${m.hunger < 40 ? 'ぺこぺこ' : m.hunger < 70 ? 'ふつう' : 'まんぷく'}`],
      ['元気', 'fatigue', () => 1 - m.fatigue / 100, () => `${Math.round(100 - m.fatigue)}　${m.fatigue > 75 ? 'ヘトヘト' : m.fatigue > 45 ? 'お疲れ' : '元気'}`],
      ['忠誠度', 'loyal', () => m.loyal / 100, () => `${Math.round(m.loyal)}`],
      ['体力', 'hp', () => m.hp / m.hpMax, () => `${Math.ceil(m.hp)}/${m.hpMax}`],
    ];
    for (const [k, cls, v, lab] of gauges) {
      const me = meter(`${cls} light`);
      this.bind(() => me.set(v(), lab()));
      bars.append(h('span', { text: k }), me.el);
    }
    this.root.append(bars);

    this.root.append(
      h(
        'div',
        { class: 'statgrid' },
        stat('労働力', m.work.toFixed(1)),
        stat('戦闘力', m.power.toFixed(1)),
        stat('日給', `${m.wage}G`),
        stat('食事/日', `${Math.round(appetiteOf(m) * 10) / 10}`),
      ),
    );

    // 持ち場
    const raid = st.phase === 'raid';
    const jobBox = h(
      'div',
      { class: 'card col', style: 'gap:8px' },
      h('div', { class: 'row between' }, h('div', { class: 'h4' }, ic('build', 'sm'), ` 持ち場：${jobLabel(st, m)}`)),
      h('div', { class: 'row wrap' }, btn('持ち場を変える', () => this.ui.push(new JobView(this.ui, m.id)), 'small', { disabled: m.quitting }), m.job.kind === 'work' ? btn('部屋を見る', () => this.ui.openRoom((m.job as { room: number }).room, true), 'small ghost') : null),
    );
    this.root.append(jobBox);

    // 種族の説明
    this.root.append(
      h(
        'div',
        { class: 'card dim col', style: 'gap:4px' },
        h('div', { class: 'desc small', text: sp.desc }),
        h('div', { class: 'small good-t', text: `得意：${sp.strength}` }),
        h('div', { class: 'small bad-t', text: `困った癖：${sp.problem}` }),
      ),
    );

    // 声かけ
    const talked = m.praisedDay === st.day;
    const acts = h('div', { class: 'row wrap' });
    acts.append(btn([ic('heart', 'sm'), 'ほめる'], () => g.cmd(praise(st, m.id)), 'green small', { disabled: talked || raid }));
    acts.append(btn('叱る', () => g.cmd(scold(st, m.id)), 'small', { disabled: talked || raid }));
    if (m.armLost) {
      const fix = btn(['腕を縫い付ける', h('span', { class: 'sub', text: '資材4' })], () => g.cmd(fixArm(st, m.id)), 'gold small');
      this.bind(() => (fix.disabled = st.mat < 4));
      acts.append(fix);
    }
    acts.append(
      btn([ic('cam', 'sm'), '見に行く'], () => {
        g.r.focusMonster(m);
        if (!this.ui.wide()) this.ui.closeSheet(true);
      }, 'small ghost'),
    );
    this.root.append(h('div', { class: 'col', style: 'gap:4px' }, acts, h('div', { class: 'tiny muted', style: 'font-weight:700', text: talked ? '今日はもう声をかけました' : 'ほめると満足度+8、叱ると満足度-5・忠誠度+4（1日1回）' })));

    if (!raid) {
      const fire = btn('解雇する', () => {
        this.ui.dialogs.confirm({
          title: `${m.name}を解雇しますか？`,
          text: '解雇すると戻ってきません。ほかの魔物の満足度も少し下がります。',
          ok: '解雇する',
          danger: true,
          onOk: () => {
            if (g.cmd(fireMonster(st, m.id))) this.ui.back();
          },
        });
      }, 'ghost small');
      this.root.append(h('div', { class: 'row', style: 'justify-content:flex-end' }, fire));
    }
  }
}

/** 持ち場の選択 */
export class JobView extends View {
  constructor(
    private ui: UI,
    private mid: number,
  ) {
    super('jobs');
  }

  override title(): string {
    return '持ち場を選ぶ';
  }

  signature(): string {
    const st = this.ui.st;
    return st ? st.monsters.map((m) => `${m.job.kind}${m.job.kind !== 'none' ? m.job.room : ''}`).join(',') + st.rooms.map((r) => r.facility ?? r.kind).join() : '';
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const m = st.monsters.find((x) => x.id === this.mid);
    if (!m) return;
    const pick = (job: Job) => {
      if (g.cmd(assignJob(st, m.id, job), false)) {
        this.ui.toast(`${m.name}の持ち場を変えた`, 'good');
        this.ui.back();
      }
    };
    const list = h('div', { class: 'list' });
    const cur = (job: Job) => m.job.kind === job.kind && (job.kind === 'none' || (m.job.kind !== 'none' && m.job.room === (job as { room: number }).room));
    const rooms = facilityRooms(st, undefined, false).filter((r) => slotsOf(r) > 0);
    rooms.sort((a, b) => aptMark(m, b).v - aptMark(m, a).v);
    for (const r of rooms) {
      const ws = workersOf(st, r.id);
      const full = ws.length >= slotsOf(r) && !ws.includes(m);
      const ap = aptMark(m, r);
      list.append(
        h(
          'button',
          { class: `item${cur({ kind: 'work', room: r.id }) ? ' sel' : ''}`, type: 'button', disabled: full, onclick: () => pick({ kind: 'work', room: r.id }) },
          h('span', { class: `h3 ${ap.cls}`, style: 'width:1.4em;text-align:center', text: ap.mark }),
          h('div', { class: 'grow col', style: 'gap:0' }, h('span', { class: 'name', text: `${FACILITIES[r.facility!].name}（${r.floor + 1}F）` }), h('span', { class: 'meta', text: `${ws.length}/${slotsOf(r)}人${r.build > 0 ? '・工事中' : ''}${full ? '・満員' : ''}` })),
        ),
      );
    }
    list.append(
      h(
        'button',
        { class: `item${cur({ kind: 'guard', room: -1 }) ? ' sel' : ''}`, type: 'button', onclick: () => pick({ kind: 'guard', room: -1 }) },
        ic('shield'),
        h('div', { class: 'grow col', style: 'gap:0' }, h('span', { class: 'name', text: '玉座の間の警備' }), h('span', { class: 'meta', text: `魔王様のそばで勇者を迎え撃つ（戦闘力 ${m.power.toFixed(1)}）` })),
      ),
    );
    list.append(
      h(
        'button',
        { class: `item${cur({ kind: 'none' }) ? ' sel' : ''}`, type: 'button', onclick: () => pick({ kind: 'none' }) },
        ic('bed'),
        h('div', { class: 'grow col', style: 'gap:0' }, h('span', { class: 'name', text: '仕事なし' }), h('span', { class: 'meta', text: 'のんびり過ごす（満足度は少し下がる）' })),
      ),
    );
    this.root.append(h('div', { class: 'small muted', text: '◎○△× は施設との相性。部屋ごとの警備は、部屋のパネルから置けます。' }), list);
    void portrait;
  }
}

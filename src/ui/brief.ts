// 朝礼カード：今日の予定と、気をつけること
import { researchAvailable } from '../sim/commands';
import { HERO_CLASSES } from '../sim/data/heroes';
import { RESEARCH_ORDER } from '../sim/data/research';
import { appetiteOf, bedNeed } from '../sim/monsters';
import { bedsTotal, facilityRooms, nextRaid, slotsOf, todaysRaid } from '../sim/state';
import { btn, h, ic } from './dom';
import { heroPortrait, npcPortrait } from './portraits';
import type { UI } from './ui';

export class Brief {
  el: HTMLElement;
  private ui: UI;
  private shown = false;
  private dismissedDay = -1;
  private key = '';

  constructor(ui: UI) {
    this.ui = ui;
    this.el = h('section', { class: 'brief', 'aria-label': '朝礼' });
  }

  show(): void {
    const st = this.ui.st;
    if (!st || this.dismissedDay === st.day) return;
    this.shown = true;
    this.key = '';
    this.update();
    if (!this.el.isConnected) this.ui.root.append(this.el);
  }

  hide(): void {
    this.shown = false;
    this.el.remove();
  }

  /** 状況が変わったら作り直す */
  update(): void {
    const st = this.ui.st;
    if (!this.shown || !st || st.phase !== 'morning') return;
    const warns = this.warnings();
    const key = `${st.day}|${warns.join('/')}|${st.events.length}`;
    if (key === this.key) return;
    this.key = key;
    const raid = todaysRaid(st);
    const next = nextRaid(st);
    let raidBox: HTMLElement;
    if (raid) {
      const party = h('div', { class: 'party' });
      for (const p of raid.party) party.append(h('img', { src: heroPortrait(p.cls, p.level * 3 + p.cls.length, raid.boss && p.cls !== 'novice', 40), alt: HERO_CLASSES[p.cls].name, title: HERO_CLASSES[p.cls].name }));
      raidBox = h(
        'div',
        { class: 'brief-raid' },
        ic('raid', 'lg'),
        h('div', { class: 'grow col', style: 'gap:2px' }, h('div', { class: 'h4', text: `今夜18時、勇者襲来！「${raid.title}」` }), party),
      );
    } else if (next) {
      raidBox = h(
        'div',
        { class: 'brief-raid calm' },
        ic('shield', 'lg'),
        h('div', { class: 'grow col', style: 'gap:0' }, h('div', { class: 'h4', text: `次の襲撃は${next.day}日目（あと${next.day - st.day}日）` }), h('div', { class: 'small', text: `「${next.title}」${next.party.length}人パーティ` })),
      );
    } else raidBox = h('div');
    const warnBox = h('div', { class: 'warns' });
    for (const w of warns) warnBox.append(h('div', null, ic('warn', 'sm'), h('span', { text: w })));
    if (warns.length === 0) warnBox.append(h('div', null, ic('check', 'sm'), h('span', { text: '準備は万全です。今日もがんばりましょう！' })));
    const close = h('button', { class: 'closebtn collapse', type: 'button', 'aria-label': '閉じる', onclick: () => ((this.dismissedDay = st.day), this.hide()) }, ic('close'));
    this.el.replaceChildren(
      close,
      h(
        'div',
        { class: 'row', style: 'gap:10px;margin-bottom:8px;padding-right:44px' },
        h('div', { class: 'portrait round sm' }, h('img', { src: npcPortrait('honegawa', 48), alt: '' })),
        h('div', { class: 'col', style: 'gap:0' }, h('div', { class: 'tiny muted', style: 'font-weight:800', text: 'ホネガワの朝礼' }), h('div', { class: 'h3', text: `${st.day}日目の朝です、支配人` })),
      ),
      raidBox,
      warnBox,
      h('div', { class: 'row', style: 'margin-top:10px;justify-content:flex-end' }, btn([ic('play', 'sm'), '営業開始！'], () => this.ui.g.startDay(), 'red big', { 'data-tut': 'start2' })),
    );
  }

  private warnings(): string[] {
    const st = this.ui.st!;
    const out: string[] = [];
    const need = bedNeed(st);
    const beds = bedsTotal(st);
    if (need > beds) out.push(`ベッドが${need - beds}台足りません（従業員寮を建てるか強化）`);
    const free = st.monsters.filter((m) => m.job.kind === 'none' && !m.quitting).length;
    const open = st.rooms.reduce((a, r) => a + Math.max(0, slotsOf(r) - st.monsters.filter((m) => m.job.kind === 'work' && m.job.room === r.id).length), 0);
    if (free > 0 && open > 0) out.push(`仕事のない魔物が${free}体います（魔物タブの「おまかせ配置」）`);
    const food = st.monsters.reduce((a, m) => a + appetiteOf(m), 0);
    if (st.food < food) out.push(`食料が足りなくなりそうです（必要 ${Math.ceil(food)}／在庫 ${Math.floor(st.food)}）`);
    if ((['kitchen', 'onsen', 'guestroom', 'casino', 'haunted'] as const).every((k) => facilityRooms(st, k, false).length === 0)) out.push('食堂・温泉・客室・カジノ・お化け屋敷のどれかがないと、お客さんが来ません');
    if (facilityRooms(st, 'lab').length > 0 && !st.researchCur && RESEARCH_ORDER.some((k) => researchAvailable(st, k))) out.push('研究テーマが決まっていません');
    const unarmed = st.rooms.filter((r) => r.trap && !r.trapArmed && r.floor < st.floorsOpen).length;
    if (unarmed > 0) out.push(`再装填していない罠が${unarmed}個あります`);
    if (st.gold < 0) out.push('お金がマイナスです！ 3日続くと差し押さえ');
    const unhappy = st.monsters.filter((m) => m.sat < 30).length;
    if (unhappy > 0) out.push(`不満が爆発しそうな魔物が${unhappy}体います`);
    return out.slice(0, 4);
  }
}

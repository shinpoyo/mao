// 下のタブ。襲撃中は魔王スキルのボタンに切り替わる。
import { researchAvailable } from '../sim/commands';
import { RESEARCH_ORDER, SKILLS, SKILL_ORDER } from '../sim/data/research';
import { skillAvailable, thunderLeft } from '../sim/raid';
import { facilityRooms } from '../sim/state';
import type { SkillKey } from '../sim/types';
import { h, ic } from './dom';
import type { UI } from './ui';

export type TabKey = 'castle' | 'monsters' | 'hire' | 'research' | 'traps';

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: 'castle', label: '施設', icon: 'build' },
  { key: 'monsters', label: '魔物', icon: 'monster' },
  { key: 'hire', label: '求人', icon: 'hire' },
  { key: 'research', label: '研究', icon: 'research' },
  { key: 'traps', label: '罠', icon: 'trap' },
];

export class Nav {
  el: HTMLElement;
  private ui: UI;
  private badges = new Map<TabKey, HTMLElement>();
  private skills = new Map<SkillKey, { b: HTMLButtonElement; cool: HTMLElement; left?: HTMLElement }>();
  private mode = '';

  constructor(ui: UI) {
    this.ui = ui;
    this.el = h('nav', { class: 'nav', 'aria-label': 'メニュー' });
  }

  rebuild(): void {
    const st = this.ui.st;
    if (!st) return;
    this.badges.clear();
    this.skills.clear();
    if (st.phase === 'raid') {
      this.mode = 'raid';
      const bar = h('div', { class: 'skillbar' });
      for (const k of SKILL_ORDER) {
        if (!skillAvailable(st, k)) continue;
        const def = SKILLS[k];
        const cool = h('i', { class: 'cool' });
        const b = h(
          'button',
          {
            class: 'skill',
            type: 'button',
            title: def.desc,
            'data-tut': `skill-${k}`,
            onclick: () => this.ui.g.cast(k),
          },
          ic(k === 'thunder' ? 'thunder' : k),
          h('span', { text: def.name }),
          h('span', { class: 'mp', text: `魔力${def.cost}` }),
          cool,
        );
        let left: HTMLElement | undefined;
        if (k === 'thunder') {
          left = h('span', { class: 'left' });
          b.append(left);
        }
        bar.append(b);
        this.skills.set(k, { b, cool, left });
      }
      this.el.replaceChildren(bar);
    } else {
      this.mode = 'tabs';
      const lock = st.phase === 'night' || st.phase === 'settle';
      const kids = TABS.map((t) => {
        const badge = h('span', { class: 'badge' });
        badge.style.display = 'none';
        this.badges.set(t.key, badge);
        return h(
          'button',
          {
            class: `tab${this.ui.tab === t.key ? ' on' : ''}`,
            type: 'button',
            disabled: lock,
            'data-tut': `tab-${t.key}`,
            onclick: () => this.ui.openTab(t.key),
          },
          ic(t.icon),
          h('span', { text: t.label }),
          badge,
        );
      });
      this.el.replaceChildren(...kids);
    }
    this.update();
  }

  update(): void {
    const st = this.ui.st;
    if (!st) return;
    if ((st.phase === 'raid') !== (this.mode === 'raid')) {
      this.rebuild();
      return;
    }
    if (this.mode === 'raid') {
      for (const [k, s] of this.skills) {
        const cost = SKILLS[k].cost;
        const remain = k === 'thunder' ? thunderLeft(st) : 1;
        if (s.left) {
          const t = remain > 0 ? `残り${remain}回` : '使い切った';
          if (s.left.textContent !== t) s.left.textContent = t;
          s.b.classList.toggle('spent', remain <= 0);
        }
        const ok = remain > 0 && st.mana >= cost && !!st.raid && !st.raid.result;
        s.b.disabled = !ok;
        s.b.classList.toggle('on', this.ui.g.targeting === k);
        s.cool.style.height = ok ? '0' : `${Math.max(0, 1 - st.mana / cost) * 100}%`;
      }
      return;
    }
    const set = (k: TabKey, n: number | string) => {
      const b = this.badges.get(k);
      if (!b) return;
      const show = typeof n === 'string' ? n.length > 0 : n > 0;
      b.style.display = show ? '' : 'none';
      if (show) b.textContent = String(n);
    };
    set('monsters', st.monsters.filter((m) => m.job.kind === 'none' && !m.quitting).length);
    const labs = facilityRooms(st, 'lab').length > 0;
    set('research', labs && !st.researchCur && RESEARCH_ORDER.some((k) => researchAvailable(st, k)) ? '!' : '');
    set('traps', st.rooms.filter((r) => r.trap && !r.trapArmed && r.floor < st.floorsOpen).length);
    set('hire', 0);
  }
}

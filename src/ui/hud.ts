// 上のHUD：魔王メダル・日付・時計・襲撃予告・資源・速度。襲撃中は魔王の体力と魔力。
import type { Speed } from '../game/game';
import { B } from '../sim/balance';
import { THRONE_FLOOR, THRONE_X, floorY } from '../sim/layout';
import { appetiteOf } from '../sim/monsters';
import { fmtClock, nextRaid, todaysRaid } from '../sim/state';
import { btn, fmt, h, ic, meter } from './dom';
import { lordPortrait } from './portraits';
import type { UI } from './ui';

type ResKey = 'gold' | 'food' | 'mat' | 'rep';

const RES_HELP: Record<ResKey, string> = {
  gold: 'ゴールド：建設・採用・給料に使う。マイナスが3日続くと差し押さえ',
  food: '食料：魔物たちのごはん。足りないと満足度が下がる',
  mat: '資材：建設・罠・修理に使う。鉱山で掘れる',
  rep: '評判：高いほどお客さんと応募者が増える',
};

export class Hud {
  el: HTMLElement;
  private ui: UI;
  private res = new Map<ResKey, { el: HTMLElement; val: HTMLElement; last: number; pend: number }>();
  private flushT = 0;
  private lordBtn!: HTMLButtonElement;
  private dayEl!: HTMLElement;
  private clockEl!: HTMLElement;
  private phaseEl!: HTMLElement;
  private raidPill!: HTMLButtonElement;
  private barEl!: HTMLElement;
  private clockIc!: HTMLElement;
  private hp: ReturnType<typeof meter> | null = null;
  private mana: ReturnType<typeof meter> | null = null;
  private speedBtns: HTMLButtonElement[] = [];
  private phaseKey = '';
  private muteBtn: HTMLButtonElement | null = null;

  constructor(ui: UI) {
    this.ui = ui;
    this.el = h('header', { class: 'hud' });
  }

  rebuild(): void {
    const st = this.ui.st;
    if (!st) return;
    this.phaseKey = st.phase;
    this.res.clear();
    this.speedBtns = [];
    this.hp = null;
    this.mana = null;
    const g = this.ui.g;

    this.lordBtn = h(
      'button',
      {
        class: 'lord-medallion',
        type: 'button',
        'aria-label': '魔王様を見る',
        title: '玉座の魔王様へ移動',
        onclick: () => {
          g.r.cam.follow = null;
          g.r.cam.lookAt(THRONE_X, floorY(THRONE_FLOOR) - 70, Math.max(g.r.cam.tz, Math.min(1.15, g.r.cam.fitZoom() * 1.55)));
          this.ui.lordTalk();
          g.audio.sfx('click');
        },
      },
      h('img', { src: lordPortrait(64), alt: '魔王様' }),
    ) as HTMLButtonElement;

    this.dayEl = h('span', { class: 'd' });
    const badge = h('div', { class: 'day-badge', title: '日目' }, this.dayEl, h('span', { class: 'of', text: `/${B.DAYS}日` }));
    this.clockIc = h('span', { class: 'ic sm' });
    this.clockEl = h('span');
    this.phaseEl = h('span', { class: 'phase' });
    this.raidPill = h('button', {
      class: 'raid-pill',
      type: 'button',
      title: '次の勇者襲撃と罠・防衛を確認する',
      onclick: () => {
        if (this.ui.st?.phase !== 'raid') this.ui.openTab('traps');
      },
    }) as HTMLButtonElement;
    this.barEl = h('i');
    const clock = h(
      'div',
      { class: 'clock' },
      h('div', { class: 'clock-top' }, this.clockIc, this.clockEl, this.phaseEl, this.raidPill),
      h('div', { class: 'daybar' }, this.barEl),
    );
    const left = h('div', { class: 'hud-left' }, this.lordBtn, badge, clock);

    let center: HTMLElement;
    if (st.phase === 'raid') {
      this.hp = meter('hp');
      this.mana = meter('mana');
      center = h('div', { class: 'lordbars' }, h('div', { class: 'lordbar' }, ic('hp'), this.hp.el), h('div', { class: 'lordbar' }, ic('mana'), this.mana.el));
    } else {
      center = h('div', { class: 'res-row' });
      for (const k of ['gold', 'food', 'mat', 'rep'] as ResKey[]) {
        const val = h('span');
        const el = h('div', { class: 'res', 'data-tut': 'res', role: 'button', tabindex: '0', title: RES_HELP[k], onclick: () => this.ui.toast(RES_HELP[k], 'info') }, ic(k), val);
        center.append(el);
        this.res.set(k, { el, val, last: this.value(k), pend: 0 });
      }
    }

    const right = h('div', { class: 'hud-right' });
    if (st.phase === 'morning') {
      const b = btn([ic('play', 'sm'), '営業開始'], () => g.startDay(), 'red small startbtn', { 'data-tut': 'start' });
      right.append(b);
    } else if (st.phase === 'day' || st.phase === 'raid' || st.phase === 'night') {
      const sp = h('div', { class: 'speed', role: 'group', 'aria-label': '速度' });
      const opts: [Speed, string, string][] = [
        [0, 'pause', '一時停止'],
        [1, 'play', '1倍速'],
        [2, 'ff', '2倍速'],
      ];
      if (st.phase !== 'raid') opts.push([3, 'fff', '3倍速']);
      for (const [s, icon, label] of opts) {
        const b = h('button', { type: 'button', 'aria-label': label, title: label, onclick: () => g.setSpeed(s) }, ic(icon));
        b.dataset.s = String(s);
        sp.append(b);
        this.speedBtns.push(b);
      }
      right.append(sp);
    }
    this.muteBtn = h('button', { class: 'iconbtn mutebtn', type: 'button', onclick: () => this.toggleMute() }) as HTMLButtonElement;
    this.paintMute();
    right.append(this.muteBtn);
    right.append(h('button', { class: 'iconbtn', type: 'button', 'aria-label': '全体を見る', title: '全体を見る (F)', onclick: () => g.r.cam.fit() }, ic('fit')));
    right.append(h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'メニュー', title: 'メニュー', onclick: () => this.ui.dialogs.menu() }, ic('gear')));

    this.el.replaceChildren(left, center, right);
    this.update();
  }

  /** 音のオン／オフ（音量はメニューで調整） */
  private toggleMute(): void {
    const g = this.ui.g;
    g.meta.muted = !g.meta.muted;
    g.audio.setVolumes(g.meta.bgm ?? 0.55, g.meta.se ?? 0.8, !!g.meta.muted);
    g.saveMetaNow();
    this.paintMute();
    if (!g.meta.muted) g.audio.sfx('coin');
  }

  private paintMute(): void {
    const b = this.muteBtn;
    if (!b) return;
    const muted = !!this.ui.g.meta.muted;
    const label = muted ? '音を出す' : '音を消す';
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(muted));
    b.title = label;
    b.classList.toggle('off', muted);
    b.replaceChildren(ic(muted ? 'mute' : 'sound'));
  }

  private value(k: ResKey): number {
    const st = this.ui.st!;
    return k === 'gold' ? st.gold : k === 'food' ? st.food : k === 'mat' ? st.mat : st.reputation;
  }

  goldPos(): { x: number; y: number } | null {
    const r = this.res.get('gold');
    if (!r) return null;
    const ico = r.el.querySelector('.ic') as HTMLElement | null;
    const b = (ico ?? r.el).getBoundingClientRect();
    if (b.width === 0) return null;
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }

  bump(k: ResKey): void {
    const r = this.res.get(k);
    if (!r) return;
    r.el.classList.remove('bump');
    void r.el.offsetWidth;
    r.el.classList.add('bump');
  }

  tick(dt: number): void {
    this.flushT += dt;
  }

  update(): void {
    const st = this.ui.st;
    if (!st) return;
    if (st.phase !== this.phaseKey) {
      this.rebuild();
      return;
    }
    this.dayEl.textContent = `${st.day}日目`;
    const raidToday = !!todaysRaid(st);
    const nr = nextRaid(st);
    let label = '';
    let prog = 0;
    let icon = 'sun';
    switch (st.phase) {
      case 'morning':
        label = '朝礼';
        prog = 0;
        break;
      case 'day':
        label = '営業中';
        prog = (st.clock - B.DAY_START) / (B.DAY_END - B.DAY_START);
        break;
      case 'raid':
        label = '襲撃中';
        prog = 1;
        icon = 'raid';
        break;
      case 'night':
      case 'settle':
        label = '夜';
        prog = 1;
        icon = 'moon';
        break;
      default:
        break;
    }
    const held = this.ui.g.sheetPaused();
    if (held) label = '一時停止';
    this.clockEl.textContent = fmtClock(st.clock);
    if (this.phaseEl.textContent !== label) this.phaseEl.textContent = label;
    if (this.clockIc.dataset.k !== icon) {
      this.clockIc.dataset.k = icon;
      this.clockIc.replaceChildren(ic(icon, 'sm'));
    }
    this.barEl.style.width = `${Math.max(0, Math.min(1, prog)) * 100}%`;

    // 魔王様メダルの状態演出（襲撃中／HP低下）
    this.lordBtn.classList.toggle('raid', st.phase === 'raid');
    this.lordBtn.classList.toggle('danger', st.lordHp < st.lordHpMax * 0.45);

    // 次の襲撃カウントダウン（襲撃中・夜は非表示）
    const showRaidPill = (st.phase === 'morning' || st.phase === 'day') && !!nr;
    this.raidPill.style.display = showRaidPill ? '' : 'none';
    if (showRaidPill && nr) {
      const daysLeft = nr.day - st.day;
      const urgent = raidToday || daysLeft <= 0;
      const pillText = urgent ? (st.phase === 'day' && st.clock >= 16 * 60 ? 'まもなく襲来' : '今夜 襲来') : `襲撃あと${daysLeft}日`;
      if (this.raidPill.textContent !== pillText) this.raidPill.textContent = pillText;
      this.raidPill.classList.toggle('urgent', urgent);
    }

    for (const b of this.speedBtns) b.classList.toggle('on', Number(b.dataset.s) === this.ui.g.speed);

    if (this.hp && this.mana) {
      this.hp.set(st.lordHp / st.lordHpMax, `${Math.ceil(st.lordHp)} / ${st.lordHpMax}`);
      this.mana.set(st.mana / st.manaMax, `魔力 ${Math.floor(st.mana)}`);
    }

    // 資源
    const flush = this.flushT > 0.7;
    if (flush) this.flushT = 0;
    const need = st.monsters.reduce((a, m) => a + appetiteOf(m), 0);
    for (const [k, r] of this.res) {
      const v = this.value(k);
      const shown = k === 'rep' ? Math.round(v) : Math.floor(v);
      const text = fmt(shown);
      if (r.val.textContent !== text) r.val.textContent = text;
      r.pend += v - r.last;
      r.last = v;
      if (flush && Math.abs(r.pend) >= (k === 'gold' ? 1 : 1.5)) {
        // お金は飛んでくるコインでも表現するので、増えたときだけ小さく
        const d = Math.round(r.pend);
        if (d !== 0) {
          const el = h('span', { class: `delta ${d > 0 ? 'plus' : 'minus'}`, text: d > 0 ? `+${fmt(d)}` : `−${fmt(-d)}` });
          r.el.append(el);
          window.setTimeout(() => el.remove(), 1100);
          if (k !== 'gold') this.bump(k);
        }
        r.pend = 0;
      } else if (flush) r.pend *= 0.5;
      const warn = (k === 'gold' && v < 0) || (k === 'food' && v < need * 0.6 && st.monsters.length > 0);
      r.el.classList.toggle('warn', warn);
    }
  }
}

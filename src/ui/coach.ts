// チュートリアル：執事ホネガワが最初の数日をガイドする
import type { FacilityKey, Phase } from '../sim/types';
import { RoomView } from './views/room';
import { MonstersView } from './views/monsters';
import { btn, h } from './dom';
import { npcPortrait } from './portraits';
import type { UI } from './ui';

interface Step {
  /** 表示してよい状況か */
  when: () => boolean;
  text: () => string;
  /** 光らせるDOM（data-tut の値） */
  targets?: () => string[];
  /** 光らせる部屋 */
  rooms?: () => number[];
  /** 自動で次へ進む条件 */
  done?: () => boolean;
  /** 「次へ」ボタン */
  button?: string;
  /** 表示中は時間を止める */
  block?: boolean;
  onShow?: () => void;
}

export class Coach {
  private ui: UI;
  private el: HTMLElement | null = null;
  private steps: Step[];
  private shownIdx = -2;
  private pulsed: Element[] = [];
  private started = false;
  private solved = false;
  private autoAssigned = false;
  private wait = 0;

  constructor(ui: UI) {
    this.ui = ui;
    const st = () => this.ui.st!;
    const kitchenExists = () => st().rooms.some((r) => r.facility === 'kitchen');
    const emptyRooms = () => st().rooms.filter((r) => r.kind === 'empty' && r.floor < st().floorsOpen).map((r) => r.id);
    const emptyOpen = () => {
      const v = this.ui.topView();
      return v instanceof RoomView && st().rooms[v.id]?.kind === 'empty';
    };
    this.steps = [
      {
        when: () => st().phase === 'morning',
        text: () => (emptyOpen() ? '「食堂」の［建設］ボタンを押してください。食堂はお客さんに料理を出して稼ぐ、魔王城の稼ぎ頭でございます。' : 'まずは稼ぎ頭の「食堂」を建てましょう。光っている空き部屋をタップしてください。'),
        targets: () => (emptyOpen() ? ['build-kitchen'] : []),
        rooms: () => (emptyOpen() ? [] : emptyRooms()),
        done: kitchenExists,
      },
      {
        when: () => st().phase === 'morning',
        text: () =>
          this.ui.topView() instanceof MonstersView
            ? '［おまかせ配置］を押すと、空いている持ち場に相性のいい魔物が自動で入ります。'
            : 'お見事！ 工事は営業中に進みます。次は魔物の配置です。下の「魔物」タブを開いてください。',
        targets: () => (this.ui.topView() instanceof MonstersView ? ['auto'] : ['tab-monsters']),
        done: () => this.autoAssigned || st().monsters.every((m) => m.job.kind !== 'none'),
      },
      {
        when: () => st().phase === 'morning',
        text: () => '準備ができたら［営業開始］！ 魔王城の一日が始まります。朝のあいだは時間が止まっているので、ゆっくり準備できますぞ。',
        targets: () => ['start', 'start2'],
        done: () => st().phase !== 'morning',
      },
      {
        when: () => st().phase === 'day',
        text: () => '営業中です。お客さんが食堂や温泉でお金を払っていきます。画面はドラッグで移動、ピンチやホイールで拡大。右上で速度を変えられます。',
        button: 'わかった',
        done: () => st().troubles.length > 0,
      },
      {
        when: () => st().phase === 'day' && st().troubles.length > 0,
        text: () => 'おや、トラブル発生です！ 魔物の頭の上の赤い吹き出しをタップして止めてください。時間切れになると損をしますぞ。',
        done: () => this.solved || st().stats.troublesSolved > 0,
        onShow: () => this.ui.g.setSpeed(1),
      },
      {
        when: () => st().phase === 'day' || st().phase === 'morning',
        text: () => 'お見事です！ 満足度が低い魔物ほどトラブルを起こします。食事・お風呂・ベッド・お給料に気を配ってくださいませ。魔物をタップすると様子が見られます。',
        button: 'わかった',
      },
      {
        when: () => st().phase === 'raid',
        text: () => '勇者襲来です！ 勇者は1階の門から部屋を通って玉座を目指します。警備の魔物と罠で迎え撃ちましょう。魔力がたまったら下の［魔王の雷］→勇者をタップで攻撃できます！',
        button: 'まかせろ',
        block: true,
        targets: () => ['skill-thunder'],
      },
    ];
  }

  private get idx(): number {
    return this.ui.st?.tutorial ?? -1;
  }

  private set idx(v: number) {
    const st = this.ui.st;
    if (!st) return;
    st.tutorial = v;
    if (v < 0) {
      this.ui.g.meta.tutorialDone = true;
      this.ui.g.saveMetaNow();
    }
  }

  reset(): void {
    this.hide();
    this.shownIdx = -2;
    this.solved = false;
    this.autoAssigned = false;
    // 導入ダイアログがない（つづきから）ときはすぐ始める
    this.started = this.idx > 0;
  }

  start(): void {
    this.started = true;
  }

  blocking(): boolean {
    const i = this.idx;
    return !!this.el && i >= 0 && !!this.steps[i]?.block;
  }

  onPhase(_prev: Phase | null, _ph: Phase): void {
    this.wait = 0.4;
  }

  onBuilt(_k: FacilityKey): void {
    this.wait = 0.2;
  }

  onAutoAssign(): void {
    this.autoAssigned = true;
  }

  onHire(): void {
    /* いまは何もしない */
  }

  onTroubleSolved(): void {
    this.solved = true;
  }

  hide(): void {
    this.el?.remove();
    this.el = null;
    this.clearPulse();
    this.ui.root.classList.remove('has-coach');
    this.ui.root.style.setProperty('--coach-h', '0px');
    if (this.ui.g?.r) this.ui.g.r.highlight.clear();
  }

  private clearPulse(): void {
    for (const e of this.pulsed) e.classList.remove('pulse');
    this.pulsed = [];
  }

  private finish(): void {
    this.idx = -1;
    this.hide();
  }

  tick(dt: number): void {
    const st = this.ui.st;
    if (!st || !this.started || st.tutorial < 0 || st.tutorial >= this.steps.length) {
      if (st && st.tutorial >= this.steps.length) this.finish();
      if (this.el) this.hide();
      return;
    }
    if (this.ui.dialogs.isOpen()) {
      if (this.el && this.el.style.display !== 'none') {
        this.el.style.display = 'none';
        this.measure();
      }
      return;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    const step = this.steps[st.tutorial];
    if (step.done?.()) {
      this.idx = st.tutorial + 1;
      this.hide();
      this.shownIdx = -2;
      this.wait = 0.5;
      if (this.idx >= this.steps.length) this.finish();
      return;
    }
    if (!step.when()) {
      if (this.el) this.hide();
      return;
    }
    if (!this.el || this.shownIdx !== st.tutorial) this.render(st.tutorial);
    if (this.el && this.el.style.display === 'none') this.el.style.display = '';
    // 文言や光らせる場所は状況で変わる
    const say = this.el?.querySelector('.say');
    const text = step.text();
    if (say && say.textContent !== text) say.textContent = text;
    this.measure();
    this.clearPulse();
    for (const t of step.targets?.() ?? []) {
      document.querySelectorAll(`[data-tut="${t}"]`).forEach((e) => {
        e.classList.add('pulse');
        this.pulsed.push(e);
      });
    }
    const r = this.ui.g.r;
    r.highlight.clear();
    for (const id of step.rooms?.() ?? []) r.highlight.add(id);
    r.highlightColor = '#ffd447';
  }

  private render(i: number): void {
    this.hide();
    const step = this.steps[i];
    this.shownIdx = i;
    const acts = step.button
      ? h(
          'div',
          { class: 'acts' },
          btn(step.button, () => {
            this.idx = i + 1;
            this.hide();
            this.shownIdx = -2;
            this.wait = 0.3;
            if (this.idx >= this.steps.length) this.finish();
          }, 'red small'),
        )
      : null;
    const skip = h('button', { class: 'skip', type: 'button', text: 'ガイドを終える', onclick: () => this.finish() });
    this.el = h(
      'div',
      { class: 'coach', role: 'status' },
      h('div', { class: 'portrait round sm' }, h('img', { src: npcPortrait('honegawa', 48), alt: '' })),
      h('div', { class: 'grow col', style: 'gap:2px' }, h('div', { class: 'who' }, h('span', { text: '執事ホネガワ' }), skip), h('div', { class: 'say', text: step.text() }), acts),
    );
    this.ui.root.append(this.el);
    this.ui.root.classList.add('has-coach');
    this.measure();
    step.onShow?.();
  }

  /** 吹き出しの高さを CSS に伝える（通知やパネルが重ならないように） */
  private measure(): void {
    const hgt = this.el && this.el.style.display !== 'none' ? this.el.offsetHeight + 8 : 0;
    const v = `${hgt}px`;
    if (this.ui.root.style.getPropertyValue('--coach-h') !== v) this.ui.root.style.setProperty('--coach-h', v);
  }
}

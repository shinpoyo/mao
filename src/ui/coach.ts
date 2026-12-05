// チュートリアル：番頭ホネガワが最初の数日をガイドする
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
  /** この条件になったら、見せずに次へ（朝の説明を読まずに営業を始めた など） */
  expired?: () => boolean;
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
    const hireOpen = () => this.ui.tab === 'hire';
    const notMorning = () => st().phase !== 'morning';
    this.steps = [
      {
        when: () => st().phase === 'morning',
        text: () => 'これが旅館の断面図でございます。左下の門から勇者やお客様が入り、最上階には支配人の源泉。いま使えるのは1階と2階だけで、上の階は崩れております。',
        button: 'つぎへ',
        expired: notMorning,
      },
      {
        when: () => st().phase === 'morning',
        text: () => '画面の上は旅館の台所事情。左から「お金」「食料」「資材」「評判」です。お金は建設とお給料、食料は魔物とお客様のごはん、資材は建設に使います。タップすると説明が出ますぞ。',
        targets: () => ['res'],
        button: 'つぎへ',
        expired: notMorning,
      },
      {
        when: () => st().phase === 'morning',
        text: () =>
          emptyOpen()
            ? '「食堂」の［建設］ボタンを押してください。最初は食堂しか建てられません。ほかの施設は、食堂のあとでございます。'
            : 'まずは稼ぎ頭の「食堂」を建てましょう。食堂がないとお客様が来ず、お金が稼げません。光っている空き部屋をタップしてください。',
        targets: () => (emptyOpen() ? ['build-kitchen'] : []),
        rooms: () => (emptyOpen() ? [] : emptyRooms()),
        done: kitchenExists,
      },
      {
        when: () => st().phase === 'morning',
        text: () => 'お見事！ 工事は営業中（昼）に進み、お昼ごろには完成します。資材はもう残りわずか。ほかの施設は、畑や鉱山で資材をためてから建てましょう。',
        button: 'わかった',
        onShow: () => this.ui.closeSheet(),
        expired: notMorning,
      },
      {
        when: () => st().phase === 'morning',
        text: () =>
          this.ui.topView() instanceof MonstersView
            ? '［おまかせ配置］を押すと、空いている持ち場に相性のいい魔物が自動で入ります。'
            : '次は魔物の配置です。魔物は持ち場がないと働きません。下の「魔物」タブを開いてください。',
        targets: () => (this.ui.topView() instanceof MonstersView ? ['auto'] : ['tab-monsters']),
        done: () => this.autoAssigned || st().monsters.every((m) => m.job.kind !== 'none'),
      },
      {
        when: () => st().phase === 'morning',
        text: () => '持ち場が決まりました。魔物をタップすると、満足度・おなか・元気や「個性」が見られます。おなかが減ったり疲れたりすると、自分で食堂や従業員寮へ行きますぞ。',
        button: 'わかった',
        expired: notMorning,
      },
      {
        when: () => st().phase === 'morning',
        text: () => '準備ができたら［営業開始］！ 朝のあいだは時間が止まっているので、ゆっくり準備できます。営業は夕方の18時まで、夜には一日の収支が出ます。',
        targets: () => ['start', 'start2'],
        done: () => st().phase !== 'morning',
      },
      {
        when: () => st().phase === 'day',
        text: () => '営業中です。魔界のお客様が食堂に来て、お金を払っていきます。画面はドラッグで移動、ピンチやホイールで拡大。右上で一時停止や速度の切り替えができます。',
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
        text: () => 'お見事です！ 満足度が低い魔物ほどトラブルを起こします。食事・お風呂・ベッド・お給料に気を配ってくださいませ。',
        button: 'わかった',
      },
      {
        when: () => st().phase === 'morning' && st().day >= 2,
        text: () => 'おはようございます、支配人。今日の夕方は、いよいよ勇者がやってまいります！ 朝のうちに守りを固めましょう。',
        button: 'つぎへ',
        expired: () => st().day >= 2 && notMorning(),
      },
      {
        when: () => st().phase === 'morning' && st().day >= 2,
        text: () => '勇者と戦うのは「警備」の魔物です。部屋をタップして［警備を置く］を押すと、その部屋で勇者を迎え撃ちます（警備の魔物は働きません）。勇者は全部の部屋を通るので、入口に近い1階が勝負どころですぞ。',
        rooms: () => st().rooms.filter((r) => r.floor === 0 && r.kind === 'facility').map((r) => r.id),
        button: 'つぎへ',
        expired: () => st().day >= 2 && notMorning(),
      },
      {
        when: () => st().phase === 'morning' && st().day >= 2,
        text: () => '仲間を増やすなら下の「求人」タブへ。評判が上がるほど、強くて珍しい魔物が応募してきます。お給料がかかるので、雇いすぎにはご注意を。',
        targets: () => ['tab-hire'],
        done: hireOpen,
        button: 'わかった',
        expired: () => st().day >= 2 && notMorning(),
      },
      {
        when: () => st().phase === 'raid',
        text: () => '勇者襲来です！ 勇者は1階の門から部屋を通って源泉を目指します。警備の魔物と罠で迎え撃ちましょう。魔力がたまったら下の［支配人のカミナリ］→勇者をタップで攻撃できます！',
        button: 'まかせろ',
        block: true,
        targets: () => ['skill-thunder'],
      },
      {
        when: () => st().phase === 'morning' && st().day >= 3,
        text: () => '初陣、お疲れさまでした。ここから先は支配人のお好きなように。罠は「罠工房」、研究は「研究室」を建てると使えます。わたくしは陰ながら見守っておりますぞ。',
        button: 'まかせろ',
        expired: () => st().day >= 3 && notMorning(),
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
      if (step.expired?.()) {
        this.idx = st.tutorial + 1;
        this.shownIdx = -2;
        if (this.idx >= this.steps.length) this.finish();
      }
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
      h('div', { class: 'grow col', style: 'gap:2px' }, h('div', { class: 'who' }, h('span', { text: '番頭ホネガワ' }), skip), h('div', { class: 'say', text: step.text() }), acts),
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

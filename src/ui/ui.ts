// 画面上のUIをまとめる：上のHUD、下のタブ、右/下のパネル、通知、ダイアログ、全画面。
import { floorY } from '../sim/layout';
import type { Game } from '../game/game';
import { GAMEOVER_TEXT, type EndingInfo } from '../sim/ending';
import { HERO_CLASSES } from '../sim/data/heroes';
import { heroScreenPos } from '../sim/raid';
import { floorCost, restoreFloor } from '../sim/commands';
import type { Phase, PendingEvent } from '../sim/types';
import { Brief } from './brief';
import { Coach } from './coach';
import { Dialogs } from './dialogs';
import { h, ic, type View } from './dom';
import { Hud } from './hud';
import { Nav, type TabKey } from './nav';
import { Screens } from './screens';
import { CastleView } from './views/castle';
import { HireView } from './views/hire';
import { MonsterView, MonstersView } from './views/monsters';
import { ResearchView } from './views/research';
import { RoomView } from './views/room';
import { TrapsView } from './views/traps';

export class UI {
  g: Game;
  root: HTMLElement;
  hud: Hud;
  nav: Nav;
  sheetEl: HTMLElement;
  private sheetTitle: HTMLElement;
  private sheetSub: HTMLElement;
  private sheetBack: HTMLButtonElement;
  private sheetBody: HTMLElement;
  private stack: View[] = [];
  tab: TabKey | null = null;
  toasts: HTMLElement;
  brief: Brief;
  coach: Coach;
  dialogs: Dialogs;
  screens: Screens;
  private acc = 0;
  private inGame = false;
  private hintEl: HTMLElement | null = null;
  private raidTitle: HTMLElement | null = null;
  private jumpBtn: HTMLButtonElement;
  private jumpCount: HTMLElement;
  private jumpIdx = 0;

  constructor(g: Game, root: HTMLElement) {
    this.g = g;
    this.root = root;
    this.hud = new Hud(this);
    this.nav = new Nav(this);
    this.sheetTitle = h('div', { class: 'sheet-title' });
    this.sheetSub = h('div', { class: 'sheet-sub' });
    this.sheetBack = h('button', { class: 'closebtn back', type: 'button', 'aria-label': '戻る', onclick: () => this.back() }, ic('arrowR'));
    this.sheetBack.style.transform = 'scaleX(-1)';
    const close = h('button', { class: 'closebtn', type: 'button', 'aria-label': '閉じる', onclick: () => this.closeSheet() }, ic('close'));
    this.sheetBody = h('div', { class: 'sheet-body' });
    this.sheetEl = h('div', { class: 'sheet hit', role: 'dialog' }, h('div', { class: 'sheet-head' }, this.sheetBack, this.sheetTitle, this.sheetSub, close), this.sheetBody);
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    this.brief = new Brief(this);
    this.coach = new Coach(this);
    this.dialogs = new Dialogs(this);
    this.screens = new Screens(this);
    this.jumpCount = h('span', { class: 'n', text: '0' });
    this.jumpBtn = h(
      'button',
      { class: 'trouble-jump hit', type: 'button', 'aria-label': 'トラブルの場所へ移動', title: 'トラブルの場所へ移動', onclick: () => this.jumpToTrouble() },
      ic('warn', 'sm'),
      h('span', { text: 'トラブル' }),
      this.jumpCount,
    );
    this.jumpBtn.style.display = 'none';
    root.append(this.hud.el, this.nav.el, this.sheetEl, this.brief.el, this.toasts, this.jumpBtn);
    this.hud.el.classList.add('hit');
    this.nav.el.classList.add('hit');
    const ro = new ResizeObserver(() => this.layout());
    ro.observe(this.hud.el);
    ro.observe(this.nav.el);
    this.setVisible(false);
  }

  get st() {
    return this.g.st;
  }

  // ---------------------------------------------------------------- レイアウト
  private setVisible(on: boolean): void {
    this.hud.el.style.display = on ? '' : 'none';
    this.nav.el.style.display = on ? '' : 'none';
    this.sheetEl.style.display = on ? '' : 'none';
    if (!on) this.brief.hide();
  }

  wide(): boolean {
    return window.innerWidth >= 900;
  }

  layout(): void {
    const cam = this.g.r.cam;
    if (!this.inGame) {
      cam.setInsets({ top: 0, bottom: 0, left: 0, right: 0 });
      return;
    }
    const hudH = this.hud.el.offsetHeight || 56;
    const navH = this.nav.el.offsetHeight || 70;
    document.documentElement.style.setProperty('--hud-h', `${hudH}px`);
    document.documentElement.style.setProperty('--nav-h', `${navH}px`);
    const open = this.stack.length > 0;
    const ins = { top: hudH, bottom: navH, left: 0, right: 0 };
    if (open) {
      if (this.wide()) ins.right = this.sheetEl.offsetWidth + 20;
      else ins.bottom = navH + this.sheetEl.offsetHeight;
    }
    // 襲撃中のタイトル帯
    if (this.raidTitle) ins.top += 34;
    cam.setInsets(ins);
  }

  // ---------------------------------------------------------------- 画面の切り替え
  enterGame(): void {
    this.inGame = true;
    this.screens.close();
    this.dialogs.closeAll();
    this.closeSheet(true);
    this.setVisible(true);
    if (this.st) this.root.dataset.phase = this.st.phase;
    this.hud.rebuild();
    this.nav.rebuild();
    this.coach.reset();
    this.layout();
  }

  showTitle(): void {
    this.inGame = false;
    delete this.root.dataset.phase;
    this.dialogs.closeAll();
    this.closeSheet(true);
    this.setVisible(false);
    this.coach.hide();
    this.setRaidTitle(false);
    this.layout();
    this.screens.title();
    this.g.music('title');
  }

  defaultView(): void {
    this.layout();
  }

  blocking(): boolean {
    return this.dialogs.isOpen() || this.screens.isOpen() || this.coach.blocking();
  }

  // ---------------------------------------------------------------- 毎フレーム
  tick(dt: number): void {
    if (!this.inGame || !this.st) return;
    this.hud.tick(dt);
    this.acc += dt;
    if (this.acc >= 0.12) {
      this.acc = 0;
      const top = this.stack[this.stack.length - 1];
      if (top) {
        top.update();
        this.sheetTitle.textContent = top.title();
        this.sheetSub.textContent = (top as View & { subtitle?: () => string }).subtitle?.() ?? '';
      }
      this.nav.update();
      this.updateJump();
      this.brief.update();
      this.hud.update();
      this.dialogs.update();
    }
    this.coach.tick(dt);
    this.updateHint();
    this.updateRaidTitle();
  }

  // ---------------------------------------------------------------- パネル
  private showSheet(v: View, push: boolean): void {
    if (!push) {
      for (const s of this.stack) s.destroy();
      this.stack = [];
    }
    this.stack.push(v);
    this.sheetBody.replaceChildren(v.root);
    v.update(true);
    this.sheetBody.scrollTop = 0;
    this.sheetTitle.textContent = v.title();
    this.sheetBack.style.visibility = this.stack.length > 1 ? 'visible' : 'hidden';
    this.sheetBack.style.width = this.stack.length > 1 ? '' : '0';
    this.sheetBack.style.borderWidth = this.stack.length > 1 ? '' : '0';
    this.sheetEl.classList.add('open');
    this.sheetEl.classList.toggle('tall', !!(v as View & { tall?: boolean }).tall);
    this.root.classList.add('sheet-open');
    this.layout();
  }

  push(v: View): void {
    this.showSheet(v, true);
    this.g.audio.sfx('open');
  }

  back(): void {
    if (this.stack.length <= 1) return this.closeSheet();
    this.stack.pop()?.destroy();
    const v = this.stack[this.stack.length - 1];
    this.sheetBody.replaceChildren(v.root);
    v.update(true);
    this.sheetTitle.textContent = v.title();
    const one = this.stack.length <= 1;
    this.sheetBack.style.visibility = one ? 'hidden' : 'visible';
    this.sheetBack.style.width = one ? '0' : '';
    this.sheetBack.style.borderWidth = one ? '0' : '';
    this.syncSelection();
    this.g.audio.sfx('close');
  }

  closeSheet(silent = false): void {
    if (this.stack.length === 0 && !this.sheetEl.classList.contains('open')) return;
    for (const s of this.stack) s.destroy();
    this.stack = [];
    this.tab = null;
    this.sheetEl.classList.remove('open');
    this.root.classList.remove('sheet-open');
    this.g.r.selection = null;
    this.g.r.highlight.clear();
    this.nav.rebuild();
    this.layout();
    if (!silent) this.g.audio.sfx('close');
  }

  isSheetOpen(): boolean {
    return this.stack.length > 0;
  }

  topView(): View | undefined {
    return this.stack[this.stack.length - 1];
  }

  openTab(tab: TabKey): void {
    if (!this.st) return;
    if (this.tab === tab && this.stack.length > 0) {
      this.closeSheet();
      return;
    }
    this.tab = tab;
    let v: View;
    switch (tab) {
      case 'castle':
        v = new CastleView(this);
        break;
      case 'monsters':
        v = new MonstersView(this);
        break;
      case 'hire':
        v = new HireView(this);
        break;
      case 'research':
        v = new ResearchView(this);
        break;
      case 'traps':
        v = new TrapsView(this);
        break;
    }
    this.showSheet(v, false);
    this.nav.rebuild();
    this.syncSelection();
    this.g.audio.sfx('tab');
  }

  openRoom(id: number, push = false): void {
    const st = this.st;
    if (!st) return;
    const v = new RoomView(this, id);
    if (!push) this.tab = null;
    this.showSheet(v, push);
    this.nav.rebuild();
    this.g.r.selection = { kind: 'room', id };
    this.g.r.focusRoom(id);
  }

  openMonster(id: number, push = false): void {
    const st = this.st;
    if (!st) return;
    const m = st.monsters.find((x) => x.id === id);
    if (!m) return;
    if (!push) this.tab = null;
    this.showSheet(new MonsterView(this, id), push);
    this.nav.rebuild();
    this.g.r.selection = { kind: 'monster', id };
  }

  /** 表示中のビューに合わせて城の選択表示を更新 */
  syncSelection(): void {
    const v = this.topView();
    if (v instanceof RoomView) this.g.r.selection = { kind: 'room', id: v.id };
    else if (v instanceof MonsterView) this.g.r.selection = { kind: 'monster', id: v.id };
    else this.g.r.selection = null;
  }

  // ---------------------------------------------------------------- トラブルの場所へ移動
  private updateJump(): void {
    const st = this.st;
    const n = st && st.phase === 'day' ? st.troubles.length : 0;
    const show = n > 0 && !this.sheetEl.classList.contains('open');
    this.jumpBtn.style.display = show ? '' : 'none';
    this.jumpCount.textContent = String(n);
  }

  private jumpToTrouble(): void {
    const st = this.st;
    if (!st || !st.troubles.length) return;
    // 残り時間の少ない順に、押すたびに次のトラブルへ
    const list = [...st.troubles].sort((a, b) => a.t - b.t);
    const tr = list[this.jumpIdx++ % list.length];
    const m = st.monsters.find((x) => x.id === tr.monster);
    if (!m) return;
    const cam = this.g.r.cam;
    const z = Math.max(cam.tz, Math.min(1.25, cam.fitZoom() * 1.9));
    cam.follow = null;
    cam.lookAt(m.x, floorY(m.floor) - 60, z);
    this.g.audio.sfx('click');
  }

  // ---------------------------------------------------------------- 通知
  toast(text: string, tone: 'good' | 'bad' | 'info' | 'warn' = 'info'): void {
    const iconName = tone === 'good' ? 'check' : tone === 'bad' ? 'warn' : tone === 'warn' ? 'warn' : 'help';
    // スマホでは城を隠さないよう、1行・同時に2つまで。かっこ書きの補足は省く
    const narrow = window.innerWidth < 600;
    const shown = narrow ? text.replace(/[（(][^）)]*[）)]\s*$/, '').trim() || text : text;
    const el = h('div', { class: `toast ${tone}`, title: text }, ic(iconName, 'sm'), h('span', { text: shown }));
    this.toasts.append(el);
    while (this.toasts.children.length > (narrow ? 2 : 3)) this.toasts.firstElementChild?.remove();
    window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 320);
    }, narrow ? 2300 : 2600);
  }

  coinTarget(): { x: number; y: number } | null {
    return this.hud.goldPos();
  }

  bumpGold(): void {
    this.hud.bump('gold');
  }

  // ---------------------------------------------------------------- フェーズ
  onPhase(prev: Phase | null, ph: Phase): void {
    this.root.dataset.phase = ph;
    this.hud.rebuild();
    this.nav.rebuild();
    if (ph === 'raid') {
      this.closeSheet(true);
      this.setRaidTitle(true);
    } else this.setRaidTitle(false);
    if (ph === 'morning') this.brief.show();
    else this.brief.hide();
    if (ph === 'night' || ph === 'settle') this.closeSheet(true);
    this.coach.onPhase(prev, ph);
    this.layout();
  }

  private setRaidTitle(on: boolean): void {
    if (on && !this.raidTitle) {
      this.raidTitle = h('div', { class: 'raid-title' });
      this.root.append(this.raidTitle);
    } else if (!on && this.raidTitle) {
      this.raidTitle.remove();
      this.raidTitle = null;
    }
  }

  private updateRaidTitle(): void {
    const st = this.st;
    const el = this.raidTitle;
    if (!el || !st?.raid) return;
    const key = `${st.raid.plan.title}|${st.heroes.map((x) => x.state).join(',')}`;
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    const heads = h('span', { class: 'heads' });
    for (const hero of st.heroes) heads.append(h('i', { class: hero.state === 'down' || hero.state === 'gone' || hero.state === 'flee' ? 'out' : '' }));
    el.replaceChildren(ic('raid', 'sm'), h('span', { text: st.raid.plan.title }), heads);
  }

  private updateHint(): void {
    const want = this.g.targeting === 'thunder' ? '雷を落とす勇者をタップ！' : '';
    if (want && !this.hintEl) {
      this.hintEl = h('div', { class: 'hint-line', onclick: () => (this.g.targeting = null) }, ic('thunder', 'sm'), ` ${want}`);
      this.root.append(this.hintEl);
    } else if (!want && this.hintEl) {
      this.hintEl.remove();
      this.hintEl = null;
    }
  }

  // ---------------------------------------------------------------- ダイアログ
  showEvent(ev: PendingEvent): void {
    this.dialogs.event(ev);
  }

  showReport(): void {
    this.dialogs.report();
  }

  showRaidResult(): void {
    this.dialogs.raidResult();
  }

  showGameOver(): void {
    const st = this.st;
    if (!st) return;
    this.dialogs.closeAll();
    this.closeSheet(true);
    this.coach.hide();
    const kind = st.gameOver?.kind ?? 'defeat';
    this.screens.gameOver(GAMEOVER_TEXT[kind].title, GAMEOVER_TEXT[kind].text);
  }

  showEnding(e: EndingInfo): void {
    this.dialogs.closeAll();
    this.closeSheet(true);
    this.coach.hide();
    this.screens.ending(e);
  }

  intro(): void {
    this.dialogs.intro();
  }

  heroInfo(id: number): void {
    const st = this.st;
    const hero = st?.heroes.find((x) => x.id === id);
    if (!st || !hero) return;
    const cls = HERO_CLASSES[hero.cls];
    this.toast(`${cls.name} ${hero.name} Lv${hero.level}　HP ${Math.ceil(hero.hp)}/${hero.hpMax}　${cls.desc}`, 'info');
    void heroScreenPos;
  }

  lordTalk(): void {
    const lines = [
      'ホネガワ「玉座の座り心地はいかがですか、魔王様」',
      'ホネガワ「魔王様、背筋をお伸ばしください。威厳が大事ですぞ」',
      'ホネガワ「先代様は玉座で居眠りばかりしておりました」',
      'ホネガワ「勇者が来たら、魔王様ご自身も戦うことになります。お体を大事に」',
      'ホネガワ「魔物たちの笑顔が、城の強さでございます」',
    ];
    const st = this.st;
    if (st) this.toast(`魔王 HP ${Math.ceil(st.lordHp)}/${st.lordHpMax}`, 'info');
    this.toast(lines[Math.floor(Math.random() * lines.length)], 'info');
  }

  askRestore(floor: number): void {
    const st = this.st;
    if (!st) return;
    if (floor !== st.floorsOpen) {
      this.toast('下の階から順番に修復しましょう', 'warn');
      return;
    }
    const cost = floorCost(st);
    if (!cost) return;
    this.dialogs.confirm({
      title: `${floor + 1}階を修復しますか？`,
      text: `崩れた${floor + 1}階を修復すると、新しく4部屋が使えるようになります。勇者の通り道も長くなり、玉座が遠くなります。`,
      cost,
      ok: '修復する',
      onOk: () => {
        if (this.g.cmd(restoreFloor(st))) this.g.r.focusRoom(floor * 4 + 1);
      },
    });
  }

  tapEmpty(): void {
    if (this.stack.length > 0) this.closeSheet();
  }

  onTroubleSolved(): void {
    this.coach.onTroubleSolved();
  }

  escape(): void {
    if (this.dialogs.isOpen()) this.dialogs.escape();
    else if (this.stack.length > 0) this.closeSheet();
  }
}

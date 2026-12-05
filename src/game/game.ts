// ゲーム全体の進行役：シミュレーション・描画・UI・音をつなぎ、時間を進める。
import { GameAudio } from '../audio/audio';
import type { TrackName } from '../audio/tracks';
import { Renderer } from '../render/renderer';
import type { CmdResult } from '../sim/commands';
import { kitchenRequired } from '../sim/commands';
import { RESEARCH } from '../sim/data/research';
import { computeEnding } from '../sim/ending';
import { dropEvent, resolveEvent, viewEvent, type EventResult } from '../sim/events';
import { drainFx, type Fx } from '../sim/fx';
import { castSkill } from '../sim/raid';
import { deleteSave, deserialize, loadGame, loadMeta, saveGame, saveMeta, serialize, type SaveMeta } from '../sim/save';
import { finishRaid, newGame, nextDay, startDay, step } from '../sim/sim';
import { tapTrouble } from '../sim/troubles';
import type { Difficulty, GameState, Phase, PendingEvent, ResearchKey, SkillKey } from '../sim/types';
import { UI } from '../ui/ui';
import { makeDemo, tickDemo } from './demo';
import { Input } from './input';

export type Speed = 0 | 1 | 2 | 3;

export interface HotData {
  save?: string | null;
  speed?: Speed;
}

export class Game {
  canvas: HTMLCanvasElement;
  r: Renderer;
  audio = new GameAudio();
  ui: UI;
  input: Input;
  st: GameState | null = null;
  meta: SaveMeta;
  speed: Speed = 1;
  private lastSpeed: Speed = 1;
  private last = performance.now();
  private prevPhase: Phase | null = null;
  /** 雷の標的選び中 */
  targeting: SkillKey | null = null;
  private raidResultT = 0;
  private raidResultShown = false;
  private eventDelay = 0;
  private hidden = false;
  private reduceMotion = false;
  /** タイトル画面の背景で動いている城 */
  private demo: GameState | null = null;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement, hot: HotData) {
    this.canvas = canvas;
    this.r = new Renderer(canvas);
    this.meta = loadMeta();
    this.audio.setVolumes(this.meta.bgm ?? 0.55, this.meta.se ?? 0.8, !!this.meta.muted);
    try {
      this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      /* noop */
    }
    this.ui = new UI(this, uiRoot);
    this.input = new Input(canvas, () => this.r.cam, {
      tap: (x, y) => this.tap(x, y),
      moved: () => this.r.userCamera(),
    });
    this.r.fx.coinTarget = () => this.ui.coinTarget();
    this.r.fx.onCoinArrive = () => {
      this.ui.bumpGold();
      this.audio.sfx('coin', 0.5);
    };

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.r.resize(w, h, window.devicePixelRatio || 1);
      this.ui.layout();
    };
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    resize();

    // フォントが届いたら看板や部屋の文字を描き直す
    try {
      void document.fonts?.ready.then(() => {
        this.r.invalidate();
        this.ui.layout();
      });
    } catch {
      /* noop */
    }

    // 最初の操作で音を有効にする
    const unlock = () => {
      this.audio.unlock();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });

    window.addEventListener('keydown', (e) => this.key(e));
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden;
      this.audio.suspend(this.hidden);
      if (this.hidden) this.autosave();
    });
    window.addEventListener('pagehide', () => this.autosave());

    if (hot.save) {
      const st = deserialize(hot.save);
      if (st) {
        this.enter(st);
        if (hot.speed !== undefined) this.speed = hot.speed;
      } else this.ui.showTitle();
    } else this.ui.showTitle();

    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------------------------------------------------------------- 状態の出入り
  snapshot(): HotData {
    return { save: this.st && this.st.phase !== 'gameover' && this.st.phase !== 'ending' ? serialize(this.st) : null, speed: this.speed };
  }

  newGame(diff: Difficulty): void {
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const st = newGame(seed, diff);
    if (this.meta.tutorialDone) st.tutorial = -1;
    deleteSave();
    this.enter(st);
    this.ui.intro();
  }

  continueGame(): boolean {
    const st = loadGame();
    if (!st) {
      this.ui.toast('セーブデータを読み込めませんでした', 'bad');
      return false;
    }
    this.enter(st);
    return true;
  }

  private enter(st: GameState): void {
    this.st = st;
    this.demo = null;
    this.prevPhase = null;
    this.raidResultShown = !!st.raid?.outcomeShown;
    this.raidResultT = 0;
    this.targeting = null;
    this.speed = 1;
    this.r.titleMode = false;
    this.r.fx.clear();
    this.r.selection = null;
    this.r.highlight.clear();
    drainFx();
    this.ui.enterGame();
    this.r.cam.fit(true);
    this.ui.defaultView();
  }

  toTitle(): void {
    this.autosave();
    this.st = null;
    this.prevPhase = null;
    this.r.selection = null;
    this.r.highlight.clear();
    this.ui.showTitle();
  }

  autosave(): void {
    const st = this.st;
    if (!st || st.phase === 'gameover' || st.phase === 'ending') return;
    // 襲撃中や夜の途中は朝のセーブを残す（再開時の整合性のため）
    if (st.phase === 'morning') saveGame(st);
  }

  saveMetaNow(): void {
    saveMeta(this.meta);
  }

  /** やり直し：最後の朝のセーブから */
  retryFromSave(): void {
    const st = loadGame();
    if (st) this.enter(st);
    else this.toTitle();
  }

  // ---------------------------------------------------------------- コマンド
  cmd(res: CmdResult, okToast = true): boolean {
    if (!res.ok) {
      this.ui.toast(res.msg, 'bad');
      this.audio.sfx('error');
      return false;
    }
    if (res.msg && okToast) this.ui.toast(res.msg, 'good');
    return true;
  }

  setSpeed(s: Speed): void {
    if (s > 0) this.lastSpeed = s;
    this.speed = s;
    this.audio.sfx('click');
  }

  togglePause(): void {
    this.setSpeed(this.speed === 0 ? this.lastSpeed || 1 : 0);
  }

  startDay(): void {
    const st = this.st;
    if (!st || st.phase !== 'morning') return;
    if (st.events.length > 0) {
      this.ui.toast('先に朝の用件を片付けましょう', 'warn');
      return;
    }
    if (kitchenRequired(st)) {
      this.ui.toast('まずは空き部屋に「食堂」を建てましょう。食堂がないとお客さんが来ず、稼げません', 'warn');
      this.audio.sfx('error');
      return;
    }
    startDay(st);
    if (this.speed === 0) this.speed = this.lastSpeed || 1;
    this.audio.sfx('start');
    this.r.fx.banner('営業開始', `${st.day}日目`, 'info');
    this.ui.closeSheet();
    this.r.cam.fit();
  }

  cast(key: SkillKey, target?: number): void {
    const st = this.st;
    if (!st) return;
    if (key === 'thunder' && target === undefined) {
      this.targeting = this.targeting === 'thunder' ? null : 'thunder';
      this.audio.sfx('click');
      return;
    }
    const err = castSkill(st, key, target);
    if (err) {
      this.ui.toast(err, 'bad');
      this.audio.sfx('error');
    }
    this.targeting = null;
  }

  resolve(ev: PendingEvent, idx: number): EventResult | null {
    const st = this.st;
    if (!st) return null;
    return resolveEvent(st, ev, idx);
  }

  dropEvent(ev: PendingEvent): void {
    if (this.st) dropEvent(this.st, ev);
  }

  /** 襲撃結果を閉じた */
  afterRaid(): void {
    const st = this.st;
    if (!st) return;
    finishRaid(st);
  }

  /** 精算を閉じた */
  afterReport(): void {
    const st = this.st;
    if (!st) return;
    nextDay(st);
  }

  // ---------------------------------------------------------------- 入力
  private tap(sx: number, sy: number): void {
    const st = this.st;
    if (!st || this.ui.blocking()) return;
    const hit = this.r.hitTest(st, sx, sy);
    if (this.targeting === 'thunder') {
      if (hit.kind === 'hero') {
        this.cast('thunder', hit.id);
        return;
      }
      this.ui.toast('勇者をタップしてください', 'warn');
      return;
    }
    switch (hit.kind) {
      case 'trouble': {
        const ok = tapTrouble(st, hit.id);
        if (ok) this.ui.onTroubleSolved();
        break;
      }
      case 'hero':
        this.ui.heroInfo(hit.id);
        break;
      case 'monster':
        this.audio.sfx('tab');
        this.ui.openMonster(hit.id);
        break;
      case 'lord':
        this.ui.lordTalk();
        break;
      case 'room':
        this.audio.sfx('tab');
        this.ui.openRoom(hit.id);
        break;
      case 'locked':
        this.ui.askRestore(hit.floor);
        break;
      default:
        this.ui.tapEmpty();
    }
  }

  private key(e: KeyboardEvent): void {
    if (!this.st || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'Escape') {
      this.targeting = null;
      this.ui.escape();
      return;
    }
    if (this.ui.blocking()) return;
    if (e.key === ' ') {
      e.preventDefault();
      if (this.st.phase === 'morning') this.startDay();
      else this.togglePause();
    } else if (e.key === '1' || e.key === '2' || e.key === '3') this.setSpeed(Number(e.key) as Speed);
    else if (e.key === 'f' || e.key === 'F') this.r.cam.fit();
  }

  /** パネルを開いていて、設定で「止める」にしているので時間が止まっている */
  sheetPaused(): boolean {
    const st = this.st;
    if (!st || (this.meta.pauseOnSheet ?? true) === false) return false;
    if (st.phase !== 'day' && st.phase !== 'raid' && st.phase !== 'night') return false;
    return this.ui.isSheetOpen();
  }

  // ---------------------------------------------------------------- ループ
  private frame(now: number): void {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.hidden) return;
    const st = this.st;
    if (st) {
      const blocked = this.ui.blocking() || this.sheetPaused();
      if (!blocked && this.speed > 0 && (st.phase === 'day' || st.phase === 'raid' || st.phase === 'night')) {
        const slow = this.r.slowmo > 0 ? 0.3 : 1;
        let sim = dt * this.speed * slow;
        // 襲撃中は 3倍速でも 2倍速まで（見逃し防止）
        if (st.phase === 'raid') sim = dt * Math.min(this.speed, 2) * slow;
        let guard = 0;
        while (sim > 1e-6 && guard++ < 12) {
          const d = Math.min(1 / 30, sim);
          step(st, d);
          sim -= d;
          if (st.phase !== 'day' && st.phase !== 'raid' && st.phase !== 'night') break;
        }
      }
      this.routeFx(drainFx());
      this.watch(dt);
    } else {
      if (!this.demo) {
        this.demo = makeDemo(((Date.now() / 1000) | 0) % 9973);
        drainFx();
      }
      tickDemo(this.demo, dt);
      // 背景なので、音や通知は出さず見た目の演出だけ
      const vis = drainFx().filter((f) => f.k === 'float' || f.k === 'puff' || f.k === 'hearts' || f.k === 'levelup' || f.k === 'warp' || f.k === 'split' || f.k === 'hit');
      this.r.addFx(vis, this.demo);
      this.titleCamera(dt);
    }
    this.r.render(st ?? this.demo, dt);
    this.ui.tick(dt);
  }

  private titleCamera(dt: number): void {
    const cam = this.r.cam;
    this.r.titleMode = true;
    cam.follow = null;
    const t = this.r.t;
    const fz = cam.fitZoom();
    // ゆっくり城の中を見て回る
    cam.tx = 410 + Math.sin(t * 0.045) * 150;
    // 少し上を見る：最上階の玉座がロゴの上段の真後ろに来ないように（看板の後ろに隠れる位置へ）
    cam.ty = -470 + Math.sin(t * 0.031) * 150;
    cam.tz = fz * 1.2;
    cam.clampTarget();
    void dt;
  }

  private routeFx(list: Fx[]): void {
    if (list.length === 0) return;
    const rest: Fx[] = [];
    for (const f of list) {
      if (f.k === 'sfx') this.audio.sfx(f.name, f.vol ?? 1);
      else if (f.k === 'toast') this.ui.toast(f.text, f.tone);
      else if (f.k === 'research') {
        const def = RESEARCH[f.key as ResearchKey];
        if (def) {
          this.ui.toast(`研究完了！「${def.name}」`, 'good');
          this.r.fx.banner('研究完了', def.name, 'info');
        }
      } else if (f.k === 'shake' && this.reduceMotion) continue;
      else rest.push(f);
    }
    this.r.addFx(rest, this.st);
  }

  private watch(dt: number): void {
    const st = this.st!;
    const ph = st.phase;
    if (ph !== this.prevPhase) {
      const prev = this.prevPhase;
      this.prevPhase = ph;
      this.onPhase(prev, ph);
    }
    // イベント（朝はすぐ、昼は少し間をおいて）
    if ((ph === 'morning' || ph === 'day') && st.events.length > 0 && !this.ui.blocking()) {
      this.eventDelay += dt;
      if (ph === 'morning' || this.eventDelay > 0.5) {
        this.eventDelay = 0;
        const ev = st.events[0];
        const v = viewEvent(st, ev);
        if (!v) dropEvent(st, ev);
        else this.ui.showEvent(ev);
      }
    } else this.eventDelay = 0;
    // 襲撃の決着
    if (ph === 'raid' && st.raid?.result && !this.raidResultShown) {
      this.raidResultT += dt;
      if (this.raidResultT > (st.raid.result === 'win' ? 2.4 : 2.0)) {
        this.raidResultShown = true;
        this.targeting = null;
        if (st.raid.result === 'win') {
          this.music('victory');
          this.ui.showRaidResult();
        } else {
          finishRaid(st); // → gameover
        }
      }
    }
  }

  music(name: TrackName | null): void {
    this.audio.bgm(name);
  }

  private onPhase(prev: Phase | null, ph: Phase): void {
    const st = this.st!;
    this.ui.onPhase(prev, ph);
    switch (ph) {
      case 'morning':
        this.music('morning');
        this.autosave();
        this.targeting = null;
        if (prev === 'settle') this.r.cam.fit();
        break;
      case 'day':
        this.music('day');
        break;
      case 'raid': {
        this.raidResultShown = false;
        this.raidResultT = 0;
        const boss = !!st.raid?.plan.boss || !!st.raid?.plan.final;
        this.music(boss ? 'boss' : 'raid');
        this.audio.sfx('alarm');
        this.r.followRaid = true;
        this.r.followHold = 0;
        if (this.speed === 0) this.speed = 1;
        break;
      }
      case 'night':
        if (prev !== 'raid' || this.audio.current !== 'victory') this.music('night');
        else window.setTimeout(() => this.st?.phase === 'night' && this.music('night'), 2600);
        this.r.cam.fit();
        break;
      case 'settle':
        this.ui.showReport();
        break;
      case 'gameover':
        // 朝のセーブは残す（「この日の朝からやり直す」用）
        this.music('defeat');
        this.ui.showGameOver();
        break;
      case 'ending': {
        this.music('ending');
        const e = computeEnding(st);
        const m = this.meta;
        m.clears = (m.clears ?? 0) + 1;
        if ((m.bestScore ?? 0) < e.score) {
          m.bestScore = e.score;
          m.bestRank = e.rank;
        }
        m.endings = Array.from(new Set([...(m.endings ?? []), e.key]));
        this.saveMetaNow();
        deleteSave();
        this.ui.showEnding(e);
        break;
      }
      default:
        break;
    }
  }
}

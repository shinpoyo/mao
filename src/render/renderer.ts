// 描画の司令塔：背景→城→部屋→キャラクター→エフェクト→ライティング→画面上の表示 の順に描く。
import { FACILITIES, SYNERGIES } from '../sim/data/facilities';
import type { Fx } from '../sim/fx';
import {
  CASTLE_W,
  COLS,
  ROOM_FLOORS,
  ROOM_H,
  ROOM_W,
  SLAB,
  THRONE_FLOOR,
  THRONE_X,
  TOWER_W,
  floorY,
  roomX0,
} from '../sim/layout';
import { HERO_CLASSES } from '../sim/data/heroes';
import { heroScreenPos } from '../sim/raid';
import { roomAt } from '../sim/state';
import { TROUBLE_INFO } from '../sim/troubles';
import type { GameState, Guest, Hero, Monster, Room, Trouble } from '../sim/types';
import { floorCost } from '../sim/commands';
import { Camera } from './camera';
import {
  BACK_BOX,
  CASTLE_TOP,
  FRAME_BOX,
  drawBraziers,
  drawCastleSmoke,
  drawFlags,
  drawGateFront,
  drawTowerLamps,
  drawWarpCircles,
  paintBack,
  paintFrame,
  throneLights,
  towerLamps,
} from './castle';
import { INK, circ, ell, rgba, rr } from './colors';
import type { Anim, Mood, Pose, Tool } from './chars/common';
import { drawEmote, icon } from './chars/emotes';
import { SPECIES } from '../sim/data/species';
import { SPECIES_SCALE, SPECIES_TOP, drawMonster } from './chars/monsters';
import { GUEST_SCALE, HERO_SCALE, drawGuest, drawHero, drawLord, drawNpc } from './chars/people';
import { Effects } from './effects';
import {
  FLOOR_TOP,
  RH,
  RW,
  RoomArtCache,
  drawConstruction,
  drawDirt,
  drawFire,
  drawRoomFront,
  drawRoomLive,
  drawSynergyHeart,
  drawTrapMark,
  roomLightSpots,
} from './rooms';
import { OUTDOOR_LIGHTS, drawClouds, drawGround, drawMountains, drawSky, makeAtmos, type Atmos } from './world';

export interface Selection {
  kind: 'room' | 'monster';
  id: number;
}

export type Hit =
  | { kind: 'trouble'; id: number }
  | { kind: 'hero'; id: number }
  | { kind: 'monster'; id: number }
  | { kind: 'lord' }
  | { kind: 'room'; id: number }
  | { kind: 'locked'; floor: number }
  | { kind: 'none' };

interface Light {
  x: number;
  y: number;
  r: number;
  color: string;
  a: number;
}

const WORK_TOOL: Record<string, Tool> = {
  farm: 'hoe',
  kitchen: 'ladle',
  onsen: 'brush',
  training: 'fist',
  lab: 'book',
  trapshop: 'hammer',
  mine: 'pick',
  treasury: 'coin',
  prison: 'keys',
  bed: 'none',
};


const UI_FONT = '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Yu Gothic", sans-serif';

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dpr = 1;
  w = 800;
  h = 600;
  cam = new Camera();
  fx = new Effects();
  arts = new RoomArtCache();
  t = 0;
  selection: Selection | null = null;
  highlight = new Set<number>();
  highlightColor = '#7ae07a';
  showLabels = true;
  followRaid = true;
  /** プレイヤーがカメラを触ったら、しばらく自動追尾を止める */
  followHold = 0;
  titleMode = false;
  slowmo = 0;
  private back: HTMLCanvasElement | null = null;
  private frame: HTMLCanvasElement | null = null;
  private cacheScale = 0;
  private wantScale = 1;
  private scaleTimer = 0;
  private light: HTMLCanvasElement;
  private lctx: CanvasRenderingContext2D;
  private glow: HTMLCanvasElement;
  private gctx: CanvasRenderingContext2D;
  private maskSprite: HTMLCanvasElement;
  private glowSprites = new Map<string, HTMLCanvasElement>();
  private warpActive = new Map<string, number>();
  private troubleHits: { id: number; x: number; y: number; r: number }[] = [];
  private heroHits: { id: number; x: number; y: number; r: number }[] = [];
  private emoteSince = new Map<number, { e: string; t: number }>();
  private lastSt: GameState | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.light = document.createElement('canvas');
    this.lctx = this.light.getContext('2d')!;
    this.glow = document.createElement('canvas');
    this.gctx = this.glow.getContext('2d')!;
    this.maskSprite = makeMaskSprite();
  }

  resize(w: number, h: number, dpr: number): void {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(2, Math.max(1, dpr));
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.light.width = Math.max(1, Math.round(w / 2));
    this.light.height = Math.max(1, Math.round(h / 2));
    this.glow.width = this.light.width;
    this.glow.height = this.light.height;
    this.cam.resize(w, h);
  }

  /** フォント読み込み後などにキャッシュを作り直す */
  invalidate(): void {
    this.arts.clear();
    this.back = null;
    this.frame = null;
  }

  // ---------------------------------------------------------------- fx の受け取り
  addFx(list: Fx[], st: GameState | null): void {
    const fx = this.fx;
    for (const f of list) {
      switch (f.k) {
        case 'coin':
          fx.coin(f.x, f.y, f.n);
          break;
        case 'float':
          fx.floatText(f.x, f.y, f.text, f.color, f.big);
          break;
        case 'puff':
          fx.burst('puff', f.x, f.y, f.n ?? 8, f.color, 50, 20, -20, 6, 0.9);
          break;
        case 'hit':
          fx.spell('hit', f.x, f.y, f.crit ? 0.32 : 0.22, 1, f.color ?? '#ffffff', !!f.crit);
          fx.burst('spark', f.x, f.y, f.crit ? 10 : 5, f.color ?? '#ffffff', 140, 40, 200, 2, 0.35);
          break;
        case 'shake':
          this.cam.shake(f.amp);
          break;
        case 'trap':
          fx.trap(f.room, f.trap);
          break;
        case 'spell': {
          const k = f.skill;
          if (k === 'thunder') {
            fx.spell('thunder', f.x, f.y, 0.5);
            fx.burst('spark', f.x, f.y - 20, 16, '#fff27a', 200, 60, 300, 2.4, 0.5);
          } else if (k === 'roar') fx.spell('roar', f.x, f.y, 0.9);
          else if (k === 'sleep') {
            fx.spell('sleep', f.x, f.y, 1.4);
            for (let i = 0; i < 3; i++) fx.burst('z', f.x, f.y - 40, 1, '#e8ecff', 20, 30, -20, 10 + i * 3, 1.4);
          } else if (k === 'inferno') {
            fx.spell('inferno', f.x, f.y, 1.2);
            fx.burst('ember', f.x, f.y - 30, 18, '#ffb03a', 90, 120, -80, 3, 1.1);
          } else if (k === 'breath') {
            let dir = 1;
            if (st) {
              let best = Infinity;
              for (const h of st.heroes) {
                if (h.state === 'gone' || h.state === 'down') continue;
                const p = heroScreenPos(st, h);
                const d = Math.abs(p.x - f.x) + Math.abs(p.y - (f.y + 30)) * 2;
                if (d < best) {
                  best = d;
                  dir = p.x >= f.x ? 1 : -1;
                }
              }
            }
            fx.spell('breath', f.x + dir * 14, f.y, 0.8, dir);
          } else if (k === 'bomb') {
            fx.spell('bomb', f.x, f.y, 0.5);
            fx.burst('puff', f.x, f.y, 10, '#8a7a7a', 90, 40, -30, 6, 0.9);
            fx.burst('spark', f.x, f.y, 12, '#ffcf5a', 180, 60, 200, 2, 0.4);
          } else if (k === 'wave') fx.spell('wave', f.x, f.y + 20, 1.0);
          break;
        }
        case 'levelup':
          fx.spell('levelup', f.x, f.y + 30, 1.3);
          fx.floatText(f.x, f.y - 20, 'LEVEL UP!', '#ffe066', true);
          fx.burst('star', f.x, f.y, 10, '#ffe066', 70, 70, 60, 4, 1.1);
          break;
        case 'built': {
          const fl = Math.floor(f.room / COLS);
          const col = f.room % COLS;
          const x = roomX0(col) + ROOM_W / 2;
          const y = floorY(fl);
          fx.spell('built', x, y, 1.1);
          const cols = ['#ff6a8a', '#ffd447', '#7ae0ff', '#9aff7a', '#c08aff'];
          for (let i = 0; i < 5; i++) fx.burst('confetti', x, y - 60, 6, cols[i], 160, 120, 220, 3, 1.4);
          break;
        }
        case 'warp': {
          fx.spell('warp', f.x, f.y, 0.6);
          const floor = Math.round(-f.y / 130);
          this.warpActive.set(`${floor}:${f.x < CASTLE_W / 2 ? 0 : 1}`, 1);
          break;
        }
        case 'hearts':
          for (let i = 0; i < 3; i++) fx.burst('heart', f.x + (i - 1) * 6, f.y, 1, '#ff6a9a', 20, 40, -30, 4 + i, 1.2);
          break;
        case 'flash':
          fx.flash(f.color, f.a);
          break;
        case 'slowmo':
          this.slowmo = Math.max(this.slowmo, f.t);
          break;
        case 'banner':
          fx.banner(f.text, f.sub ?? '', f.tone);
          break;
        case 'split':
          fx.spell('split', f.x, f.y, 0.6);
          fx.floatText(f.x, f.y - 40, 'ぷるん!', '#8ae0ff', false);
          fx.burst('drop', f.x, f.y - 10, 8, '#8ae0ff', 80, 60, 300, 3, 0.7);
          break;
        default:
          break;
      }
    }
  }

  // ---------------------------------------------------------------- メイン描画
  render(st: GameState | null, dt: number): void {
    this.t += dt;
    this.lastSt = st;
    const ctx = this.ctx;
    const t = this.t;
    if (this.slowmo > 0) this.slowmo -= dt;
    this.fx.update(dt);
    for (const [k, v] of this.warpActive) {
      const nv = v - dt * 1.6;
      if (nv <= 0) this.warpActive.delete(k);
      else this.warpActive.set(k, nv);
    }
    this.updateFollow(st, dt);
    this.cam.update(dt);
    this.updateCacheScale(dt);

    const raid = !!st && st.phase === 'raid';
    const atmos = makeAtmos(this.hourOf(st), raid);

    // 背景（画面空間）
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    drawSky(ctx, this.w, this.h, atmos, t, this.cam);
    drawMountains(ctx, this.cam, atmos, this.dpr);
    drawClouds(ctx, this.cam, atmos, t, this.dpr);
    this.worldTransform();
    drawGround(ctx, atmos, t);

    // 城
    this.ensureCaches();
    if (this.back) ctx.drawImage(this.back, BACK_BOX.x0, BACK_BOX.y0, BACK_BOX.x1 - BACK_BOX.x0, BACK_BOX.y1 - BACK_BOX.y0);
    if (st) this.drawRooms(st, atmos);
    drawWarpCircles(ctx, t, this.warpActive);
    drawTowerLamps(ctx, t);
    drawBraziers(ctx, t, raid);
    if (this.frame) ctx.drawImage(this.frame, FRAME_BOX.x0, FRAME_BOX.y0, FRAME_BOX.x1 - FRAME_BOX.x0, FRAME_BOX.y1 - FRAME_BOX.y0);
    if (st) {
      const hasKitchen = st.rooms.some((r) => r.facility === 'kitchen' && r.build <= 0);
      const hasOnsen = st.rooms.some((r) => r.facility === 'onsen' && r.build <= 0);
      drawCastleSmoke(ctx, hasKitchen, hasOnsen, st.phase === 'day' || st.phase === 'morning', t);
    }
    drawFlags(ctx, t, raid);
    if (st) this.drawSynergies(st);

    // キャラクター
    if (st) {
      this.drawCharacters(st);
      for (const r of st.rooms) if (r.floor < st.floorsOpen) drawRoomFront(ctx, r, roomX0(r.col), floorY(r.floor) - ROOM_H, t);
    }
    drawGateFront(ctx, st?.phase ?? 'day', t);
    this.fx.drawWorld(ctx, t);

    // ライティング
    this.drawLighting(st, atmos);

    // 頭上のアイコン（暗くても見えるように後で描く）
    if (st) {
      this.worldTransform();
      this.drawEmotes(st);
      this.drawSelection(st);
    }

    // 画面空間
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (st && !this.titleMode) {
      if (this.showLabels) this.drawLabels(st);
      this.drawBars(st);
      this.drawTroubles(st);
    }
    this.fx.drawFloaters(ctx, this.cam);
    this.fx.drawCoins(ctx, this.cam);
    this.drawVignette(raid);
    this.fx.drawBanners(ctx, this.w, this.h);
    this.fx.drawFlash(ctx, this.w, this.h);
  }

  private hourOf(st: GameState | null): number {
    if (!st || this.titleMode) return 19.4;
    switch (st.phase) {
      case 'morning':
        return 7.1;
      case 'day':
        return st.clock / 60;
      case 'raid':
        return 18.5;
      case 'night':
        return 21 + Math.max(0, 3.2 - (st.flags.nightT ?? 0)) * 0.4;
      case 'settle':
        return 22.5;
      default:
        return 20;
    }
  }

  worldTransform(): void {
    const c = this.cam;
    const z = c.zoom;
    this.ctx.setTransform(this.dpr * z, 0, 0, this.dpr * z, this.dpr * (c.cx() - c.x * z + c.shakeX), this.dpr * (c.cy() - c.y * z + c.shakeY));
  }

  private updateCacheScale(dt: number): void {
    const want = Math.min(2, Math.max(1, Math.ceil(this.dpr * this.cam.zoom * 1.15 * 2) / 2));
    if (want !== this.wantScale) {
      this.wantScale = want;
      this.scaleTimer = 0.35;
    }
    if (this.scaleTimer > 0) {
      this.scaleTimer -= dt;
      if (this.scaleTimer <= 0 || this.cacheScale === 0) this.applyScale();
    } else if (this.cacheScale === 0) this.applyScale();
  }

  private applyScale(): void {
    if (this.wantScale === this.cacheScale) return;
    this.cacheScale = this.wantScale;
    this.arts.setScale(this.cacheScale);
    this.back = null;
    this.frame = null;
  }

  private ensureCaches(): void {
    const s = this.cacheScale || 1;
    if (!this.back) this.back = paintCache(BACK_BOX, s, paintBack);
    if (!this.frame) this.frame = paintCache(FRAME_BOX, s, paintFrame);
  }

  // ---------------------------------------------------------------- 部屋
  private drawRooms(st: GameState, atmos: Atmos): void {
    const ctx = this.ctx;
    const t = this.t;
    const dayProg = st.phase === 'day' ? Math.max(0, (st.clock - 480) / 600) : st.phase === 'morning' ? 0 : 1;
    const working = new Map<number, number>();
    for (const m of st.monsters) if (m.act === 'work' && m.job.kind === 'work') working.set(m.job.room, (working.get(m.job.room) ?? 0) + 1);
    const vis = this.cam.visible();
    for (const r of st.rooms) {
      const x0 = roomX0(r.col);
      const y0 = floorY(r.floor) - ROOM_H;
      if (x0 > vis.x1 || x0 + RW < vis.x0 || y0 > vis.y1 || y0 + RH < vis.y0) continue;
      const variant = r.id * 7 + r.floor * 3 + r.col;
      const locked = r.floor >= st.floorsOpen;
      if (locked) {
        ctx.drawImage(this.arts.get('locked', 1, variant), x0, y0, RW, RH);
        continue;
      }
      if (r.kind === 'facility' && r.facility) {
        if (r.build > 0 && r.buildKind === 'new') ctx.drawImage(this.arts.get('empty', 1, variant), x0, y0, RW, RH);
        else ctx.drawImage(this.arts.get(r.facility, r.level), x0, y0, RW, RH);
      } else if (r.kind === 'rubble') {
        ctx.drawImage(this.arts.get('rubble', 1, variant), x0, y0, RW, RH);
      } else {
        ctx.drawImage(this.arts.get('empty', 1, variant), x0, y0, RW, RH);
      }
      if (r.kind === 'facility' && r.build <= 0) {
        const prisoners = st.prisoners.filter((p) => p.room === r.id).map((p) => ({ x: p.x, cls: p.cls }));
        drawRoomLive(ctx, r, x0, y0, { t, dayProgress: dayProg, gold: st.gold, working: working.get(r.id) ?? 0, prisoners });
        drawDirt(ctx, x0, y0, r.dirt, t);
      }
      if (r.build > 0) {
        const ghost = r.buildKind === 'new' && r.facility ? this.arts.get(r.facility, 1) : null;
        drawConstruction(ctx, r, x0, y0, t, ghost);
      }
      if (r.trap) drawTrapMark(ctx, r.trap, r.trapArmed, x0, y0, t);
      if (r.fire > 0) drawFire(ctx, x0, y0, t, Math.min(1, r.fire / 4 + 0.4));
      // 襲撃中、罠が発動した部屋
      const fxT = st.raid?.roomFx[r.id];
      if (fxT && fxT > 0) {
        ctx.fillStyle = `rgba(255,220,150,${Math.min(0.3, fxT * 0.2)})`;
        ctx.fillRect(x0, y0, RW, RH);
      }
      // 選択・ハイライト
      if (this.highlight.has(r.id)) {
        const a = 0.55 + Math.sin(t * 5) * 0.25;
        ctx.fillStyle = rgba(this.highlightColor, 0.13 + Math.sin(t * 5) * 0.05);
        ctx.fillRect(x0, y0, RW, RH);
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -t * 20;
        rr(ctx, x0 + 3, y0 + 3, RW - 6, RH - 6, 6);
        ctx.strokeStyle = rgba(this.highlightColor, a + 0.2);
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (this.selection?.kind === 'room' && this.selection.id === r.id) {
        rr(ctx, x0 + 2, y0 + 2, RW - 4, RH - 4, 6);
        ctx.strokeStyle = `rgba(255,220,90,${0.75 + Math.sin(t * 6) * 0.25})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
    void atmos;
  }

  private drawSynergies(st: GameState): void {
    for (let f = 0; f < st.floorsOpen && f < ROOM_FLOORS; f++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = roomAt(st, f, c);
        const b = roomAt(st, f, c + 1);
        if (!a || !b || a.kind !== 'facility' || b.kind !== 'facility' || a.build > 0 || b.build > 0) continue;
        const sy = SYNERGIES.find((s) => (s.a === a.facility && s.b === b.facility) || (s.a === b.facility && s.b === a.facility));
        if (!sy) continue;
        drawSynergyHeart(this.ctx, roomX0(c + 1), floorY(f) - ROOM_H + 52, this.t + c, !!sy.bad);
      }
    }
  }

  // ---------------------------------------------------------------- キャラクター
  private drawCharacters(st: GameState): void {
    const ctx = this.ctx;
    const t = this.t;
    const troubleBy = new Map<number, Trouble>();
    const brawl = new Set<number>();
    for (const tr of st.troubles) {
      troubleBy.set(tr.monster, tr);
      if (tr.kind === 'fight') {
        brawl.add(tr.monster);
        brawl.add(tr.target);
      }
    }
    type Item = { y: number; draw: () => void };
    const items: Item[] = [];
    const vis = this.cam.visible();
    const inView = (x: number, y: number) => x > vis.x0 - 80 && x < vis.x1 + 80 && y > vis.y0 - 20 && y < vis.y1 + 120;

    // 魔物
    for (const m of st.monsters) {
      if (brawl.has(m.id)) continue;
      const fy = floorY(m.floor) - 4 + m.lane * 0.35;
      if (!inView(m.x, fy)) continue;
      items.push({ y: fy + m.floor * -1000, draw: () => this.drawMonsterEntity(st, m, fy, troubleBy.get(m.id)) });
    }
    // ケンカの砂煙
    for (const tr of st.troubles) {
      if (tr.kind !== 'fight') continue;
      const a = st.monsters.find((m) => m.id === tr.monster);
      const b = st.monsters.find((m) => m.id === tr.target);
      if (!a) continue;
      const x = b && b.floor === a.floor ? (a.x + b.x) / 2 : a.x;
      const y = floorY(a.floor) - 4;
      items.push({ y: y + a.floor * -1000 + 1, draw: () => drawBrawl(ctx, x, y, t, a, b) });
    }
    // 客
    for (const g of st.guests) {
      let fy = floorY(g.floor) - 4 + g.lane * 0.35;
      if (!inView(g.x, fy)) continue;
      const room = st.rooms[g.target];
      const bathing = g.act === 'visit' && room?.facility === 'onsen';
      if (bathing) fy += 9;
      items.push({ y: fy + g.floor * -1000, draw: () => this.drawGuestEntity(g, fy, room) });
    }
    // 勇者
    for (const h of st.heroes) {
      if (h.state === 'gone') continue;
      const p = heroScreenPos(st, h);
      const fy = p.y - 3 + h.lane * 0.35;
      items.push({ y: fy + Math.floor(-p.y / 130) * -1000 + 2, draw: () => this.drawHeroEntity(st, h, p.x, fy) });
    }
    // 捕虜
    for (const pr of st.prisoners) {
      const r = st.rooms[pr.room];
      if (!r) continue;
      const x = roomX0(r.col) + 50 + pr.x * (RW - 60);
      const fy = floorY(r.floor) - 6;
      items.push({
        y: fy + r.floor * -1000 - 2,
        draw: () => drawHero(ctx, x, fy, 0.92, { cls: pr.cls, variant: pr.id * 7, boss: false, prisoner: true }, { anim: 'sit', t: t + pr.id, facing: -1, mood: 'sad' }),
      });
    }
    // 魔王と執事
    items.push({ y: floorY(THRONE_FLOOR) * 1 + THRONE_FLOOR * -1000 - 1, draw: () => this.drawThroneCast(st) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    void ctx;
  }

  private monsterPose(st: GameState, m: Monster, tr: Trouble | undefined): Pose {
    let anim: Anim = 'idle';
    let tool: Tool | undefined;
    let mood: Mood = 'normal';
    let swing: number | undefined;
    switch (m.act) {
      case 'walk':
      case 'leave':
      case 'warp':
        anim = m.act === 'leave' ? 'walk' : st.phase === 'night' ? 'run' : 'walk';
        break;
      case 'work': {
        anim = 'work';
        const r = m.job.kind === 'work' ? st.rooms[m.job.room] : undefined;
        tool = r?.facility ? WORK_TOOL[r.facility] : 'none';
        if (tool === 'book' && m.species === 'imp') tool = 'flask';
        break;
      }
      case 'eat':
        anim = 'eat';
        mood = 'happy';
        break;
      case 'bathe':
        anim = 'bathe';
        mood = 'happy';
        break;
      case 'rest':
        anim = 'rest';
        mood = 'sleep';
        break;
      case 'sleep':
        anim = 'sleep';
        mood = 'sleep';
        break;
      case 'guard':
        anim = 'guard';
        mood = 'determined';
        break;
      case 'fight': {
        anim = 'fight';
        const iv = SPECIES[m.species].atkInterval;
        swing = Math.max(0, Math.min(1, (iv - m.cd) / iv));
        mood = 'angry';
        break;
      }
      case 'ko':
        anim = 'ko';
        mood = 'dizzy';
        break;
      default:
        anim = 'idle';
    }
    if (tr) {
      switch (tr.kind) {
        case 'theft':
          anim = 'carry';
          mood = 'smug';
          break;
        case 'eat_guest':
        case 'eat_ally':
          anim = 'chomp';
          mood = 'evil';
          break;
        case 'prank':
          anim = 'work';
          tool = 'brush';
          mood = 'smug';
          break;
        case 'sulk':
          anim = 'sulk';
          mood = 'angry';
          break;
        case 'sneeze':
          anim = 'idle';
          mood = 'shock';
          break;
        case 'arm':
          anim = 'idle';
          mood = 'shock';
          break;
        case 'nibble':
          anim = 'eat';
          mood = 'happy';
          break;
        case 'nap':
          anim = 'rest';
          mood = 'sleep';
          break;
        case 'stone':
          anim = 'statue';
          mood = 'normal';
          break;
        case 'scream':
          anim = 'idle';
          mood = 'shock';
          break;
        case 'scratch':
          anim = 'fight';
          mood = 'smug';
          break;
        case 'vanish':
          anim = 'idle';
          mood = 'smug';
          break;
        case 'bite':
          anim = 'chomp';
          mood = 'evil';
          break;
        case 'heads':
          anim = 'fight';
          mood = 'angry';
          break;
        case 'rampage':
          anim = 'run';
          mood = 'angry';
          break;
        case 'crumble':
          anim = 'crumble';
          mood = 'dizzy';
          break;
        case 'charm':
          anim = 'cheer';
          mood = 'smug';
          break;
        default:
          break;
      }
    } else if (anim === 'idle' || anim === 'walk' || anim === 'work') {
      if (m.sat < 25) mood = 'angry';
      else if (m.sat < 40) mood = 'sad';
      else if (m.emote === 'heart' || m.emote === 'note') mood = 'happy';
      if (m.quitting) mood = 'sad';
    }
    if (m.hitT > 0) mood = 'hurt';
    return { anim, t: this.t + (m.id % 17) * 0.31, facing: m.facing, tool, mood, swing, hit: m.hitT > 0 ? m.hitT / 0.22 : 0, seed: m.variant };
  }

  private drawMonsterEntity(st: GameState, m: Monster, fy: number, tr: Trouble | undefined): void {
    const ctx = this.ctx;
    const pose = this.monsterPose(st, m, tr);
    const scale = 1 + Math.min(0.18, (m.level - 1) * 0.02);
    const bathing = m.act === 'bathe';
    let sx = 1;
    let sy = 1;
    let alpha = 1;
    if (m.warpT > 0) {
      const half = 0.275;
      const k = Math.abs(m.warpT - half) / half;
      sx = Math.max(0.05, k);
      sy = 1 + (1 - k) * 0.6;
      alpha = 0.3 + k * 0.7;
    }
    // ゴーストが消えている最中はほぼ透明
    if (tr?.kind === 'vanish') alpha *= 0.18 + 0.1 * Math.sin(this.t * 5);
    else if (m.species === 'ghost') alpha *= 0.85;
    // 影（入浴中は浴槽の縁に隠れるので描かない）
    if (!bathing) {
      const sw = 14 * SPECIES_SCALE[m.species] * scale;
      ctx.fillStyle = 'rgba(20,10,30,0.32)';
      ell(ctx, m.x, fy + 1, sw * sx, sw * 0.26);
      ctx.fill();
    }
    ctx.save();
    if (bathing) {
      const top = floorY(m.floor) - ROOM_H;
      ctx.beginPath();
      ctx.rect(m.x - 64, top, 128, ROOM_H - 3);
      ctx.clip();
    }
    ctx.globalAlpha = alpha;
    if (sx !== 1 || sy !== 1) {
      ctx.translate(m.x, fy);
      ctx.scale(sx, sy);
      ctx.translate(-m.x, -fy);
    }
    drawMonster(ctx, m.x, fy, scale, { species: m.species, variant: m.variant, rare: m.rare, armLost: m.armLost, smell: m.smell }, pose);
    ctx.restore();
    // 盗みの最中は足跡のような小さな煙
    if (tr?.kind === 'theft' && Math.floor(this.t * 6) % 3 === 0) {
      ctx.fillStyle = 'rgba(200,190,180,0.4)';
      circ(ctx, m.x - m.facing * 10, fy - 2, 2.5);
      ctx.fill();
    }
    // ネコマタの爪とぎ跡
    if (tr?.kind === 'scratch') {
      ctx.strokeStyle = 'rgba(255,245,230,0.85)';
      ctx.lineWidth = 1.6;
      const bx = m.x + m.facing * 16;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + i * 3.5 * m.facing, fy - 40);
        ctx.lineTo(bx + (i * 3.5 - 4) * m.facing, fy - 22);
        ctx.stroke();
      }
    }
    // マンドラゴラの「叫ぶ寸前」の震え線
    if (tr?.kind === 'scream') {
      ctx.strokeStyle = 'rgba(200,255,170,0.8)';
      ctx.lineWidth = 1.5;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(m.x, fy - 30, 18 + (this.t * 20) % 8, s > 0 ? -0.6 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.6);
        ctx.stroke();
      }
    }
    // ドラゴンのくしゃみの炎
    if (tr?.kind === 'sneeze') {
      ctx.fillStyle = 'rgba(120,110,120,0.5)';
      circ(ctx, m.x + m.facing * 22, fy - 52 + Math.sin(this.t * 4) * 2, 6);
      ctx.fill();
    }
  }

  private drawGuestEntity(g: Guest, fy: number, room: Room | undefined): void {
    const ctx = this.ctx;
    let anim: Anim = 'walk';
    let mood: Mood = 'normal';
    const bathing = g.act === 'visit' && room?.facility === 'onsen';
    if (g.act === 'visit') {
      const fac = room?.facility;
      anim = fac === 'onsen' ? 'bathe' : fac === 'kitchen' ? 'eat' : 'idle';
      mood = g.happy >= 1 ? 'happy' : 'sad';
      // お化け屋敷ではときどき驚く
      if (fac === 'haunted' && Math.sin(this.t * 1.7 + g.id) > 0.55) mood = 'shock';
    } else if (g.act === 'queue') {
      anim = 'idle';
      mood = 'sad';
    } else if (g.act === 'eaten') {
      anim = 'panic';
      mood = 'shock';
    } else if (g.act === 'leave') {
      mood = g.happy >= 1 ? 'happy' : 'sad';
    }
    if (!bathing) {
      ctx.fillStyle = 'rgba(20,10,30,0.18)';
      ell(ctx, g.x, fy + 1, 12, 3);
      ctx.fill();
    }
    let alpha = 1;
    if (g.warpT > 0) alpha = 0.3 + (Math.abs(g.warpT - 0.275) / 0.275) * 0.7;
    ctx.save();
    if (bathing) {
      const top = floorY(g.floor) - ROOM_H;
      ctx.beginPath();
      ctx.rect(g.x - 45, top, 90, ROOM_H - 3);
      ctx.clip();
    }
    ctx.globalAlpha = alpha;
    const shakeX = g.act === 'eaten' ? Math.sin(this.t * 40) * 1.5 : 0;
    drawGuest(ctx, g.x + shakeX, fy, 1, g.kind, g.variant, { anim, t: this.t + g.id * 0.37, facing: g.facing, mood, seed: g.variant });
    ctx.restore();
    if (g.act === 'queue') drawEmote(ctx, 'sweat', g.x, fy - 40 * GUEST_SCALE[g.kind], 0.9, this.t);
  }

  private drawHeroEntity(st: GameState, h: Hero, x: number, fy: number): void {
    const ctx = this.ctx;
    let anim: Anim = 'walk';
    let mood: Mood = 'determined';
    let swing: number | undefined;
    let alpha = 1;
    const bathing = h.state === 'bath';
    switch (h.state) {
      case 'walk':
        anim = h.sleepT > 0 ? 'rest' : 'walk';
        mood = h.sleepT > 0 ? 'sleep' : 'normal';
        break;
      case 'fight': {
        anim = h.sleepT > 0 ? 'rest' : 'fight';
        mood = h.sleepT > 0 ? 'sleep' : 'determined';
        const iv = h.interval;
        swing = Math.max(0, Math.min(1, (iv - Math.max(0, h.cd)) / iv));
        break;
      }
      case 'down':
        anim = 'down';
        alpha = Math.max(0, Math.min(1, h.stateT / 0.6));
        break;
      case 'flee':
        anim = 'run';
        mood = 'shock';
        break;
      case 'bath':
        anim = 'bathe';
        mood = 'happy';
        break;
      case 'eat':
        anim = 'eat';
        mood = 'happy';
        break;
      case 'loot':
        anim = 'carry';
        mood = 'smug';
        break;
      case 'stop':
        anim = 'idle';
        mood = h.stopMood ?? 'shock';
        break;
      default:
        break;
    }
    if (h.hitT > 0 && anim !== 'down') mood = 'hurt';
    if (!bathing) {
      ctx.fillStyle = 'rgba(20,10,30,0.32)';
      ell(ctx, x, fy + 1, 12 * HERO_SCALE[h.cls], 3);
      ctx.fill();
    }
    ctx.save();
    if (bathing) {
      const clipBot = fy - h.lane * 0.35;
      ctx.beginPath();
      ctx.rect(x - 45, clipBot - ROOM_H, 90, ROOM_H);
      ctx.clip();
    }
    ctx.globalAlpha = alpha;
    drawHero(ctx, x, fy, 1, { cls: h.cls, variant: h.variant, boss: h.boss }, { anim, t: this.t + h.id * 0.41, facing: h.facing, mood, swing, hit: h.hitT > 0 ? h.hitT / 0.22 : 0, seed: h.variant });
    ctx.restore();
    // 状態異常
    if (h.slowT > 0) {
      ell(ctx, x, fy + 1, 13, 3.5);
      ctx.fillStyle = 'rgba(120,220,90,0.75)';
      ctx.fill();
    }
    if (h.burnT > 0) {
      for (let i = 0; i < 2; i++) {
        const fx = x - 6 + i * 12;
        const ff = Math.sin(this.t * 20 + i) * 1.5;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 30 - 8 - ff);
        ctx.quadraticCurveTo(fx + 5, fy - 30, fx, fy - 26);
        ctx.quadraticCurveTo(fx - 5, fy - 30, fx, fy - 38 - ff);
        ctx.fillStyle = '#ff8a2a';
        ctx.fill();
      }
    }
    if (h.weakT > 0) {
      ctx.fillStyle = 'rgba(170,110,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(x + 14, fy - 34);
      ctx.lineTo(x + 20, fy - 34);
      ctx.lineTo(x + 20, fy - 28);
      ctx.lineTo(x + 23, fy - 28);
      ctx.lineTo(x + 17, fy - 22);
      ctx.lineTo(x + 11, fy - 28);
      ctx.lineTo(x + 14, fy - 28);
      ctx.closePath();
      ctx.fill();
    }
    void st;
  }

  private drawThroneCast(st: GameState): void {
    const ctx = this.ctx;
    const y1 = floorY(THRONE_FLOOR);
    const raid = st.raid;
    const state = raid && st.phase === 'raid' ? raid.lordState : 'sit';
    const awakened = !!raid?.awakened && st.phase === 'raid';
    const hit = raid && raid.lordHitT > 0 ? raid.lordHitT / 0.25 : 0;
    // 執事ホネガワ（高頭身スマート執事）
    const hx = state === 'sit' ? THRONE_X + 76 : CASTLE_W - TOWER_W - 26;
    ctx.fillStyle = 'rgba(20,10,30,0.34)';
    ell(ctx, hx, y1 - 1, 14, 3.4);
    ctx.fill();
    if (state === 'sit') {
      drawNpc(ctx, hx, y1 - 3, 1.0, 'honegawa', { anim: 'idle', t: this.t, facing: -1 });
    } else {
      drawNpc(ctx, hx, y1 - 3, 1.0, 'honegawa', { anim: 'panic', t: this.t, facing: -1, mood: 'shock' });
      drawEmote(ctx, 'sweat', hx, y1 - 78, 1, this.t);
    }
    let lx = THRONE_X;
    let ly = y1 - 6;
    let facing: 1 | -1 = 1;
    if (state !== 'sit') {
      const leader = st.heroes.filter((h) => h.state !== 'gone' && h.state !== 'down').sort((a, b) => b.s - a.s)[0];
      if (leader) facing = heroScreenPos(st, leader).x < THRONE_X ? -1 : 1;
      ly = y1 - 2;
      lx = THRONE_X + facing * 18;
    }
    ctx.fillStyle = 'rgba(20,10,30,0.36)';
    ell(ctx, lx, y1 - 1, 30, 5.2);
    ctx.fill();
    drawLord(ctx, lx, ly, 1.08, { state, awakened }, { anim: 'idle', t: this.t, facing, hit });
  }

  // ---------------------------------------------------------------- 頭上表示
  private drawEmotes(st: GameState): void {
    const ctx = this.ctx;
    for (const m of st.monsters) {
      if (!m.emote) {
        this.emoteSince.delete(m.id);
        continue;
      }
      const prev = this.emoteSince.get(m.id);
      if (!prev || prev.e !== m.emote) this.emoteSince.set(m.id, { e: m.emote, t: this.t });
      const age = this.t - (this.emoteSince.get(m.id)?.t ?? this.t);
      if (st.troubles.some((t) => t.monster === m.id)) continue;
      const fy = floorY(m.floor) - 4;
      const top = SPECIES_TOP[m.species] * SPECIES_SCALE[m.species] * (1 + Math.min(0.18, (m.level - 1) * 0.02));
      const lying = m.act === 'ko' || m.act === 'sleep';
      drawEmote(ctx, m.emote, m.x + (lying ? -6 : 4), fy - (lying ? 18 : top + 2), 1, this.t, age);
    }
    // 眠っている勇者
    for (const h of st.heroes) {
      if (h.sleepT > 0 && (h.state === 'walk' || h.state === 'fight')) {
        const p = heroScreenPos(st, h);
        drawEmote(ctx, 'zzz', p.x, p.y - 40, 1, this.t);
      }
    }
    // 居眠りトラブル
    for (const tr of st.troubles) {
      if (tr.kind !== 'nap') continue;
      const m = st.monsters.find((x) => x.id === tr.monster);
      if (m) drawEmote(ctx, 'zzz', m.x, floorY(m.floor) - 30, 1, this.t);
    }
  }

  private drawSelection(st: GameState): void {
    if (this.selection?.kind !== 'monster') return;
    const m = st.monsters.find((x) => x.id === this.selection!.id);
    if (!m) return;
    const ctx = this.ctx;
    const fy = floorY(m.floor) - 4 + m.lane * 0.35;
    const w = 16 * SPECIES_SCALE[m.species] + 6;
    ell(ctx, m.x, fy + 1, w, w * 0.3);
    ctx.strokeStyle = `rgba(255,220,90,${0.7 + Math.sin(this.t * 6) * 0.3})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // 下向きの矢印
    const top = SPECIES_TOP[m.species] * SPECIES_SCALE[m.species];
    const ay = fy - top - 16 + Math.sin(this.t * 5) * 3;
    ctx.beginPath();
    ctx.moveTo(m.x - 6, ay - 8);
    ctx.lineTo(m.x + 6, ay - 8);
    ctx.lineTo(m.x, ay);
    ctx.closePath();
    ctx.fillStyle = '#ffd447';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // ---------------------------------------------------------------- 画面空間の表示
  private drawLabels(st: GameState): void {
    const ctx = this.ctx;
    const z = this.cam.zoom;
    const fs = Math.max(10, Math.min(14, 11.5 * Math.sqrt(z * 1.4)));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const r of st.rooms) {
      if (r.floor >= st.floorsOpen) continue;
      const cx = roomX0(r.col) + RW / 2;
      const top = floorY(r.floor) - ROOM_H;
      // 部屋上部の石スラブ中央に配置し、部屋内の象徴的な壁面アート（掛け軸・窓・富士山等）を隠さない
      const s = this.cam.worldToScreen(cx, top - SLAB / 2);
      if (s.x < -60 || s.x > this.w + 60 || s.y < -30 || s.y > this.h + 30) continue;
      let text = '';
      let sub = '';
      let col = '#fff8e8';
      let bg = 'rgba(26,15,36,0.82)';
      if (r.kind === 'facility' && r.facility) {
        text = FACILITIES[r.facility].name;
        if (r.build > 0) {
          sub = r.buildKind === 'upgrade' ? '強化中' : '建設中';
        }
      } else if (r.kind === 'rubble') {
        text = '瓦礫';
        col = '#d8cfe0';
        bg = 'rgba(28,18,38,0.68)';
        if (r.build > 0) sub = '撤去中';
      } else {
        text = '空き部屋';
        col = '#cfe8c8';
        bg = 'rgba(26,38,28,0.68)';
      }
      ctx.font = `800 ${fs}px ${UI_FONT}`;
      const tw = ctx.measureText(text).width;
      const stars = r.kind === 'facility' && r.build <= 0 ? r.level : 0;
      const starW = stars > 0 ? stars * fs * 0.62 + 4 : 0;
      const w = tw + starW + 14;
      const h = fs + 5;
      rr(ctx, s.x - w / 2, s.y - h / 2, w, h, h / 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,245,220,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillText(text, s.x - starW / 2, s.y + 0.5);
      for (let i = 0; i < stars; i++) {
        const sx = s.x + tw / 2 - starW / 2 + 6 + i * fs * 0.62 + fs * 0.28;
        drawStar(ctx, sx, s.y, fs * 0.32, '#ffd447');
      }
      // 働き手の枠
      if (r.kind === 'facility' && r.facility && r.build <= 0 && z > 0.38) {
        const slots = FACILITIES[r.facility].slots[r.level - 1] ?? 0;
        if (slots > 0) {
          const ws = st.monsters.filter((m) => m.job.kind === 'work' && m.job.room === r.id).length;
          const pip = Math.max(3, fs * 0.28);
          const pw = slots * (pip * 2 + 3);
          for (let i = 0; i < slots; i++) {
            const px = s.x - pw / 2 + pip + i * (pip * 2 + 3);
            const py = s.y + h / 2 + pip + 2;
            circ(ctx, px, py, pip);
            ctx.fillStyle = i < ws ? '#7ae07a' : 'rgba(30,18,40,0.65)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      if (sub) {
        ctx.font = `700 ${fs * 0.85}px ${UI_FONT}`;
        ctx.strokeStyle = 'rgba(20,10,30,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(sub, s.x, s.y + h + 1);
        ctx.fillStyle = '#ffe58a';
        ctx.fillText(sub, s.x, s.y + h + 1);
      }
    }
    // 封鎖された階（城内の木・鉄製立て看板風）
    if (st.floorsOpen < ROOM_FLOORS) {
      for (let f = st.floorsOpen; f < ROOM_FLOORS; f++) {
        const s = this.cam.worldToScreen(CASTLE_W / 2, floorY(f) - ROOM_H / 2);
        if (s.y < -40 || s.y > this.h + 40) continue;
        const next = f === st.floorsOpen;
        const cost = floorCost(st);
        const t1 = next ? `${f + 1}F 崩落中 ─ タップで修復` : `${f + 1}F 崩落中`;
        const t2 = next && cost ? `${cost[0]}G・資材${cost[1]}` : '下の階を先に修復';
        const big = Math.max(12, Math.min(18, 15 * Math.sqrt(z * 1.4)));
        ctx.font = `900 ${big}px ${UI_FONT}`;
        const w = Math.max(ctx.measureText(t1).width, 130) + 46;
        const h = big * 2.75;
        const x0 = s.x - w / 2;
        const y0 = s.y - h / 2;
        // 落ち影
        rr(ctx, x0, y0 + 3, w, h, 11);
        ctx.fillStyle = 'rgba(12,6,20,0.6)';
        ctx.fill();
        // 本体
        rr(ctx, x0, y0, w, h, 11);
        const bg = ctx.createLinearGradient(0, y0, 0, y0 + h);
        if (next) {
          bg.addColorStop(0, 'rgba(54,32,58,0.94)');
          bg.addColorStop(1, 'rgba(32,18,38,0.95)');
        } else {
          bg.addColorStop(0, 'rgba(38,26,42,0.72)');
          bg.addColorStop(1, 'rgba(24,16,30,0.74)');
        }
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = next ? '#f5c342' : 'rgba(220,210,235,0.26)';
        ctx.lineWidth = next ? 2.2 : 1.5;
        ctx.stroke();
        // 四隅の小さな鋲
        ctx.fillStyle = next ? 'rgba(255,216,106,0.7)' : 'rgba(200,190,215,0.28)';
        for (const [rx, ry] of [
          [x0 + 7, y0 + 7],
          [x0 + w - 7, y0 + 7],
          [x0 + 7, y0 + h - 7],
          [x0 + w - 7, y0 + h - 7],
        ]) {
          circ(ctx, rx, ry, 1.8);
          ctx.fill();
        }
        drawLock(ctx, x0 + 22, s.y - big * 0.4, big * 0.55, next ? '#ffd447' : '#9a90a8');
        ctx.fillStyle = next ? '#fff5dc' : '#b8b0c0';
        ctx.fillText(t1, s.x + 8, s.y - big * 0.44);
        ctx.font = `800 ${big * 0.8}px ${UI_FONT}`;
        ctx.fillStyle = next ? '#ffd447' : '#9a90a8';
        ctx.fillText(t2, s.x + 8, s.y + big * 0.66);
      }
    }
  }

  private drawBars(st: GameState): void {
    const ctx = this.ctx;
    this.heroHits = [];
    if (st.phase === 'raid' || st.heroes.length > 0) {
      const liveHeroes: { h: Hero; sx: number; sy: number; bw: number }[] = [];
      for (const h of st.heroes) {
        if (h.state === 'gone') continue;
        const p = heroScreenPos(st, h);
        const top = 46 * HERO_SCALE[h.cls];
        const s = this.cam.worldToScreen(p.x, p.y - top);
        const sBody = this.cam.worldToScreen(p.x, p.y - 20);
        this.heroHits.push({ id: h.id, x: sBody.x, y: sBody.y, r: Math.max(22, 26 * this.cam.zoom) });
        if (h.state === 'down') continue;
        const bw = Math.max(30, 36 * Math.sqrt(this.cam.zoom * 1.5)) * (h.boss ? 1.4 : 1);
        liveHeroes.push({ h, sx: s.x, sy: s.y, bw });
      }
      // 取り巻きを先に配置し、ボスを上に重ねて重なりを回避
      liveHeroes.sort((a, b) => Number(a.h.boss) - Number(b.h.boss));
      const placed: { x0: number; x1: number; y: number }[] = [];
      for (const item of liveHeroes) {
        const { h, sx, sy, bw } = item;
        let by = sy - (h.boss ? 16 : 8);
        const x0 = sx - bw / 2 - 2;
        const x1 = sx + bw / 2 + 2;
        while (placed.some((p) => p.x0 < x1 && p.x1 > x0 && Math.abs(p.y - by) < 7.5)) {
          by -= 7.5;
        }
        placed.push({ x0, x1, y: by });
        bar(ctx, sx - bw / 2, by, bw, 5, h.hp / h.hpMax, h.boss ? '#ff4a5a' : '#ff8a5a');
        if (h.boss) {
          ctx.font = `900 ${Math.max(11, 12 * Math.sqrt(this.cam.zoom * 1.5))}px ${UI_FONT}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = 'rgba(20,10,30,0.9)';
          ctx.strokeText(h.name, sx, by - 3);
          ctx.fillStyle = '#ffd447';
          ctx.fillText(h.name, sx, by - 3);
        }
      }
      for (const m of st.monsters) {
        if (m.act !== 'fight' && !(st.phase === 'raid' && m.hp < m.hpMax && m.act !== 'ko')) continue;
        const top = SPECIES_TOP[m.species] * SPECIES_SCALE[m.species];
        const s = this.cam.worldToScreen(m.x, floorY(m.floor) - top - 4);
        const bw = Math.max(24, 28 * Math.sqrt(this.cam.zoom * 1.5));
        bar(ctx, s.x - bw / 2, s.y - 6, bw, 4, m.hp / m.hpMax, '#7ae07a');
      }
    }
  }

  private drawTroubles(st: GameState): void {
    const ctx = this.ctx;
    this.troubleHits = [];
    const R = Math.max(17, Math.min(27, 30 * Math.sqrt(this.cam.zoom)));
    const margin = R + 6;
    const minX = margin;
    const maxX = Math.max(minX, this.w - margin);
    const minY = margin + this.cam.insets.top;
    const maxY = Math.max(minY, this.h - margin - this.cam.insets.bottom - 14);

    type Bubble = {
      tr: Trouble;
      tx: number;
      ty: number;
      idealY: number;
      cx: number;
      cy: number;
      off: boolean;
      frac: number;
      urgent: boolean;
      r: number;
    };
    const bubbles: Bubble[] = [];

    for (const tr of st.troubles) {
      const m = st.monsters.find((x) => x.id === tr.monster);
      if (!m) continue;
      let wx = m.x;
      let wy = floorY(m.floor) - 4 - SPECIES_TOP[m.species] * SPECIES_SCALE[m.species] - 14;
      if (tr.kind === 'crumble') {
        wy = floorY(m.floor) - 24;
      } else if (tr.kind === 'sneeze') {
        const r = st.rooms[tr.target];
        if (r) {
          wx = roomX0(r.col) + RW / 2;
          wy = floorY(r.floor) - ROOM_H + 30;
        }
      } else if (tr.kind === 'fight') {
        const o = st.monsters.find((x) => x.id === tr.target);
        if (o && o.floor === m.floor) wx = (m.x + o.x) / 2;
        wy = floorY(m.floor) - 70;
      }
      const target = this.cam.worldToScreen(wx, wy);
      const idealY = target.y - R * 1.25;
      const off = target.x < minX || target.x > maxX || idealY < minY || idealY > maxY;
      const cx = Math.max(minX, Math.min(maxX, target.x));
      const cy = Math.max(minY, Math.min(maxY, idealY));
      const frac = Math.max(0, tr.t / tr.dur);
      const urgent = frac < 0.35;
      const pulse = 1 + Math.sin(this.t * (urgent ? 14 : 7)) * (urgent ? 0.1 : 0.06);
      bubbles.push({ tr, tx: target.x, ty: target.y, idealY, cx, cy, off, frac, urgent, r: R * pulse });
    }

    // 同一部屋・近接キャラのトラブル吹き出し同士が重ならないよう押し分ける
    if (bubbles.length > 1) {
      const minDist = R * 2.35;
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 0; i < bubbles.length; i++) {
          for (let j = i + 1; j < bubbles.length; j++) {
            const a = bubbles[i];
            const b = bubbles[j];
            const dx = b.cx - a.cx;
            const dy = b.cy - a.cy;
            const d = Math.hypot(dx, dy);
            if (d >= minDist) continue;
            const ux = d < 0.01 ? (i % 2 === 0 ? 1 : -1) : dx / d;
            const uy = d < 0.01 ? 0 : dy / d;
            const push = (minDist - d) * 0.52;
            a.cx -= ux * push * 1.15;
            b.cx += ux * push * 1.15;
            a.cy -= uy * push * 0.7;
            b.cy += uy * push * 0.7;
          }
        }
        for (const b of bubbles) {
          b.cx = Math.max(minX, Math.min(maxX, b.cx));
          b.cy = Math.max(minY, Math.min(maxY, b.cy));
        }
      }
    }

    const kindIcon: Record<string, string> = {
      theft: 'bag',
      eat_guest: 'mouth',
      eat_ally: 'mouth',
      prank: 'brush',
      sulk: 'cloud',
      sneeze: 'fire',
      arm: 'bone',
      nibble: 'food',
      fight: 'fist',
      nap: '!',
      stone: 'rock',
      scream: 'scream',
      scratch: 'claw',
      vanish: 'boo',
      bite: 'fang',
      heads: 'heads',
      rampage: 'horns',
      crumble: 'bone',
      charm: 'heart',
    };

    for (const b of bubbles) {
      const { tr, tx, ty, idealY, cx, cy, off, frac, urgent, r } = b;
      this.troubleHits.push({ id: tr.id, x: cx, y: cy, r: r + 10 });
      ctx.save();
      if (off) {
        // 画面外なら方向を示す
        const ang = Math.atan2(idealY - cy, tx - cx);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (r + 12), cy + Math.sin(ang) * (r + 12));
        ctx.lineTo(cx + Math.cos(ang + 0.5) * (r + 1), cy + Math.sin(ang + 0.5) * (r + 1));
        ctx.lineTo(cx + Math.cos(ang - 0.5) * (r + 1), cy + Math.sin(ang - 0.5) * (r + 1));
        ctx.closePath();
        ctx.fillStyle = '#ff3a4a';
        ctx.fill();
      } else {
        // 対象キャラへ向けた小さな吹き出しの尾（分離時にも誰のトラブルか分かるように）
        const dx = tx - cx;
        const dy = ty - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > r * 0.7) {
          const ang = Math.atan2(dy, dx);
          const tip = Math.min(dist - 2, r + 15);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * tip, cy + Math.sin(ang) * tip);
          ctx.lineTo(cx + Math.cos(ang + 0.28) * (r - 1), cy + Math.sin(ang + 0.28) * (r - 1));
          ctx.lineTo(cx + Math.cos(ang - 0.28) * (r - 1), cy + Math.sin(ang - 0.28) * (r - 1));
          ctx.closePath();
          ctx.fillStyle = '#ffe8df';
          ctx.fill();
          ctx.strokeStyle = '#d0203a';
          ctx.lineWidth = 2;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
      }
      // 外側のリング（残り時間）
      circ(ctx, cx, cy, r + 4);
      ctx.fillStyle = 'rgba(20,10,30,0.55)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.strokeStyle = urgent ? '#ff5a5a' : '#ffe066';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
      // 本体
      circ(ctx, cx, cy, r - 1);
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r);
      g.addColorStop(0, '#fff8f0');
      g.addColorStop(1, '#ffe2d8');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#d0203a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.translate(cx, cy);
      icon(ctx, kindIcon[tr.kind] ?? '!', r * 0.68, this.t);
      ctx.restore();
      // 「！」の小さなバッジ
      circ(ctx, cx + r * 0.72, cy - r * 0.72, r * 0.36);
      ctx.fillStyle = '#e0203a';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${r * 0.5}px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', cx + r * 0.72, cy - r * 0.7);
      // ラベル（リング下端に密着させ、下の魔物の顔に被らないようにする）
      const label = TROUBLE_INFO[tr.kind].title;
      const fs = Math.max(10, r * 0.46);
      ctx.font = `800 ${fs}px ${UI_FONT}`;
      const tw = ctx.measureText(label).width + 12;
      const lh = fs + 5;
      const ly = cy + r - 3;
      rr(ctx, cx - tw / 2, ly, tw, lh, lh / 2);
      ctx.fillStyle = urgent ? 'rgba(200,20,50,0.94)' : 'rgba(30,18,40,0.88)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, cx, ly + lh / 2 + 0.5);
    }
  }

  private drawVignette(raid: boolean): void {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    if (raid) {
      const p = 0.32 + Math.sin(this.t * 3) * 0.08;
      g.addColorStop(0, 'rgba(120,0,20,0)');
      g.addColorStop(1, `rgba(150,0,30,${p})`);
    } else {
      g.addColorStop(0, 'rgba(10,5,20,0)');
      g.addColorStop(1, 'rgba(10,5,20,0.28)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // ---------------------------------------------------------------- ライティング
  private collectLights(st: GameState | null, raid: boolean): Light[] {
    const out: Light[] = [];
    if (st) {
      for (const r of st.rooms) {
        if (r.floor >= st.floorsOpen) continue;
        const x0 = roomX0(r.col);
        const y0 = floorY(r.floor) - ROOM_H;
        for (const l of roomLightSpots(r)) out.push({ x: x0 + l.dx, y: y0 + l.dy, r: l.rad, color: l.color, a: 1 });
        if (r.fire > 0) out.push({ x: x0 + RW / 2, y: y0 + FLOOR_TOP - 20, r: 130, color: '#ff7a2a', a: 1 });
      }
    }
    for (const l of towerLamps()) out.push({ x: l.x, y: l.y + 8, r: 75, color: '#ffbf6a', a: 1 });
    for (const l of throneLights(raid)) out.push({ ...l, a: 1 });
    for (const l of OUTDOOR_LIGHTS) out.push({ ...l, color: '#ff9a6a', a: 1 });
    for (const l of this.fx.lights()) out.push(l);
    return out;
  }

  private glowSprite(color: string): HTMLCanvasElement {
    let c = this.glowSprites.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const gctx = c.getContext('2d')!;
      const g = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, rgba(color, 1));
      g.addColorStop(1, rgba(color, 0));
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 64, 64);
      this.glowSprites.set(color, c);
    }
    return c;
  }

  private drawLighting(st: GameState | null, atmos: Atmos): void {
    const dark = Math.min(0.72, atmos.night * 0.66 + (atmos.raid ? 0.12 : 0));
    if (dark < 0.02) return;
    const lctx = this.lctx;
    const lw = this.light.width;
    const lh = this.light.height;
    const kx = lw / this.w;
    const ky = lh / this.h;
    const c = this.cam;
    const z = c.zoom;
    const baseRgb = atmos.raid ? '40,6,24' : '8,8,30';

    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.clearRect(0, 0, lw, lh);

    // 空・月・星・襲撃の夕焼けを濁らせないよう、城シルエットと地面帯だけを暗マスクで覆う
    lctx.setTransform(z * kx, 0, 0, z * ky, (c.cx() - c.x * z + c.shakeX) * kx, (c.cy() - c.y * z + c.shakeY) * ky);
    const vis = c.visible();
    const gx0 = vis.x0 - 200;
    const gw = vis.x1 - vis.x0 + 400;
    const gfade = lctx.createLinearGradient(0, -115, 0, 0);
    gfade.addColorStop(0, `rgba(${baseRgb},0)`);
    gfade.addColorStop(1, `rgba(${baseRgb},1)`);
    lctx.fillStyle = gfade;
    lctx.fillRect(gx0, -115, gw, 116);
    lctx.fillStyle = `rgb(${baseRgb})`;
    lctx.fillRect(gx0, 0, gw, Math.max(400, vis.y1 + 200));
    fillCastleMask(lctx);

    // 光源で暗幕を抜く（事前生成スプライトで勾配再生成を回避）
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'destination-out';
    const lights = this.collectLights(st, atmos.raid);
    for (const l of lights) {
      const s = c.worldToScreen(l.x, l.y);
      const flick = 1 + Math.sin(this.t * 9 + l.x) * 0.02;
      const rx = l.r * z * kx * flick;
      const ry = l.r * z * ky * flick;
      const x = s.x * kx;
      const y = s.y * ky;
      if (x < -rx || x > lw + rx || y < -ry || y > lh + ry) continue;
      lctx.globalAlpha = l.a;
      lctx.drawImage(this.maskSprite, x - rx, y - ry, rx * 2, ry * 2);
    }
    lctx.globalAlpha = 1;

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = dark;
    ctx.drawImage(this.light, 0, 0, this.w, this.h);
    ctx.globalAlpha = 1;

    // 暖色の光（半解像度バッファへ集約して1回で加算合成）
    const gctx = this.gctx;
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.globalCompositeOperation = 'source-over';
    gctx.globalAlpha = 1;
    gctx.clearRect(0, 0, lw, lh);
    gctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const s = c.worldToScreen(l.x, l.y);
      const rx = l.r * z * 0.8 * kx;
      const ry = l.r * z * 0.8 * ky;
      const x = s.x * kx;
      const y = s.y * ky;
      if (x < -rx || x > lw + rx || y < -ry || y > lh + ry) continue;
      gctx.globalAlpha = 0.22 * dark * l.a;
      gctx.drawImage(this.glowSprite(l.color), x - rx, y - ry, rx * 2, ry * 2);
    }
    gctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.glow, 0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------- カメラ追尾
  /** ドラッグやピンチなど、プレイヤーがカメラを操作したとき */
  userCamera(): void {
    this.followHold = 6;
    this.cam.follow = null;
  }

  private updateFollow(st: GameState | null, dt: number): void {
    if (this.followHold > 0) this.followHold -= dt;
    if (!st || st.phase !== 'raid' || !this.followRaid || this.titleMode || this.followHold > 0) {
      if (this.cam.follow && (!st || st.phase !== 'raid' || this.followHold > 0)) this.cam.follow = null;
      return;
    }
    const live = st.heroes.filter((h) => h.state !== 'gone' && h.state !== 'down' && h.state !== 'flee');
    if (live.length === 0) return;
    const lead = live.sort((a, b) => b.s - a.s)[0];
    const p = heroScreenPos(st, lead);
    const z = Math.min(1.5, Math.max(0.9, this.cam.fitZoom() * 2.0));
    this.cam.follow = { x: p.x + 50 * lead.facing, y: p.y - 70, zoom: z };
  }

  // ---------------------------------------------------------------- タップ判定
  hitTest(st: GameState, sx: number, sy: number): Hit {
    for (const h of this.troubleHits) {
      if ((sx - h.x) ** 2 + (sy - h.y) ** 2 <= h.r * h.r) return { kind: 'trouble', id: h.id };
    }
    if (st.phase === 'raid') {
      let best: { id: number; d: number } | null = null;
      for (const h of this.heroHits) {
        const d = Math.hypot(sx - h.x, sy - h.y);
        if (d <= h.r && (!best || d < best.d)) best = { id: h.id, d };
      }
      if (best) return { kind: 'hero', id: best.id };
    }
    const w = this.cam.screenToWorld(sx, sy);
    const pad = 10 / this.cam.zoom;
    let bestM: { id: number; d: number } | null = null;
    for (const m of st.monsters) {
      if (m.act === 'leave') continue;
      const fy = floorY(m.floor) - 4;
      const top = SPECIES_TOP[m.species] * SPECIES_SCALE[m.species];
      const hw = 12 * SPECIES_SCALE[m.species] + pad;
      if (w.x < m.x - hw || w.x > m.x + hw || w.y < fy - top - pad || w.y > fy + pad) continue;
      const d = Math.abs(w.x - m.x) + Math.abs(w.y - (fy - top / 2)) * 0.5;
      if (!bestM || d < bestM.d) bestM = { id: m.id, d };
    }
    if (bestM) return { kind: 'monster', id: bestM.id };
    const ty = floorY(THRONE_FLOOR);
    if (Math.abs(w.x - THRONE_X) < 50 && w.y < ty && w.y > ty - 110) return { kind: 'lord' };
    for (let f = 0; f < ROOM_FLOORS; f++) {
      const y1 = floorY(f);
      if (w.y > y1 || w.y < y1 - ROOM_H) continue;
      if (w.x < TOWER_W || w.x >= TOWER_W + COLS * ROOM_W) break;
      if (f >= st.floorsOpen) return { kind: 'locked', floor: f };
      const col = Math.floor((w.x - TOWER_W) / ROOM_W);
      return { kind: 'room', id: f * COLS + col };
    }
    return { kind: 'none' };
  }

  focusRoom(id: number, zoom?: number): void {
    const f = Math.floor(id / COLS);
    const c = id % COLS;
    this.cam.follow = null;
    this.cam.lookAt(roomX0(c) + ROOM_W / 2, floorY(f) - ROOM_H / 2, zoom ?? Math.max(this.cam.tz, this.cam.fitZoom() * 1.8));
  }

  focusMonster(m: Monster): void {
    this.cam.follow = null;
    this.cam.lookAt(m.x, floorY(m.floor) - 40, Math.max(this.cam.tz, this.cam.fitZoom() * 2));
  }

  get state(): GameState | null {
    return this.lastSt;
  }
}

function paintCache(box: { x0: number; y0: number; x1: number; y1: number }, s: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil((box.x1 - box.x0) * s);
  c.height = Math.ceil((box.y1 - box.y0) * s);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(s, 0, 0, s, -box.x0 * s, -box.y0 * s);
  paint(ctx);
  return c;
}

function makeMaskSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.95)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

/** 夜間マスク用の城シルエット（空・星・月を濁らせないため建物領域のみを塗る） */
function fillCastleMask(ctx: CanvasRenderingContext2D): void {
  const top = CASTLE_TOP - SLAB;
  // 本丸・外壁・基礎上の胴体
  ctx.fillRect(-16, top, CASTLE_W + 32, -top + 2);
  // 左の城門縁石
  ctx.fillRect(-24, -98, 12, 100);
  // 右の控え壁
  ctx.beginPath();
  ctx.moveTo(CASTLE_W + 16, 2);
  ctx.lineTo(CASTLE_W + 38, 2);
  ctx.lineTo(CASTLE_W + 38, -60);
  ctx.lineTo(CASTLE_W + 16, -150);
  ctx.closePath();
  ctx.fill();
  // 外壁の垂れ幕
  for (const f of [1, 3]) {
    const y = floorY(f) - 108;
    ctx.fillRect(-42, y, 26, 74);
    ctx.fillRect(CASTLE_W + 16, y, 26, 74);
  }
  // 胸壁
  ctx.fillRect(-16, top - 26, TOWER_W + 16, 26);
  ctx.fillRect(CASTLE_W - TOWER_W, top - 26, TOWER_W + 16, 26);
  ctx.fillRect(TOWER_W, top - 20, CASTLE_W - TOWER_W * 2, 20);
  // 塔の屋根（左右）
  const tBase = top - 18;
  for (const cx of [TOWER_W / 2 - 8, CASTLE_W - TOWER_W / 2 + 8]) {
    const w = 74;
    const h = 128;
    ctx.fillRect(cx - w - 8, tBase - 6, (w + 8) * 2, 8);
    ctx.beginPath();
    ctx.moveTo(cx - w, tBase);
    ctx.quadraticCurveTo(cx - w * 0.4, tBase - h * 0.4, cx, tBase - h);
    ctx.quadraticCurveTo(cx + w * 0.4, tBase - h * 0.4, cx + w, tBase);
    ctx.closePath();
    ctx.fill();
  }
  // 中央の大屋根と尖塔
  const mBase = top - 8;
  const apex = mBase - 118;
  ctx.beginPath();
  ctx.moveTo(TOWER_W + 20, mBase);
  ctx.lineTo(THRONE_X, apex);
  ctx.lineTo(CASTLE_W - TOWER_W - 20, mBase);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(THRONE_X - 10, apex + 8);
  ctx.lineTo(THRONE_X, apex - 56);
  ctx.lineTo(THRONE_X + 10, apex + 8);
  ctx.closePath();
  ctx.fill();
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: number, color: string): void {
  rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2);
  ctx.fillStyle = 'rgba(20,10,30,0.85)';
  ctx.fill();
  const vv = Math.max(0, Math.min(1, v));
  if (vv > 0) {
    const fw = Math.max(h, w * vv);
    rr(ctx, x, y, fw, h, h / 2);
    ctx.fillStyle = vv < 0.3 ? '#ff4a4a' : color;
    ctx.fill();
    rr(ctx, x + 0.8, y + 0.5, Math.max(0, fw - 1.6), Math.max(1, h * 0.4), h * 0.25);
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fill();
  }
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr2 = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
    else ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawLock(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y - s * 0.2, s * 0.55, Math.PI, 0);
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.22;
  ctx.stroke();
  rr(ctx, x - s * 0.8, y - s * 0.2, s * 1.6, s * 1.25, s * 0.2);
  ctx.fillStyle = color;
  ctx.fill();
}

/** ケンカの砂煙（漫画風） */
function drawBrawl(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, a: Monster, b: Monster | undefined): void {
  const cy = y - 24;
  // 手足やしっぽがはみ出る
  for (let i = 0; i < 5; i++) {
    const ang = t * 7 + i * 1.3;
    const len = 26 + Math.sin(t * 13 + i) * 6;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(x + Math.cos(ang) * len, cy + Math.sin(ang) * len * 0.7);
    ctx.stroke();
    ctx.strokeStyle = i % 2 ? '#7cbd4a' : '#a9c48f';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + t * 3;
    const r = 14 + Math.sin(t * 11 + i * 2) * 3;
    circ(ctx, x + Math.cos(ang) * 14, cy + Math.sin(ang) * 9, r);
    ctx.fillStyle = '#e8e0d4';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  circ(ctx, x, cy, 16);
  ctx.fillStyle = '#e8e0d4';
  ctx.fill();
  // 星
  for (let i = 0; i < 3; i++) {
    const ang = t * 5 + i * 2.1;
    drawStar(ctx, x + Math.cos(ang) * 22, cy - 14 + Math.sin(ang) * 6, 4.5, '#ffe066');
  }
  void a;
  void b;
}

export { HERO_CLASSES };

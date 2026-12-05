// Web Audio で効果音と BGM をその場で合成する。音声ファイルは使わない。
import { hz, midi } from './notes';
import { TRACKS, type TrackDef, type TrackName } from './tracks';

type Wave = OscillatorType;

interface Voice {
  wave: Wave;
  a: number;
  d: number;
  s: number;
  r: number;
  cut?: number;
  q?: number;
  det?: number;
  gain: number;
  sub?: Wave; // 1オクターブ上（ベル系）
  vib?: number;
}

const VOICES: Record<string, Voice> = {
  lead: { wave: 'square', a: 0.005, d: 0.12, s: 0.55, r: 0.08, cut: 3200, gain: 0.12 },
  soft: { wave: 'triangle', a: 0.01, d: 0.2, s: 0.6, r: 0.15, gain: 0.26 },
  bell: { wave: 'sine', a: 0.002, d: 0.5, s: 0.0, r: 0.4, gain: 0.3, sub: 'triangle' },
  pluck: { wave: 'triangle', a: 0.002, d: 0.16, s: 0.0, r: 0.08, gain: 0.32 },
  bass: { wave: 'sawtooth', a: 0.005, d: 0.18, s: 0.5, r: 0.06, cut: 520, q: 4, gain: 0.2 },
  brass: { wave: 'sawtooth', a: 0.03, d: 0.2, s: 0.7, r: 0.12, cut: 1900, q: 2, gain: 0.11, det: 7 },
  pad: { wave: 'sawtooth', a: 0.25, d: 0.4, s: 0.6, r: 0.6, cut: 1100, gain: 0.045, det: 9 },
  stab: { wave: 'square', a: 0.003, d: 0.09, s: 0.0, r: 0.05, cut: 2200, gain: 0.06 },
  organ: { wave: 'square', a: 0.01, d: 0.3, s: 0.5, r: 0.2, cut: 1500, gain: 0.07, det: 5, vib: 5 },
};

/** 合図として聞き逃したくない音は大きめに（BGMに埋もれないように） */
const SFX_GAIN: Record<string, number> = {
  trouble: 2.0,
  scream: 1.3,
  fire: 1.8,
  herodown: 1.6,
  start: 1.5,
  levelup: 1.4,
  solve: 1.25,
  bossdown: 1.3,
};

export class GameAudio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private last = new Map<string, number>();
  musicVol = 0.55;
  sfxVol = 0.8;
  muted = false;
  // BGM
  private track: TrackDef | null = null;
  private trackName: TrackName | null = null;
  private want: TrackName | null = null;
  private step = 0;
  private nextT = 0;
  private timer: number | null = null;
  private trackGain: GainNode | null = null;

  /** ユーザー操作の中で呼ぶ（ブラウザの自動再生制限） */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 4;
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(comp).connect(this.ctx.destination);
        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = this.musicVol;
        this.musicBus.connect(this.master);
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.sfxVol;
        this.sfxBus.connect(this.master);
        const len = this.ctx.sampleRate * 1.5;
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      if (this.want && this.want !== this.trackName) this.startTrack(this.want);
    } catch {
      this.ctx = null;
    }
  }

  setVolumes(music: number, sfx: number, muted: boolean): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.muted = muted;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(music, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(sfx, t, 0.05);
    this.master.gain.setTargetAtTime(muted ? 0 : 0.9, t, 0.05);
  }

  /** タブが裏に回ったら止める */
  suspend(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  // ---------------------------------------------------------------- 低レベル
  private env(g: GainNode, t: number, peak: number, a: number, d: number, s: number, hold: number, r: number): number {
    const p = g.gain;
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.setTargetAtTime(Math.max(0.0001, peak * s), t + a, Math.max(0.005, d / 3));
    const end = t + a + Math.max(d, hold);
    p.setTargetAtTime(0.0001, end, Math.max(0.005, r / 3));
    return end + r + 0.05;
  }

  private tone(
    out: AudioNode,
    t: number,
    freq: number,
    dur: number,
    o: { wave?: Wave; vol?: number; a?: number; d?: number; s?: number; r?: number; to?: number; cut?: number; q?: number; det?: number; vib?: number },
  ): void {
    const c = this.ctx!;
    const osc = c.createOscillator();
    osc.type = o.wave ?? 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    if (o.det) osc.detune.value = o.det;
    const g = c.createGain();
    let node: AudioNode = osc;
    if (o.cut) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.cut;
      f.Q.value = o.q ?? 0.7;
      node.connect(f);
      node = f;
    }
    if (o.vib) {
      const lfo = c.createOscillator();
      lfo.frequency.value = o.vib;
      const lg = c.createGain();
      lg.gain.value = freq * 0.02;
      lfo.connect(lg).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.5);
    }
    node.connect(g).connect(out);
    const end = this.env(g, t, o.vol ?? 0.2, o.a ?? 0.004, o.d ?? dur * 0.6, o.s ?? 0.4, dur, o.r ?? 0.05);
    osc.start(t);
    osc.stop(end);
  }

  private noiseHit(out: AudioNode, t: number, dur: number, o: { vol?: number; type?: BiquadFilterType; f?: number; to?: number; q?: number; a?: number }): void {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.frequency.setValueAtTime(o.f ?? 2000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + dur);
    f.Q.value = o.q ?? 1;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol ?? 0.3, t + (o.a ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- 効果音
  sfx(name: string, vol = 1): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const prev = this.last.get(name) ?? -1;
    if (now - prev < 0.045) return;
    this.last.set(name, now);
    const o = this.sfxBus;
    const t = now + 0.005;
    const v = Math.max(0.05, Math.min(2.2, vol * (SFX_GAIN[name] ?? 1)));
    const T = (f: number, dur: number, opt: Parameters<GameAudio['tone']>[4] = {}, at = 0) => this.tone(o, t + at, f, dur, { ...opt, vol: (opt.vol ?? 0.2) * v });
    const N = (dur: number, opt: Parameters<GameAudio['noiseHit']>[3] = {}, at = 0) => this.noiseHit(o, t + at, dur, { ...opt, vol: (opt.vol ?? 0.3) * v });
    const seq = (notes: string[], gap: number, opt: Parameters<GameAudio['tone']>[4] = {}, dur = gap) =>
      notes.forEach((n, i) => T(hz(midi(n)), dur, opt, i * gap));
    switch (name) {
      case 'coin':
        T(hz(83), 0.06, { wave: 'square', vol: 0.09 });
        T(hz(88), 0.14, { wave: 'square', vol: 0.09 }, 0.06);
        break;
      case 'coins':
        for (let i = 0; i < 4; i++) T(hz(83 + (i % 2) * 5), 0.07, { wave: 'square', vol: 0.07 }, i * 0.06);
        break;
      case 'gem':
        seq(['E6', 'G#6', 'B6', 'E7'], 0.05, { wave: 'sine', vol: 0.14, d: 0.2, s: 0 }, 0.25);
        break;
      case 'build':
        for (let i = 0; i < 2; i++) {
          N(0.06, { f: 1800, q: 2, vol: 0.35 }, i * 0.16);
          T(160, 0.08, { wave: 'sine', vol: 0.3, to: 70 }, i * 0.16);
        }
        break;
      case 'built':
        seq(['C5', 'E5', 'G5', 'C6'], 0.07, { wave: 'square', vol: 0.08, cut: 3000 });
        T(hz(midi('C6')), 0.5, { wave: 'sine', vol: 0.16, d: 0.5, s: 0 }, 0.28);
        T(hz(midi('E6')), 0.5, { wave: 'sine', vol: 0.12, d: 0.5, s: 0 }, 0.28);
        break;
      case 'demolish':
        N(0.5, { type: 'lowpass', f: 1200, to: 200, vol: 0.4 });
        T(120, 0.3, { wave: 'sine', vol: 0.3, to: 50 });
        break;
      case 'restore':
        N(0.6, { type: 'lowpass', f: 800, to: 150, vol: 0.35 });
        seq(['G3', 'C4', 'E4', 'G4', 'C5'], 0.08, { wave: 'sawtooth', vol: 0.06, cut: 1800 }, 0.4);
        break;
      case 'trapset':
        T(1800, 0.03, { wave: 'square', vol: 0.08 });
        N(0.05, { f: 4000, q: 3, vol: 0.2 }, 0.04);
        T(1200, 0.04, { wave: 'square', vol: 0.06 }, 0.07);
        break;
      case 'chomp':
        T(220, 0.12, { wave: 'square', vol: 0.12, to: 90, cut: 900 });
        N(0.08, { f: 700, vol: 0.25 }, 0.02);
        T(180, 0.1, { wave: 'square', vol: 0.1, to: 80, cut: 800 }, 0.15);
        break;
      case 'paper':
        N(0.18, { type: 'bandpass', f: 3000, to: 6000, q: 0.8, vol: 0.18, a: 0.04 });
        break;
      case 'hire':
        seq(['G5', 'C6'], 0.11, { wave: 'sine', vol: 0.2, d: 0.3, s: 0.1 }, 0.3);
        seq(['E5', 'G5'], 0.11, { wave: 'triangle', vol: 0.12, d: 0.3, s: 0.1 }, 0.3);
        break;
      case 'assign':
        T(520, 0.07, { wave: 'sine', vol: 0.16, to: 880 });
        break;
      case 'wave':
        N(0.7, { type: 'bandpass', f: 400, to: 3000, q: 1.5, vol: 0.25, a: 0.2 });
        break;
      case 'warp':
        T(300, 0.35, { wave: 'sine', vol: 0.12, to: 1600, vib: 12 });
        T(450, 0.35, { wave: 'triangle', vol: 0.06, to: 2400 }, 0.03);
        break;
      case 'trouble':
        T(hz(midi('A5')), 0.09, { wave: 'square', vol: 0.09, cut: 4000 });
        T(hz(midi('D6')), 0.16, { wave: 'square', vol: 0.09, cut: 4000 }, 0.11);
        break;
      case 'solve':
        T(hz(midi('E6')), 0.08, { wave: 'square', vol: 0.08 });
        T(hz(midi('B6')), 0.3, { wave: 'sine', vol: 0.18, d: 0.3, s: 0 }, 0.07);
        N(0.2, { type: 'highpass', f: 7000, vol: 0.06 }, 0.07);
        break;
      case 'thunder':
        N(0.12, { type: 'highpass', f: 2500, vol: 0.5 });
        N(1.2, { type: 'lowpass', f: 600, to: 80, vol: 0.55, a: 0.02 }, 0.04);
        T(60, 0.8, { wave: 'sine', vol: 0.35, to: 35 }, 0.04);
        break;
      case 'summon':
        T(200, 0.6, { wave: 'triangle', vol: 0.16, to: 900, vib: 9 });
        seq(['C5', 'G5', 'C6', 'G6'], 0.08, { wave: 'sine', vol: 0.1, d: 0.2, s: 0 }, 0.25);
        break;
      case 'steal':
        seq(['E5', 'D#5', 'D5', 'C#5'], 0.08, { wave: 'triangle', vol: 0.16, d: 0.06, s: 0 }, 0.07);
        break;
      case 'splash':
        N(0.4, { type: 'bandpass', f: 1500, to: 400, q: 1, vol: 0.3 });
        T(500, 0.15, { wave: 'sine', vol: 0.12, to: 1200 });
        break;
      case 'sleep':
        seq(['E6', 'C6', 'A5'], 0.16, { wave: 'sine', vol: 0.15, d: 0.4, s: 0 }, 0.5);
        break;
      case 'slash':
        N(0.12, { type: 'highpass', f: 3000, to: 8000, vol: 0.22, a: 0.02 });
        break;
      case 'slash_big':
        N(0.22, { type: 'highpass', f: 1500, to: 7000, vol: 0.35, a: 0.03 });
        T(110, 0.2, { wave: 'sine', vol: 0.35, to: 45 }, 0.05);
        break;
      case 'scold':
        T(150, 0.14, { wave: 'sawtooth', vol: 0.1, cut: 900 });
        T(150, 0.2, { wave: 'sawtooth', vol: 0.1, cut: 900 }, 0.18);
        break;
      case 'roar':
        T(110, 0.7, { wave: 'sawtooth', vol: 0.18, to: 70, cut: 700, q: 6, vib: 18 });
        N(0.7, { type: 'lowpass', f: 900, to: 300, vol: 0.3, a: 0.05 });
        break;
      case 'research':
        seq(['C6', 'E6', 'G6', 'C7'], 0.06, { wave: 'sine', vol: 0.14, d: 0.4, s: 0 }, 0.4);
        break;
      case 'praise':
        seq(['A5', 'C#6', 'E6', 'A6'], 0.05, { wave: 'triangle', vol: 0.15, d: 0.3, s: 0 }, 0.3);
        N(0.3, { type: 'highpass', f: 8000, vol: 0.06 }, 0.1);
        break;
      case 'plop':
        T(700, 0.12, { wave: 'sine', vol: 0.2, to: 180 });
        break;
      case 'night':
        seq(['G5', 'E5', 'C5'], 0.25, { wave: 'sine', vol: 0.12, d: 0.8, s: 0 }, 0.9);
        break;
      case 'lordrise':
        seq(['D3', 'A3', 'D4', 'F4'], 0.12, { wave: 'sawtooth', vol: 0.08, cut: 900, d: 0.8, s: 0.6 }, 1.2);
        T(45, 1.4, { wave: 'sine', vol: 0.35, to: 40 });
        break;
      case 'lordhit':
        T(90, 0.25, { wave: 'square', vol: 0.18, to: 45, cut: 700 });
        N(0.2, { type: 'lowpass', f: 1400, vol: 0.4 });
        break;
      case 'levelup':
        seq(['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.055, { wave: 'square', vol: 0.07, cut: 4000 });
        T(hz(midi('C7')), 0.4, { wave: 'sine', vol: 0.12, d: 0.4, s: 0 }, 0.33);
        break;
      case 'ko':
        T(1400, 0.5, { wave: 'sine', vol: 0.16, to: 300 });
        break;
      case 'inferno':
        N(1.4, { type: 'lowpass', f: 2200, to: 250, vol: 0.55, a: 0.08 });
        T(70, 1.0, { wave: 'sawtooth', vol: 0.15, to: 40, cut: 400 });
        break;
      case 'hit':
      case 'punch':
        T(140, 0.09, { wave: 'sine', vol: 0.32, to: 60 });
        N(0.06, { type: 'lowpass', f: 2400, vol: 0.3 });
        break;
      case 'heal':
        seq(['C6', 'D6', 'E6', 'G6'], 0.07, { wave: 'sine', vol: 0.12, d: 0.3, s: 0.1 }, 0.3);
        break;
      case 'groan':
        T(140, 0.9, { wave: 'sawtooth', vol: 0.1, to: 95, cut: 600, q: 8, vib: 4 });
        break;
      case 'scream':
        // マンドラゴラの絶叫：高い声が裏返りながら震える
        T(880, 0.55, { wave: 'sawtooth', vol: 0.12, to: 1500, vib: 22, cut: 3800 });
        T(1320, 0.5, { wave: 'square', vol: 0.06, to: 2100, vib: 18, cut: 4200 }, 0.04);
        N(0.5, { type: 'bandpass', f: 2600, q: 3, vol: 0.12 });
        break;
      case 'stone':
        // ガーゴイルが石に戻る：ゴリッ、ピキッ
        N(0.18, { type: 'lowpass', f: 500, vol: 0.4 });
        T(110, 0.2, { wave: 'triangle', vol: 0.2, to: 60 });
        N(0.05, { type: 'highpass', f: 4000, vol: 0.15 }, 0.2);
        break;
      case 'ghost':
        // ゴーストが消える：ひゅ〜どろどろ
        T(620, 0.9, { wave: 'sine', vol: 0.12, to: 260, vib: 7 });
        T(930, 0.8, { wave: 'triangle', vol: 0.05, to: 390, vib: 9 }, 0.05);
        break;
      case 'growl':
        T(90, 0.5, { wave: 'sawtooth', vol: 0.16, to: 70, cut: 500, q: 6, vib: 18 });
        N(0.45, { type: 'lowpass', f: 400, vol: 0.25 });
        T(120, 0.35, { wave: 'sawtooth', vol: 0.1, to: 80, cut: 600, vib: 22 }, 0.3);
        break;
      case 'jackpot':
        seq(['C6', 'E6', 'G6', 'C7', 'G6', 'C7'], 0.07, { wave: 'square', vol: 0.07, cut: 4000 });
        for (let i = 0; i < 6; i++) T(hz(86 + (i % 3) * 3), 0.07, { wave: 'square', vol: 0.06 }, 0.42 + i * 0.06);
        break;
      case 'song':
        // 吟遊詩人のリュート
        seq(['G5', 'B5', 'D6', 'G6', 'D6'], 0.1, { wave: 'triangle', vol: 0.12, d: 0.25, s: 0 }, 0.3);
        break;
      case 'moo':
        // ミノタウロスの雄たけび
        T(160, 0.6, { wave: 'sawtooth', vol: 0.14, to: 110, cut: 700, q: 5, vib: 5 });
        T(120, 0.5, { wave: 'square', vol: 0.06, to: 90, cut: 500 }, 0.1);
        N(0.3, { type: 'lowpass', f: 300, vol: 0.2 }, 0.05);
        break;
      case 'bones':
        for (let i = 0; i < 6; i++) T(900 + Math.random() * 900, 0.03, { wave: 'square', vol: 0.06, cut: 4000 }, i * 0.05 + Math.random() * 0.02);
        break;
      case 'charm':
        seq(['E6', 'G#6', 'B6'], 0.08, { wave: 'sine', vol: 0.1, d: 0.3, s: 0.1, vib: 6 }, 0.35);
        break;
      case 'arrow':
        N(0.12, { type: 'bandpass', f: 2600, to: 900, q: 2, vol: 0.25 });
        T(1200, 0.05, { wave: 'triangle', vol: 0.06, to: 600 }, 0.1);
        break;
      case 'potion':
        for (let i = 0; i < 5; i++) T(300 + i * 90 + Math.random() * 60, 0.06, { wave: 'sine', vol: 0.1, to: 600 + i * 90 }, i * 0.07);
        break;
      case 'meow':
        T(700, 0.22, { wave: 'triangle', vol: 0.12, to: 1000, vib: 6 });
        T(1000, 0.2, { wave: 'triangle', vol: 0.1, to: 620 }, 0.18);
        break;
      case 'giggle':
        for (let i = 0; i < 4; i++) T(hz(midi('A6') - i), 0.05, { wave: 'square', vol: 0.06, cut: 5000 }, i * 0.08);
        break;
      case 'fire':
        for (let i = 0; i < 5; i++) N(0.06, { type: 'bandpass', f: 1500 + Math.random() * 2000, q: 2, vol: 0.2 }, i * 0.07 + Math.random() * 0.03);
        N(0.6, { type: 'lowpass', f: 900, vol: 0.18, a: 0.1 });
        break;
      case 'disarm':
        T(2200, 0.03, { wave: 'square', vol: 0.07 });
        T(1600, 0.04, { wave: 'square', vol: 0.07 }, 0.12);
        N(0.08, { type: 'highpass', f: 5000, vol: 0.12 }, 0.12);
        break;
      case 'breath':
        N(0.9, { type: 'bandpass', f: 600, to: 2600, q: 0.8, vol: 0.5, a: 0.1 });
        T(80, 0.8, { wave: 'sawtooth', vol: 0.1, cut: 500 });
        break;
      case 'awaken':
        seq(['D3', 'D4', 'A4', 'D5'], 0.09, { wave: 'sawtooth', vol: 0.09, cut: 2400, d: 1, s: 0.6 }, 1.4);
        N(1.6, { type: 'lowpass', f: 500, vol: 0.3, a: 0.05 });
        T(55, 1.8, { wave: 'sine', vol: 0.35 });
        break;
      case 'alarm':
        for (let i = 0; i < 3; i++) {
          T(hz(midi('A4')), 0.22, { wave: 'sawtooth', vol: 0.09, cut: 1800 }, i * 0.5);
          T(hz(midi('D5')), 0.22, { wave: 'sawtooth', vol: 0.09, cut: 1800 }, i * 0.5 + 0.24);
        }
        break;
      case 'bossdown':
        N(1.0, { type: 'lowpass', f: 1600, to: 120, vol: 0.55 });
        T(80, 1.0, { wave: 'sine', vol: 0.4, to: 30 });
        seq(['G5', 'D5', 'B4', 'G4'], 0.1, { wave: 'square', vol: 0.07, cut: 2500 }, 0.2);
        break;
      case 'herodown':
        N(0.25, { type: 'bandpass', f: 1200, to: 400, vol: 0.25 });
        seq(['E5', 'C5', 'G4'], 0.08, { wave: 'square', vol: 0.07, cut: 3000 }, 0.12);
        break;
      case 'trap_spike':
        N(0.08, { type: 'highpass', f: 5000, vol: 0.35 });
        T(2600, 0.15, { wave: 'triangle', vol: 0.1, to: 1800 });
        T(120, 0.12, { wave: 'sine', vol: 0.3, to: 60 }, 0.03);
        break;
      case 'trap_rock':
        N(0.5, { type: 'lowpass', f: 600, to: 100, vol: 0.5 });
        for (let i = 0; i < 3; i++) T(100 - i * 15, 0.12, { wave: 'sine', vol: 0.35, to: 40 }, 0.1 + i * 0.12);
        break;
      case 'trap_sticky':
        T(180, 0.35, { wave: 'sine', vol: 0.22, to: 90, vib: 14 });
        T(260, 0.3, { wave: 'triangle', vol: 0.1, to: 120, vib: 10 }, 0.08);
        break;
      case 'trap_flame':
        N(0.8, { type: 'bandpass', f: 700, to: 2800, q: 0.7, vol: 0.5, a: 0.04 });
        break;
      case 'magic':
        T(900, 0.18, { wave: 'sine', vol: 0.1, to: 1800, vib: 20 });
        N(0.15, { type: 'highpass', f: 6000, vol: 0.07 });
        break;
      case 'boing':
        T(180, 0.22, { wave: 'sine', vol: 0.22, to: 520, vib: 30 });
        break;
      case 'zap':
        T(1200, 0.12, { wave: 'square', vol: 0.06, to: 300, vib: 60, cut: 4000 });
        break;
      // UI
      case 'click':
        T(900, 0.03, { wave: 'square', vol: 0.05, cut: 3000 });
        break;
      case 'tab':
        T(660, 0.04, { wave: 'triangle', vol: 0.12 });
        break;
      case 'open':
        T(400, 0.09, { wave: 'sine', vol: 0.1, to: 800 });
        break;
      case 'close':
        T(700, 0.08, { wave: 'sine', vol: 0.08, to: 380 });
        break;
      case 'error':
        T(220, 0.08, { wave: 'square', vol: 0.07, cut: 1200 });
        T(180, 0.12, { wave: 'square', vol: 0.07, cut: 1200 }, 0.09);
        break;
      case 'start':
        seq(['C5', 'C5', 'C5', 'G5'], 0.1, { wave: 'square', vol: 0.08, cut: 3500 }, 0.09);
        T(hz(midi('C6')), 0.45, { wave: 'square', vol: 0.08, cut: 3500, d: 0.4, s: 0.5 }, 0.4);
        break;
      case 'event':
        T(hz(midi('E5')), 0.3, { wave: 'sine', vol: 0.16, d: 0.4, s: 0 });
        T(hz(midi('B5')), 0.4, { wave: 'sine', vol: 0.12, d: 0.5, s: 0 }, 0.12);
        break;
      case 'type':
        T(1100 + Math.random() * 200, 0.02, { wave: 'square', vol: 0.025, cut: 3000 });
        break;
      case 'page':
        N(0.12, { type: 'bandpass', f: 2500, to: 5000, vol: 0.1, a: 0.02 });
        break;
      case 'victory':
      case 'defeat':
        break; // ジングルとして BGM 側で鳴らす
      default:
        T(600, 0.05, { wave: 'square', vol: 0.05 });
    }
  }

  // ---------------------------------------------------------------- BGM
  bgm(name: TrackName | null): void {
    this.want = name;
    if (!this.ctx) return;
    if (name === this.trackName) return;
    this.startTrack(name);
  }

  get current(): TrackName | null {
    return this.trackName;
  }

  private stopTrack(fade = 0.6): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.trackGain && this.ctx) {
      const g = this.trackGain;
      const t = this.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0.0001, t + fade);
      setTimeout(() => g.disconnect(), (fade + 0.3) * 1000);
    }
    this.trackGain = null;
    this.track = null;
    this.trackName = null;
  }

  private startTrack(name: TrackName | null): void {
    if (!this.ctx) return;
    const jingle = name ? TRACKS[name].once : false;
    this.stopTrack(jingle ? 0.15 : 0.8);
    if (!name) return;
    const def = TRACKS[name];
    this.track = def;
    this.trackName = name;
    this.trackGain = this.ctx.createGain();
    this.trackGain.gain.value = 0.0001;
    this.trackGain.gain.linearRampToValueAtTime(def.vol ?? 1, this.ctx.currentTime + (jingle ? 0.02 : 0.9));
    this.trackGain.connect(this.musicBus);
    this.step = 0;
    this.nextT = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  private schedule(): void {
    const c = this.ctx;
    const tr = this.track;
    if (!c || !tr || !this.trackGain) return;
    const out = this.trackGain;
    const stepDur = 60 / tr.bpm / 4; // 16分音符
    const total = tr.bars * tr.stepsPerBar;
    while (this.nextT < c.currentTime + 0.18) {
      const s = this.step % total;
      if (tr.once && this.step >= total) {
        const after = tr.then ?? null;
        this.stopTrack(1.2);
        if (after) {
          this.want = after;
          window.setTimeout(() => {
            if (this.want === after) this.startTrack(after);
          }, 1400);
        }
        return;
      }
      const sw = s % 2 === 1 ? (tr.swing ?? 0) * stepDur : 0;
      const t = this.nextT + sw;
      for (const ev of tr.events[s] ?? []) {
        if (ev.drum) this.drum(out, t, ev.drum, ev.vel ?? 1);
        else {
          const v = VOICES[ev.voice ?? 'lead'];
          this.tone(out, t, hz(ev.note!), ev.len * stepDur, {
            wave: v.wave,
            vol: v.gain * (ev.vel ?? 1),
            a: v.a,
            d: v.d,
            s: v.s,
            r: v.r,
            cut: v.cut,
            q: v.q,
            det: v.det,
            vib: v.vib,
          });
          if (v.det) this.tone(out, t, hz(ev.note!), ev.len * stepDur, { wave: v.wave, vol: v.gain * (ev.vel ?? 1) * 0.7, a: v.a, d: v.d, s: v.s, r: v.r, cut: v.cut, q: v.q, det: -v.det });
          if (v.sub) this.tone(out, t, hz(ev.note! + 12), ev.len * stepDur, { wave: v.sub, vol: v.gain * (ev.vel ?? 1) * 0.25, a: v.a, d: v.d * 0.6, s: 0, r: v.r });
        }
      }
      this.nextT += stepDur;
      this.step++;
    }
  }

  private drum(out: AudioNode, t: number, kind: string, vel: number): void {
    switch (kind) {
      case 'k':
        this.tone(out, t, 150, 0.16, { wave: 'sine', vol: 0.55 * vel, to: 42, d: 0.15, s: 0, r: 0.05 });
        break;
      case 's':
        this.noiseHit(out, t, 0.16, { type: 'bandpass', f: 1800, q: 0.6, vol: 0.3 * vel });
        this.tone(out, t, 210, 0.08, { wave: 'triangle', vol: 0.16 * vel, to: 150, d: 0.07, s: 0 });
        break;
      case 'h':
        this.noiseHit(out, t, 0.035, { type: 'highpass', f: 7500, vol: 0.12 * vel });
        break;
      case 'o':
        this.noiseHit(out, t, 0.2, { type: 'highpass', f: 6500, vol: 0.1 * vel });
        break;
      case 't':
        this.tone(out, t, 190, 0.22, { wave: 'sine', vol: 0.35 * vel, to: 90, d: 0.2, s: 0 });
        break;
      case 'T':
        this.tone(out, t, 120, 0.3, { wave: 'sine', vol: 0.4 * vel, to: 60, d: 0.28, s: 0 });
        break;
      case 'c':
        this.noiseHit(out, t, 1.2, { type: 'highpass', f: 5000, vol: 0.16 * vel, a: 0.005 });
        break;
      case 'w': // 木魚（かわいい系）
        this.tone(out, t, 820, 0.05, { wave: 'sine', vol: 0.18 * vel, to: 700, d: 0.05, s: 0 });
        break;
      case 'j': // 鈴
        this.noiseHit(out, t, 0.12, { type: 'bandpass', f: 9000, q: 4, vol: 0.12 * vel });
        break;
    }
  }
}

export type { TrackName };

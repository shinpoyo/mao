// 開発用：ボットで指定日まで進めた城をレンダラーで描く
import { Renderer } from '../src/render/renderer';
import { autoAssign } from '../src/sim/commands';
import { drainFx, setFxEnabled } from '../src/sim/fx';
import { finishRaid, newGame, nextDay, startDay, step } from '../src/sim/sim';
import { rollTroubles, tapTrouble } from '../src/sim/troubles';
import type { GameState } from '../src/sim/types';
import { handleEvents, planBuild, planHire, planResearch, planTraps } from '../tests/bot';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const targetDay = num('day', 8);
const hour = num('hour', 13);
const wantRaid = q.get('raid') === '1';
const raidT = num('raidT', 8);
const zoomArg = q.get('zoom');
const focus = q.get('focus');
const night = q.get('night') === '1';

setFxEnabled(false);
const st: GameState = newGame(num('seed', 7), 'normal');
st.tutorial = -1;
const dt = 1 / 30;

function morning(): void {
  handleEvents(st);
  planBuild(st);
  planResearch(st);
  planHire(st);
  autoAssign(st);
  planTraps(st);
  startDay(st);
}

function runDay(untilMin: number, stopAtRaid: boolean): void {
  let n = 0;
  while (st.phase === 'day' && st.clock < untilMin && n++ < 200000) {
    step(st, dt);
    if (st.events.length) handleEvents(st);
    for (const t of [...st.troubles]) if (t.t < t.dur * 0.5) tapTrouble(st, t.id);
  }
  if (stopAtRaid) return;
}

function finishDay(): void {
  runDay(99999, false);
  let n = 0;
  while (st.phase === 'raid' && n++ < 40000) {
    step(st, dt);
    if (st.raid?.result) {
      finishRaid(st);
      break;
    }
  }
  n = 0;
  while (st.phase === 'night' && n++ < 20000) step(st, dt);
  if (st.phase === 'settle') nextDay(st);
}


let raidDay = targetDay;
if (wantRaid) {
  const p = st.raidPlan.find((r) => r.day >= targetDay);
  if (p) raidDay = p.day;
}
let guard = 0;
while (st.day < raidDay && guard++ < 60) {
  if (st.phase === 'morning') morning();
  finishDay();
  if (st.phase !== 'morning') break;
}
if (st.phase === 'morning') morning();
if (wantRaid) {
  runDay(99999, true);
  let n = 0;
  while (st.phase === 'raid' && n++ < raidT / dt) step(st, dt);
} else if (night) {
  runDay(99999, true);
  let n = 0;
  while (st.phase === 'raid' && n++ < 40000) {
    step(st, dt);
    if (st.raid?.result) {
      finishRaid(st);
      break;
    }
  }
  n = 0;
  while (st.phase === 'night' && n++ < 30) step(st, dt);
} else {
  runDay(hour * 60, false);
}
if (q.get('troubles') === '1') {
  for (let i = 0; i < 400 && st.troubles.length < num('tn', 4); i++) {
    for (const m of st.monsters) {
      m.troubleCd = 0;
      rollTroubles(st, m, 10);
    }
  }
}
drainFx();
setFxEnabled(true);

const canvas = document.getElementById('c') as HTMLCanvasElement;
const R = new Renderer(canvas);
const fit = () => {
  R.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  R.cam.setInsets({ top: num('top', 56), bottom: num('bottom', 64), left: 0, right: 0 });
  R.cam.fit(true);
  if (zoomArg) {
    const z = zoomArg === 'fit' ? R.cam.fitZoom() : Number(zoomArg);
    let fx = 410;
    let fy = -400;
    if (focus) {
      const [a, b] = focus.split(',').map(Number);
      fx = a;
      fy = b;
    }
    R.cam.lookAt(fx, fy, z, true);
  }
};
fit();
window.addEventListener('resize', fit);
if (q.get('select')) R.selection = { kind: 'room', id: Number(q.get('select')) };
R.followRaid = q.get('follow') !== '0';

let last = performance.now();
let simTime = 0;
const live = q.get('live') !== '0';
function frame(now: number) {
  const d = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (live) {
    step(st, d);
    if (st.raid?.result && st.phase === 'raid') finishRaid(st);
  }
  simTime += d;
  R.addFx(drainFx(), st);
  R.render(st, d);
  if (simTime > num('wait', 1.2)) (window as any).__done = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as any).__st = st;
(window as any).__R = R;
console.log('day', st.day, 'phase', st.phase, 'clock', Math.round(st.clock), 'monsters', st.monsters.length, 'floors', st.floorsOpen, 'heroes', st.heroes.length);

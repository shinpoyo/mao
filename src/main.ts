// エントリーポイント：画面を用意してゲームを起動する
import './ui/style.css';
import { Game, type HotData } from './game/game';

interface HotApi {
  data?: HotData;
  ready?: (cb: (data: HotData) => void) => void;
  snapshot?: (fn: () => HotData) => void;
}

declare global {
  interface Window {
    claude?: { hot?: HotApi };
    __maou?: Game;
  }
}

function start(data: HotData | undefined): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui') as HTMLElement;
  const g = new Game(canvas, uiRoot, data ?? {});
  window.__maou = g;
  window.claude?.hot?.snapshot?.(() => g.snapshot());
  const boot = document.getElementById('boot');
  if (boot) {
    boot.style.opacity = '0';
    window.setTimeout(() => boot.remove(), 450);
  }
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});

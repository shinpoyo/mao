// 魔物・客の移動：同じ階は歩き、別の階へは塔の転移陣でワープする。
import { emit } from './fx';
import { floorY, nearestWarp } from './layout';

export const WARP_DUR = 0.55; // 秒
const WARP_HALF = WARP_DUR / 2;

export interface Walker {
  floor: number;
  x: number;
  tFloor: number;
  tx: number;
  warpT: number;
  facing: 1 | -1;
}

/** 目的地に着いたら true */
export function stepWalker(w: Walker, speed: number, dtSec: number): boolean {
  if (w.warpT > 0) {
    const prev = w.warpT;
    w.warpT -= dtSec;
    if (prev > WARP_HALF && w.warpT <= WARP_HALF) {
      w.floor = w.tFloor;
      w.x = nearestWarp(w.tx);
      emit({ k: 'warp', x: w.x, y: floorY(w.floor) });
    }
    if (w.warpT < 0) w.warpT = 0;
    return false;
  }
  const step = speed * dtSec;
  if (w.floor !== w.tFloor) {
    const wx = nearestWarp(w.x);
    const dx = wx - w.x;
    if (Math.abs(dx) <= step) {
      w.x = wx;
      w.warpT = WARP_DUR;
      emit({ k: 'warp', x: w.x, y: floorY(w.floor) });
      emit({ k: 'sfx', name: 'warp', vol: 0.25 });
      return false;
    }
    w.facing = dx > 0 ? 1 : -1;
    w.x += Math.sign(dx) * step;
    return false;
  }
  const dx = w.tx - w.x;
  if (Math.abs(dx) <= step) {
    w.x = w.tx;
    return true;
  }
  w.facing = dx > 0 ? 1 : -1;
  w.x += Math.sign(dx) * step;
  return false;
}

export function setDest(w: Walker, floor: number, x: number): void {
  w.tFloor = floor;
  w.tx = x;
}

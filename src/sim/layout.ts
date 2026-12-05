// 旅館の幾何（ワールド座標）と、勇者が通る一本道の経路。
//
//   ・左右に塔、中央に 4 列 × 5 階の部屋、最上階（6F）が源泉の間
//   ・勇者は 1F 左の玄関から入り、各階を蛇行しながら階段を登って源泉を目指す
//   ・魔物と客は塔の「転移陣」で階を移動する（勇者は使えない）

export const ROOM_W = 150;
export const ROOM_H = 116;
export const SLAB = 14;
export const FLOOR_H = ROOM_H + SLAB;
export const TOWER_W = 110;
export const COLS = 4;
export const ROOM_FLOORS = 5;
export const THRONE_FLOOR = 5;
export const THRONE_H = 150;
export const CASTLE_W = TOWER_W * 2 + COLS * ROOM_W; // 820
export const X_OUT = -340; // 旅館外の出現位置
export const GATE_X = 0;
export const THRONE_X = CASTLE_W / 2; // 源泉の位置
export const LT_L = 16;
export const LT_R = TOWER_W - 16;
export const RT_L = TOWER_W + COLS * ROOM_W + 16;
export const RT_R = CASTLE_W - 16;
export const WARP_X = [TOWER_W / 2, CASTLE_W - TOWER_W / 2] as const;

export function floorY(f: number): number {
  return -f * FLOOR_H;
}

export function roomX0(col: number): number {
  return TOWER_W + col * ROOM_W;
}

export function roomCenterX(col: number): number {
  return roomX0(col) + ROOM_W / 2;
}

export function roomIdOf(floor: number, col: number): number {
  return floor * COLS + col;
}

/** x 座標がどの列の部屋か（塔・旅館外なら -1） */
export function colAt(x: number): number {
  if (x < TOWER_W || x >= TOWER_W + COLS * ROOM_W) return -1;
  return Math.floor((x - TOWER_W) / ROOM_W);
}

/** 部屋の中で n 番目の作業位置 */
export function workSpotX(col: number, slot: number, n: number): number {
  const x0 = roomX0(col);
  const margin = 26;
  const usable = ROOM_W - margin * 2;
  if (n <= 1) return x0 + ROOM_W / 2;
  return x0 + margin + (usable * slot) / (n - 1);
}

/** 階段の始点（下の階側）x：f が偶数なら右の踊り場、奇数なら左の踊り場 */
function flightStartX(tower: 'L' | 'R', f: number): number {
  const right = f % 2 === 0;
  if (tower === 'L') return right ? LT_R : LT_L;
  return right ? RT_R : RT_L;
}

function flightEndX(tower: 'L' | 'R', f: number): number {
  const right = f % 2 === 0;
  if (tower === 'L') return right ? LT_L : LT_R;
  return right ? RT_L : RT_R;
}

export interface PathPoint {
  x: number;
  y: number;
  floor: number;
  s: number;
}

export interface Path {
  pts: PathPoint[];
  length: number;
  floorsOpen: number;
  /** 各セグメントが水平（階の通路）か階段か */
  stairs: boolean[];
}

const pathCache = new Map<number, Path>();

/** 開放済みの階数に応じた勇者の経路 */
export function heroPath(floorsOpen: number): Path {
  const cached = pathCache.get(floorsOpen);
  if (cached) return cached;
  const raw: { x: number; y: number; floor: number }[] = [];
  raw.push({ x: X_OUT, y: floorY(0), floor: 0 });
  raw.push({ x: RT_R, y: floorY(0), floor: 0 });
  let side: 'L' | 'R' = 'R';
  for (let f = 1; f <= floorsOpen - 1; f++) {
    raw.push({ x: flightEndX(side, f - 1), y: floorY(f), floor: f });
    const other: 'L' | 'R' = side === 'R' ? 'L' : 'R';
    raw.push({ x: flightStartX(other, f), y: floorY(f), floor: f });
    side = other;
  }
  for (let f = Math.max(0, floorsOpen - 1); f <= THRONE_FLOOR - 1; f++) {
    raw.push({ x: flightEndX(side, f), y: floorY(f + 1), floor: f + 1 });
  }
  raw.push({ x: THRONE_X, y: floorY(THRONE_FLOOR), floor: THRONE_FLOOR });

  const pts: PathPoint[] = [];
  const stairs: boolean[] = [];
  let s = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i > 0) {
      const a = raw[i - 1];
      const b = raw[i];
      s += Math.hypot(b.x - a.x, b.y - a.y);
      stairs.push(a.y !== b.y);
    }
    pts.push({ ...raw[i], s });
  }
  const p: Path = { pts, length: s, floorsOpen, stairs };
  pathCache.set(floorsOpen, p);
  return p;
}

export interface PathPos {
  x: number;
  y: number;
  floor: number; // 階段上なら下の階
  stairs: boolean;
  dir: 1 | -1; // 進行方向の x 向き
}

export function pathPos(path: Path, s: number): PathPos {
  const pts = path.pts;
  if (s <= 0) return { x: pts[0].x, y: pts[0].y, floor: 0, stairs: false, dir: 1 };
  for (let i = 1; i < pts.length; i++) {
    const b = pts[i];
    if (s <= b.s || i === pts.length - 1) {
      const a = pts[i - 1];
      const len = b.s - a.s || 1;
      const t = Math.min(1, Math.max(0, (s - a.s) / len));
      const st = path.stairs[i - 1];
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        floor: st ? Math.min(a.floor, b.floor) : a.floor,
        stairs: st,
        dir: b.x >= a.x ? 1 : -1,
      };
    }
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, floor: last.floor, stairs: false, dir: -1 };
}

/** 経路上で、ある階の水平区間内の x に対応する s（なければ null） */
export function sOnFloor(path: Path, floor: number, x: number): number | null {
  const pts = path.pts;
  for (let i = 1; i < pts.length; i++) {
    if (path.stairs[i - 1]) continue;
    const a = pts[i - 1];
    const b = pts[i];
    if (a.floor !== floor) continue;
    const lo = Math.min(a.x, b.x);
    const hi = Math.max(a.x, b.x);
    if (x >= lo - 0.01 && x <= hi + 0.01) {
      return a.s + Math.abs(x - a.x);
    }
  }
  return null;
}

/** 経路上で各部屋を勇者が通過する区間 */
export function roomSpanOnPath(path: Path, floor: number, col: number): { s0: number; s1: number } | null {
  const a = sOnFloor(path, floor, roomX0(col) + 0.5);
  const b = sOnFloor(path, floor, roomX0(col) + ROOM_W - 0.5);
  if (a === null || b === null) return null;
  return { s0: Math.min(a, b), s1: Math.max(a, b) };
}

/** 現在の階で、目的地に近い側の転移陣 x */
export function nearestWarp(x: number): number {
  return Math.abs(x - WARP_X[0]) <= Math.abs(x - WARP_X[1]) ? WARP_X[0] : WARP_X[1];
}

/** 魔物が歩ける x の範囲 */
export function floorBounds(floor: number): [number, number] {
  if (floor === THRONE_FLOOR) return [TOWER_W + 10, TOWER_W + COLS * ROOM_W - 10];
  return [LT_L, RT_R];
}

// セーブ／ロード。localStorage が使えない環境でも落ちないようにする。
import { createBaseState, SAVE_VERSION } from './state';
import type { GameState } from './types';

const KEY = 'kyoukaramaou.save.v1';
const META = 'kyoukaramaou.meta.v1';

export interface SaveMeta {
  bestRank?: string;
  bestScore?: number;
  clears?: number;
  endings?: string[];
  muted?: boolean;
  bgm?: number;
  se?: number;
  tutorialDone?: boolean;
  /** パネル（施設・魔物などの画面）を開いている間は時間を止める。未設定は「止める」 */
  pauseOnSheet?: boolean;
}

function storage(): Storage | null {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const t = '__t';
    s.setItem(t, '1');
    s.removeItem(t);
    return s;
  } catch {
    return null;
  }
}

export function serialize(st: GameState): string {
  return JSON.stringify(st);
}

export function deserialize(json: string): GameState | null {
  try {
    const raw = JSON.parse(json) as Partial<GameState>;
    if (!raw || typeof raw !== 'object' || raw.version !== SAVE_VERSION) return null;
    const base = createBaseState(raw.seed ?? 1, raw.difficulty ?? 'normal');
    const st = { ...base, ...raw } as GameState;
    st.stats = { ...base.stats, ...(raw.stats ?? {}) };
    st.flags = { ...(raw.flags ?? {}) };
    return st;
  } catch {
    return null;
  }
}

export function saveGame(st: GameState): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(KEY, serialize(st));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(): GameState | null {
  const s = storage();
  if (!s) return null;
  const j = s.getItem(KEY);
  return j ? deserialize(j) : null;
}

export function hasSave(): boolean {
  const s = storage();
  return !!s && !!s.getItem(KEY);
}

export function deleteSave(): void {
  const s = storage();
  try {
    s?.removeItem(KEY);
  } catch {
    /* noop */
  }
}

export function loadMeta(): SaveMeta {
  const s = storage();
  if (!s) return {};
  try {
    return JSON.parse(s.getItem(META) ?? '{}') as SaveMeta;
  } catch {
    return {};
  }
}

export function saveMeta(m: SaveMeta): void {
  const s = storage();
  try {
    s?.setItem(META, JSON.stringify(m));
  } catch {
    /* noop */
  }
}

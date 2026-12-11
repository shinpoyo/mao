// キャラクターの肖像画（UI用の小さな画像）をキャンバスで描いて dataURL にキャッシュする。
import type { Mood } from '../render/chars/common';
import { SPECIES_SCALE, SPECIES_TOP, drawMonster } from '../render/chars/monsters';
import { HERO_SCALE, drawGuest, drawHero, drawLord, drawNpc, type NpcKind } from '../render/chars/people';
import { paintRoomArt, type RoomArtKey } from '../render/rooms';
import type { GuestKind, HeroClassKey, Monster, SpeciesKey } from '../sim/types';
import { LORD_ART, getGuestArt, getHeroArt, getMonsterArt, getNpcArt } from './art';

const cache = new Map<string, string>();
const PX = 2; // 高解像度用

function make(key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): string {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const ctx = c.getContext('2d')!;
  ctx.scale(PX, PX);
  try {
    paint(ctx);
  } catch {
    /* 描画に失敗しても UI は止めない */
  }
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

export function moodOf(m: Monster): Mood {
  if (m.injured > 0 || m.hp < m.hpMax * 0.35) return 'hurt';
  if (m.quitting) return 'sad';
  if (m.sat >= 75) return 'happy';
  if (m.sat < 25) return 'angry';
  if (m.sat < 42) return 'sad';
  return 'normal';
}

/** 魔物の肖像（全身、少し大きめに） */
export function monsterPortrait(sp: SpeciesKey, variant: number, rare: boolean, mood: Mood = 'normal', armLost = false, size = 64): string {
  const art = getMonsterArt(sp);
  if (art) return art;
  return make(`m|${sp}|${variant}|${rare}|${mood}|${armLost}|${size}`, size, size, (ctx) => {
    const top = SPECIES_TOP[sp] * SPECIES_SCALE[sp];
    const s = (size * (sp === 'dragon' ? 0.7 : 0.78)) / top;
    drawMonster(ctx, size / 2, size * 0.93, s, { species: sp, variant, rare, armLost, smell: 0 }, { anim: 'idle', t: 0.35, facing: 1, mood, seed: variant });
  });
}

export function monsterFace(m: Monster, size = 64): string {
  return monsterPortrait(m.species, m.variant, m.rare, moodOf(m), m.armLost, size);
}

export function heroPortrait(cls: HeroClassKey, variant: number, boss = false, size = 64, mood: Mood = 'determined'): string {
  const art = getHeroArt(cls);
  if (art) return art;
  return make(`h|${cls}|${variant}|${boss}|${size}|${mood}`, size, size, (ctx) => {
    const s = (size * 0.8) / (46 * HERO_SCALE[cls]);
    drawHero(ctx, size / 2, size * 0.95, s, { cls, variant, boss }, { anim: 'idle', t: 0.3, facing: 1, mood });
  });
}

export function npcPortrait(kind: NpcKind, size = 64, mood: Mood = 'normal'): string {
  const art = getNpcArt(kind);
  if (art) return art;
  return make(`n|${kind}|${size}|${mood}`, size, size, (ctx) => {
    const s = (size * 0.8) / 50;
    drawNpc(ctx, size / 2, size * 0.95, s, kind, { anim: 'idle', t: 0.3, facing: 1, mood });
  });
}

export function guestPortrait(kind: GuestKind, variant = 0, size = 64): string {
  const art = getGuestArt(kind);
  if (art) return art;
  return make(`g|${kind}|${variant}|${size}`, size, size, (ctx) => {
    const tall: Record<GuestKind, number> = { ghost: 40, skeleton: 46, witch: 52, ogre: 64, bat: 34 };
    const s = (size * 0.8) / tall[kind];
    drawGuest(ctx, size / 2, size * 0.95, s, kind, variant, { anim: 'idle', t: 0.3, facing: 1, mood: 'happy' });
  });
}

export function lordPortrait(size = 64, awakened = false): string {
  if (LORD_ART) return LORD_ART;
  return make(`l|${size}|${awakened}`, size, size, (ctx) => {
    const s = (size * 0.86) / 78;
    drawLord(ctx, size / 2, size * 0.98, s, { state: 'stand', awakened }, { anim: 'idle', t: 0.3, facing: 1 });
  });
}

/** 施設の部屋アートの縮小版 */
export function roomThumb(key: RoomArtKey, level = 1, w = 96): string {
  const h = Math.round((w * 116) / 150);
  return make(`r|${key}|${level}|${w}`, w, h, (ctx) => {
    ctx.scale(w / 150, h / 116);
    paintRoomArt(ctx, key, level);
  });
}

/** フォント読み込み後など、作り直したいとき */
export function clearPortraits(): void {
  cache.clear();
}

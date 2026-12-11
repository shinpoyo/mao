// 生成アート（キービジュアル＆全37キャラクター立ち絵）のレジストリ。
import type { NpcKind } from '../render/chars/people';
import type { GuestKind, HeroClassKey, SpeciesKey } from '../sim/types';

import keyVisualUrl from '../assets/art/key_visual.webp';
import lordUrl from '../assets/art/lord.webp';
import honegawaUrl from '../assets/art/honegawa.webp';
import previousUrl from '../assets/art/previous.webp';
import merchantUrl from '../assets/art/merchant.webp';
import bankerUrl from '../assets/art/banker.webp';

import slimeUrl from '../assets/art/slime.webp';
import goblinUrl from '../assets/art/goblin.webp';
import skeletonUrl from '../assets/art/skeleton.webp';
import zombieUrl from '../assets/art/zombie.webp';
import mandrakeUrl from '../assets/art/mandrake.webp';
import ghostUrl from '../assets/art/ghost.webp';
import impUrl from '../assets/art/imp.webp';
import nekomataUrl from '../assets/art/nekomata.webp';
import gargoyleUrl from '../assets/art/gargoyle.webp';
import vampireUrl from '../assets/art/vampire.webp';
import succubusUrl from '../assets/art/succubus.webp';
import mimicUrl from '../assets/art/mimic.webp';
import minotaurUrl from '../assets/art/minotaur.webp';
import cerberusUrl from '../assets/art/cerberus.webp';
import dragonUrl from '../assets/art/dragon.webp';

import heroNoviceUrl from '../assets/art/hero_novice.webp';
import heroWarriorUrl from '../assets/art/hero_warrior.webp';
import heroThiefUrl from '../assets/art/hero_thief.webp';
import heroMageUrl from '../assets/art/hero_mage.webp';
import heroClericUrl from '../assets/art/hero_cleric.webp';
import heroKnightUrl from '../assets/art/hero_knight.webp';
import heroHeroUrl from '../assets/art/hero_hero.webp';
import heroBardUrl from '../assets/art/hero_bard.webp';
import heroPrincessUrl from '../assets/art/hero_princess.webp';
import heroArcherUrl from '../assets/art/hero_archer.webp';
import heroNinjaUrl from '../assets/art/hero_ninja.webp';
import heroLegendUrl from '../assets/art/hero_legend.webp';

import guestGhostUrl from '../assets/art/guest_ghost.webp';
import guestSkeletonUrl from '../assets/art/guest_skeleton.webp';
import guestWitchUrl from '../assets/art/guest_witch.webp';
import guestOgreUrl from '../assets/art/guest_ogre.webp';
import guestBatUrl from '../assets/art/guest_bat.webp';

export const KEY_VISUAL_URL: string = keyVisualUrl;

export const LORD_ART: string = lordUrl;

export const NPC_ART: Record<NpcKind, string> = {
  honegawa: honegawaUrl,
  previous: previousUrl,
  merchant: merchantUrl,
  banker: bankerUrl,
};

export const MONSTER_ART: Record<SpeciesKey, string> = {
  slime: slimeUrl,
  goblin: goblinUrl,
  skeleton: skeletonUrl,
  zombie: zombieUrl,
  mandrake: mandrakeUrl,
  ghost: ghostUrl,
  imp: impUrl,
  nekomata: nekomataUrl,
  gargoyle: gargoyleUrl,
  vampire: vampireUrl,
  succubus: succubusUrl,
  mimic: mimicUrl,
  minotaur: minotaurUrl,
  cerberus: cerberusUrl,
  dragon: dragonUrl,
};

export const HERO_ART: Record<HeroClassKey, string> = {
  novice: heroNoviceUrl,
  warrior: heroWarriorUrl,
  thief: heroThiefUrl,
  mage: heroMageUrl,
  cleric: heroClericUrl,
  knight: heroKnightUrl,
  hero: heroHeroUrl,
  bard: heroBardUrl,
  princess: heroPrincessUrl,
  archer: heroArcherUrl,
  ninja: heroNinjaUrl,
  legend: heroLegendUrl,
};

export const GUEST_ART: Record<GuestKind, string> = {
  ghost: guestGhostUrl,
  skeleton: guestSkeletonUrl,
  witch: guestWitchUrl,
  ogre: guestOgreUrl,
  bat: guestBatUrl,
};

export function getNpcArt(kind: NpcKind): string {
  return NPC_ART[kind];
}

export function getMonsterArt(species: SpeciesKey): string {
  return MONSTER_ART[species];
}

export function getHeroArt(cls: HeroClassKey): string {
  return HERO_ART[cls];
}

export function getGuestArt(kind: GuestKind): string {
  return GUEST_ART[kind];
}

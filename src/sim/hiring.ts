import { SELF_PR } from './data/names';
import { SPECIES } from './data/species';
import { createMonster } from './monsters';
import { chance, pick, rint, weighted } from './rng';
import { newId } from './state';
import type { Candidate, GameState, SpeciesKey } from './types';

export function candidateWeights(st: GameState): [SpeciesKey, number][] {
  const rep = st.reputation;
  const w: [SpeciesKey, number][] = [
    ['slime', 3],
    ['goblin', 3],
    ['zombie', 2.4],
    ['skeleton', rep >= SPECIES.skeleton.repReq ? 1.6 : 0],
    ['succubus', rep >= SPECIES.succubus.repReq ? 1.0 : 0],
    ['minotaur', rep >= SPECIES.minotaur.repReq ? 1.0 : 0],
    ['mandrake', rep >= SPECIES.mandrake.repReq ? 1.6 : 0],
    ['ghost', rep >= SPECIES.ghost.repReq ? 1.3 : 0],
    ['imp', rep >= SPECIES.imp.repReq ? 2.2 : 0],
    ['nekomata', rep >= SPECIES.nekomata.repReq ? 1.4 : 0],
    ['gargoyle', rep >= SPECIES.gargoyle.repReq ? 1.2 : 0],
    ['vampire', rep >= SPECIES.vampire.repReq ? 1.0 : 0],
    ['mimic', rep >= SPECIES.mimic.repReq ? 1.5 : 0],
    ['cerberus', rep >= SPECIES.cerberus.repReq ? 0.9 : 0],
    ['dragon', rep >= SPECIES.dragon.repReq ? 1.1 + Math.max(0, rep - 60) * 0.03 : 0],
  ];
  return w;
}

export function makeCandidate(st: GameState, species?: SpeciesKey): Candidate {
  const sp = species ?? weighted(st.rng, candidateWeights(st));
  const rare = chance(st.rng, 0.035 + st.reputation / 1400);
  const level = 1 + (chance(st.rng, Math.min(0.7, st.day / 30)) ? rint(st.rng, 1, Math.max(1, Math.floor(st.day / 7))) : 0);
  const m = createMonster(st, sp, { rare, level });
  const fee = Math.round(SPECIES[sp].fee * (rare ? 3 : 1) * (1 + 0.18 * (level - 1)));
  return { id: newId(st), monster: m, fee, pr: pick(st.rng, SELF_PR[sp]) };
}

export function refreshCandidates(st: GameState): void {
  st.candidates = [];
  for (let i = 0; i < 3; i++) st.candidates.push(makeCandidate(st));
}

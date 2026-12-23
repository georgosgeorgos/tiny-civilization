import { SeededRandom } from "./random.ts";
import { mutatePractice } from "./culture.ts";
import type { CulturalState, CultureTraits, GenerativePractice } from "./types.ts";

export type SocietyVitality = {
  population: number;
  capacity: number;
  food: number;
  mood: number;
  migrationPressure: number;
  culture: CulturalState;
};

const traits: (keyof CultureTraits)[] = ["cooperation", "curiosity", "mobility", "stewardship", "resilience"];
const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** A society may vanish when its last households cannot provision themselves.
 * Collapse is intentionally a state transition, not a random deletion. */
export function shouldSocietyCollapse(state: SocietyVitality): boolean {
  const exhausted = state.food < 0.4 && state.mood < 28;
  const displaced = state.population <= 1 && state.migrationPressure > 0.58;
  return state.population === 0 || exhausted || displaced;
}

/** Overcrowding plus a mobile, cooperative culture produces an offshoot. */
export function shouldSocietyFragment(state: SocietyVitality): boolean {
  const crowded = state.population >= 7 && state.population >= Math.max(3, Math.floor(state.capacity * 0.88));
  const ready = state.food > state.population * 2.2 && state.mood >= 44;
  const disposition = state.culture.traits.mobility * 0.62 + state.culture.traits.cooperation * 0.38;
  return crowded && ready && disposition > 0.53;
}

/** Creates a recognizably related culture with a bounded generational drift. */
export function forkCulture(parent: CulturalState, seed: number, purpose: "diaspora" | "renewal"): CulturalState {
  const random = new SeededRandom(seed ^ (purpose === "renewal" ? 0x6e6577 : 0x646961));
  const nextTraits = { ...parent.traits };
  for (const trait of traits) {
    const pressure = purpose === "renewal" && trait === "resilience" ? 0.035 : 0;
    nextTraits[trait] = clamp(nextTraits[trait] + (random.next() - 0.5) * 0.11 + pressure);
  }
  const syllable = ["a", "e", "i", "o", "u", "r", "s", "v"][Math.floor(random.next() * 8)] ?? "r";
  const mutatedPractices = parent.practices.map(p => mutatePractice(p, random, 0));
  const originPractice: GenerativePractice = {
    id: `p-${purpose}-${seed}`,
    effects: purpose === "renewal"
      ? { soil: 0.005, forest: 0.005, food: 0, water: 0, knowledge: 0.015, stability: 0.01 }
      : { soil: 0, forest: 0, food: 0.008, water: 0.005, knowledge: 0.008, stability: 0.005 },
    name: purpose === "renewal" ? "ruin-keepers' memory" : "diaspora charter",
    parentId: null,
    discoveredDay: 0,
  };
  const allPractices = [...mutatedPractices, originPractice].slice(-6);
  return {
    lineage: `${parent.lineage}-${syllable.toUpperCase()}${parent.generation + 1}`,
    generation: parent.generation + 1,
    traits: nextTraits,
    practices: allPractices,
    novelty: parent.novelty + 0.06,
    language: {
      ...parent.language,
      dialect: `${parent.language.family}-${syllable}${parent.generation + 1}`,
      lexicon: [...new Set([...parent.language.lexicon, purpose === "renewal" ? "ruin-memory" : "far-road"])].slice(-8),
      boundary: clamp(parent.language.boundary + (purpose === "renewal" ? 0.08 : -0.03)),
    },
  };
}

/** Carry a deterministic subset of a parent society's discovered techniques into an offshoot or renewal. */
export function forkInnovations(parentTechniques: readonly string[], seed: number, purpose: "diaspora" | "renewal"): string[] {
  if (parentTechniques.length === 0) return [];
  const random = new SeededRandom(seed ^ (purpose === "renewal" ? 0x52454e : 0x444941));
  const retention = purpose === "diaspora" ? 0.68 : 0.45;
  const kept = parentTechniques.filter(() => random.next() < retention);
  if (kept.length === 0) kept.push(parentTechniques[0]!);
  return kept;
}

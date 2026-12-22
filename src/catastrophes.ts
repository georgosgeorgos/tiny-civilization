import { hexDistance } from "./hex";
import type { CatastropheState, Person, Society, Tile } from "./game-types";
import type { ClimateRegime } from "./simulation/climate.ts";
import type { SeededRandom } from "./simulation/random.ts";

export type CatastropheRollContext = {
  spacecraftMode: boolean;
  tiles: readonly Tile[];
  simDays: number;
  regime: ClimateRegime;
  random: SeededRandom;
  hasVentLandmark: (tile: Tile) => boolean;
};

export type CatastropheRollResult =
  | { kind: "none" }
  | { kind: "hull-strike"; hullDamage: number; hint: string }
  | { kind: "locusts"; catastrophe: NonNullable<CatastropheState>; hint: string }
  | { kind: "event"; catastrophe: NonNullable<CatastropheState>; hint: string; markCrater?: { q: number; r: number }; eruption?: boolean };

/** Deterministically evaluate whether an annual catastrophe strikes the loaded world. */
export function rollCatastrophe(ctx: CatastropheRollContext): CatastropheRollResult {
  const { spacecraftMode, tiles, simDays, regime, random, hasVentLandmark } = ctx;
  if (spacecraftMode) {
    if (random.next() < 1 / 800) {
      const intensity = 0.3 + random.next() * 0.5;
      return {
        kind: "hull-strike",
        hullDamage: 5 + intensity * 10,
        hint: "A meteorite strikes the hull. Integrity drops; repair modules respond.",
      };
    }
    return { kind: "none" };
  }

  const volcanicTile = tiles.find((t) => t.biome === "volcanic");
  const ventTile = tiles.find(hasVentLandmark);

  if (random.next() < (1 / 100) * (volcanicTile ? 2.5 : 1)) {
    const epicenter = volcanicTile ?? tiles[Math.floor(random.next() * tiles.length)];
    if (epicenter) {
      const intensity = 0.4 + random.next() * 0.4;
      const isTsunami = epicenter.coast && random.next() < 0.4;
      const catastrophe: NonNullable<CatastropheState> = {
        kind: isTsunami ? "tsunami" : "earthquake",
        epicenterQ: epicenter.q,
        epicenterR: epicenter.r,
        radius: isTsunami ? 99 : 2 + Math.floor(random.next() * 3),
        intensity,
        startDay: simDays,
        durationDays: 0.5,
        buildingsDestroyed: 0,
        resolved: false,
      };
      return {
        kind: "event",
        catastrophe,
        hint: isTsunami
          ? "An earthquake triggers a tsunami. Coastal settlements are at risk."
          : "An earthquake shakes the land. Buildings tremble.",
      };
    }
  }

  if (ventTile && random.next() < 1 / 200) {
    const intensity = 0.5 + random.next() * 0.35;
    return {
      kind: "event",
      catastrophe: {
        kind: "eruption",
        epicenterQ: ventTile.q,
        epicenterR: ventTile.r,
        radius: 3 + Math.floor(random.next() * 4),
        intensity,
        startDay: simDays,
        durationDays: 3,
        buildingsDestroyed: 0,
        resolved: false,
      },
      eruption: true,
      hint: "The volcano erupts. Lava and ash engulf the surroundings.",
    };
  }

  if (random.next() < 1 / 800) {
    const epicenter = tiles[Math.floor(random.next() * tiles.length)];
    if (epicenter) {
      const intensity = 0.5 + random.next() * 0.4;
      return {
        kind: "event",
        catastrophe: {
          kind: "meteorite",
          epicenterQ: epicenter.q,
          epicenterR: epicenter.r,
          radius: 1 + Math.floor(random.next() * 3),
          intensity,
          startDay: simDays,
          durationDays: 0,
          buildingsDestroyed: 0,
          resolved: false,
        },
        markCrater: { q: epicenter.q, r: epicenter.r },
        hint: "A meteorite strikes the earth. A crater marks the impact.",
      };
    }
  }

  const locustChance = (1 / 50) * (regime === "dry" || regime === "dry-cold" ? 2 : 1);
  if (random.next() < locustChance) {
    return {
      kind: "locusts",
      catastrophe: {
        kind: "locusts",
        epicenterQ: 0,
        epicenterR: 0,
        radius: 0,
        intensity: 0.6,
        startDay: simDays,
        durationDays: 0.8,
        buildingsDestroyed: 0,
        resolved: true,
      },
      hint: "A locust swarm descends. Stored food is devastated and farms suffer.",
    };
  }

  return { kind: "none" };
}

export type CatastropheResolutionHooks = {
  tiles: Iterable<Tile>;
  people: Person[];
  institutionForms: readonly string[];
  resilience: number;
  random: SeededRandom;
  onDestroyBuilding: (tile: Tile) => void;
  onVolcanicBiome: (q: number, r: number) => void;
  onRemovePerson: (index: number) => void;
};

/** Resolve structural damage, volcanic scarring, and casualties for an active catastrophe. */
export function resolveCatastropheDamage(
  cat: NonNullable<CatastropheState>,
  hooks: CatastropheResolutionHooks,
): { destroyed: number; casualties: number; moodPenalty: number } {
  const forms = new Set(hooks.institutionForms);
  const mitigation =
    (forms.has("watch") ? 0.15 : 0) +
    hooks.resilience * 0.1 +
    (forms.has("maintenance") ? 0.12 : 0);

  const toRemovePersons: number[] = [];
  let destroyed = 0;

  for (const tile of hooks.tiles) {
    if (cat.kind === "eruption") {
      if (hexDistance(tile.q - cat.epicenterQ, tile.r - cat.epicenterR) <= Math.max(1, Math.floor(cat.radius * 0.5))) {
        hooks.onVolcanicBiome(tile.q, tile.r);
      }
    }
    if (!tile.building) continue;
    const inZone =
      cat.kind === "tsunami"
        ? tile.coast
        : hexDistance(tile.q - cat.epicenterQ, tile.r - cat.epicenterR) <= cat.radius;
    if (!inZone) continue;
    if (hooks.random.next() >= cat.intensity * (1 - mitigation)) continue;

    if (tile.building === "hut") {
      for (let i = 0; i < hooks.people.length; i += 1) {
        const person = hooks.people[i]!;
        if (person.homeQ === tile.q && person.homeR === tile.r) toRemovePersons.push(i);
      }
    }
    hooks.onDestroyBuilding(tile);
    destroyed += 1;
  }

  const uniquePersons = [...new Set(toRemovePersons)].sort((a, b) => b - a);
  for (const idx of uniquePersons) {
    hooks.onRemovePerson(idx);
  }

  cat.buildingsDestroyed = destroyed;
  cat.resolved = true;
  return {
    destroyed,
    casualties: uniquePersons.length,
    moodPenalty: Math.min(30, 15 + destroyed * 2),
  };
}

export function applyLocustDamage(societies: Iterable<Society>): void {
  for (const society of societies) society.food *= 0.45;
}

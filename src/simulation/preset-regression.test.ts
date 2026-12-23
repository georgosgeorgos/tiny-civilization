import assert from "node:assert/strict";
import test from "node:test";
import { SimulationEngine } from "./engine.ts";
import { WORLD_PRESETS, type WorldPreset } from "../presets.ts";
import { emptyCounts } from "../ai.ts";
import { computeEraProgress, EVOLUTION_ERAS } from "../era-progress.ts";
import { NotableRegistry } from "../notables.ts";
import { advanceCelestialEvent, moonPhaseFromDays, rollCelestialEvent, type CelestialEventState } from "../celestial.ts";
import { chooseCouncilAutoOption, pickNextDilemma, practiceFromDilemmaOption } from "../dilemmas.ts";
import { buildSagaMarkdown } from "../saga-export.ts";
import { SeededRandom } from "./random.ts";
import type { SimulationInputs, SimulationSnapshot } from "./types.ts";

function assertNoNonFiniteNumbers(value: unknown, path = "snapshot"): void {
  if (typeof value === "number") {
    assert.ok(Number.isFinite(value), `Non-finite number at ${path}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) assertNoNonFiniteNumbers(value[i], `${path}[${i}]`);
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) assertNoNonFiniteNumbers(v, `${path}.${k}`);
  }
}

function runPresetDecades(preset: WorldPreset, years = 50): {
  snapshot: SimulationSnapshot;
  notables: NotableRegistry;
  celestialSeen: number;
  dilemmasResolved: number;
} {
  const cfg = preset.config;
  const startStores = cfg.resources === "lean"
    ? { food: 18, wood: 12, gold: 40 }
    : cfg.resources === "abundant"
      ? { food: 42, wood: 32, gold: 120 }
      : { food: 26, wood: 18, gold: 76 };
  const startKnowledge = cfg.technology === "advanced" ? 90 : cfg.technology === "developing" ? 30 : 4;
  const engine = new SimulationEngine(cfg.seed, startStores, startKnowledge);
  const rng = new SeededRandom(cfg.seed ^ 0x51a7);
  const notables = new NotableRegistry();
  const seenDilemmas = new Set<string>();
  let celestial: CelestialEventState | null = null;
  let lastCelestialDay = -300;
  let celestialSeen = 0;
  let dilemmasResolved = 0;

  const buildings = {
    ...emptyCounts(),
    hut: cfg.origin === "city" ? 6 : 3,
    farm: cfg.origin === "farmers" ? 3 : 2,
    fishery: cfg.archetype === "archipelago" ? 2 : 1,
    lumber: 1,
    market: cfg.origin === "city" ? 2 : 1,
    mine: cfg.archetype === "frontier" ? 2 : 0,
    shrine: 1,
  };
  const pop = cfg.origin === "city" ? 12 : 6;
  const inputs: SimulationInputs = {
    deltaDays: 1,
    population: pop,
    housing: buildings.hut * 2 + 2,
    annualProduction: {
      food: buildings.farm * 7 + buildings.fishery * 8,
      wood: buildings.lumber * 5,
      gold: buildings.market * 5 + buildings.mine * 6 + 2,
    },
    buildings,
    moodPressure: 0.1,
    infrastructure: { roads: 2, ports: cfg.archetype === "archipelago" ? 2 : 1, tradeRoutes: cfg.archetype === "archipelago" ? 1 : 0 },
    disruption: "none",
    fidelity: "remote",
    origin: cfg.origin,
    demographics: { children: Math.floor(pop * 0.25), adults: Math.ceil(pop * 0.65), elders: Math.max(0, pop - Math.floor(pop * 0.25) - Math.ceil(pop * 0.65)) },
  };

  for (let year = 1; year <= years; year += 1) {
    for (let day = 0; day < 12; day += 1) {
      engine.advance(inputs);
    }
    const snap = engine.snapshot;
    notables.sync(
      [
        {
          id: `${preset.id}-founder`,
          name: "Ael",
          age: 22 + year,
          role: cfg.origin === "farmers" ? "farmer" : "merchant",
          strategy: { cooperation: 0.65, curiosity: 0.6, culturalMobility: 0.55, stewardship: 0.7, resilience: 0.6, caution: 0.5, workEffort: 0.65 },
          knowledgeCarrier: snap.innovations.techniques.slice(0, 1),
        },
      ],
      year,
      snap.era,
    );

    if (!celestial) {
      const rolled = rollCelestialEvent(snap.elapsedDays, rng.next(), lastCelestialDay);
      if (rolled) {
        celestial = rolled;
        lastCelestialDay = snap.elapsedDays;
        celestialSeen += 1;
      }
    }
    celestial = advanceCelestialEvent(celestial, snap.elapsedDays);

    if (year % 15 === 0) {
      const dilemma = pickNextDilemma(
        {
          year,
          era: snap.era,
          population: pop,
          food: snap.stores.food,
          knowledge: snap.knowledge,
          disease: snap.ecology.disease,
          forest: snap.ecology.forest,
          minerals: snap.ecology.minerals,
          neighbors: 1,
          spacecraftMode: false,
        },
        seenDilemmas,
        rng.next(),
      );
      if (dilemma) {
        seenDilemmas.add(dilemma.id);
        const picked = chooseCouncilAutoOption(dilemma, snap.culture.traits, "balanced");
        if (picked.effects.knowledge) engine.addKnowledge(picked.effects.knowledge);
        const practice = practiceFromDilemmaOption(picked, snap.elapsedDays);
        if (practice) engine.addPractice(practice);
        dilemmasResolved += 1;
      }
    }
  }

  return { snapshot: engine.checkpoint, notables, celestialSeen, dilemmasResolved };
}

test("all 4 curated presets run deterministically over 50 years with finite bounded state and valid progression", () => {
  const finalKnowledge = new Set<number>();

  for (const preset of WORLD_PRESETS) {
    const runA = runPresetDecades(preset, 50);
    const runB = runPresetDecades(preset, 50);

    // 1. Strict seed determinism
    assert.deepEqual(runA.snapshot, runB.snapshot, `${preset.id} must be strictly deterministic`);
    assert.deepEqual(runA.notables.exportState(), runB.notables.exportState(), `${preset.id} notables must be deterministic`);

    const s = runA.snapshot;
    // 2. Zero NaN / Infinity anywhere in snapshot
    assertNoNonFiniteNumbers(s, preset.id);

    // 3. Valid bounds on ecology, health, stability, stores, and knowledge
    for (const [k, v] of Object.entries(s.ecology)) {
      assert.ok(v >= 0 && v <= 1, `${preset.id} ecology.${k} out of [0,1]: ${v}`);
    }
    assert.ok(s.health > 0.2 && s.health <= 1, `${preset.id} unhealthy final health: ${s.health}`);
    assert.ok(s.stability >= 0 && s.stability <= 1, `${preset.id} stability out of bounds: ${s.stability}`);
    assert.ok(s.stores.food > 0, `${preset.id} should sustain positive food stores`);
    assert.ok(s.knowledge > 10, `${preset.id} should accumulate knowledge over 50 years`);

    // 4. Valid Era, Era Progress, Notable, Moon Phase, Dilemma & Saga export
    assert.ok(EVOLUTION_ERAS.includes(s.era), `${preset.id} invalid era: ${s.era}`);
    const progress = computeEraProgress(s.era, s.capabilities);
    assert.ok(progress.percent >= 0 && progress.percent <= 100, `${preset.id} invalid eraProgress: ${progress.percent}`);
    assert.ok(runA.notables.getLiving().length >= 1, `${preset.id} should track living notables`);
    assert.ok(runA.dilemmasResolved >= 2, `${preset.id} should resolve multiple dilemmas over 50 years`);

    const moon = moonPhaseFromDays(s.elapsedDays);
    assert.ok(moon.illumination >= 0 && moon.illumination <= 1);

    const saga = buildSagaMarkdown(
      {
        year: 50,
        season: "Winter",
        origin: preset.config.origin,
        snapshot: s,
        demographics: s.demographics,
        housing: 10,
        neighbors: [],
        checkpoints: [{ year: 50, snapshot: s }],
        events: [],
        spacecraftMode: false,
        notables: runA.notables.getLiving(),
        ancestors: runA.notables.getAncestors(),
        moonPhase: moon.name,
        celestialEvent: null,
      },
      { seed: preset.config.seed, originTitle: preset.name },
    );
    assert.ok(saga.includes(`# The Saga of ${preset.name}`));
    assert.ok(saga.includes(`Seed #${preset.config.seed}`));

    finalKnowledge.add(Math.round(s.knowledge));
  }

  // 5. Presets produce genuinely distinct trajectories
  assert.ok(finalKnowledge.size >= 3, "curated presets should diverge into distinct civilization trajectories");
});

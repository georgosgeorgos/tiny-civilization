import assert from "node:assert/strict";
import test from "node:test";
import { SimulationEngine } from "./engine.ts";
import { emptyCounts } from "../ai.ts";
import { matchKeybinding } from "../keybindings.ts";
import type { SimulationInputs, SimulationSnapshot } from "./types.ts";

function assertAllFinite(value: unknown, path = "snapshot"): void {
  if (typeof value === "number") {
    assert.ok(Number.isFinite(value), `Non-finite number at ${path}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) assertAllFinite(value[i], `${path}[${i}]`);
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) assertAllFinite(v, `${path}.${k}`);
  }
}

function assertBoundedRanges(snap: SimulationSnapshot, label: string): void {
  const inUnit = (n: number, name: string) =>
    assert.ok(n >= 0 && n <= 1, `${label}: ${name} out of [0,1]: ${n}`);

  inUnit(snap.ecology.soil, "ecology.soil");
  inUnit(snap.ecology.forest, "ecology.forest");
  inUnit(snap.ecology.water, "ecology.water");
  inUnit(snap.ecology.minerals, "ecology.minerals");
  inUnit(snap.ecology.disease, "ecology.disease");
  inUnit(snap.health, "health");
  inUnit(snap.stability, "stability");
  inUnit(snap.institutions.legitimacy, "institutions.legitimacy");

  for (const [trait, val] of Object.entries(snap.culture.traits)) {
    inUnit(val, `culture.traits.${trait}`);
  }

  assert.ok(snap.stores.food >= 0 && snap.stores.wood >= 0 && snap.stores.gold >= 0, `${label}: negative stores`);
  assert.ok(snap.culture.practices.length <= 24, `${label}: practices unbounded (${snap.culture.practices.length})`);
  assert.ok(snap.innovations.techniques.length <= 32, `${label}: techniques unbounded (${snap.innovations.techniques.length})`);
  assert.ok(snap.institutions.forms.length <= 16, `${label}: institution forms unbounded (${snap.institutions.forms.length})`);
  assert.ok((snap.institutions.factions?.length ?? 0) <= 12, `${label}: factions unbounded`);
}

type SoakProfile = {
  seed: number;
  origin: "camp" | "farmers" | "city" | "spacecraft";
  stores: { food: number; wood: number; gold: number };
  knowledge: number;
  pop: number;
  farms: number;
  mines: number;
  markets: number;
};

const SOAK_PROFILES: readonly SoakProfile[] = [
  { seed: 104729, origin: "farmers", stores: { food: 28, wood: 18, gold: 60 }, knowledge: 8, pop: 10, farms: 3, mines: 0, markets: 1 },
  { seed: 77419, origin: "camp", stores: { food: 22, wood: 16, gold: 45 }, knowledge: 4, pop: 8, farms: 2, mines: 2, markets: 1 },
  { seed: 314159, origin: "city", stores: { food: 44, wood: 30, gold: 120 }, knowledge: 35, pop: 18, farms: 4, mines: 1, markets: 3 },
  { seed: 88237, origin: "spacecraft", stores: { food: 50, wood: 35, gold: 140 }, knowledge: 95, pop: 16, farms: 3, mines: 1, markets: 2 },
];

function makeInputs(p: SoakProfile): SimulationInputs {
  const buildings = {
    ...emptyCounts(),
    hut: Math.ceil(p.pop / 2) + 2,
    farm: p.farms,
    fishery: 2,
    lumber: 1,
    mine: p.mines,
    market: p.markets,
    shrine: 1,
  };
  return {
    deltaDays: 6,
    population: p.pop,
    housing: buildings.hut * 2,
    annualProduction: {
      food: p.farms * 7.5 + 14,
      wood: 6,
      gold: p.markets * 5 + p.mines * 5 + 3,
    },
    buildings,
    moodPressure: 0.08,
    infrastructure: { roads: 3, ports: 2, tradeRoutes: 1 },
    disruption: "none",
    fidelity: "remote",
    origin: p.origin,
    demographics: {
      children: Math.floor(p.pop * 0.25),
      adults: Math.ceil(p.pop * 0.6),
      elders: Math.max(0, p.pop - Math.floor(p.pop * 0.25) - Math.ceil(p.pop * 0.6)),
    },
  };
}

test("500-year multi-seed soak maintains finite bounded state and save/load round-trip parity", () => {
  const STEPS_PER_YEAR = 2; // deltaDays = 6 => 12 days/year
  const HALF_STEPS = 250 * STEPS_PER_YEAR;
  const FULL_STEPS = 500 * STEPS_PER_YEAR;

  for (const profile of SOAK_PROFILES) {
    const inputs = makeInputs(profile);
    const uninterrupted = new SimulationEngine(profile.seed, profile.stores, profile.knowledge);
    let midCheckpointJson = "";

    for (let step = 1; step <= FULL_STEPS; step += 1) {
      uninterrupted.advance(inputs);
      if (step === HALF_STEPS) {
        midCheckpointJson = JSON.stringify(uninterrupted.checkpoint);
      }
      if (step % 200 === 0) {
        const snap = uninterrupted.snapshot;
        assertAllFinite(snap, `seed ${profile.seed} step ${step}`);
        assertBoundedRanges(snap, `seed ${profile.seed} step ${step}`);
      }
    }

    const finalSnap = uninterrupted.snapshot;
    assertAllFinite(finalSnap, `seed ${profile.seed} Y500`);
    assertBoundedRanges(finalSnap, `seed ${profile.seed} Y500`);

    // Save/load round-trip parity from Year 250 -> Year 500
    const resumed = new SimulationEngine(profile.seed, profile.stores, profile.knowledge);
    resumed.loadCheckpoint(JSON.parse(midCheckpointJson) as SimulationSnapshot);
    for (let step = HALF_STEPS + 1; step <= FULL_STEPS; step += 1) {
      resumed.advance(inputs);
    }
    const resumedSnap = resumed.snapshot;
    assert.equal(resumedSnap.era, finalSnap.era, `seed ${profile.seed} era parity`);
    assert.equal(resumedSnap.knowledge, finalSnap.knowledge, `seed ${profile.seed} knowledge parity`);
    assert.equal(resumedSnap.ecology.soil, finalSnap.ecology.soil, `seed ${profile.seed} soil parity`);
    assert.equal(resumedSnap.ecology.forest, finalSnap.ecology.forest, `seed ${profile.seed} forest parity`);
    assert.equal(resumedSnap.institutions.legitimacy, finalSnap.institutions.legitimacy, `seed ${profile.seed} legitimacy parity`);
  }
});

test("E and C hotkeys map to export-chronicle and copy-seed", () => {
  assert.equal(matchKeybinding("e"), "export-chronicle");
  assert.equal(matchKeybinding("E"), "export-chronicle");
  assert.equal(matchKeybinding("c"), "copy-seed");
  assert.equal(matchKeybinding("C"), "copy-seed");
});

import assert from "node:assert/strict";
import test from "node:test";
import { evolveInstitutions, politicalSummary } from "./institutions.ts";
import { forkInnovations } from "./lineage.ts";
import { createCulture } from "./culture.ts";
import { emptyCounts } from "../ai.ts";

test("sticky institutions persist while legitimacy holds and emergent factions form under high inequality", () => {
  const culture = createCulture(42);
  culture.traits.cooperation = 0.35; // below council creation threshold
  const baseInputs = {
    deltaDays: 1,
    population: 10,
    housing: 12,
    annualProduction: { food: 22, wood: 8, gold: 8 },
    buildings: { ...emptyCounts(), hut: 5, farm: 2, market: 1 },
    moodPressure: 0.05,
    infrastructure: { roads: 1, ports: 0, tradeRoutes: 0 },
    disruption: "none" as const,
  };

  // Existing council persists while legitimacy >= 0.28
  const sticky = evolveInstitutions(
    { forms: ["council"], legitimacy: 0.6, commonReserve: 0, inequality: 0.2 },
    { inputs: baseInputs, culture, stores: { food: 25, wood: 10, gold: 20 }, health: 0.75, stability: 0.7 },
    1,
  );
  assert.ok(sticky.forms.includes("council"), "established council should persist while legitimacy holds");

  // High inequality + low legitimacy sparks an organic faction
  const factional = evolveInstitutions(
    { forms: ["guild"], legitimacy: 0.4, commonReserve: 0, inequality: 0.55 },
    { inputs: baseInputs, culture, stores: { food: 18, wood: 10, gold: 20 }, health: 0.6, stability: 0.5 },
    1,
  );
  assert.ok(factional.forms.includes("faction"), "high inequality + low legitimacy should spark a faction");
  assert.ok(politicalSummary(factional).toLowerCase().includes("inequality"));
});

test("forkInnovations deterministically carries a subset of parent techniques into offshoots", () => {
  const parent = ["crop-rotation", "sailcraft", "ledger", "metallurgy", "waterworks"];
  const a = forkInnovations(parent, 12345, "diaspora");
  const b = forkInnovations(parent, 12345, "diaspora");
  assert.deepEqual(a, b);
  assert.ok(a.length >= 1 && a.length <= parent.length);
  assert.deepEqual(forkInnovations([], 12345, "renewal"), []);
});

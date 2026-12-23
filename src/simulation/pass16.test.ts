import assert from "node:assert/strict";
import test from "node:test";
import { exchangeRegions, type NetworkRegion } from "./network.ts";
import { buildCausalDiff, type BranchComparison } from "../timeline-lab.ts";

function makeRegion(overrides: Partial<NetworkRegion> & { id: string; q: number; r: number }): NetworkRegion {
  return {
    population: 18,
    capacity: 24,
    food: 60,
    wood: 30,
    gold: 25,
    knowledge: 40,
    stability: 0.72,
    migrationPressure: 0.1,
    markets: 2,
    ports: 2,
    institutions: 4,
    openness: 0.8,
    terrainCost: 1,
    culture: { cooperation: 0.5, curiosity: 0.5, mobility: 0.5, stewardship: 0.5, resilience: 0.5 },
    ...overrides,
  };
}

test("exchangeRegions drives cultural divergence under crisis and prestige-weighted pull during peaceful trade", () => {
  const high = makeRegion({
    id: "high",
    q: 0,
    r: 0,
    stability: 0.88,
    legitimacy: 0.9,
    culture: { cooperation: 0.85, curiosity: 0.7, mobility: 0.6, stewardship: 0.8, resilience: 0.6 },
  });
  const low = makeRegion({
    id: "low",
    q: 4,
    r: 0,
    stability: 0.55,
    legitimacy: 0.45,
    culture: { cooperation: 0.25, curiosity: 0.3, mobility: 0.4, stewardship: 0.3, resilience: 0.4 },
  });

  // Peaceful trade: low-prestige society is pulled more strongly toward high-prestige society than vice versa.
  const peace = exchangeRegions([high, low], 1);
  const lowPeaceShift = peace.get("low")!.culture.cooperation;
  const highPeaceShift = peace.get("high")!.culture.cooperation;
  assert.ok(lowPeaceShift > 0, "peaceful trade should pull lower-prestige culture toward neighbor");
  assert.ok(Math.abs(lowPeaceShift) > Math.abs(highPeaceShift), "higher-legitimacy society should exert stronger cultural pull");

  // Crisis contact: societies diverge (gap widens) and crisis-stressed society boosts resilience.
  const crisis = exchangeRegions([high, { ...low, inCrisis: true, stability: 0.25 }], 1);
  assert.ok(crisis.get("high")!.culture.cooperation > 0, "crisis contact should push distinct cultures apart");
  assert.ok(crisis.get("low")!.culture.cooperation < 0, "crisis contact should push distinct cultures apart");
  assert.ok(crisis.get("low")!.culture.resilience > 0, "crisis-stressed society should gain resilience");
});

test("exchangeRegions selectively adopts practices only from higher-legitimacy peaceful partners", () => {
  const prestigious = makeRegion({
    id: "prestigious",
    q: 0,
    r: 0,
    stability: 0.9,
    legitimacy: 0.92,
    practices: ["terrace-farming", "rain-harvesting", "seed-vaults", "coastal-navigation", "herbal-quarantine"],
  });
  const fledgling = makeRegion({
    id: "fledgling",
    q: 3,
    r: 0,
    stability: 0.5,
    legitimacy: 0.42,
    culture: { cooperation: 0.6, curiosity: 0.95, mobility: 0.6, stewardship: 0.6, resilience: 0.5 },
    practices: ["raw-foraging"],
  });

  const effects = exchangeRegions([prestigious, fledgling], 4);
  assert.ok(effects.get("fledgling")!.practicesAdopted.length > 0, "lower-legitimacy partner should selectively adopt practices from prestigious partner");
  assert.equal(effects.get("prestigious")!.practicesAdopted.length, 0, "prestigious partner should not adopt from much lower-legitimacy partner");
});

test("buildCausalDiff produces crisp delta pills for canopy, pop cap, legitimacy, and era", () => {
  const comparison: BranchComparison = {
    fromYear: 12,
    yearsSimulated: 25,
    baseline: {
      policy: "austerity",
      label: "Steady Path",
      yearsSimulated: 25,
      endYear: 37,
      era: "Agrarian",
      populationCapacity: 24,
      knowledge: 140,
      health: 80,
      stability: 70,
      legitimacy: 68,
      soil: 60,
      forest: 52,
      food: 90,
      gold: 50,
      practicesCount: 3,
    },
    alternate: {
      policy: "stewardship",
      label: "Ecological Stewardship",
      yearsSimulated: 25,
      endYear: 37,
      era: "Civic",
      populationCapacity: 28,
      knowledge: 185,
      health: 86,
      stability: 78,
      legitimacy: 75,
      soil: 74,
      forest: 68,
      food: 102,
      gold: 46,
      practicesCount: 5,
    },
  };

  const pills = buildCausalDiff(comparison);
  assert.deepEqual(
    pills.map((p) => [p.label, p.deltaText, p.tone]),
    [
      ["Canopy", "+16%", "pos"],
      ["Pop Cap", "+4", "pos"],
      ["Legitimacy", "+7%", "pos"],
      ["Era", "Agrarian → Civic", "pos"],
    ],
  );
});

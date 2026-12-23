import { SimulationEngine } from "./simulation/engine.ts";
import type { EvolutionEra } from "./simulation/evolution.ts";
import type { SimulationInputs, SimulationSnapshot } from "./simulation/types.ts";
import type { Origin } from "./config.ts";
import type { Directive } from "./directive.ts";
import type { WorldSaveFile } from "./world-save.ts";
import { EVOLUTION_ERAS } from "./era-progress.ts";
import { emptyCounts } from "./ai.ts";

export type WhatIfPolicyId = "stewardship" | "trade" | "expansion" | "austerity";

export type WhatIfPolicy = {
  id: WhatIfPolicyId;
  label: string;
  summary: string;
};

export const WHAT_IF_POLICIES: readonly WhatIfPolicy[] = [
  { id: "stewardship", label: "Ecological Stewardship", summary: "Protect soil & forests, favor sustainability and resilience" },
  { id: "trade", label: "Maritime Trade", summary: "Invest in ports, sea routes, markets, and open exchange" },
  { id: "expansion", label: "Rapid Expansion", summary: "Push farms, timber, mines, and fast population growth" },
  { id: "austerity", label: "Cautious Conservation", summary: "Minimize extraction, preserve reserves, and stabilize" },
];

export type BranchOutcome = {
  policy: WhatIfPolicyId | "baseline";
  label: string;
  yearsSimulated: number;
  endYear: number;
  era: EvolutionEra;
  populationCapacity: number;
  knowledge: number;
  health: number;
  stability: number;
  legitimacy: number;
  soil: number;
  forest: number;
  food: number;
  gold: number;
  practicesCount: number;
};

export type BranchComparison = {
  fromYear: number;
  yearsSimulated: number;
  baseline: BranchOutcome;
  alternate: BranchOutcome;
};

function inputsForPolicy(snapshot: SimulationSnapshot, policy: WhatIfPolicyId | "baseline", origin?: Origin): SimulationInputs {
  const pop = Math.max(4, snapshot.demographics.children + snapshot.demographics.adults + snapshot.demographics.elders);
  const baseBuildings = {
    ...emptyCounts(),
    hut: Math.max(2, Math.ceil(pop / 2)),
    farm: Math.max(1, Math.ceil(pop / 4)),
    fishery: 1,
    lumber: 1,
    market: 1,
    shrine: 1,
  };

  if (policy === "baseline") {
    return {
      deltaDays: 1,
      population: pop,
      housing: baseBuildings.hut * 2 + 2,
      annualProduction: { food: pop * 2.2, wood: 7, gold: 9 },
      buildings: baseBuildings,
      moodPressure: 0.08,
      infrastructure: { roads: 2, ports: 1, tradeRoutes: 1 },
      disruption: "none",
      fidelity: "remote",
      origin,
    };
  }
  if (policy === "stewardship") {
    return {
      deltaDays: 1,
      population: pop,
      housing: baseBuildings.hut * 2 + 2,
      annualProduction: { food: pop * 2.1, wood: 5, gold: 6 },
      buildings: { ...baseBuildings, orchard: 2, shrine: 2 },
      moodPressure: 0.14,
      infrastructure: { roads: 2, ports: 1, tradeRoutes: 1 },
      disruption: "none",
      fidelity: "remote",
      origin,
      culturalInfluence: { stewardship: 0.9, cooperation: 0.8, resilience: 0.8 },
    };
  }
  if (policy === "trade") {
    return {
      deltaDays: 1,
      population: pop,
      housing: baseBuildings.hut * 2 + 2,
      annualProduction: { food: pop * 2.0, wood: 6, gold: 18 },
      buildings: { ...baseBuildings, market: 3, fishery: 2 },
      moodPressure: 0.1,
      infrastructure: { roads: 4, ports: 3, tradeRoutes: 3 },
      disruption: "none",
      fidelity: "remote",
      origin,
      culturalInfluence: { curiosity: 0.85, mobility: 0.85, cooperation: 0.75 },
    };
  }
  if (policy === "expansion") {
    return {
      deltaDays: 1,
      population: Math.round(pop * 1.4),
      housing: Math.round(pop * 1.6),
      annualProduction: { food: pop * 3.1, wood: 14, gold: 16 },
      buildings: { ...baseBuildings, hut: baseBuildings.hut + 3, farm: baseBuildings.farm + 3, lumber: 3, mine: 2, forge: 1 },
      moodPressure: 0.04,
      infrastructure: { roads: 3, ports: 1, tradeRoutes: 1 },
      disruption: "none",
      fidelity: "remote",
      origin,
      culturalInfluence: { mobility: 0.8, stewardship: 0.25 },
    };
  }
  return {
    deltaDays: 1,
    population: pop,
    housing: baseBuildings.hut * 2 + 4,
    annualProduction: { food: pop * 1.85, wood: 3.5, gold: 4.5 },
    buildings: { ...baseBuildings, mine: 0, lumber: 1 },
    moodPressure: 0.13,
    infrastructure: { roads: 1, ports: 0, tradeRoutes: 0 },
    disruption: "none",
    fidelity: "remote",
    origin,
    culturalInfluence: { resilience: 0.88, stewardship: 0.78 },
  };
}

function summarize(snapshot: SimulationSnapshot, policy: WhatIfPolicyId | "baseline", label: string, yearsSimulated: number): BranchOutcome {
  return {
    policy,
    label,
    yearsSimulated,
    endYear: Math.floor(snapshot.elapsedDays / 12) + 1,
    era: snapshot.era,
    populationCapacity: snapshot.populationCapacity,
    knowledge: Math.round(snapshot.knowledge),
    health: Math.round(snapshot.health * 100),
    stability: Math.round(snapshot.stability * 100),
    legitimacy: Math.round(snapshot.institutions.legitimacy * 100),
    soil: Math.round(snapshot.ecology.soil * 100),
    forest: Math.round(snapshot.ecology.forest * 100),
    food: Math.round(snapshot.stores.food),
    gold: Math.round(snapshot.stores.gold),
    practicesCount: snapshot.culture.practices.length,
  };
}

/**
 * Fork any portable checkpoint into two independent headless futures (Baseline vs. Alternate Policy)
 * so observers can explore counterfactual histories without mutating the live world.
 */
export function simulateAlternateHistory(
  checkpoint: SimulationSnapshot,
  policy: WhatIfPolicyId,
  years = 25,
  origin: Origin | undefined = checkpoint.originCrisis?.origin ?? (checkpoint.era === "Orbital" ? "spacecraft" : undefined),
): BranchComparison {
  if (!checkpoint.continuation) {
    throw new Error("Selected checkpoint is not portable; choose a recorded checkpoint.");
  }
  const safeYears = Number.isFinite(years) ? years : 25;
  const span = Math.max(5, Math.min(100, Math.round(safeYears)));
  const fromYear = Math.floor(checkpoint.elapsedDays / 12) + 1;

  const baseEngine = new SimulationEngine(1, checkpoint.stores, checkpoint.knowledge);
  baseEngine.loadCheckpoint(checkpoint);
  const baseInputs = inputsForPolicy(checkpoint, "baseline", origin);
  for (let d = 0; d < span * 12; d += 1) baseEngine.advance(baseInputs);

  const altEngine = new SimulationEngine(1, checkpoint.stores, checkpoint.knowledge);
  altEngine.loadCheckpoint(checkpoint);
  const altInputs = inputsForPolicy(checkpoint, policy, origin);
  for (let d = 0; d < span * 12; d += 1) altEngine.advance(altInputs);

  const policyDef = WHAT_IF_POLICIES.find((p) => p.id === policy);
  return {
    fromYear,
    yearsSimulated: span,
    baseline: summarize(baseEngine.snapshot, "baseline", "Steady Path", span),
    alternate: summarize(altEngine.snapshot, policy, policyDef?.label ?? policy, span),
  };
}

export type CausalDiffPill = {
  label: string;
  deltaText: string;
  tone: "pos" | "neg" | "neutral";
};

function signedDelta(diff: number, suffix = ""): { deltaText: string; tone: "pos" | "neg" | "neutral" } {
  if (diff > 0) return { deltaText: `+${diff}${suffix}`, tone: "pos" };
  if (diff < 0) return { deltaText: `${diff}${suffix}`, tone: "neg" };
  return { deltaText: `±0${suffix}`, tone: "neutral" };
}

/** Build crisp causal delta pills comparing an alternate-history fork against baseline. */
export function buildCausalDiff(comparison: BranchComparison): CausalDiffPill[] {
  const { baseline, alternate } = comparison;
  const canopy = signedDelta(alternate.forest - baseline.forest, "%");
  const popCap = signedDelta(alternate.populationCapacity - baseline.populationCapacity);
  const legitimacy = signedDelta(alternate.legitimacy - baseline.legitimacy, "%");
  const baseEraIdx = EVOLUTION_ERAS.indexOf(baseline.era);
  const altEraIdx = EVOLUTION_ERAS.indexOf(alternate.era);
  const eraPill: CausalDiffPill = baseline.era === alternate.era
    ? { label: "Era", deltaText: `Same (${alternate.era})`, tone: "neutral" }
    : {
        label: "Era",
        deltaText: `${baseline.era} → ${alternate.era}`,
        tone: altEraIdx > baseEraIdx ? "pos" : "neg",
      };
  return [
    { label: "Canopy", ...canopy },
    { label: "Pop Cap", ...popCap },
    { label: "Legitimacy", ...legitimacy },
    eraPill,
  ];
}

export function directiveForPolicy(policy: WhatIfPolicyId): Directive {
  if (policy === "stewardship") return "culture";
  if (policy === "trade") return "wealth";
  if (policy === "expansion") return "growth";
  return "food";
}

/**
 * Fork a real WorldSaveFile into a playable alternate timeline branch without mutating the source save.
 * Preserves every real tile, resident, dynasty, society, and engine checkpoint while shifting
 * the council's active directive and recording the timeline divergence in the Chronicle.
 */
export function forkWorldSaveWithDirective(save: WorldSaveFile, policy: WhatIfPolicyId): WorldSaveFile {
  const forked = structuredClone(save);
  const policyDef = WHAT_IF_POLICIES.find((p) => p.id === policy);
  const nextDirective = directiveForPolicy(policy);
  const year = Math.floor(forked.simDays / 12) + 1;
  const label = policyDef?.label ?? policy;

  forked.savedAt = new Date().toISOString();
  forked.directive = nextDirective;
  forked.directiveQueue = [];
  forked.directiveHistory = [
    ...forked.directiveHistory.slice(-11),
    `Y${year} · Forked timeline → ${label}`,
  ];

  // Apply a gentle, bounded cultural orientation matching the chosen alternate-history path.
  const traits = forked.engineCheckpoint.culture.traits;
  const bump = (key: keyof typeof traits, delta: number) => {
    traits[key] = Math.max(0.05, Math.min(0.95, traits[key] + delta));
  };
  if (policy === "stewardship") { bump("stewardship", 0.08); bump("resilience", 0.05); }
  else if (policy === "trade") { bump("curiosity", 0.08); bump("mobility", 0.06); }
  else if (policy === "expansion") { bump("mobility", 0.08); bump("stewardship", -0.05); }
  else { bump("resilience", 0.08); bump("cooperation", 0.05); }

  const maxId = forked.chronicle.events.reduce((m, e) => Math.max(m, e.id), 0);
  const pop = forked.people.filter((p) => !p.tribe).length;
  forked.chronicle.events.push({
    id: maxId + 1,
    day: Math.floor(forked.simDays),
    year,
    kind: "milestone",
    message: `Timeline forked: entered ${label} alternate branch.`,
    regions: ["player"],
    metrics: {
      population: pop,
      food: Math.round(forked.stores.food),
      gold: Math.round(forked.stores.gold),
      knowledge: Math.round(forked.technology),
      towns: 1 + forked.societies.length,
    },
  });

  return forked;
}

import type { Directive } from "./directive.ts";
import type { EvolutionEra } from "./simulation/evolution.ts";
import type { CultureTraits, GenerativePractice, PracticeEffects } from "./simulation/types.ts";

export type DilemmaOption = {
  id: "a" | "b";
  label: string;
  summary: string;
  effects: {
    food?: number;
    wood?: number;
    gold?: number;
    mood?: number;
    knowledge?: number;
    traits?: Partial<CultureTraits>;
    practice?: { name: string; effects: PracticeEffects };
  };
  /** Trait & directive affinities used when the AI council auto-resolves. */
  affinity: {
    traits: (keyof CultureTraits)[];
    directives: Directive[];
  };
};

export type HistoricalDilemma = {
  id: string;
  title: string;
  prompt: string;
  options: readonly [DilemmaOption, DilemmaOption];
};

export type DilemmaContext = {
  year: number;
  era: EvolutionEra;
  population: number;
  food: number;
  knowledge: number;
  disease: number;
  forest: number;
  minerals: number;
  neighbors: number;
  spacecraftMode: boolean;
};

export const HISTORICAL_DILEMMAS: readonly HistoricalDilemma[] = [
  {
    id: "granary-charter",
    title: "The Granary Charter",
    prompt: "Harvests vary sharply between lean and fat seasons. Elders ask whether to bind every household to a shared grain reserve or let prosperous growers trade freely.",
    options: [
      {
        id: "a",
        label: "Bind the Common Granary",
        summary: "+Stewardship, +Cooperation, +6 Mood · unlocks Common Granary practice",
        effects: {
          mood: 6,
          traits: { stewardship: 0.08, cooperation: 0.07 },
          practice: { name: "common-granary", effects: { soil: 0.008, forest: 0, food: 0.016, water: 0.004, knowledge: 0, stability: 0.014 } },
        },
        affinity: { traits: ["cooperation", "stewardship"], directives: ["food", "culture", "balanced"] },
      },
      {
        id: "b",
        label: "Reward Surplus Growers",
        summary: "+14 Gold, +8 Food, +Mobility · -4 Mood",
        effects: {
          gold: 14,
          food: 8,
          mood: -4,
          traits: { mobility: 0.07, curiosity: 0.04 },
        },
        affinity: { traits: ["mobility", "curiosity"], directives: ["wealth", "growth"] },
      },
    ],
  },
  {
    id: "sacred-grove",
    title: "Deep Seam or Old Canopy",
    prompt: "Prospectors found rich ore beneath ancient woods. Cutting the grove would fill the treasury quickly, while sparing it protects soil and watershed.",
    options: [
      {
        id: "a",
        label: "Protect the Old Canopy",
        summary: "+Stewardship, +Resilience · unlocks Grove Stewardship practice",
        effects: {
          mood: 5,
          traits: { stewardship: 0.1, resilience: 0.06 },
          practice: { name: "grove-stewardship", effects: { soil: 0.015, forest: 0.022, food: 0.004, water: 0.012, knowledge: 0, stability: 0.006 } },
        },
        affinity: { traits: ["stewardship", "resilience"], directives: ["culture", "food", "balanced"] },
      },
      {
        id: "b",
        label: "Open the Deep Vein",
        summary: "+22 Gold, +10 Wood, +Mobility · -5 Mood",
        effects: {
          gold: 22,
          wood: 10,
          mood: -5,
          traits: { mobility: 0.06, stewardship: -0.04 },
        },
        affinity: { traits: ["mobility"], directives: ["wealth", "frontier"] },
      },
    ],
  },
  {
    id: "harbor-strangers",
    title: "Strangers on the Shore",
    prompt: "Envoys from neighboring waters seek permanent berths and shared charts. Opening the harbor promises wealth and new ideas, but invites outside influence.",
    options: [
      {
        id: "a",
        label: "Open the Harbor Commons",
        summary: "+12 Gold, +Cooperation, +Curiosity · unlocks Open Harbor practice",
        effects: {
          gold: 12,
          traits: { cooperation: 0.08, curiosity: 0.08, mobility: 0.05 },
          practice: { name: "open-harbor", effects: { soil: 0, forest: 0, food: 0.008, water: 0.006, knowledge: 0.016, stability: 0.006 } },
        },
        affinity: { traits: ["cooperation", "curiosity", "mobility"], directives: ["wealth", "frontier"] },
      },
      {
        id: "b",
        label: "Guard the Sea-Gate",
        summary: "+8 Mood, +Resilience · preserves local identity",
        effects: {
          mood: 8,
          traits: { resilience: 0.1, curiosity: -0.03 },
        },
        affinity: { traits: ["resilience"], directives: ["culture", "balanced"] },
      },
    ],
  },
  {
    id: "night-scholars",
    title: "The Night Observers",
    prompt: "A circle of young thinkers wants timber and stipends to chart stars, tides, and soil cycles instead of working the fields.",
    options: [
      {
        id: "a",
        label: "Patronize the Star-Keepers",
        summary: "+18 Knowledge, +Curiosity · -8 Gold · unlocks Sky Reckoning",
        effects: {
          knowledge: 18,
          gold: -8,
          traits: { curiosity: 0.1, cooperation: 0.04 },
          practice: { name: "sky-reckoning", effects: { soil: 0.004, forest: 0, food: 0.006, water: 0.008, knowledge: 0.022, stability: 0.008 } },
        },
        affinity: { traits: ["curiosity"], directives: ["culture", "frontier"] },
      },
      {
        id: "b",
        label: "Keep Labor in the Fields",
        summary: "+12 Wood, +10 Food, +Stewardship",
        effects: {
          wood: 12,
          food: 10,
          traits: { stewardship: 0.07, resilience: 0.05 },
        },
        affinity: { traits: ["stewardship", "resilience"], directives: ["food", "growth"] },
      },
    ],
  },
  {
    id: "fever-harbor",
    title: "Quarantine or Open Sail",
    prompt: "Fevers have been reported along coastal routes. Healers urge a strict harbor quarantine, while merchants warn that halting boats will drain the coffers.",
    options: [
      {
        id: "a",
        label: "Enforce Harbor Quarantine",
        summary: "+8 Mood, +Resilience · -10 Gold · unlocks Harbor Quarantine",
        effects: {
          mood: 8,
          gold: -10,
          traits: { resilience: 0.1, stewardship: 0.06 },
          practice: { name: "harbor-quarantine", effects: { soil: 0, forest: 0, food: 0.006, water: 0.01, knowledge: 0.008, stability: 0.018 } },
        },
        affinity: { traits: ["resilience", "stewardship"], directives: ["culture", "food", "balanced"] },
      },
      {
        id: "b",
        label: "Keep the Sails Moving",
        summary: "+18 Gold, +Mobility · -6 Mood",
        effects: {
          gold: 18,
          mood: -6,
          traits: { mobility: 0.08 },
        },
        affinity: { traits: ["mobility"], directives: ["wealth", "frontier"] },
      },
    ],
  },
  {
    id: "old-tongue",
    title: "The Old Tongue",
    prompt: "Traders and elders speak increasingly different dialects. The council can formalize ancestral oral histories or adopt a compact regional trade script.",
    options: [
      {
        id: "a",
        label: "Keep the Ancestral Songs",
        summary: "+10 Mood, +Resilience, +Cooperation · unlocks Oral Annals",
        effects: {
          mood: 10,
          traits: { resilience: 0.08, cooperation: 0.07 },
          practice: { name: "oral-annals", effects: { soil: 0.004, forest: 0.004, food: 0, water: 0, knowledge: 0.012, stability: 0.018 } },
        },
        affinity: { traits: ["resilience", "cooperation"], directives: ["culture", "balanced"] },
      },
      {
        id: "b",
        label: "Adopt Regional Trade Script",
        summary: "+14 Knowledge, +10 Gold, +Curiosity",
        effects: {
          knowledge: 14,
          gold: 10,
          traits: { curiosity: 0.08, mobility: 0.06 },
        },
        affinity: { traits: ["curiosity", "mobility"], directives: ["wealth", "frontier"] },
      },
    ],
  },
  {
    id: "solstice-tithe",
    title: "The Solstice Tithe",
    prompt: "As the turning of the year approaches, artisans propose a grand communal festival—while quartermasters recommend banking timber and coin for harsher seasons.",
    options: [
      {
        id: "a",
        label: "Hold the Solstice Feast",
        summary: "+12 Mood, +Cooperation · -6 Food",
        effects: {
          mood: 12,
          food: -6,
          traits: { cooperation: 0.08, resilience: 0.05 },
        },
        affinity: { traits: ["cooperation"], directives: ["culture", "growth"] },
      },
      {
        id: "b",
        label: "Bank Timber and Coin",
        summary: "+10 Wood, +12 Gold, +Stewardship",
        effects: {
          wood: 10,
          gold: 12,
          traits: { stewardship: 0.07 },
        },
        affinity: { traits: ["stewardship"], directives: ["wealth", "food", "balanced"] },
      },
    ],
  },
  {
    id: "orbital-accord",
    title: "The High-Orbit Charter",
    prompt: "Long-range sensors and closed ecologies demand a guiding principle: broadcast open telemetry to distant horizons or dedicate every margin to a self-healing biosphere.",
    options: [
      {
        id: "a",
        label: "Broadcast Open Telemetry",
        summary: "+28 Knowledge, +Curiosity · unlocks Open Telemetry",
        effects: {
          knowledge: 28,
          traits: { curiosity: 0.12, mobility: 0.08 },
          practice: { name: "open-telemetry", effects: { soil: 0, forest: 0, food: 0.006, water: 0.006, knowledge: 0.026, stability: 0.008 } },
        },
        affinity: { traits: ["curiosity", "mobility"], directives: ["frontier", "wealth"] },
      },
      {
        id: "b",
        label: "Seal the Ecological Loop",
        summary: "+12 Mood, +Stewardship, +Resilience · unlocks Closed-Loop Oath",
        effects: {
          mood: 12,
          traits: { stewardship: 0.12, resilience: 0.08 },
          practice: { name: "closed-loop-oath", effects: { soil: 0.018, forest: 0.014, food: 0.014, water: 0.018, knowledge: 0.008, stability: 0.014 } },
        },
        affinity: { traits: ["stewardship", "resilience"], directives: ["culture", "food", "balanced"] },
      },
    ],
  },
];

export function eligibleDilemmas(ctx: DilemmaContext, seenIds: ReadonlySet<string>): HistoricalDilemma[] {
  const matches = HISTORICAL_DILEMMAS.filter((d) => {
    if (seenIds.has(d.id)) return false;
    if (d.id === "granary-charter") return ctx.food < Math.max(12, ctx.population * 2.6) || ctx.year >= 8;
    if (d.id === "sacred-grove") return !ctx.spacecraftMode && (ctx.minerals < 0.7 || ctx.forest < 0.85 || ctx.year >= 14);
    if (d.id === "harbor-strangers") return !ctx.spacecraftMode && ctx.neighbors > 0;
    if (d.id === "night-scholars") return ctx.knowledge >= 14 || ctx.year >= 18;
    if (d.id === "fever-harbor") return ctx.disease > 0.22;
    if (d.id === "old-tongue") return ctx.year >= 20;
    if (d.id === "orbital-accord") return ctx.spacecraftMode || ctx.era === "Adaptive" || ctx.era === "Orbital";
    return true;
  });
  return matches.length > 0 ? matches : HISTORICAL_DILEMMAS.filter((d) => !seenIds.has(d.id));
}

export function pickNextDilemma(ctx: DilemmaContext, seenIds: ReadonlySet<string>, roll: number): HistoricalDilemma | null {
  const pool = eligibleDilemmas(ctx, seenIds);
  if (pool.length === 0) return null;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, roll)) * pool.length);
  return pool[idx] ?? pool[0] ?? null;
}

/** When the observer lets the council decide, score each decree against cultural traits & directive. */
export function chooseCouncilAutoOption(
  dilemma: HistoricalDilemma,
  traits: CultureTraits,
  directive: Directive,
): DilemmaOption {
  const score = (opt: DilemmaOption): number => {
    let total = 0;
    for (const t of opt.affinity.traits) total += traits[t];
    if (opt.affinity.traits.length > 0) total /= opt.affinity.traits.length;
    if (opt.affinity.directives.includes(directive)) total += 0.25;
    return total;
  };
  const [a, b] = dilemma.options;
  return score(a) >= score(b) ? a : b;
}

export function practiceFromDilemmaOption(option: DilemmaOption, elapsedDays: number): GenerativePractice | null {
  if (!option.effects.practice) return null;
  return {
    id: `p-dilemma-${option.effects.practice.name}-${Math.floor(elapsedDays)}`,
    name: option.effects.practice.name,
    effects: { ...option.effects.practice.effects },
    parentId: null,
    discoveredDay: elapsedDays,
  };
}

import type { Capabilities, EvolutionEra } from "./simulation/evolution.ts";

export const EVOLUTION_ERAS: readonly EvolutionEra[] = [
  "Camp",
  "Agrarian",
  "Maritime",
  "Civic",
  "Industrial",
  "Adaptive",
  "Orbital",
] as const;

export const ERA_MONUMENT_TITLES: Record<EvolutionEra, { name: string; subtitle: string }> = {
  Camp: { name: "Hearth Circle", subtitle: "River stones and the first communal fire" },
  Agrarian: { name: "Harvest Monolith", subtitle: "Carved solstice stones and grain finial" },
  Maritime: { name: "Harbor Beacon", subtitle: "Tiered coastal lighthouse guiding sea routes" },
  Civic: { name: "Civic Agora", subtitle: "Colonnaded rotunda of council and law" },
  Industrial: { name: "Foundry Spire", subtitle: "Iron clocktower and furnace arch" },
  Adaptive: { name: "Biosphere Pavilion", subtitle: "Terraced living spire of glass and canopy" },
  Orbital: { name: "Starlight Tether", subtitle: "Crystalline mast crowned by an orbital halo" },
};

export const SPEED_STEPS = [0, 1, 2, 4, 8, 96] as const;
export type SimulationSpeed = (typeof SPEED_STEPS)[number];

export function stepSimulationSpeed(current: number, delta: -1 | 1): SimulationSpeed {
  const idx = SPEED_STEPS.indexOf(current as SimulationSpeed);
  const base = idx >= 0 ? idx : 3;
  const next = Math.max(0, Math.min(SPEED_STEPS.length - 1, base + delta));
  return SPEED_STEPS[next]!;
}

export type EraProgressReading = {
  /** 0..100 fill percentage for the HUD progress bar. */
  percent: number;
  /** Concise tooltip explaining momentum toward or within the current era. */
  detail: string;
};

const ERA_FOR_CAP: Record<keyof Capabilities, EvolutionEra> = {
  agricultural: "Agrarian",
  maritime: "Maritime",
  institutional: "Civic",
  extractive: "Industrial",
  ecological: "Adaptive",
};

const CAP_FOR_ERA: Partial<Record<EvolutionEra, keyof Capabilities>> = {
  Agrarian: "agricultural",
  Maritime: "maritime",
  Civic: "institutional",
  Industrial: "extractive",
  Adaptive: "ecological",
};

/** Compute honest era momentum directly from the engine's five capability scores. */
export function computeEraProgress(era: EvolutionEra, capabilities: Capabilities): EraProgressReading {
  if (era === "Orbital") {
    return { percent: 100, detail: "Orbital era · sealed deep-space habitat" };
  }
  const entries = (Object.entries(capabilities) as [keyof Capabilities, number][]).sort(([, a], [, b]) => b - a);
  const [topCap, topVal] = entries[0]!;
  const [secondCap, secondVal] = entries[1]!;

  if (era === "Camp") {
    const thresholdProgress = Math.min(1, topVal / 0.25);
    const gapProgress = Math.min(1, Math.max(0, (topVal - secondVal) / 0.05));
    const pct = Math.round(Math.min(99, (thresholdProgress * 0.75 + gapProgress * 0.25) * 100));
    const forming = ERA_FOR_CAP[topCap];
    return {
      percent: Math.max(4, pct),
      detail: `${pct}% toward ${forming} era (lead capability: ${topCap} ${Math.round(topVal * 100)}%)`,
    };
  }

  const ownCap = CAP_FOR_ERA[era];
  const ownVal = ownCap ? capabilities[ownCap] : topVal;
  const pct = Math.round(Math.max(15, Math.min(100, ownVal * 100)));
  const challenger = secondCap !== ownCap && secondVal >= 0.22 ? ` · ${ERA_FOR_CAP[secondCap]} rising (${Math.round(secondVal * 100)}%)` : "";
  return {
    percent: pct,
    detail: `${era} maturity ${pct}%${challenger}`,
  };
}

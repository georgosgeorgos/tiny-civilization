import type { EvolutionEra } from "./simulation/evolution.ts";

export type StratumKind = "era" | "catastrophe" | "dilemma";

export type EraStratum = {
  id: string;
  /** 1 = oldest/deepest buried layer; higher numbers = more recent strata. */
  depth: number;
  year: number;
  era: EvolutionEra;
  kind: StratumKind;
  title: string;
  relic: string;
  legend: string;
  dynasty?: string;
};

export type StratumInput = {
  year: number;
  era: EvolutionEra;
  kind: StratumKind;
  label: string;
  relic?: string;
  dynasty?: string;
  ancestorName?: string;
};

/**
 * Distill a concrete historical event into a revered cultural legend referencing
 * actual past Notable Dynasties, ancestors, or decrees.
 */
export function composeAncestorLegend(
  kind: StratumKind,
  label: string,
  era: EvolutionEra,
  dynasty?: string,
  ancestorName?: string,
): string {
  const lineage = dynasty && ancestorName
    ? `${ancestorName} of ${dynasty}`
    : dynasty ?? ancestorName ?? "the early hearth-keepers";
  if (kind === "era") {
    return `Chroniclers recall how ${lineage} raised the ${label} landmark, marking the dawn of the ${era} age.`;
  }
  if (kind === "catastrophe") {
    return `Ash-layer songs tell that ${lineage} guided the people through the ${label} during the ${era} age.`;
  }
  return `Carved beneath the ${era} horizon, the decree of “${label}” is remembered as the covenant of ${lineage}.`;
}

function defaultRelicFor(kind: StratumKind, label: string): string {
  if (kind === "era") return `${label} foundation stone`;
  if (kind === "catastrophe") return `charred ${label.toLowerCase()} ash seal`;
  return `inscribed ${label.toLowerCase()} tablet`;
}

/**
 * Persistent geological & cultural memory of the settlement:
 * records buried Era Strata, Ancestor Relics, and cultural legends.
 */
export class StratigraphicArchive {
  private layers: EraStratum[] = [];
  private readonly maxLayers: number;

  constructor(maxLayers = 18) {
    this.maxLayers = Math.max(4, maxLayers);
  }

  record(input: StratumInput): EraStratum | null {
    const cleanLabel = input.label.trim();
    if (!cleanLabel) return null;
    const key = `${input.kind}:${input.era}:${cleanLabel.toLowerCase()}`;
    if (this.layers.some((l) => l.id === key)) return null;

    const depth = this.layers.length > 0 ? this.layers[this.layers.length - 1]!.depth + 1 : 1;
    const stratum: EraStratum = {
      id: key,
      depth,
      year: Math.max(1, Math.floor(input.year)),
      era: input.era,
      kind: input.kind,
      title: cleanLabel,
      relic: input.relic?.trim() || defaultRelicFor(input.kind, cleanLabel),
      legend: composeAncestorLegend(input.kind, cleanLabel, input.era, input.dynasty, input.ancestorName),
      ...(input.dynasty ? { dynasty: input.dynasty } : {}),
    };
    this.layers.push(stratum);
    if (this.layers.length > this.maxLayers) {
      this.layers.splice(0, this.layers.length - this.maxLayers);
    }
    return stratum;
  }

  /** Return strata ordered shallowest (most recent) to deepest (oldest buried layer). */
  getLayers(): EraStratum[] {
    return [...this.layers].reverse();
  }

  exportState(): EraStratum[] {
    return this.layers.map((l) => ({ ...l }));
  }

  loadState(saved?: readonly EraStratum[]): void {
    if (!Array.isArray(saved)) {
      this.layers = [];
      return;
    }
    const validKinds = new Set<StratumKind>(["era", "catastrophe", "dilemma"]);
    const seen = new Set<string>();
    const clean: EraStratum[] = [];
    for (const item of saved) {
      if (!item || typeof item !== "object") continue;
      if (
        typeof item.id !== "string" || !item.id.trim() || seen.has(item.id) ||
        !validKinds.has(item.kind) ||
        typeof item.title !== "string" || !item.title.trim() ||
        typeof item.era !== "string" || !item.era.trim() ||
        typeof item.relic !== "string" ||
        typeof item.legend !== "string" ||
        typeof item.depth !== "number" || !Number.isFinite(item.depth) ||
        typeof item.year !== "number" || !Number.isFinite(item.year)
      ) continue;
      seen.add(item.id);
      clean.push({
        id: item.id,
        depth: Math.max(1, Math.floor(item.depth)),
        year: Math.max(1, Math.floor(item.year)),
        era: item.era,
        kind: item.kind,
        title: item.title,
        relic: item.relic,
        legend: item.legend,
        ...(typeof item.dynasty === "string" && item.dynasty.trim() ? { dynasty: item.dynasty } : {}),
      });
    }
    clean.sort((a, b) => a.depth - b.depth);
    this.layers = clean.slice(-this.maxLayers);
  }
}

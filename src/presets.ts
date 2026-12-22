import { configFromSearch, type SimulationConfig } from "./config.ts";

export type WorldPreset = {
  id: string;
  name: string;
  tagline: string;
  config: SimulationConfig;
};

export const WORLD_PRESETS: readonly WorldPreset[] = [
  {
    id: "temperate-archipelago",
    name: "Temperate Archipelago",
    tagline: "Fertile sea-linked farming isles with steady trade winds.",
    config: {
      origin: "farmers",
      archetype: "archipelago",
      goal: "explore",
      resources: "standard",
      temperament: "balanced",
      technology: "primitive",
      visualStyle: "natural",
      auto: true,
      speed: 4,
      seed: 104729,
    },
  },
  {
    id: "volcanic-frontier",
    name: "Volcanic Frontier",
    tagline: "Mineral-rich wild margins under volatile skies.",
    config: {
      origin: "camp",
      archetype: "frontier",
      goal: "prosper",
      resources: "abundant",
      temperament: "wild",
      technology: "developing",
      visualStyle: "radiant",
      auto: true,
      speed: 4,
      seed: 77419,
    },
  },
  {
    id: "frozen-fjord",
    name: "Frozen Fjord",
    tagline: "Shattered northern straits where endurance is everything.",
    config: {
      origin: "camp",
      archetype: "shattered",
      goal: "survive",
      resources: "lean",
      temperament: "wild",
      technology: "primitive",
      visualStyle: "austere",
      auto: true,
      speed: 4,
      seed: 314159,
    },
  },
  {
    id: "lush-atoll",
    name: "Lush Atoll",
    tagline: "An established maritime city ringed by calm lagoons.",
    config: {
      origin: "city",
      archetype: "archipelago",
      goal: "prosper",
      resources: "abundant",
      temperament: "calm",
      technology: "developing",
      visualStyle: "natural",
      auto: true,
      speed: 4,
      seed: 88237,
    },
  },
];

export function presetById(id: string): WorldPreset | undefined {
  return WORLD_PRESETS.find((p) => p.id === id);
}

/** Support both `?seed=...` query strings and `#seed=...` URL hashes for effortless sharing. */
export function configFromLocation(search: string, hash: string): SimulationConfig {
  const hashClean = hash.startsWith("#") ? hash.slice(1) : hash;
  const source = search && search !== "?" ? search : hashClean.includes("=") ? `?${hashClean}` : "";
  return configFromSearch(source);
}

export function shareableUrlFromConfig(config: SimulationConfig, baseHref: string): string {
  const url = new URL(baseHref);
  url.search = "";
  const params = new URLSearchParams({
    seed: String(config.seed),
    origin: config.origin,
    archetype: config.archetype,
    goal: config.goal,
    resources: config.resources,
    temperament: config.temperament,
    technology: config.technology,
    style: config.visualStyle,
    speed: String(config.speed),
  });
  url.hash = params.toString();
  return url.toString();
}

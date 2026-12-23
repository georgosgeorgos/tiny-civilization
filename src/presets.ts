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

/** Support both `?seed=...` query strings and `#seed=...` URL hashes (query params take precedence per key). */
export function configFromLocation(search: string, hash: string): SimulationConfig {
  const hashClean = hash.startsWith("#") ? hash.slice(1) : hash;
  const merged = new URLSearchParams(hashClean.includes("=") ? hashClean : "");
  const queryClean = search.startsWith("?") ? search.slice(1) : search;
  for (const [key, value] of new URLSearchParams(queryClean)) {
    merged.set(key, value);
  }
  const mergedStr = merged.toString();
  return configFromSearch(mergedStr ? `?${mergedStr}` : "");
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

/** Build a clean bookmarkable `?seed=...` query URL that deterministically replays this world. */
export function seedQueryUrlFromConfig(config: SimulationConfig, baseHref: string): string {
  const url = new URL(baseHref);
  url.hash = "";
  url.search = new URLSearchParams({
    seed: String(config.seed),
    origin: config.origin,
    archetype: config.archetype,
    goal: config.goal,
    resources: config.resources,
    temperament: config.temperament,
    technology: config.technology,
    style: config.visualStyle,
    speed: String(config.speed),
  }).toString();
  return url.toString();
}

/** Extract a positive integer seed from `?seed=...` query string (or `#seed=...` hash fallback). */
export function parseSeedParam(search: string, hash = ""): number | null {
  const tryParse = (raw: string): number | null => {
    const clean = raw.startsWith("?") || raw.startsWith("#") ? raw.slice(1) : raw;
    const value = new URLSearchParams(clean).get("seed");
    if (!value || !/^\d+$/.test(value.trim())) return null;
    const parsed = Number.parseInt(value.trim(), 10);
    return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 0xffffffff ? parsed : null;
  };
  return tryParse(search) ?? tryParse(hash);
}

/** Deterministic UTC daily world seed formatted as a YYYYMMDD positive integer. */
export function dailyWorldSeed(date: Date = new Date()): number {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return year * 10000 + month * 100 + day;
}

/** Deterministic shared world configuration for a given UTC calendar day. */
export function dailyWorldConfig(date: Date = new Date()): SimulationConfig {
  const seed = dailyWorldSeed(date);
  const preset = WORLD_PRESETS[seed % WORLD_PRESETS.length] ?? WORLD_PRESETS[0]!;
  return { ...preset.config, seed };
}

/** Compact one-line shareable chronicle caption for the current world (highlights Daily World when seed matches today's UTC seed). */
export function formatDailyShareCaption(
  year: number,
  era: string,
  population: number,
  seed: number,
  date: Date = new Date(),
): string {
  const todaySeed = dailyWorldSeed(date);
  const isoDay = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  const label = seed === todaySeed ? `Daily World ${isoDay}` : `World #${seed}`;
  return `Tiny Civilization · ${label} · Y${year} ${era} · ${population} residents`;
}

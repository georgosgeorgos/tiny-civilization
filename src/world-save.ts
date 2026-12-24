import type { SimulationConfig } from "./config.ts";
import type { Directive } from "./directive.ts";
import type { PersonRole } from "./models";
import type { BehavioralStrategy } from "./simulation/households.ts";
import type { ChronicleEvent, ExperimentCheckpoint } from "./simulation/manifest.ts";
import type { SimulationSnapshot } from "./simulation/types.ts";
import type { Biome, Landmark } from "./world";
import type { StoredTile } from "./world-state";
import type { Society } from "./game-types";
import type { NotableCitizen } from "./notables";
import type { CelestialEventState } from "./celestial";
import type { EraStratum } from "./strata.ts";
import type { DecisionCaseRecord } from "./decision-export.ts";

export const WORLD_SAVE_SCHEMA = "tiny-civilization.save/v1" as const;
export const QUICK_SAVE_STORAGE_KEY = "tiny-civilization.quicksave.v1";
export const PENDING_LOAD_STORAGE_KEY = "tiny-civilization.pending-load.v1";

export type SavedPerson = {
  id: string;
  name: string;
  q: number;
  r: number;
  homeQ: number;
  homeR: number;
  workQ: number;
  workR: number;
  role: PersonRole;
  tribe: boolean;
  islandId: string;
  seed: number;
  age: number;
  strategy: BehavioralStrategy;
  knowledgeCarrier: string[];
};

export type WorldSaveFile = {
  schema: typeof WORLD_SAVE_SCHEMA;
  savedAt: string;
  config: SimulationConfig;
  simDays: number;
  weatherDays: number;
  stores: { food: number; wood: number; gold: number };
  mood: number;
  technology: number;
  hullIntegrity: number;
  directive: Directive;
  directiveQueue: Directive[];
  directiveHistory: string[];
  engineCheckpoint: SimulationSnapshot;
  worldState: {
    tiles: Array<[string, StoredTile]>;
    biomeOverrides: Array<[string, Biome]>;
    landmarkOverrides: Array<[string, Landmark]>;
    regionInnovations: Array<[string, string[]]>;
  };
  people: SavedPerson[];
  societies: Society[];
  chronicle: {
    events: ChronicleEvent[];
    checkpoints: ExperimentCheckpoint[];
  };
  notables?: {
    living: NotableCitizen[];
    ancestors: NotableCitizen[];
  };
  celestial?: {
    active: CelestialEventState | null;
    lastEventDay: number;
  };
  dilemmas?: {
    seenIds: string[];
    nextYear: number;
    monumentRelics?: string[];
  };
  strata?: EraStratum[];
  decisionCases?: DecisionCaseRecord[];
  camera: {
    target: [number, number, number];
    position: [number, number, number];
  };
};

export function serializeWorldSave(save: WorldSaveFile): string {
  return JSON.stringify(save);
}

export function parseWorldSave(raw: string): WorldSaveFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Save file is not valid JSON.");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Save file has an invalid structure.");
  }
  const record = parsed as Record<string, unknown>;
  if (record.schema !== WORLD_SAVE_SCHEMA) {
    throw new Error("Unsupported save file version.");
  }
  if (!record.engineCheckpoint || typeof record.engineCheckpoint !== "object" || !(record.engineCheckpoint as SimulationSnapshot).continuation) {
    throw new Error("Save file is missing a portable simulation checkpoint.");
  }
  const isFiniteNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  const cfg = record.config as { seed?: unknown; origin?: unknown; archetype?: unknown } | undefined;
  if (!cfg || !isFiniteNum(cfg.seed) || typeof cfg.origin !== "string" || typeof cfg.archetype !== "string") {
    throw new Error("Save file has invalid world configuration.");
  }
  const stores = record.stores as { food?: unknown; wood?: unknown; gold?: unknown } | undefined;
  if (!stores || !isFiniteNum(stores.food) || !isFiniteNum(stores.wood) || !isFiniteNum(stores.gold)) {
    throw new Error("Save file has invalid resource stores.");
  }
  if (
    !isFiniteNum(record.simDays) || !isFiniteNum(record.weatherDays) ||
    !isFiniteNum(record.mood) || !isFiniteNum(record.technology) || !isFiniteNum(record.hullIntegrity)
  ) {
    throw new Error("Save file has non-finite simulation state values.");
  }
  if (typeof record.directive !== "string" || !Array.isArray(record.directiveQueue) || !Array.isArray(record.directiveHistory)) {
    throw new Error("Save file has malformed council directives.");
  }
  const ws = record.worldState as { tiles?: unknown; biomeOverrides?: unknown; landmarkOverrides?: unknown; regionInnovations?: unknown } | undefined;
  if (!ws || !Array.isArray(ws.tiles) || !Array.isArray(ws.biomeOverrides) || !Array.isArray(ws.landmarkOverrides) || !Array.isArray(ws.regionInnovations)) {
    throw new Error("Save file has malformed world state.");
  }
  const chron = record.chronicle as { events?: unknown; checkpoints?: unknown } | undefined;
  if (!chron || !Array.isArray(chron.events) || !Array.isArray(chron.checkpoints)) {
    throw new Error("Save file has malformed chronicle data.");
  }
  if (!Array.isArray(record.people) || !Array.isArray(record.societies)) {
    throw new Error("Save file is missing world, population, or society records.");
  }
  const cam = record.camera as { target?: unknown; position?: unknown } | undefined;
  const isVec3 = (v: unknown): v is [number, number, number] =>
    Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number" && Number.isFinite(n));
  if (!cam || !isVec3(cam.target) || !isVec3(cam.position)) {
    throw new Error("Save file has invalid camera coordinates.");
  }
  if (record.notables !== undefined) {
    const n = record.notables as { living?: unknown; ancestors?: unknown };
    if (!n || !Array.isArray(n.living) || !Array.isArray(n.ancestors)) {
      throw new Error("Save file has malformed notables data.");
    }
  }
  if (record.dilemmas !== undefined) {
    const d = record.dilemmas as { seenIds?: unknown; nextYear?: unknown; monumentRelics?: unknown };
    if (!d || !Array.isArray(d.seenIds) || !isFiniteNum(d.nextYear)) {
      throw new Error("Save file has malformed dilemma data.");
    }
    if (d.monumentRelics !== undefined && (!Array.isArray(d.monumentRelics) || !d.monumentRelics.every((r) => typeof r === "string"))) {
      throw new Error("Save file has malformed monument relics.");
    }
  }
  if (record.strata !== undefined) {
    if (!Array.isArray(record.strata)) {
      throw new Error("Save file has malformed stratigraphic data.");
    }
  }
  if (record.decisionCases !== undefined) {
    if (!Array.isArray(record.decisionCases)) {
      throw new Error("Save file has malformed decision case data.");
    }
  }
  return record as unknown as WorldSaveFile;
}

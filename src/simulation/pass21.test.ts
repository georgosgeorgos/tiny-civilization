import assert from "node:assert/strict";
import test from "node:test";
import { dailyWorldConfig, dailyWorldSeed, formatDailyShareCaption } from "../presets.ts";
import { directiveForPolicy, forkWorldSaveWithDirective } from "../timeline-lab.ts";
import { parseWorldSave, serializeWorldSave, WORLD_SAVE_SCHEMA, type WorldSaveFile } from "../world-save.ts";
import { SimulationEngine } from "./engine.ts";

test("dailyWorldSeed and dailyWorldConfig produce deterministic UTC YYYYMMDD seeds and captions", () => {
  const d1 = new Date("2026-12-23T01:15:00Z");
  const d2 = new Date("2026-12-23T23:59:59Z");
  const nextDay = new Date("2026-12-24T00:00:01Z");

  assert.equal(dailyWorldSeed(d1), 20261223);
  assert.equal(dailyWorldSeed(d2), 20261223);
  assert.equal(dailyWorldSeed(nextDay), 20261224);

  const cfg1 = dailyWorldConfig(d1);
  const cfg2 = dailyWorldConfig(d2);
  assert.deepEqual(cfg1, cfg2);
  assert.equal(cfg1.seed, 20261223);

  const dailyCaption = formatDailyShareCaption(18, "Agrarian", 21, 20261223, d1);
  assert.ok(dailyCaption.includes("Daily World 2026-12-23"));
  assert.ok(dailyCaption.includes("Y18 Agrarian"));
  assert.ok(dailyCaption.includes("21 residents"));

  const customCaption = formatDailyShareCaption(18, "Agrarian", 21, 104729, d1);
  assert.ok(customCaption.includes("World #104729"));
});

test("forkWorldSaveWithDirective clones real settlement state into a valid playable branch without mutating source", () => {
  const engine = new SimulationEngine(20261223, { food: 45, wood: 28, gold: 62 }, 48);
  const originalSave: WorldSaveFile = {
    schema: WORLD_SAVE_SCHEMA,
    savedAt: "2026-12-23T12:00:00.000Z",
    config: dailyWorldConfig(new Date("2026-12-23T12:00:00Z")),
    simDays: 144,
    weatherDays: 144,
    stores: { food: 45, wood: 28, gold: 62 },
    mood: 76,
    technology: 48,
    hullIntegrity: 100,
    directive: "balanced",
    directiveQueue: ["food"],
    directiveHistory: ["Y1 · Founded"],
    engineCheckpoint: engine.checkpoint,
    worldState: {
      tiles: [],
      biomeOverrides: [],
      landmarkOverrides: [],
      regionInnovations: [],
    },
    people: [
      {
        id: "p-1",
        name: "Tala",
        q: 0,
        r: 0,
        homeQ: 0,
        homeR: 0,
        workQ: 1,
        workR: 0,
        role: "farmer",
        tribe: false,
        islandId: "player",
        seed: 0.42,
        age: 29,
        strategy: { mobility: 0.5, reserve: 0.5, tradeOpenness: 0.5, cooperation: 0.6, curiosity: 0.5, culturalMobility: 0.4, stewardship: 0.5, resilience: 0.5 },
        knowledgeCarrier: ["crop-rotation"],
      },
    ],
    societies: [],
    chronicle: { events: [], checkpoints: [] },
    camera: { target: [0, 0, 0], position: [20, 24, 20] },
  };

  const origStewardship = originalSave.engineCheckpoint.culture.traits.stewardship;
  const forked = forkWorldSaveWithDirective(originalSave, "stewardship");

  // Source save must remain untouched
  assert.equal(originalSave.directive, "balanced");
  assert.equal(originalSave.chronicle.events.length, 0);
  assert.equal(originalSave.engineCheckpoint.culture.traits.stewardship, origStewardship);

  // Forked save preserves real settlement state while switching timeline direction
  assert.equal(forked.directive, directiveForPolicy("stewardship"));
  assert.equal(forked.config.seed, originalSave.config.seed);
  assert.equal(forked.people.length, 1);
  assert.equal(forked.people[0]!.name, "Tala");
  assert.deepEqual(forked.stores, originalSave.stores);
  assert.ok(forked.engineCheckpoint.culture.traits.stewardship > origStewardship);
  assert.equal(forked.chronicle.events.length, 1);
  assert.ok(forked.chronicle.events[0]!.message.includes("Timeline forked"));

  // Round-trips cleanly through WorldSaveFile serializer/parser
  const parsed = parseWorldSave(serializeWorldSave(forked));
  assert.equal(parsed.directive, "culture");
  assert.equal(parsed.config.seed, 20261223);
  assert.equal(parsed.people[0]!.id, "p-1");
});

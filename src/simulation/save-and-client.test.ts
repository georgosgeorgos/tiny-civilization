import assert from "node:assert/strict";
import test from "node:test";
import { SimulationEngine } from "./engine.ts";
import { SimulationClient } from "./client.ts";
import { EventChronicle } from "./chronicle.ts";
import { parseWorldSave, serializeWorldSave, WORLD_SAVE_SCHEMA, type WorldSaveFile } from "../world-save.ts";
import { DEFAULT_CONFIG } from "../config.ts";
import { emptyCounts } from "../ai.ts";

test("SimulationClient.loadCheckpoint restores portable checkpoint and continues deterministically", () => {
  const engine = new SimulationEngine(42, { food: 30, wood: 20, gold: 50 }, 10);
  const inputs = {
    deltaDays: 6,
    population: 8,
    housing: 12,
    annualProduction: { food: 22, wood: 8, gold: 6 },
    buildings: { ...emptyCounts(), hut: 4, farm: 2, lumber: 1 },
    moodPressure: 0.1,
    infrastructure: { roads: 1, ports: 0, tradeRoutes: 0 },
    disruption: "none" as const,
  };
  engine.advance(inputs);
  const checkpoint = engine.checkpoint;

  const client = new SimulationClient(42, { food: 1, wood: 1, gold: 1 }, 0);
  const restored = client.loadCheckpoint(checkpoint);
  assert.equal(restored.elapsedDays, checkpoint.elapsedDays);
  assert.deepEqual(restored.stores, checkpoint.stores);
  assert.equal(restored.knowledge, checkpoint.knowledge);

  engine.advance(inputs);
  const next = client.advance(inputs);
  assert.ok(next);
  assert.equal(next.elapsedDays, engine.snapshot.elapsedDays);
  assert.equal(next.stores.food, engine.snapshot.stores.food);
});

test("EventChronicle.load restores events, checkpoints, and keeps unique ascending IDs", () => {
  const source = new EventChronicle();
  source.record(12, "milestone", "First village formed.", ["player"], { population: 6, food: 20, gold: 15, knowledge: 5, towns: 1 });
  source.record(24, "trade", "Trade route opened.", ["player", "isle-1"], { population: 8, food: 25, gold: 30, knowledge: 12, towns: 2 });
  const engine = new SimulationEngine(7, { food: 25, wood: 12, gold: 30 }, 12);
  source.checkpoint(2, engine.checkpoint);

  const restored = new EventChronicle();
  restored.load(source.getEvents(), source.getCheckpoints());
  assert.equal(restored.getEvents().length, 2);
  assert.equal(restored.getCheckpoints().length, 1);

  restored.record(36, "culture", "A new custom emerged.", ["player"], { population: 10, food: 28, gold: 35, knowledge: 18, towns: 2 });
  const events = restored.getEvents();
  assert.equal(events.length, 3);
  assert.ok(events[2]!.id > events[1]!.id);
});

test("WorldSaveFile serializes, parses, and rejects invalid payloads", () => {
  const engine = new SimulationEngine(99, { food: 24, wood: 14, gold: 60 }, 8);
  const save: WorldSaveFile = {
    schema: WORLD_SAVE_SCHEMA,
    savedAt: "2026-12-22T00:00:00.000Z",
    config: DEFAULT_CONFIG,
    simDays: 24,
    weatherDays: 12,
    stores: { food: 24, wood: 14, gold: 60 },
    mood: 62,
    technology: 8,
    hullIntegrity: 100,
    directive: "food",
    directiveQueue: ["wealth"],
    directiveHistory: ["secure food"],
    engineCheckpoint: engine.checkpoint,
    worldState: { tiles: [], biomeOverrides: [], landmarkOverrides: [], regionInnovations: [] },
    people: [],
    societies: [],
    chronicle: { events: [], checkpoints: [] },
    camera: { target: [0, 1, 0], position: [50, 80, 90] },
  };
  const roundtrip = parseWorldSave(serializeWorldSave(save));
  assert.equal(roundtrip.simDays, 24);
  assert.equal(roundtrip.directive, "food");
  assert.deepEqual(roundtrip.directiveQueue, ["wealth"]);

  assert.throws(() => parseWorldSave("{bad json"), /valid JSON/);
  assert.throws(() => parseWorldSave(JSON.stringify({ schema: "wrong" })), /Unsupported save/);
  assert.throws(() => parseWorldSave(JSON.stringify({ ...save, engineCheckpoint: { ...engine.snapshot } })), /portable simulation checkpoint/);
});

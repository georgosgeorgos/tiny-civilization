import assert from "node:assert/strict";
import test from "node:test";
import { composeAncestorLegend, StratigraphicArchive } from "../strata.ts";
import { buildSagaMarkdown } from "../saga-export.ts";
import { parseWorldSave, serializeWorldSave, WORLD_SAVE_SCHEMA, type WorldSaveFile } from "../world-save.ts";
import { dailyWorldConfig } from "../presets.ts";
import { SimulationEngine } from "./engine.ts";

test("StratigraphicArchive records deduplicated era/dilemma/catastrophe layers and composes ancestor legends", () => {
  const archive = new StratigraphicArchive(6);
  const l1 = archive.record({
    year: 1,
    era: "Camp",
    kind: "era",
    label: "Hearth Circle",
    dynasty: "House Orin",
    ancestorName: "Orin",
  });
  const dup = archive.record({
    year: 3,
    era: "Camp",
    kind: "era",
    label: "Hearth Circle",
  });
  const l2 = archive.record({
    year: 14,
    era: "Agrarian",
    kind: "dilemma",
    label: "Bind the Common Granary",
    relic: "common granary relic",
    dynasty: "House Lyra",
    ancestorName: "Lyra",
  });
  const l3 = archive.record({
    year: 22,
    era: "Agrarian",
    kind: "catastrophe",
    label: "Locust Swarm",
    dynasty: "House Lyra",
  });

  assert.ok(l1 && l2 && l3);
  assert.equal(dup, null, "duplicate stratum keys should be ignored");
  assert.equal(l1.depth, 1);
  assert.equal(l2.depth, 2);
  assert.equal(l3.depth, 3);
  assert.ok(l1.legend.includes("Orin of House Orin"));
  assert.ok(l2.legend.includes("Bind the Common Granary"));
  assert.ok(l3.legend.includes("Locust Swarm"));

  // Shallowest (most recent) first
  const layers = archive.getLayers();
  assert.deepEqual(layers.map((l) => l.depth), [3, 2, 1]);

  // Export/load roundtrip
  const restored = new StratigraphicArchive(6);
  restored.loadState(archive.exportState());
  assert.deepEqual(restored.getLayers(), layers);

  const fallbackLegend = composeAncestorLegend("era", "Stone Terrace", "Agrarian");
  assert.ok(fallbackLegend.includes("early hearth-keepers"));
});

test("WorldSaveFile and buildSagaMarkdown preserve and render Stratigraphic Heritage", () => {
  const engine = new SimulationEngine(42, { food: 40, wood: 20, gold: 30 }, 25);
  const archive = new StratigraphicArchive();
  archive.record({
    year: 12,
    era: "Agrarian",
    kind: "era",
    label: "Stone Terrace",
    dynasty: "House Sera",
    ancestorName: "Sera",
  });

  const save: WorldSaveFile = {
    schema: WORLD_SAVE_SCHEMA,
    savedAt: "2026-12-23T12:00:00.000Z",
    config: dailyWorldConfig(new Date("2026-12-23T12:00:00Z")),
    simDays: 144,
    weatherDays: 144,
    stores: { food: 40, wood: 20, gold: 30 },
    mood: 75,
    technology: 25,
    hullIntegrity: 100,
    directive: "balanced",
    directiveQueue: [],
    directiveHistory: [],
    engineCheckpoint: engine.checkpoint,
    worldState: { tiles: [], biomeOverrides: [], landmarkOverrides: [], regionInnovations: [] },
    people: [],
    societies: [],
    chronicle: { events: [], checkpoints: [] },
    strata: archive.exportState(),
    camera: { target: [0, 0, 0], position: [15, 20, 15] },
  };

  const roundtripped = parseWorldSave(serializeWorldSave(save));
  assert.equal(roundtripped.strata?.length, 1);
  assert.equal(roundtripped.strata?.[0]?.title, "Stone Terrace");

  const md = buildSagaMarkdown(
    {
      year: 12,
      season: "Spring",
      origin: "camp",
      snapshot: engine.snapshot,
      demographics: { children: 2, adults: 6, elders: 1 },
      housing: 12,
      neighbors: [],
      checkpoints: [],
      events: [],
      spacecraftMode: false,
      notables: [],
      ancestors: [],
      moonPhase: "Full Moon",
      celestialEvent: null,
      strata: archive.getLayers(),
    },
    { seed: 42, originTitle: "First Camp" },
  );
  assert.ok(md.includes("## Stratigraphic Heritage & Ancestor Legends"));
  assert.ok(md.includes("Stone Terrace"));
  assert.ok(md.includes("Sera of House Sera"));
});

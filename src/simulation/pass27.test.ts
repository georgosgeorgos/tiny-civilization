import assert from "node:assert/strict";
import test from "node:test";
import { createDecisionCaseRecord, sanitizeDecisionCaseRecords } from "../decision-export.ts";
import { HISTORICAL_DILEMMAS } from "../dilemmas.ts";
import { computeCouncilBlocs } from "../council-blocs.ts";
import { parseWorldSave, serializeWorldSave, WORLD_SAVE_SCHEMA, type WorldSaveFile } from "../world-save.ts";
import { forkWorldSaveWithDirective } from "../timeline-lab.ts";
import { dailyWorldConfig } from "../presets.ts";
import { SimulationEngine } from "./engine.ts";

function makeValidCase() {
  const dilemma = HISTORICAL_DILEMMAS[0]!;
  const blocs = computeCouncilBlocs([], {
    forms: ["commons"],
    legitimacy: 0.72,
    commonReserve: 8,
    inequality: 0.25,
  });
  return createDecisionCaseRecord({
    year: 14,
    era: "Agrarian",
    dilemma,
    option: dilemma.options[0],
    autoResolved: false,
    backedByBloc: "commons",
    alignedWithMajority: true,
    moodDelta: 4,
    outcomeSummary: "Decree enacted on The Granary Charter.",
    population: 18,
    legitimacy: 0.72,
    soil: 0.68,
    forest: 0.62,
    drought: 0.2,
    disease: 0.12,
    blocs,
  });
}

test("sanitizeDecisionCaseRecords filters malformed entries, deduplicates IDs, and clamps bounds", () => {
  const valid = makeValidCase();
  const dirty = [
    null,
    42,
    { caseId: "", dilemmaId: "x" },
    { ...valid, caseId: "dc-bad-bloc", backedByBloc: "invalid" },
    { ...valid, caseId: "dc-nan", moodDelta: Number.NaN },
    valid,
    { ...valid }, // duplicate caseId
    { ...valid, caseId: "dc-clamped", moodDelta: 99, evidence: { ...valid.evidence, soil: 2.5, drought: -1 } },
  ];

  const clean = sanitizeDecisionCaseRecords(dirty);
  assert.equal(clean.length, 2);
  assert.equal(clean[0]!.caseId, valid.caseId);
  assert.equal(clean[1]!.caseId, "dc-clamped");
  assert.equal(clean[1]!.moodDelta, 20);
  assert.equal(clean[1]!.evidence.soil, 1);
  assert.equal(clean[1]!.evidence.drought, 0);
});

test("WorldSaveFile and Play Fork preserve decisionCases across roundtrip and reject non-array payloads", () => {
  const engine = new SimulationEngine(104729, { food: 40, wood: 24, gold: 50 }, 30);
  const dc = makeValidCase();
  const save: WorldSaveFile = {
    schema: WORLD_SAVE_SCHEMA,
    savedAt: "2026-12-23T19:00:00.000Z",
    config: dailyWorldConfig(new Date("2026-12-23T19:00:00Z")),
    simDays: 168,
    weatherDays: 168,
    stores: { food: 40, wood: 24, gold: 50 },
    mood: 76,
    technology: 30,
    hullIntegrity: 100,
    directive: "balanced",
    directiveQueue: [],
    directiveHistory: [],
    engineCheckpoint: engine.checkpoint,
    worldState: { tiles: [], biomeOverrides: [], landmarkOverrides: [], regionInnovations: [] },
    people: [],
    societies: [],
    chronicle: { events: [], checkpoints: [] },
    decisionCases: [dc],
    camera: { target: [0, 0, 0], position: [18, 22, 18] },
  };

  const forked = forkWorldSaveWithDirective(save, "trade");
  assert.equal(forked.decisionCases?.length, 1);
  assert.equal(forked.decisionCases?.[0]?.caseId, dc.caseId);

  const parsed = parseWorldSave(serializeWorldSave(forked));
  assert.equal(parsed.decisionCases?.length, 1);
  assert.equal(parsed.decisionCases?.[0]?.dilemmaId, dc.dilemmaId);

  const malformed = { ...save, decisionCases: "not-an-array" };
  assert.throws(() => parseWorldSave(JSON.stringify(malformed)), /malformed decision case data/);
});

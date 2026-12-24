import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDecisionCaseBundle,
  createDecisionCaseRecord,
  DECISION_CASE_SCHEMA,
  parseDecisionCases,
  serializeDecisionCases,
} from "../decision-export.ts";
import { HISTORICAL_DILEMMAS } from "../dilemmas.ts";
import { computeCouncilBlocs } from "../council-blocs.ts";

test("DecisionCaseBundle captures dilemma evidence, roundtrips JSON cleanly, and rejects invalid schemas", () => {
  const dilemma = HISTORICAL_DILEMMAS[0]!;
  const option = dilemma.options[0];
  const blocs = computeCouncilBlocs([], {
    forms: ["commons", "council"],
    legitimacy: 0.78,
    commonReserve: 12,
    inequality: 0.22,
  });

  const rec = createDecisionCaseRecord({
    year: 19,
    era: "Agrarian",
    dilemma,
    option,
    autoResolved: false,
    backedByBloc: "commons",
    alignedWithMajority: true,
    moodDelta: 4,
    outcomeSummary: "Decree enacted on The Granary Charter.",
    population: 22,
    legitimacy: 0.78,
    soil: 0.71,
    forest: 0.64,
    drought: 0.28,
    disease: 0.14,
    blocs,
  });

  assert.equal(rec.caseId, "dc-y19-granary-charter-a");
  assert.equal(rec.backedByBloc, "commons");
  assert.equal(rec.evidence.majorityBloc, "commons");
  assert.equal(rec.evidence.blocs.reduce((sum, b) => sum + b.share, 0), 100);

  const bundle = buildDecisionCaseBundle(104729, "farmers", [rec], "2026-12-23T18:45:00.000Z");
  assert.equal(bundle.schema, DECISION_CASE_SCHEMA);

  const raw = serializeDecisionCases(bundle);
  const parsed = parseDecisionCases(raw);
  assert.deepEqual(parsed, bundle);

  assert.throws(() => parseDecisionCases("not-json"), /not valid JSON/);
  assert.throws(() => parseDecisionCases(JSON.stringify({ schema: "wrong/v0", seed: 1, origin: "camp", cases: [] })), /Unsupported decision case schema/);
});

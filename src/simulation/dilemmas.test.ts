import assert from "node:assert/strict";
import test from "node:test";
import {
  chooseCouncilAutoOption,
  eligibleDilemmas,
  HISTORICAL_DILEMMAS,
  pickNextDilemma,
  practiceFromDilemmaOption,
  type DilemmaContext,
} from "../dilemmas.ts";

const baseCtx: DilemmaContext = {
  year: 15,
  era: "Agrarian",
  population: 10,
  food: 18,
  knowledge: 20,
  disease: 0.1,
  forest: 0.72,
  minerals: 0.65,
  neighbors: 2,
  spacecraftMode: false,
};

test("pickNextDilemma respects context eligibility and skips seen dilemmas", () => {
  const seen = new Set<string>();
  const first = pickNextDilemma(baseCtx, seen, 0);
  assert.ok(first);
  seen.add(first.id);
  const second = pickNextDilemma(baseCtx, seen, 0);
  assert.ok(second);
  assert.notEqual(second.id, first.id);

  // Disease-gated dilemma appears when disease rises.
  const highDisease = eligibleDilemmas({ ...baseCtx, disease: 0.4 }, new Set());
  assert.ok(highDisease.some((d) => d.id === "fever-harbor"));
  const lowDisease = eligibleDilemmas({ ...baseCtx, disease: 0.05 }, new Set());
  assert.ok(!lowDisease.some((d) => d.id === "fever-harbor"));
});

test("chooseCouncilAutoOption aligns with civilization traits and council directive", () => {
  const granary = HISTORICAL_DILEMMAS.find((d) => d.id === "granary-charter")!;
  const stewardshipPick = chooseCouncilAutoOption(
    granary,
    { cooperation: 0.85, curiosity: 0.3, mobility: 0.2, stewardship: 0.9, resilience: 0.5 },
    "food",
  );
  assert.equal(stewardshipPick.id, "a");

  const wealthPick = chooseCouncilAutoOption(
    granary,
    { cooperation: 0.2, curiosity: 0.8, mobility: 0.9, stewardship: 0.2, resilience: 0.4 },
    "wealth",
  );
  assert.equal(wealthPick.id, "b");
});

test("practiceFromDilemmaOption builds a valid GenerativePractice when present", () => {
  const granary = HISTORICAL_DILEMMAS.find((d) => d.id === "granary-charter")!;
  const practice = practiceFromDilemmaOption(granary.options[0], 120);
  assert.ok(practice);
  assert.equal(practice.name, "common-granary");
  assert.equal(practice.discoveredDay, 120);
  assert.equal(practiceFromDilemmaOption(granary.options[1], 120), null);
});

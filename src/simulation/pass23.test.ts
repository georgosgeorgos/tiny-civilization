import assert from "node:assert/strict";
import test from "node:test";
import {
  blocBackingForOption,
  blocForCitizen,
  computeCouncilBlocs,
  dilemmaBlocReaction,
} from "../council-blocs.ts";
import { HISTORICAL_DILEMMAS } from "../dilemmas.ts";
import type { NotableCitizen } from "../notables.ts";
import type { InstitutionState } from "./institutions.ts";

function makeNotable(id: string, house: string, ethos: { cooperation: number; reserve: number; stewardship: number }): NotableCitizen {
  return {
    id,
    name: house.replace(/^House\s+/, ""),
    title: "Elder",
    role: "farmer",
    age: 40,
    notedYear: 5,
    story: "Story",
    techniques: [],
    living: true,
    house,
    generation: 2,
    ethos,
  };
}

test("blocForCitizen aligns dynasties to Commons, Guild, or Stewards by dominant ethos", () => {
  assert.equal(blocForCitizen(makeNotable("1", "House A", { cooperation: 80, reserve: 40, stewardship: 50 })), "commons");
  assert.equal(blocForCitizen(makeNotable("2", "House B", { cooperation: 45, reserve: 82, stewardship: 50 })), "guild");
  assert.equal(blocForCitizen(makeNotable("3", "House C", { cooperation: 40, reserve: 50, stewardship: 88 })), "stewards");
});

test("computeCouncilBlocs returns normalized shares summing to 100 with dynasty alignment and one majority", () => {
  const notables = [
    makeNotable("1", "House Lyra", { cooperation: 45, reserve: 40, stewardship: 85 }),
    makeNotable("2", "House Orin", { cooperation: 42, reserve: 50, stewardship: 78 }),
    makeNotable("3", "House Vex", { cooperation: 35, reserve: 84, stewardship: 40 }),
  ];
  const institutions: InstitutionState = {
    forms: ["sanctuary", "elders"],
    legitimacy: 0.72,
    commonReserve: 10,
    inequality: 0.25,
  };
  const blocs = computeCouncilBlocs(notables, institutions);
  assert.equal(blocs.length, 3);
  assert.equal(blocs.reduce((sum, b) => sum + b.share, 0), 100);
  assert.equal(blocs.filter((b) => b.isMajority).length, 1);
  const stewards = blocs.find((b) => b.id === "stewards")!;
  assert.equal(stewards.isMajority, true);
  assert.deepEqual(stewards.dynasties, ["House Lyra", "House Orin"]);
});

test("dilemma options map to all three Council Blocs and react cleanly when siding with vs overruling majority", () => {
  const granary = HISTORICAL_DILEMMAS[0]!;
  const grove = HISTORICAL_DILEMMAS[1]!;
  assert.equal(blocBackingForOption(granary.options[0]), "commons");
  assert.equal(blocBackingForOption(granary.options[1]), "guild");
  assert.equal(blocBackingForOption(grove.options[0]), "stewards");

  const blocs = computeCouncilBlocs(
    [
      makeNotable("1", "House Lyra", { cooperation: 40, reserve: 40, stewardship: 90 }),
      makeNotable("2", "House Orin", { cooperation: 40, reserve: 40, stewardship: 88 }),
    ],
    { forms: ["sanctuary"], legitimacy: 0.7, commonReserve: 5, inequality: 0.2 },
  );

  const aligned = dilemmaBlocReaction(grove.options[0], blocs);
  assert.equal(aligned.alignedWithMajority, true);
  assert.equal(aligned.moodDelta, 4);

  const overruled = dilemmaBlocReaction(granary.options[1], blocs);
  assert.equal(overruled.alignedWithMajority, false);
  assert.equal(overruled.moodDelta, -4);
});

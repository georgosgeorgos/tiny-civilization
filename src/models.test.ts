import assert from "node:assert/strict";
import test from "node:test";
import { makeBuilding } from "./models.ts";
import { EVOLUTION_ERAS, makeEraMonument } from "./era-monuments.ts";

test("origin architecture styles produce distinct building geometry", () => {
  assert.ok(makeBuilding("hut", "camp").children.length >= 4, "frontier camps should render as clustered temporary shelter rather than a generic house");
  assert.ok(makeBuilding("farm", "agrarian").children.length > makeBuilding("farm", "rustic").children.length, "farming origins should visibly retain extra harvest infrastructure");
});

test("every EvolutionEra produces a valid 3D era monument with geometry", () => {
  for (const era of EVOLUTION_ERAS) {
    const monument = makeEraMonument(era);
    assert.equal(monument.userData.era, era);
    assert.ok(monument.children.length >= 4, `${era} monument should have rich multi-part geometry`);
  }
});

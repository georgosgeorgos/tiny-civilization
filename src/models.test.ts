import assert from "node:assert/strict";
import test from "node:test";
import { makeBuilding } from "./models.ts";

test("origin architecture styles produce distinct building geometry", () => {
  assert.ok(makeBuilding("hut", "camp").children.length >= 4, "frontier camps should render as clustered temporary shelter rather than a generic house");
  assert.ok(makeBuilding("farm", "agrarian").children.length > makeBuilding("farm", "rustic").children.length, "farming origins should visibly retain extra harvest infrastructure");
});

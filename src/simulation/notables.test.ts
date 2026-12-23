import assert from "node:assert/strict";
import test from "node:test";
import { NotableRegistry, titleForCitizen, type NotableCandidate } from "../notables.ts";

const baseStrategy = {
  cooperation: 0.5,
  curiosity: 0.5,
  culturalMobility: 0.5,
  stewardship: 0.5,
  resilience: 0.5,
  caution: 0.5,
  workEffort: 0.6,
};

function makeCitizen(id: string, name: string, age: number, role: string, overrides?: Partial<NotableCandidate>): NotableCandidate {
  return {
    id,
    name,
    age,
    role,
    strategy: { ...baseStrategy },
    knowledgeCarrier: [],
    ...overrides,
  };
}

test("NotableRegistry promotes notable adults, updates stories, and records honored ancestors on passing", () => {
  const registry = new NotableRegistry();
  const alice = makeCitizen("p1", "Alice", 32, "farmer", { knowledgeCarrier: ["crop-rotation"] });
  const bob = makeCitizen("p2", "Bob", 64, "villager");
  const child = makeCitizen("p3", "Pip", 10, "villager");

  const first = registry.sync([alice, bob, child], 12, "Agrarian");
  assert.equal(first.emerged.length, 2, "children under 18 should not be promoted");
  assert.equal(first.passed.length, 0);
  assert.equal(registry.findById("p1")?.title, "Keeper of Lore");
  assert.equal(registry.findById("p2")?.title, "Elder Chronicler");

  // Bob passes away in year 18.
  const second = registry.sync([{ ...alice, age: 38 }], 18, "Agrarian");
  assert.equal(second.passed.length, 1);
  assert.equal(second.passed[0]?.name, "Bob");
  assert.equal(registry.getLiving().length, 1);
  assert.equal(registry.getAncestors().length, 1);
  assert.equal(registry.getAncestors()[0]?.passedYear, 18);

  // A new adult inherits Bob's dynasty as Generation 2.
  const third = registry.sync(
    [{ ...alice, age: 40 }, makeCitizen("p4", "Cora", 24, "merchant")],
    20,
    "Maritime",
  );
  assert.equal(third.emerged.length, 1);
  assert.equal(third.emerged[0]?.house, "House Bob");
  assert.equal(third.emerged[0]?.generation, 2);
});

test("titleForCitizen reflects role, age, and dominant cultural traits", () => {
  assert.equal(titleForCitizen(makeCitizen("1", "A", 30, "merchant")), "Sea Wayfarer");
  assert.equal(titleForCitizen(makeCitizen("2", "B", 30, "smith")), "Master Artificer");
  assert.equal(
    titleForCitizen(makeCitizen("3", "C", 30, "villager", { strategy: { ...baseStrategy, curiosity: 0.85 } })),
    "Star-Watcher",
  );
});

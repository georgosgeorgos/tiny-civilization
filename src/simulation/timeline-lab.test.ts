import assert from "node:assert/strict";
import test from "node:test";
import { SimulationEngine } from "./engine.ts";
import { simulateAlternateHistory } from "../timeline-lab.ts";
import { matchKeybinding, visibleShortcutsByGroup } from "../keybindings.ts";

test("simulateAlternateHistory forks portable checkpoints deterministically without mutating source", () => {
  const engine = new SimulationEngine(42, { food: 30, wood: 20, gold: 50 }, 15);
  const checkpoint = engine.checkpoint;
  const beforeStores = structuredClone(checkpoint.stores);

  const branchA = simulateAlternateHistory(checkpoint, "trade", 20);
  const branchB = simulateAlternateHistory(checkpoint, "trade", 20);
  assert.deepEqual(branchA, branchB, "alternate history simulation must be deterministic");
  assert.deepEqual(checkpoint.stores, beforeStores, "source checkpoint must not be mutated");
  assert.equal(branchA.yearsSimulated, 20);
  assert.ok(branchA.alternate.knowledge > branchA.baseline.knowledge || branchA.alternate.gold >= branchA.baseline.gold);

  const ecoBranch = simulateAlternateHistory(checkpoint, "stewardship", 20);
  const expBranch = simulateAlternateHistory(checkpoint, "expansion", 20);
  assert.ok(ecoBranch.alternate.soil >= expBranch.alternate.soil, "stewardship should preserve soil better than rapid expansion");

  // Choosing "austerity" compares against the distinct balanced baseline (not zero-delta)
  const austerityBranch = simulateAlternateHistory(checkpoint, "austerity", 20);
  assert.notEqual(austerityBranch.alternate.gold, austerityBranch.baseline.gold);

  // Spacecraft origin preserves Orbital era in both branches
  const orbitalBranch = simulateAlternateHistory(checkpoint, "stewardship", 10, "spacecraft");
  assert.equal(orbitalBranch.baseline.era, "Orbital");
  assert.equal(orbitalBranch.alternate.era, "Orbital");
});

test("KEY_BINDINGS matchKeybinding and visibleShortcutsByGroup share one source of truth", () => {
  assert.equal(matchKeybinding(" ", "Space"), "pause");
  assert.equal(matchKeybinding("p"), "postcard");
  assert.equal(matchKeybinding("?"), "shortcuts");
  assert.equal(matchKeybinding("["), "speed-down");
  assert.equal(matchKeybinding("]"), "speed-up");
  assert.equal(matchKeybinding("g"), "tour");
  assert.equal(matchKeybinding("z"), null);
  assert.ok(visibleShortcutsByGroup("camera").length >= 5);
  assert.ok(visibleShortcutsByGroup("observatory").length >= 6);
});

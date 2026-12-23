import assert from "node:assert/strict";
import test from "node:test";
import { computeEraProgress, stepSimulationSpeed } from "../era-progress.ts";

test("stepSimulationSpeed steps smoothly through valid speeds and clamps at bounds", () => {
  assert.equal(stepSimulationSpeed(4, -1), 2);
  assert.equal(stepSimulationSpeed(4, 1), 8);
  assert.equal(stepSimulationSpeed(0, -1), 0);
  assert.equal(stepSimulationSpeed(96, 1), 96);
});

test("computeEraProgress tracks Camp emergence, specialized maturity, and Orbital mastery", () => {
  const camp = computeEraProgress("Camp", {
    agricultural: 0.18,
    maritime: 0.05,
    institutional: 0.04,
    extractive: 0.02,
    ecological: 0.08,
  });
  assert.ok(camp.percent > 50 && camp.percent < 100);
  assert.ok(camp.detail.includes("Agrarian"));

  const agrarian = computeEraProgress("Agrarian", {
    agricultural: 0.62,
    maritime: 0.34,
    institutional: 0.2,
    extractive: 0.1,
    ecological: 0.18,
  });
  assert.equal(agrarian.percent, 62);
  assert.ok(agrarian.detail.includes("Maritime rising"));

  const orbital = computeEraProgress("Orbital", {
    agricultural: 0.5,
    maritime: 0.1,
    institutional: 0.6,
    extractive: 0.3,
    ecological: 0.7,
  });
  assert.equal(orbital.percent, 100);
});

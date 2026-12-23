import assert from "node:assert/strict";
import test from "node:test";
import { advanceCelestialEvent, moonPhaseFromDays, rollCelestialEvent } from "../celestial.ts";

test("moonPhaseFromDays cycles smoothly between New Moon and Full Moon", () => {
  const newMoon = moonPhaseFromDays(0);
  assert.equal(newMoon.name, "New Moon");
  assert.ok(newMoon.illumination < 0.05);

  const fullMoon = moonPhaseFromDays(1.6);
  assert.equal(fullMoon.name, "Full Moon");
  assert.ok(fullMoon.illumination > 0.95);
});

test("rollCelestialEvent enforces cooldown and triggers comet or eclipse deterministically", () => {
  assert.equal(rollCelestialEvent(100, 0.001, 0), null, "should respect 22-year cooldown");

  const comet = rollCelestialEvent(300, 0.01, 0);
  assert.ok(comet);
  assert.equal(comet.kind, "comet");
  const mid = advanceCelestialEvent(comet, 304.8);
  assert.ok(mid && mid.progress > 0.45 && mid.progress < 0.55);
  assert.equal(advanceCelestialEvent(comet, 320), null);

  const eclipse = rollCelestialEvent(300, 0.035, 0);
  assert.ok(eclipse);
  assert.equal(eclipse.kind, "eclipse");
});

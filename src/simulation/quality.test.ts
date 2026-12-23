import assert from "node:assert/strict";
import test from "node:test";
import { nextQuality, parseQuality, QUALITY_PROFILES } from "../quality.ts";

test("parseQuality defaults safely to balanced and accepts valid presets", () => {
  assert.equal(parseQuality("eco"), "eco");
  assert.equal(parseQuality("high"), "high");
  assert.equal(parseQuality("balanced"), "balanced");
  assert.equal(parseQuality(null), "balanced");
  assert.equal(parseQuality("ultra-bogus"), "balanced");
});

test("nextQuality cycles cleanly through balanced -> high -> eco -> balanced", () => {
  assert.equal(nextQuality("balanced"), "high");
  assert.equal(nextQuality("high"), "eco");
  assert.equal(nextQuality("eco"), "balanced");
});

test("QUALITY_PROFILES trade visual fidelity cleanly for Eco vs High", () => {
  assert.equal(QUALITY_PROFILES.eco.shadows, false);
  assert.equal(QUALITY_PROFILES.eco.bloom, false);
  assert.ok(QUALITY_PROFILES.high.pixelRatioCap > QUALITY_PROFILES.eco.pixelRatioCap);
  assert.equal(QUALITY_PROFILES.balanced.autoTune, true);
});

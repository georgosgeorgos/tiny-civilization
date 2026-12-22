import assert from "node:assert/strict";
import test from "node:test";
import { configFromLocation, presetById, shareableUrlFromConfig, WORLD_PRESETS } from "../presets.ts";

test("WORLD_PRESETS expose 4 distinct curated worlds with valid configs", () => {
  assert.equal(WORLD_PRESETS.length, 4);
  const seeds = new Set(WORLD_PRESETS.map((p) => p.config.seed));
  assert.equal(seeds.size, 4, "each preset should have its own memorable seed");
  assert.equal(presetById("frozen-fjord")?.config.archetype, "shattered");
  assert.equal(presetById("volcanic-frontier")?.config.temperament, "wild");
});

test("shareableUrlFromConfig and configFromLocation roundtrip cleanly via URL hash", () => {
  const preset = presetById("temperate-archipelago")!;
  const url = new URL(shareableUrlFromConfig(preset.config, "https://example.test/"));
  assert.ok(url.hash.includes(`seed=${preset.config.seed}`));
  const parsed = configFromLocation(url.search, url.hash);
  assert.deepEqual(parsed, preset.config);
});

test("configFromLocation prefers query string when present and falls back to hash", () => {
  const fromQuery = configFromLocation("?seed=42&origin=city", "#seed=99&origin=camp");
  assert.equal(fromQuery.seed, 42);
  assert.equal(fromQuery.origin, "city");
  const fromHash = configFromLocation("", "#seed=99&origin=farmers&archetype=archipelago");
  assert.equal(fromHash.seed, 99);
  assert.equal(fromHash.origin, "farmers");
  assert.equal(fromHash.archetype, "archipelago");
});

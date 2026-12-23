import assert from "node:assert/strict";
import test from "node:test";
import { configFromLocation, parseSeedParam, seedQueryUrlFromConfig, WORLD_PRESETS } from "../presets.ts";
import { matchKeybinding, shouldIgnoreShortcutTarget } from "../keybindings.ts";

test("seedQueryUrlFromConfig and parseSeedParam roundtrip deterministic ?seed= URLs", () => {
  const preset = WORLD_PRESETS[0]!;
  const url = seedQueryUrlFromConfig(preset.config, "https://example.com/tiny-civilization/#old-hash");
  const parsed = new URL(url);
  assert.equal(parsed.hash, "");
  assert.equal(parsed.searchParams.get("seed"), String(preset.config.seed));
  assert.equal(parseSeedParam(parsed.search, parsed.hash), preset.config.seed);

  const restored = configFromLocation(parsed.search, parsed.hash);
  assert.equal(restored.seed, preset.config.seed);
  assert.equal(restored.origin, preset.config.origin);
  assert.equal(restored.archetype, preset.config.archetype);
  assert.equal(restored.visualStyle, preset.config.visualStyle);
});

test("parseSeedParam validates positive 32-bit seeds and configFromLocation preserves #hash under ?utm params", () => {
  assert.equal(parseSeedParam("?seed=98765"), 98765);
  assert.equal(parseSeedParam("", "#seed=4242"), 4242);
  assert.equal(parseSeedParam("?seed=0"), null);
  assert.equal(parseSeedParam("?seed=-15"), null);
  assert.equal(parseSeedParam("?seed=4294967296"), null);
  assert.equal(parseSeedParam("?seed=abc"), null);
  assert.equal(parseSeedParam("?origin=camp"), null);

  const merged = configFromLocation("?utm_source=demo", "#seed=104729&origin=farmers");
  assert.equal(merged.seed, 104729);
  assert.equal(merged.origin, "farmers");
});

test("shouldIgnoreShortcutTarget skips form controls and contentEditable while ?/Space/Esc still map cleanly", () => {
  assert.equal(shouldIgnoreShortcutTarget("INPUT", false), true);
  assert.equal(shouldIgnoreShortcutTarget("textarea", false), true);
  assert.equal(shouldIgnoreShortcutTarget("select", false), true);
  assert.equal(shouldIgnoreShortcutTarget("div", true), true);
  assert.equal(shouldIgnoreShortcutTarget("canvas", false), false);
  assert.equal(shouldIgnoreShortcutTarget("body", false), false);

  assert.equal(matchKeybinding("?"), "shortcuts");
  assert.equal(matchKeybinding(" ", "Space"), "pause");
  assert.equal(matchKeybinding("Escape"), "escape");
});

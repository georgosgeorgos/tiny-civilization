import assert from "node:assert/strict";
import test from "node:test";
import {
  ECOLOGY_LENSES,
  ecologyLensColorHex,
  nextEcologyLens,
  tileEcologyMetric,
  type TileEcologySample,
} from "../ecology-lens.ts";
import { matchKeybinding } from "../keybindings.ts";

const baseSample: TileEcologySample = {
  q: 3,
  r: -2,
  coast: false,
  elevation: 0.45,
  hasBuilding: false,
  isFarmOrMine: false,
  isHub: false,
  soil: 0.65,
  water: 0.6,
  forest: 0.6,
  disease: 0.2,
  drought: 0.35,
  pandemicActive: false,
};

test("nextEcologyLens cycles cleanly through normal -> soil -> drought -> contagion -> normal", () => {
  assert.deepEqual(ECOLOGY_LENSES, ["normal", "soil", "drought", "contagion"]);
  assert.equal(nextEcologyLens("normal"), "soil");
  assert.equal(nextEcologyLens("soil"), "drought");
  assert.equal(nextEcologyLens("drought"), "contagion");
  assert.equal(nextEcologyLens("contagion"), "normal");
  assert.equal(matchKeybinding("l"), "ecology-lens");
  assert.equal(matchKeybinding("L"), "ecology-lens");
});

test("tileEcologyMetric reflects spatial soil fatigue, coastal drought relief, and settlement contagion hotspots", () => {
  const fallowSoil = tileEcologyMetric("soil", baseSample);
  const farmedSoil = tileEcologyMetric("soil", { ...baseSample, hasBuilding: true, isFarmOrMine: true });
  assert.ok(farmedSoil < fallowSoil, "actively farmed/mined tiles should show higher soil fatigue");

  const inlandDrought = tileEcologyMetric("drought", { ...baseSample, drought: 0.75, coast: false });
  const coastalDrought = tileEcologyMetric("drought", { ...baseSample, drought: 0.75, coast: true });
  assert.ok(coastalDrought < inlandDrought, "coastal tiles should have lower drought stress than inland tiles");

  const wildContagion = tileEcologyMetric("contagion", baseSample);
  const hubPandemic = tileEcologyMetric("contagion", { ...baseSample, hasBuilding: true, isHub: true, pandemicActive: true });
  assert.ok(hubPandemic > wildContagion, "settlement hubs during a pandemic should show strong contagion hotspots");

  for (const val of [fallowSoil, farmedSoil, inlandDrought, coastalDrought, wildContagion, hubPandemic]) {
    assert.ok(Number.isFinite(val) && val >= 0 && val <= 1, `metric out of [0,1]: ${val}`);
  }
});

test("ecologyLensColorHex returns valid distinct 24-bit RGB colors across low/mid/high ramps", () => {
  for (const mode of ["soil", "drought", "contagion"] as const) {
    const low = ecologyLensColorHex(mode, 0);
    const mid = ecologyLensColorHex(mode, 0.5);
    const high = ecologyLensColorHex(mode, 1);
    for (const hex of [low, mid, high]) {
      assert.ok(Number.isInteger(hex) && hex >= 0 && hex <= 0xffffff, `invalid hex for ${mode}: ${hex}`);
    }
    assert.notEqual(low, mid);
    assert.notEqual(mid, high);
    assert.notEqual(low, high);
  }
});

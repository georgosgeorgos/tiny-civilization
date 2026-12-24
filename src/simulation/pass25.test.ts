import assert from "node:assert/strict";
import test from "node:test";
import { computeAtmosphereState } from "../atmosphere-state.ts";

test("computeAtmosphereState reflects majority bloc aura, legitimacy glow, drought haze, and quarantine pall", () => {
  const commonsHarmony = computeAtmosphereState({
    legitimacy: 0.85,
    drought: 0.1,
    disease: 0.08,
    majorityBloc: "commons",
    pandemicActive: false,
  });
  const stewardsHarmony = computeAtmosphereState({
    legitimacy: 0.85,
    drought: 0.1,
    disease: 0.08,
    majorityBloc: "stewards",
    pandemicActive: false,
  });
  assert.equal(commonsHarmony.moodLabel, "Radiant Civic Harmony");
  assert.notEqual(commonsHarmony.monumentAuraHex, stewardsHarmony.monumentAuraHex);
  assert.ok(commonsHarmony.monumentGlowIntensity > 1.2);

  const droughtState = computeAtmosphereState({
    legitimacy: 0.6,
    drought: 0.78,
    disease: 0.1,
    majorityBloc: "guild",
    pandemicActive: false,
  });
  assert.equal(droughtState.moodLabel, "Drought Haze");
  assert.ok(droughtState.fogTintStrength > 0.15);
  assert.ok(droughtState.sunWarmthShift > 0);

  const plagueState = computeAtmosphereState({
    legitimacy: 0.55,
    drought: 0.2,
    disease: 0.65,
    majorityBloc: "commons",
    pandemicActive: true,
  });
  assert.equal(plagueState.moodLabel, "Quarantine Pall");
  assert.ok(plagueState.sunWarmthShift < 0);

  const fragileState = computeAtmosphereState({
    legitimacy: 0.2,
    drought: 0.1,
    disease: 0.1,
    majorityBloc: "guild",
    pandemicActive: false,
  });
  assert.equal(fragileState.moodLabel, "Fractured Legitimacy");
  assert.ok(fragileState.monumentGlowIntensity < commonsHarmony.monumentGlowIntensity);
});

test("computeAtmosphereState clamps NaN and out-of-range inputs safely", () => {
  const safe = computeAtmosphereState({
    legitimacy: Number.NaN,
    drought: 5,
    disease: -2,
    majorityBloc: "stewards",
    pandemicActive: false,
  });
  assert.ok(Number.isFinite(safe.monumentGlowIntensity));
  assert.ok(safe.monumentGlowIntensity >= 0.45 && safe.monumentGlowIntensity <= 1.65);
  assert.ok(safe.fogTintStrength >= 0 && safe.fogTintStrength <= 0.42);
  assert.ok(safe.monumentAuraHex >= 0 && safe.monumentAuraHex <= 0xffffff);
});

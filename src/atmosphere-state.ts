import type { CouncilBlocId } from "./council-blocs.ts";

export type AtmosphereInputs = {
  legitimacy: number;
  drought: number;
  disease: number;
  majorityBloc: CouncilBlocId;
  pandemicActive: boolean;
};

export type AtmosphereState = {
  /** 24-bit RGB hex color for the Era Monument beacon / lantern aura. */
  monumentAuraHex: number;
  /** Emissive intensity multiplier for the Era Monument aura (0.45 – 1.65). */
  monumentGlowIntensity: number;
  /** Subtle horizon / fog atmospheric tint hex color. */
  fogTintHex: number;
  /** Blend factor [0, 0.42] applied toward fogTintHex so natural day/night remains intact. */
  fogTintStrength: number;
  /** Subtle sun warmth shift [-0.06, 0.08] (positive = warmer drought glare, negative = cool pall). */
  sunWarmthShift: number;
  /** Short human-readable summary of the visual mood. */
  moodLabel: string;
};

const BLOC_AURA_HEX: Record<CouncilBlocId, number> = {
  commons: 0x7cc4ff,
  guild: 0xf0c96e,
  stewards: 0x7ce0c2,
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

function lerpHex(a: number, b: number, t: number): number {
  const f = clamp01(t);
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  return (Math.round(ar + (br - ar) * f) << 16) | (Math.round(ag + (bg - ag) * f) << 8) | Math.round(ab + (bb - ab) * f);
}

/**
 * Pure mapping from live simulation politics & climate stress to 3D Era Monument
 * lantern/plaza aura and subtle atmospheric fog/sun mood.
 */
export function computeAtmosphereState(input: AtmosphereInputs): AtmosphereState {
  const legitimacy = clamp01(input.legitimacy);
  const drought = clamp01(input.drought);
  const disease = clamp01(input.disease);
  const blocHex = BLOC_AURA_HEX[input.majorityBloc] ?? 0xf0c96e;

  // Low legitimacy dims and cools the monument's civic glow toward muted ash-ember.
  const fragility = clamp01((0.55 - legitimacy) / 0.55);
  const monumentAuraHex = lerpHex(blocHex, 0x8d7265, fragility * 0.65);
  const monumentGlowIntensity = Number((0.45 + legitimacy * 1.15 - (input.pandemicActive ? 0.15 : 0)).toFixed(3));

  const plagueStress = clamp01(disease * 0.85 + (input.pandemicActive ? 0.35 : 0));
  let fogTintHex = 0x9ab8c6;
  let fogTintStrength = 0;
  let sunWarmthShift = 0;
  let moodLabel = "Steady Horizon";

  if (plagueStress >= 0.45 && plagueStress >= drought) {
    fogTintHex = 0x768572;
    fogTintStrength = Number((Math.min(0.42, (plagueStress - 0.35) * 0.55)).toFixed(3));
    sunWarmthShift = -0.05;
    moodLabel = "Quarantine Pall";
  } else if (drought >= 0.42) {
    fogTintHex = 0xd49a5a;
    fogTintStrength = Number((Math.min(0.42, (drought - 0.32) * 0.58)).toFixed(3));
    sunWarmthShift = 0.07;
    moodLabel = "Drought Haze";
  } else if (legitimacy < 0.35) {
    fogTintHex = 0x7f7a85;
    fogTintStrength = 0.18;
    sunWarmthShift = -0.02;
    moodLabel = "Fractured Legitimacy";
  } else if (legitimacy >= 0.72) {
    fogTintHex = blocHex;
    fogTintStrength = 0.08;
    sunWarmthShift = 0.02;
    moodLabel = "Radiant Civic Harmony";
  }

  return {
    monumentAuraHex,
    monumentGlowIntensity: Math.max(0.45, Math.min(1.65, monumentGlowIntensity)),
    fogTintHex,
    fogTintStrength: Math.max(0, Math.min(0.42, fogTintStrength)),
    sunWarmthShift: Math.max(-0.06, Math.min(0.08, sunWarmthShift)),
    moodLabel,
  };
}

export type EcologyLensMode = "normal" | "soil" | "drought" | "contagion";

export const ECOLOGY_LENSES: readonly EcologyLensMode[] = ["normal", "soil", "drought", "contagion"];

export const ECOLOGY_LENS_LABELS: Record<EcologyLensMode, string> = {
  normal: "Lens: Natural",
  soil: "Lens: Soil",
  drought: "Lens: Drought",
  contagion: "Lens: Contagion",
};

export const ECOLOGY_LENS_HINTS: Record<EcologyLensMode, string> = {
  normal: "Natural terrain view restored.",
  soil: "Soil lens: emerald = fertile soil, ochre = stressed, terracotta = fatigued.",
  drought: "Drought lens: blue = moist coast/watershed, sand = dry, ember = severe drought stress.",
  contagion: "Contagion lens: slate = healthy, amber = endemic spread, crimson = outbreak hotspot.",
};

export function nextEcologyLens(current: EcologyLensMode): EcologyLensMode {
  const idx = ECOLOGY_LENSES.indexOf(current);
  return ECOLOGY_LENSES[(idx + 1) % ECOLOGY_LENSES.length] ?? "normal";
}

export type TileEcologySample = {
  q: number;
  r: number;
  coast: boolean;
  elevation: number;
  hasBuilding: boolean;
  isFarmOrMine: boolean;
  isHub: boolean;
  soil: number;
  water: number;
  forest: number;
  disease: number;
  drought: number;
  pandemicActive: boolean;
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

const spatialNoise = (q: number, r: number): number => {
  const s = Math.sin(q * 12.9898 + r * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Compute a deterministic spatial [0, 1] reading for a single hex tile under the active ecology lens:
 * - soil: 0 = exhausted/fatigued, 1 = rich fertile soil
 * - drought: 0 = cool/moist, 1 = severe drought / thermal stress
 * - contagion: 0 = clean/healthy, 1 = intense contagion hotspot
 */
export function tileEcologyMetric(mode: Exclude<EcologyLensMode, "normal">, sample: TileEcologySample): number {
  const micro = (spatialNoise(sample.q, sample.r) - 0.5) * 0.14;
  if (mode === "soil") {
    const wear = sample.isFarmOrMine ? -0.18 : sample.hasBuilding ? -0.09 : 0.05;
    const canopyBonus = (sample.forest - 0.5) * 0.14;
    return clamp01(sample.soil + wear + canopyBonus + micro);
  }
  if (mode === "drought") {
    const moistureRelief = (sample.coast ? -0.22 : 0) - (sample.water - 0.5) * 0.25;
    const ridgeHeat = Math.max(0, sample.elevation - 0.5) * 0.18;
    const fuelDryness = sample.drought * 0.72 + (1 - sample.water) * 0.28;
    return clamp01(fuelDryness + moistureRelief + ridgeHeat + micro);
  }
  // contagion
  const densityAmp = sample.isHub ? 0.28 : sample.hasBuilding ? 0.16 : -0.1;
  const pandemicBoost = sample.pandemicActive ? 0.22 : 0;
  return clamp01(sample.disease + densityAmp + pandemicBoost + micro * 0.8);
}

function lerpRgbHex(a: number, b: number, t: number): number {
  const f = clamp01(t);
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * f);
  const g = Math.round(ag + (bg - ag) * f);
  const bl = Math.round(ab + (bb - ab) * f);
  return (r << 16) | (g << 8) | bl;
}

/** Map a [0, 1] tile ecology metric to a perceptual 3-stop 24-bit RGB hex color. */
export function ecologyLensColorHex(mode: Exclude<EcologyLensMode, "normal">, metric: number): number {
  const v = clamp01(metric);
  if (mode === "soil") {
    // 0 = terracotta fatigue, 0.5 = warm ochre, 1 = fertile emerald
    return v < 0.5 ? lerpRgbHex(0xb84e39, 0xd4a448, v * 2) : lerpRgbHex(0xd4a448, 0x3ea868, (v - 0.5) * 2);
  }
  if (mode === "drought") {
    // 0 = moist watershed blue, 0.5 = dry sand, 1 = scorching ember
    return v < 0.5 ? lerpRgbHex(0x3f88b8, 0xd6b05c, v * 2) : lerpRgbHex(0xd6b05c, 0xd94e2a, (v - 0.5) * 2);
  }
  // contagion: 0 = calm slate-teal, 0.5 = amber warning, 1 = crimson hotspot
  return v < 0.5 ? lerpRgbHex(0x3a6a76, 0xd89d3c, v * 2) : lerpRgbHex(0xd89d3c, 0xd9365c, (v - 0.5) * 2);
}

export type GraphicsQuality = "eco" | "balanced" | "high";

export type QualityProfile = {
  id: GraphicsQuality;
  label: string;
  pixelRatioCap: number;
  shadows: boolean;
  bloom: boolean;
  autoTune: boolean;
  /** Target render frame rate cap (30 in Eco keeps CPU/integrated laptops cool & responsive). */
  targetFps: number;
};

export const QUALITY_STORAGE_KEY = "tiny-civilization.quality.v1";

export const QUALITY_ORDER: readonly GraphicsQuality[] = ["balanced", "high", "eco"] as const;

export const QUALITY_PROFILES: Record<GraphicsQuality, QualityProfile> = {
  eco: {
    id: "eco",
    label: "Eco",
    pixelRatioCap: 0.85,
    shadows: false,
    bloom: false,
    autoTune: false,
    targetFps: 30,
  },
  balanced: {
    id: "balanced",
    label: "Balanced",
    pixelRatioCap: 1.25,
    shadows: true,
    bloom: false,
    autoTune: true,
    targetFps: 60,
  },
  high: {
    id: "high",
    label: "High",
    pixelRatioCap: 2.0,
    shadows: true,
    bloom: true,
    autoTune: false,
    targetFps: 60,
  },
};

export function parseQuality(raw: string | null | undefined): GraphicsQuality {
  if (raw === "eco" || raw === "high" || raw === "balanced") return raw;
  return "balanced";
}

export function nextQuality(current: GraphicsQuality): GraphicsQuality {
  const idx = QUALITY_ORDER.indexOf(current);
  return QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length] ?? "balanced";
}

/** Detect CPU / software WebGL renderers (SwiftShader, llvmpipe, Microsoft Basic Render Driver) so laptops auto-boot smoothly. */
export function isSoftwareRenderer(rendererName: string): boolean {
  return /swiftshader|llvmpipe|softpipe|software|basic render driver|lavapipe/i.test(rendererName);
}

export type GraphicsQuality = "eco" | "balanced" | "high";

export type QualityProfile = {
  id: GraphicsQuality;
  label: string;
  pixelRatioCap: number;
  shadows: boolean;
  bloom: boolean;
  autoTune: boolean;
};

export const QUALITY_STORAGE_KEY = "tiny-civilization.quality.v1";

export const QUALITY_ORDER: readonly GraphicsQuality[] = ["balanced", "high", "eco"] as const;

export const QUALITY_PROFILES: Record<GraphicsQuality, QualityProfile> = {
  eco: {
    id: "eco",
    label: "Eco",
    pixelRatioCap: 1.0,
    shadows: false,
    bloom: false,
    autoTune: false,
  },
  balanced: {
    id: "balanced",
    label: "Balanced",
    pixelRatioCap: 1.5,
    shadows: true,
    bloom: true,
    autoTune: true,
  },
  high: {
    id: "high",
    label: "High",
    pixelRatioCap: 2.0,
    shadows: true,
    bloom: true,
    autoTune: false,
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

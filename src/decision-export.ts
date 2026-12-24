import type { CouncilBlocId, CouncilBlocSummary } from "./council-blocs.ts";
import type { DilemmaOption, HistoricalDilemma } from "./dilemmas.ts";
import type { EvolutionEra } from "./simulation/evolution.ts";

export const DECISION_CASE_SCHEMA = "tiny-civilization.decision-cases/v1" as const;

export type DecisionEvidence = {
  population: number;
  legitimacy: number;
  soil: number;
  forest: number;
  drought: number;
  disease: number;
  majorityBloc: CouncilBlocId;
  blocs: Array<{ id: CouncilBlocId; share: number }>;
};

export type DecisionCaseRecord = {
  caseId: string;
  year: number;
  era: EvolutionEra;
  dilemmaId: string;
  title: string;
  prompt: string;
  chosenOptionId: "a" | "b";
  chosenLabel: string;
  autoResolved: boolean;
  backedByBloc: CouncilBlocId;
  alignedWithMajority: boolean;
  moodDelta: number;
  evidence: DecisionEvidence;
  outcomeSummary: string;
};

export type DecisionCaseBundle = {
  schema: typeof DECISION_CASE_SCHEMA;
  exportedAt: string;
  seed: number;
  origin: string;
  cases: DecisionCaseRecord[];
};

export function createDecisionCaseRecord(params: {
  year: number;
  era: EvolutionEra;
  dilemma: HistoricalDilemma;
  option: DilemmaOption;
  autoResolved: boolean;
  backedByBloc: CouncilBlocId;
  alignedWithMajority: boolean;
  moodDelta: number;
  outcomeSummary: string;
  population: number;
  legitimacy: number;
  soil: number;
  forest: number;
  drought: number;
  disease: number;
  blocs: readonly CouncilBlocSummary[];
}): DecisionCaseRecord {
  const majority = params.blocs.find((b) => b.isMajority)?.id ?? params.blocs[0]?.id ?? "commons";
  return {
    caseId: `dc-y${Math.max(1, Math.floor(params.year))}-${params.dilemma.id}-${params.option.id}`,
    year: Math.max(1, Math.floor(params.year)),
    era: params.era,
    dilemmaId: params.dilemma.id,
    title: params.dilemma.title,
    prompt: params.dilemma.prompt,
    chosenOptionId: params.option.id,
    chosenLabel: params.option.label,
    autoResolved: params.autoResolved,
    backedByBloc: params.backedByBloc,
    alignedWithMajority: params.alignedWithMajority,
    moodDelta: params.moodDelta,
    evidence: {
      population: Math.max(0, Math.round(params.population)),
      legitimacy: Number(Math.max(0, Math.min(1, params.legitimacy)).toFixed(3)),
      soil: Number(Math.max(0, Math.min(1, params.soil)).toFixed(3)),
      forest: Number(Math.max(0, Math.min(1, params.forest)).toFixed(3)),
      drought: Number(Math.max(0, Math.min(1, params.drought)).toFixed(3)),
      disease: Number(Math.max(0, Math.min(1, params.disease)).toFixed(3)),
      majorityBloc: majority,
      blocs: params.blocs.map((b) => ({ id: b.id, share: b.share })),
    },
    outcomeSummary: params.outcomeSummary,
  };
}

export function buildDecisionCaseBundle(
  seed: number,
  origin: string,
  cases: readonly DecisionCaseRecord[],
  exportedAt: string = new Date().toISOString(),
): DecisionCaseBundle {
  return {
    schema: DECISION_CASE_SCHEMA,
    exportedAt,
    seed,
    origin,
    cases: cases.map((c) => structuredClone(c)),
  };
}

export function serializeDecisionCases(bundle: DecisionCaseBundle): string {
  return JSON.stringify(bundle, null, 2);
}

export function parseDecisionCases(raw: string): DecisionCaseBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Decision case file is not valid JSON.");
  }
  const rec = parsed as Record<string, unknown> | null;
  if (!rec || rec.schema !== DECISION_CASE_SCHEMA) {
    throw new Error(`Unsupported decision case schema (expected ${DECISION_CASE_SCHEMA}).`);
  }
  if (typeof rec.seed !== "number" || !Number.isFinite(rec.seed) || typeof rec.origin !== "string" || typeof rec.exportedAt !== "string" || !Array.isArray(rec.cases)) {
    throw new Error("Decision case bundle is missing required metadata or cases array.");
  }
  const sanitized = sanitizeDecisionCaseRecords(rec.cases, Math.max(64, rec.cases.length));
  if (sanitized.length !== rec.cases.length) {
    throw new Error("Decision case bundle contains a malformed or duplicate case entry.");
  }
  return {
    schema: DECISION_CASE_SCHEMA,
    exportedAt: rec.exportedAt,
    seed: rec.seed,
    origin: rec.origin,
    cases: sanitized,
  };
}

const VALID_BLOCS = new Set<CouncilBlocId>(["commons", "guild", "stewards"]);

/** Defensively sanitize an untrusted array of DecisionCaseRecord entries (e.g. from WorldSaveFile). */
export function sanitizeDecisionCaseRecords(raw: unknown, maxCases = 64): DecisionCaseRecord[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: DecisionCaseRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const c = item as Record<string, unknown>;
    const ev = c.evidence as Record<string, unknown> | null | undefined;
    if (
      typeof c.caseId !== "string" || !c.caseId.trim() || seen.has(c.caseId) ||
      typeof c.year !== "number" || !Number.isFinite(c.year) ||
      typeof c.era !== "string" || !c.era.trim() ||
      typeof c.dilemmaId !== "string" || !c.dilemmaId.trim() ||
      typeof c.title !== "string" ||
      typeof c.prompt !== "string" ||
      (c.chosenOptionId !== "a" && c.chosenOptionId !== "b") ||
      typeof c.chosenLabel !== "string" ||
      typeof c.autoResolved !== "boolean" ||
      !VALID_BLOCS.has(c.backedByBloc as CouncilBlocId) ||
      typeof c.alignedWithMajority !== "boolean" ||
      typeof c.moodDelta !== "number" || !Number.isFinite(c.moodDelta) ||
      typeof c.outcomeSummary !== "string" ||
      !ev || typeof ev !== "object" ||
      typeof ev.population !== "number" || !Number.isFinite(ev.population) ||
      typeof ev.legitimacy !== "number" || !Number.isFinite(ev.legitimacy) ||
      typeof ev.soil !== "number" || !Number.isFinite(ev.soil) ||
      typeof ev.forest !== "number" || !Number.isFinite(ev.forest) ||
      typeof ev.drought !== "number" || !Number.isFinite(ev.drought) ||
      typeof ev.disease !== "number" || !Number.isFinite(ev.disease) ||
      !VALID_BLOCS.has(ev.majorityBloc as CouncilBlocId) ||
      !Array.isArray(ev.blocs)
    ) continue;

    const blocs = ev.blocs
      .filter((b): b is { id: CouncilBlocId; share: number } =>
        Boolean(b) && typeof b === "object" &&
        VALID_BLOCS.has((b as Record<string, unknown>).id as CouncilBlocId) &&
        typeof (b as Record<string, unknown>).share === "number" &&
        Number.isFinite((b as Record<string, unknown>).share),
      )
      .map((b) => ({ id: b.id, share: Math.max(0, Math.min(100, Math.round(b.share))) }));

    seen.add(c.caseId);
    const clamp01 = (v: number) => Number(Math.max(0, Math.min(1, v)).toFixed(3));
    clean.push({
      caseId: c.caseId,
      year: Math.max(1, Math.floor(c.year)),
      era: c.era as EvolutionEra,
      dilemmaId: c.dilemmaId,
      title: c.title,
      prompt: c.prompt,
      chosenOptionId: c.chosenOptionId,
      chosenLabel: c.chosenLabel,
      autoResolved: c.autoResolved,
      backedByBloc: c.backedByBloc as CouncilBlocId,
      alignedWithMajority: c.alignedWithMajority,
      moodDelta: Math.max(-20, Math.min(20, Math.round(c.moodDelta))),
      evidence: {
        population: Math.max(0, Math.round(ev.population)),
        legitimacy: clamp01(ev.legitimacy),
        soil: clamp01(ev.soil),
        forest: clamp01(ev.forest),
        drought: clamp01(ev.drought),
        disease: clamp01(ev.disease),
        majorityBloc: ev.majorityBloc as CouncilBlocId,
        blocs,
      },
      outcomeSummary: c.outcomeSummary,
    });
  }
  return clean.slice(-maxCases);
}

export function downloadDecisionCasesJson(bundle: DecisionCaseBundle): void {
  const url = URL.createObjectURL(new Blob([serializeDecisionCases(bundle)], { type: "application/json;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tiny-civilization-decisions-seed${bundle.seed}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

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
  if (typeof rec.seed !== "number" || !Number.isFinite(rec.seed) || typeof rec.origin !== "string" || !Array.isArray(rec.cases)) {
    throw new Error("Decision case bundle is missing required metadata or cases array.");
  }
  for (const item of rec.cases) {
    const c = item as Record<string, unknown> | null;
    if (!c || typeof c.caseId !== "string" || typeof c.dilemmaId !== "string" || typeof c.chosenLabel !== "string" || !c.evidence || typeof c.evidence !== "object") {
      throw new Error("Decision case bundle contains a malformed case entry.");
    }
  }
  return rec as unknown as DecisionCaseBundle;
}

export function downloadDecisionCasesJson(bundle: DecisionCaseBundle): void {
  const url = URL.createObjectURL(new Blob([serializeDecisionCases(bundle)], { type: "application/json;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tiny-civilization-decisions-seed${bundle.seed}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

import { ERA_MONUMENT_TITLES } from "./era-progress.ts";
import type { ObserverPanelData } from "./observer-panel.ts";
import type { EvolutionEra } from "./simulation/evolution.ts";

export type SagaMetadata = {
  seed: number;
  originTitle: string;
  monumentRelics?: readonly string[];
};

export function ecologicalHealthVerdict(soil: number, forest: number, disease: number): string {
  const vitality = (soil + forest) * 0.5 - disease * 0.35;
  if (vitality >= 0.65) return "Thriving";
  if (vitality >= 0.45) return "Balanced";
  if (vitality >= 0.28) return "Strained";
  return "Degraded";
}

/**
 * Render a readable Markdown historical booklet ("Saga") of the civilization:
 * epochs, notable citizens & ancestors, culture, neighbors, and chronicle annals.
 */
export function buildSagaMarkdown(data: ObserverPanelData, meta: SagaMetadata): string {
  const snap = data.snapshot;
  const monument = ERA_MONUMENT_TITLES[snap.era];
  const totalPop = data.demographics.children + data.demographics.adults + data.demographics.elders;
  const lines: string[] = [];

  lines.push(`# The Saga of ${meta.originTitle}`);
  lines.push("");
  lines.push(`> **Year ${data.year} · ${data.season}** · **${snap.era} Era** (${monument.name}) · **Seed #${meta.seed}**`);
  lines.push("");

  lines.push("## State of the Civilization");
  lines.push("");
  lines.push("| Metric | Reading |");
  lines.push("| --- | --- |");
  lines.push(`| Population | ${totalPop} / ${data.housing} housing (${data.demographics.children} children, ${data.demographics.adults} adults, ${data.demographics.elders} elders) |`);
  lines.push(`| Stores | ${Math.floor(snap.stores.food)} food · ${Math.floor(snap.stores.wood)} wood · ${Math.floor(snap.stores.gold)} gold |`);
  lines.push(`| Knowledge | ${Math.round(snap.knowledge)} |`);
  lines.push(`| Health & Stability | ${Math.round(snap.health * 100)}% health · ${Math.round(snap.stability * 100)}% stability |`);
  const ecoVerdict = ecologicalHealthVerdict(snap.ecology.soil, snap.ecology.forest, snap.ecology.disease);
  lines.push(`| Living Land (${ecoVerdict}) | Soil ${Math.round(snap.ecology.soil * 100)}% · Forest ${Math.round(snap.ecology.forest * 100)}% · Water ${Math.round(snap.ecology.water * 100)}% · Minerals ${Math.round(snap.ecology.minerals * 100)}% · Disease ${Math.round(snap.ecology.disease * 100)}% |`);
  lines.push(`| Climate & Sky | ${snap.climate.regime} regime · ${data.spacecraftMode ? "Deep Space" : data.moonPhase}${data.celestialEvent ? ` · ${data.celestialEvent}` : ""} |`);
  lines.push(`| Language & Dialect | ${snap.culture.language.family} · ${snap.culture.language.dialect} |`);
  lines.push("");

  // Epochs
  lines.push("## Civilization Epochs");
  lines.push("");
  type EpochSpan = { era: EvolutionEra; startYear: number; endYear: number; peakPop: number; peakKnowledge: number };
  const epochs: EpochSpan[] = [];
  const timeline = data.checkpoints.length > 0 ? data.checkpoints : [{ year: data.year, snapshot: snap }];
  for (const cp of timeline) {
    const pop = cp.snapshot.demographics.children + cp.snapshot.demographics.adults + cp.snapshot.demographics.elders;
    const last = epochs[epochs.length - 1];
    if (!last || last.era !== cp.snapshot.era) {
      epochs.push({ era: cp.snapshot.era, startYear: cp.year, endYear: cp.year, peakPop: pop, peakKnowledge: cp.snapshot.knowledge });
    } else {
      last.endYear = cp.year;
      if (pop > last.peakPop) last.peakPop = pop;
      if (cp.snapshot.knowledge > last.peakKnowledge) last.peakKnowledge = cp.snapshot.knowledge;
    }
  }
  for (const ep of epochs) {
    const landmark = ERA_MONUMENT_TITLES[ep.era].name;
    const span = ep.endYear > ep.startYear ? `Years ${ep.startYear}–${ep.endYear}` : `Year ${ep.startYear}`;
    lines.push(`- **${ep.era} Era (${landmark})** — ${span} · Peak ${ep.peakPop} residents · Knowledge ${Math.round(ep.peakKnowledge)}`);
  }
  lines.push("");

  // Notable Dynasties & Honored Ancestors
  if (data.notables.length > 0 || data.ancestors.length > 0) {
    lines.push("## Surviving Dynasties & Honored Ancestors");
    lines.push("");
    for (const n of data.notables) {
      const dynastyTag = n.house ? ` (${n.house}${(n.generation ?? 1) > 1 ? ` · Gen ${n.generation}` : ""})` : "";
      const ethosTag = n.ethos ? ` — Ethos: Coop ${n.ethos.cooperation}% · Reserve ${n.ethos.reserve}% · Steward ${n.ethos.stewardship}%` : "";
      lines.push(`- **${n.name}**${dynastyTag} — *${n.title}* (age ${n.age}, noted Y${n.notedYear}): ${n.story}${ethosTag}`);
    }
    for (const a of data.ancestors) {
      const dynastyTag = a.house ? ` (${a.house})` : "";
      lines.push(`- *In Memory:* **${a.name}**${dynastyTag} — *${a.title}* (Y${a.notedYear}–Y${a.passedYear ?? data.year})`);
    }
    lines.push("");
  }

  // Key Historical Dilemmas & Monument Relics
  const dilemmaEvents = data.events.filter((e) => /decree|dilemma|council chose|council resolved|oath|charter/i.test(e.message));
  const relics = meta.monumentRelics ?? [];
  if (dilemmaEvents.length > 0 || relics.length > 0) {
    lines.push("## Key Historical Dilemmas & Monument Relics");
    lines.push("");
    if (relics.length > 0) {
      lines.push(`- **Monument Relics:** ${relics.map((r) => r.replaceAll("-", " ")).join(", ")}`);
    }
    for (const d of dilemmaEvents.slice(-12)) {
      lines.push(`- **Y${d.year}** — ${d.message}`);
    }
    lines.push("");
  }

  // Culture, Institutions, Innovations
  lines.push("## Culture, Institutions & Innovations");
  lines.push("");
  const t = snap.culture.traits;
  lines.push(`- **Traits:** Cooperation ${Math.round(t.cooperation * 100)}% · Curiosity ${Math.round(t.curiosity * 100)}% · Mobility ${Math.round(t.mobility * 100)}% · Stewardship ${Math.round(t.stewardship * 100)}% · Resilience ${Math.round(t.resilience * 100)}%`);
  lines.push(`- **Institutions:** ${snap.institutions.forms.length > 0 ? snap.institutions.forms.join(", ") : "Informal customs"} (Legitimacy ${Math.round(snap.institutions.legitimacy * 100)}%)`);
  lines.push(`- **Innovations:** ${snap.innovations.techniques.length > 0 ? snap.innovations.techniques.map((x) => x.replaceAll("-", " ")).join(", ") : "None formalized yet"}`);
  lines.push(`- **Living Practices:** ${snap.culture.practices.length > 0 ? snap.culture.practices.map((p) => p.name).join(", ") : "Unsettled custom"}`);
  lines.push("");

  // Neighboring Societies
  if (data.neighbors.length > 0) {
    lines.push("## Neighboring Societies");
    lines.push("");
    lines.push("| Society | Era | People | Relation | Trade |");
    lines.push("| --- | --- | ---: | ---: | --- |");
    for (const n of data.neighbors) {
      lines.push(`| ${n.name} | ${n.era} | ${n.people} | ${n.relation >= 0 ? `+${Math.round(n.relation)}` : Math.round(n.relation)} | ${n.hasTradeRoute ? "Active route" : n.diplomacyStatus} |`);
    }
    lines.push("");
  }

  // Stratigraphic Heritage & Ancestor Legends
  if (data.strata && data.strata.length > 0) {
    lines.push("## Stratigraphic Heritage & Ancestor Legends");
    lines.push("");
    for (const s of data.strata) {
      lines.push(`- **Layer ${s.depth} (Y${s.year} · ${s.era}) — ${s.title}** [${s.relic}]: ${s.legend}`);
    }
    lines.push("");
  }

  // Chronicle Annals
  lines.push("## Chronicle Annals");
  lines.push("");
  const recent = data.events.slice(-200);
  if (recent.length === 0) {
    lines.push("_The chronicle has just begun._");
  } else {
    for (const e of recent) {
      lines.push(`- **Y${e.year}** [${e.kind}] ${e.message}`);
    }
  }
  lines.push("");

  return lines.join("\n");
}

export function downloadSagaMarkdown(data: ObserverPanelData, meta: SagaMetadata): void {
  const md = buildSagaMarkdown(data, meta);
  const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tiny-civilization-saga-y${data.year}-seed${meta.seed}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

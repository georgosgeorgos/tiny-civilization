import type { ChronicleEvent, ChronicleEventKind, ExperimentCheckpoint } from "./simulation/manifest.ts";
import type { SimulationSnapshot } from "./simulation/types.ts";
import type { EvolutionEra } from "./simulation/evolution.ts";
import type { Demographics } from "./population.ts";
import type { Society } from "./game-types";
import type { NotableCitizen } from "./notables";
import type { EraStratum } from "./strata.ts";
import { ERA_MONUMENT_TITLES, EVOLUTION_ERAS } from "./era-progress.ts";
import { politicalSummary } from "./simulation/institutions.ts";
import { computeCouncilBlocs } from "./council-blocs.ts";
import { buildCausalDiff, simulateAlternateHistory, WHAT_IF_POLICIES, type BranchComparison, type WhatIfPolicyId } from "./timeline-lab";
import { formatDailyShareCaption } from "./presets.ts";

export type NeighborSummary = {
  id: string;
  name: string;
  era: string;
  people: number;
  relation: number;
  hasTradeRoute: boolean;
  diplomacyStatus: string;
};

export type ObserverPanelData = {
  year: number;
  season: string;
  origin: string;
  seed?: number;
  snapshot: Readonly<SimulationSnapshot>;
  demographics: Demographics;
  housing: number;
  neighbors: NeighborSummary[];
  checkpoints: readonly ExperimentCheckpoint[];
  events: readonly ChronicleEvent[];
  spacecraftMode: boolean;
  notables: readonly NotableCitizen[];
  ancestors: readonly NotableCitizen[];
  moonPhase: string;
  celestialEvent: string | null;
  strata?: readonly EraStratum[];
  atmosphereMood?: string;
  atmosphereHex?: number;
  decisionCasesCount?: number;
};

export type TileInspection = {
  title: string;
  subtitle: string;
  coords: string;
  building: string | null;
  staffing: string | null;
  territory: string;
  history: string[];
  resident: string | null;
};

type PanelTab = "trends" | "society" | "eras" | "chronicle";
type ChronicleFilter = "all" | "milestone" | "trade" | "culture" | "construction" | "weather" | "collapse";

type SparkSeries = {
  label: string;
  color: string;
  values: number[];
  dashed?: boolean;
};

function esc(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

type SparkMarker = {
  year: number;
  color: string;
  label: string;
};

function renderSparklineSvg(
  series: SparkSeries[],
  years: number[],
  ariaLabel: string,
  fixedMax?: number,
  markers?: readonly SparkMarker[],
): string {
  const width = 320;
  const height = 84;
  const padX = 6;
  const padY = 8;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const allValues = series.flatMap((s) => s.values);
  const maxVal = fixedMax ?? Math.max(1, ...allValues);
  const minVal = fixedMax !== undefined ? 0 : Math.min(0, ...allValues);
  const span = Math.max(0.0001, maxVal - minVal);
  const count = Math.max(1, years.length);

  const gridLines = [0.25, 0.5, 0.75]
    .map((frac) => {
      const y = (padY + innerH * frac).toFixed(1);
      return `<line x1="${padX}" y1="${y}" x2="${width - padX}" y2="${y}" stroke="rgba(255,255,255,0.07)" stroke-width="1" />`;
    })
    .join("");

  const paths = series
    .map((s) => {
      if (s.values.length === 0) return "";
      const pts = s.values.map((v, idx) => {
        const x = count === 1 ? padX + innerW / 2 : padX + (idx / (count - 1)) * innerW;
        const norm = Math.max(0, Math.min(1, (v - minVal) / span));
        const y = padY + innerH * (1 - norm);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      if (pts.length === 1) {
        const [cx, cy] = pts[0]!.split(",");
        return `<circle cx="${cx}" cy="${cy}" r="3" fill="${s.color}" />`;
      }
      const dash = s.dashed ? ' stroke-dasharray="4 3"' : "";
      const area = !s.dashed && series.length <= 2
        ? `<polygon points="${padX},${padY + innerH} ${pts.join(" ")} ${(padX + innerW).toFixed(1)},${padY + innerH}" fill="${s.color}" opacity="0.10" />`
        : "";
      return `${area}<polyline fill="none" stroke="${s.color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${dash} points="${pts.join(" ")}" />`;
    })
    .join("");

  const startYear = years[0] ?? 1;
  const endYear = years[years.length - 1] ?? startYear;
  const xForYear = (year: number): number => {
    if (count === 1) return padX + innerW / 2;
    let hi = years.findIndex((y) => y >= year);
    if (hi <= 0) return padX;
    const lo = hi - 1;
    const y0 = years[lo] ?? startYear;
    const y1 = years[hi] ?? endYear;
    const frac = y1 === y0 ? 0 : Math.max(0, Math.min(1, (year - y0) / (y1 - y0)));
    return padX + ((lo + frac) / (count - 1)) * innerW;
  };
  const markerSvg = (markers ?? [])
    .filter((m) => m.year >= startYear && m.year <= endYear)
    .slice(-10)
    .map((m) => {
      const x = xForYear(m.year);
      const xf = x.toFixed(1);
      return `<g class="trend-marker"><line x1="${xf}" y1="${padY}" x2="${xf}" y2="${padY + innerH}" stroke="${m.color}" stroke-width="1" stroke-dasharray="2 2" opacity="0.55" /><circle cx="${xf}" cy="${padY + 3}" r="2.6" fill="${m.color}"><title>Y${m.year}: ${esc(m.label)}</title></circle></g>`;
    })
    .join("");
  const legend = series
    .map((s) => {
      const latest = s.values[s.values.length - 1] ?? 0;
      const formatted = fixedMax === 100 ? `${Math.round(latest)}%` : latest >= 1000 ? `${(latest / 1000).toFixed(1)}k` : `${Math.round(latest)}`;
      return `<span class="trend-key"><i style="background:${s.color}"></i>${esc(s.label)} <b>${formatted}</b></span>`;
    })
    .join("");

  return `
    <div class="trend-legend">${legend}</div>
    <svg class="trend-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${esc(ariaLabel)}">
      ${gridLines}
      ${markerSvg}
      ${paths}
    </svg>
    <div class="trend-axis"><span>Y${startYear}</span><span>${count} pts</span><span>Y${endYear}</span></div>
  `;
}

function relationLabel(relation: number): { text: string; cls: string } {
  if (relation >= 18) return { text: "Allied", cls: "rel-ally" };
  if (relation >= 6) return { text: "Friendly", cls: "rel-friend" };
  if (relation > -8) return { text: "Neutral", cls: "rel-neutral" };
  if (relation > -18) return { text: "Tense", cls: "rel-tense" };
  return { text: "Hostile", cls: "rel-hostile" };
}

export class ObserverPanel {
  private readonly drawer = document.querySelector<HTMLElement>("#trends-drawer");
  private readonly body = document.querySelector<HTMLElement>("#trends-body");
  private readonly toggleBtn = document.querySelector<HTMLButtonElement>("#toggle-trends");
  private readonly inspector = document.querySelector<HTMLElement>("#tile-inspector");
  private readonly inspectorBody = document.querySelector<HTMLElement>("#tile-inspector-body");
  private tab: PanelTab = "trends";
  private filter: ChronicleFilter = "all";
  private open = false;
  private lastData: ObserverPanelData | null = null;
  private scrubIndex: number | null = null;
  private whatIfPolicy: WhatIfPolicyId = "stewardship";
  private lastBranch: BranchComparison | null = null;
  private focusedCitizenId: string | null = null;
  private onFocusSociety?: (societyId: string) => void;
  private onFocusMonument?: () => void;
  private onFocusCitizen?: (personId: string) => void;
  private onDownloadSaga?: (data: ObserverPanelData) => void;
  private onExportDecisions?: () => void;
  private onCopySeedLink?: () => void;
  private onCopyCaption?: (caption: string) => void;
  private onPlayWhatIfFork?: (policy: WhatIfPolicyId) => void;
  private onOpen?: () => void;

  constructor(callbacks?: {
    onFocusSociety?: (societyId: string) => void;
    onFocusMonument?: () => void;
    onFocusCitizen?: (personId: string) => void;
    onDownloadSaga?: (data: ObserverPanelData) => void;
    onExportDecisions?: () => void;
    onCopySeedLink?: () => void;
    onCopyCaption?: (caption: string) => void;
    onPlayWhatIfFork?: (policy: WhatIfPolicyId) => void;
    onOpen?: () => void;
  }) {
    this.onFocusSociety = callbacks?.onFocusSociety;
    this.onFocusMonument = callbacks?.onFocusMonument;
    this.onFocusCitizen = callbacks?.onFocusCitizen;
    this.onDownloadSaga = callbacks?.onDownloadSaga;
    this.onExportDecisions = callbacks?.onExportDecisions;
    this.onCopySeedLink = callbacks?.onCopySeedLink;
    this.onCopyCaption = callbacks?.onCopyCaption;
    this.onPlayWhatIfFork = callbacks?.onPlayWhatIfFork;
    this.onOpen = callbacks?.onOpen;
    this.toggleBtn?.addEventListener("click", () => this.toggle());
    document.querySelector<HTMLButtonElement>("#close-trends")?.addEventListener("click", () => this.setOpen(false));
    const copySeedBtn = document.querySelector<HTMLButtonElement>("#copy-seed-link");
    let copySeedTimer: number | null = null;
    copySeedBtn?.addEventListener("click", () => {
      this.onCopySeedLink?.();
      copySeedBtn.textContent = "Copied!";
      if (copySeedTimer !== null) window.clearTimeout(copySeedTimer);
      copySeedTimer = window.setTimeout(() => {
        copySeedBtn.textContent = "Copy Seed";
        copySeedTimer = null;
      }, 1600);
    });
    document.querySelector<HTMLButtonElement>("#export-chronicle-md")?.addEventListener("click", () => {
      if (this.lastData) this.onDownloadSaga?.(this.lastData);
    });
    document.querySelector<HTMLButtonElement>("#close-inspector")?.addEventListener("click", () => this.hideInspection());
    const tabs = [...(this.drawer?.querySelectorAll<HTMLButtonElement>("[data-panel-tab]") ?? [])];
    const activateTab = (btn: HTMLButtonElement) => {
      const next = btn.dataset.panelTab as PanelTab | undefined;
      if (!next) return;
      this.tab = next;
      tabs.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("active", active);
        other.setAttribute("aria-selected", String(active));
        other.tabIndex = active ? 0 : -1;
      });
      if (btn.id) this.body?.setAttribute("aria-labelledby", btn.id);
      this.render();
    };
    tabs.forEach((btn, idx) => {
      btn.addEventListener("click", () => activateTab(btn));
      btn.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        event.stopPropagation();
        const nextIdx =
          event.key === "ArrowRight" ? (idx + 1) % tabs.length
          : event.key === "ArrowLeft" ? (idx - 1 + tabs.length) % tabs.length
          : event.key === "Home" ? 0
          : tabs.length - 1;
        const target = tabs[nextIdx];
        if (target) {
          activateTab(target);
          target.focus();
        }
      });
    });
    this.body?.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-focus-society], [data-chronicle-filter], [data-focus-monument], [data-focus-citizen], [data-download-saga], [data-export-decisions], [data-run-whatif], [data-play-whatif], [data-copy-caption]");
      if (!target) return;
      if (target.dataset.focusSociety) {
        this.onFocusSociety?.(target.dataset.focusSociety);
      } else if (target.dataset.focusCitizen) {
        this.focusedCitizenId = target.dataset.focusCitizen;
        this.onFocusCitizen?.(target.dataset.focusCitizen);
        this.body?.querySelectorAll<HTMLElement>("[data-focus-citizen]").forEach((el) => {
          el.classList.toggle("is-focused", el.dataset.focusCitizen === this.focusedCitizenId);
        });
      } else if (target.dataset.focusMonument !== undefined) {
        this.onFocusMonument?.();
      } else if (target.dataset.downloadSaga !== undefined) {
        if (this.lastData) this.onDownloadSaga?.(this.lastData);
      } else if (target.dataset.exportDecisions !== undefined) {
        this.onExportDecisions?.();
      } else if (target.dataset.runWhatif !== undefined) {
        this.runWhatIfBranch();
      } else if (target.dataset.playWhatif !== undefined) {
        this.scrubIndex = null;
        this.lastBranch = null;
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        this.onPlayWhatIfFork?.(this.whatIfPolicy);
      } else if (target.dataset.copyCaption) {
        this.onCopyCaption?.(target.dataset.copyCaption);
      } else if (target.dataset.chronicleFilter) {
        this.filter = target.dataset.chronicleFilter as ChronicleFilter;
        this.render();
      }
    });
    this.body?.addEventListener("input", (event) => {
      const target = event.target as HTMLInputElement | null;
      if (target?.id === "history-scrubber") {
        const val = Number(target.value);
        const maxIdx = Math.max(0, (this.lastData?.checkpoints.length ?? 1) - 1);
        this.scrubIndex = val >= maxIdx ? null : val;
        this.lastBranch = null;
        this.render();
        this.body?.querySelector<HTMLInputElement>("#history-scrubber")?.focus();
      }
    });
    this.body?.addEventListener("change", (event) => {
      const target = event.target as HTMLSelectElement | null;
      if (target?.id === "whatif-policy") {
        this.whatIfPolicy = target.value as WhatIfPolicyId;
      }
    });
  }

  isOpen(): boolean {
    return this.open;
  }

  toggle(): void {
    this.setOpen(!this.open);
  }

  setOpen(open: boolean): void {
    const wasOpen = this.open;
    this.open = open;
    this.drawer?.classList.toggle("is-open", open);
    this.drawer?.setAttribute("aria-hidden", String(!open));
    if (this.drawer) this.drawer.inert = !open;
    this.toggleBtn?.classList.toggle("active", open);
    this.toggleBtn?.setAttribute("aria-expanded", String(open));
    if (open) {
      this.onOpen?.();
      this.render();
    } else if (wasOpen) {
      this.toggleBtn?.focus();
    }
  }

  update(data: ObserverPanelData): void {
    this.lastData = data;
    // Do not wipe innerHTML while the user is actively interacting with a slider/select inside the drawer.
    if (this.open && !(this.body && document.activeElement && this.body.contains(document.activeElement))) {
      this.render();
    }
  }

  showInspection(info: TileInspection): void {
    if (!this.inspector || !this.inspectorBody) return;
    const rows: string[] = [
      `<div class="insp-head"><strong>${esc(info.title)}</strong><span>${esc(info.coords)}</span></div>`,
      `<div class="insp-sub">${esc(info.subtitle)}</div>`,
    ];
    if (info.building) {
      rows.push(`<div class="insp-row"><span>Structure</span><b>${esc(info.building)}${info.staffing ? ` · ${esc(info.staffing)}` : ""}</b></div>`);
    }
    rows.push(`<div class="insp-row"><span>Claim</span><b>${esc(info.territory)}</b></div>`);
    if (info.resident) {
      rows.push(`<div class="insp-row"><span>Resident</span><b>${esc(info.resident)}</b></div>`);
    }
    if (info.history.length > 0) {
      rows.push(`<div class="insp-tags">${info.history.map((h) => `<span>${esc(h)}</span>`).join("")}</div>`);
    }
    this.inspectorBody.innerHTML = rows.join("");
    this.inspector.classList.add("is-open");
    this.inspector.setAttribute("aria-hidden", "false");
  }

  hideInspection(): void {
    this.inspector?.classList.remove("is-open");
    this.inspector?.setAttribute("aria-hidden", "true");
  }

  private render(): void {
    if (!this.body || !this.lastData) return;
    if (this.tab === "trends") this.renderTrends(this.lastData);
    else if (this.tab === "society") this.renderSociety(this.lastData);
    else if (this.tab === "eras") this.renderEras(this.lastData);
    else this.renderChronicle(this.lastData);
  }

  private renderTrends(data: ObserverPanelData): void {
    if (!this.body) return;
    const cps = data.checkpoints;
    const years = cps.length > 0 ? cps.map((c) => c.year) : [data.year];
    const snaps = cps.length > 0 ? cps.map((c) => c.snapshot) : [data.snapshot];

    const popSeries: SparkSeries[] = [
      { label: "People", color: "#7ce0c2", values: snaps.map((s) => s.demographics.children + s.demographics.adults + s.demographics.elders) },
      { label: "Capacity", color: "#8aa4b8", values: snaps.map((s) => s.populationCapacity), dashed: true },
    ];
    const storeSeries: SparkSeries[] = [
      { label: data.spacecraftMode ? "Nutrients" : "Food", color: "#7ce0c2", values: snaps.map((s) => s.stores.food) },
      { label: data.spacecraftMode ? "Materials" : "Wood", color: "#d4a574", values: snaps.map((s) => s.stores.wood) },
      { label: data.spacecraftMode ? "Research" : "Gold", color: "#f0d080", values: snaps.map((s) => s.stores.gold) },
    ];
    const ecoSeries: SparkSeries[] = [
      { label: "Soil", color: "#b7e08a", values: snaps.map((s) => s.ecology.soil * 100) },
      { label: "Forest", color: "#54c288", values: snaps.map((s) => s.ecology.forest * 100) },
      { label: "Water", color: "#6ec4f0", values: snaps.map((s) => s.ecology.water * 100) },
      { label: "Minerals", color: "#b8c4d4", values: snaps.map((s) => s.ecology.minerals * 100) },
      { label: "Disease", color: "#ff8c7a", values: snaps.map((s) => s.ecology.disease * 100), dashed: true },
    ];
    const mindSeries: SparkSeries[] = [
      { label: "Health", color: "#a8e6a3", values: snaps.map((s) => s.health * 100) },
      { label: "Stability", color: "#7ce0c2", values: snaps.map((s) => s.stability * 100) },
      { label: "Diversity", color: "#c4b4e8", values: snaps.map((s) => s.bioculturalDiversity * 100), dashed: true },
    ];

    const totalPop = Math.max(1, data.demographics.children + data.demographics.adults + data.demographics.elders);
    const pctC = (data.demographics.children / totalPop) * 100;
    const pctA = (data.demographics.adults / totalPop) * 100;
    const pctE = (data.demographics.elders / totalPop) * 100;

    const turningPoints: SparkMarker[] = data.events
      .filter((e) => e.kind === "milestone" || e.kind === "collapse" || e.kind === "renewal" || e.kind === "culture" || /wildfire|dilemma|decree|comet|eclipse|era/i.test(e.message))
      .slice(-12)
      .map((e) => ({
        year: e.year,
        color: e.kind === "collapse" ? "#ff8c7a" : e.kind === "culture" ? "#c4b4e8" : e.kind === "weather" ? "#f0a060" : "#f0d080",
        label: e.message,
      }));

    const shareCaption = data.seed !== undefined
      ? formatDailyShareCaption(data.year, data.snapshot.era, data.demographics.children + data.demographics.adults + data.demographics.elders, data.seed)
      : null;

    this.body.innerHTML = `
      ${shareCaption ? `<div class="share-caption-bar"><span>${esc(shareCaption)}</span><button type="button" class="drawer-export-btn" data-copy-caption="${esc(shareCaption)}">Copy</button></div>` : ""}
      <div class="panel-card">
        <div class="panel-card-title">Generations · ${data.demographics.children + data.demographics.adults + data.demographics.elders} / ${data.housing} housing</div>
        <div class="demo-bar" role="img" aria-label="Generations: ${data.demographics.children} children, ${data.demographics.adults} working adults, ${data.demographics.elders} elders" title="Children ${data.demographics.children}, Working Adults ${data.demographics.adults}, Elders ${data.demographics.elders}">
          <span class="demo-c" style="width:${pctC.toFixed(1)}%"></span>
          <span class="demo-a" style="width:${pctA.toFixed(1)}%"></span>
          <span class="demo-e" style="width:${pctE.toFixed(1)}%"></span>
        </div>
        <div class="demo-labels">
          <span>Children <b>${data.demographics.children}</b></span>
          <span>Adults <b>${data.demographics.adults}</b></span>
          <span>Elders <b>${data.demographics.elders}</b></span>
        </div>
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Population & Carrying Capacity${turningPoints.length > 0 ? " · hover dots for turning points" : ""}</div>
        ${renderSparklineSvg(popSeries, years, "Population and carrying capacity over time", undefined, turningPoints)}
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Economy & Stockpiles</div>
        ${renderSparklineSvg(storeSeries, years, "Economy and resource stockpiles over time", undefined, turningPoints)}
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Living Land & Disease (%)</div>
        ${renderSparklineSvg(ecoSeries, years, "Ecology and disease percentages over time", 100, turningPoints)}
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Health, Stability & Biocultural Diversity (%)</div>
        ${renderSparklineSvg(mindSeries, years, "Health, stability, and biocultural diversity over time", 100, turningPoints)}
      </div>
    `;
  }

  private renderSociety(data: ObserverPanelData): void {
    if (!this.body) return;
    const snap = data.snapshot;
    const traits = snap.culture.traits;
    const traitRows = ([
      ["Cooperation", traits.cooperation, "#7ce0c2"],
      ["Curiosity", traits.curiosity, "#7ec4f8"],
      ["Mobility", traits.mobility, "#f0d080"],
      ["Stewardship", traits.stewardship, "#a8e6a3"],
      ["Resilience", traits.resilience, "#c4b4e8"],
    ] as const)
      .map(([name, val, color]) => `
        <div class="trait-row">
          <span>${name}</span>
          <div class="trait-track"><i style="width:${Math.round(val * 100)}%;background:${color}"></i></div>
          <b>${Math.round(val * 100)}</b>
        </div>
      `)
      .join("");

    const blocs = computeCouncilBlocs(data.notables, snap.institutions);
    const blocRows = blocs
      .map((b) => `
        <div class="bloc-row">
          <div class="bloc-head">
            <strong>${esc(b.name)}${b.isMajority ? ` <em class="bloc-maj">Majority</em>` : ""}</strong>
            <span>${b.share}%</span>
          </div>
          <div class="bloc-bar"><span class="bloc-fill" style="width:${b.share}%;background:${b.color}"></span></div>
          ${b.dynasties.length > 0 ? `<div class="bloc-dynasties">${esc(b.dynasties.join(" · "))}</div>` : ""}
        </div>
      `)
      .join("");

    const institutions = snap.institutions.forms.length > 0
      ? snap.institutions.forms.map((f) => `<span class="pill pill-inst">${esc(f)}</span>`).join("")
      : `<span class="muted-note">Informal customs</span>`;

    const innovations = snap.innovations.techniques.length > 0
      ? snap.innovations.techniques.map((t) => `<span class="pill pill-tech">${esc(t.replaceAll("-", " "))}</span>`).join("")
      : `<span class="muted-note">No formal techniques yet</span>`;

    const practices = snap.culture.practices.length > 0
      ? snap.culture.practices
          .slice(-6)
          .reverse()
          .map((p) => `<li><strong>${esc(p.name)}</strong><span>Y${Math.floor(p.discoveredDay / 12) + 1}</span></li>`)
          .join("")
      : `<li class="muted-note">Practices emerge from lived land and crisis.</li>`;

    const neighborRows = data.neighbors.length > 0
      ? data.neighbors
          .map((n) => {
            const rel = relationLabel(n.relation);
            return `
              <button type="button" class="neighbor-row" data-focus-society="${esc(n.id)}">
                <div><strong>${esc(n.name)}</strong><span>${esc(n.era)} · ${n.people} people${n.hasTradeRoute ? " · Trade route" : ""}</span></div>
                <em class="rel-badge ${rel.cls}">${rel.text}</em>
              </button>
            `;
          })
          .join("")
      : `<div class="muted-note">No neighboring societies discovered yet.</div>`;

    const flags: string[] = [];
    if (data.celestialEvent) flags.push(`Celestial spectacle: ${data.celestialEvent}`);
    if (snap.originCrisis) flags.push(`Origin chapter: ${snap.originCrisis.outcome} (Y${snap.originCrisis.year})`);
    if (snap.pandemic && !snap.pandemic.resolved) flags.push(`Active pandemic (virulence ${Math.round(snap.pandemic.virulence * 100)}%)`);
    if (snap.alienContact) flags.push(`Signal contact: ${snap.alienContact.phase}${snap.alienContact.outcome ? ` · ${snap.alienContact.outcome}` : ""}`);

    const notableRows = data.notables.length > 0
      ? data.notables
          .map((n) => `
            <button type="button" class="notable-row ${this.focusedCitizenId === n.id ? "is-focused" : ""}" data-focus-citizen="${esc(n.id)}" title="Click to focus 3D camera on ${esc(n.name)}'s Dynasty Beacon">
              <div class="notable-head"><strong>${esc(n.name)}${n.house ? ` <em class="house-tag">${esc(n.house)}${(n.generation ?? 1) > 1 ? ` · Gen ${n.generation}` : ""}</em>` : ""}</strong><span>${esc(n.title)} · age ${n.age} · ⌖</span></div>
              <div class="notable-story">${esc(n.story)}</div>
              ${n.ethos ? `<div class="notable-ethos"><span>Coop ${n.ethos.cooperation}%</span><span>Reserve ${n.ethos.reserve}%</span><span>Steward ${n.ethos.stewardship}%</span></div>` : ""}
            </button>
          `)
          .join("")
      : `<div class="muted-note">Notable citizens emerge as the settlement matures.</div>`;

    const ancestorRows = data.ancestors.length > 0
      ? `<div class="ancestor-list">${data.ancestors.map((a) => `<span>${esc(a.name)} · ${esc(a.title)} (Y${a.notedYear}–Y${a.passedYear ?? data.year})</span>`).join("")}</div>`
      : "";

    const shareCaption = data.seed !== undefined
      ? formatDailyShareCaption(data.year, data.snapshot.era, data.demographics.children + data.demographics.adults + data.demographics.elders, data.seed)
      : null;

    this.body.innerHTML = `
      ${shareCaption ? `<div class="share-caption-bar"><span>${esc(shareCaption)}</span><button type="button" class="drawer-export-btn" data-copy-caption="${esc(shareCaption)}">Copy</button></div>` : ""}
      <div class="panel-card">
        <div class="panel-card-title profile-title-row">
          <span>Civilization Profile</span>
          ${data.atmosphereMood ? `<span class="mood-pill" style="border-color:#${(data.atmosphereHex ?? 0x7ce0c2).toString(16).padStart(6, "0")}55;color:#${(data.atmosphereHex ?? 0x7ce0c2).toString(16).padStart(6, "0")}">${esc(data.atmosphereMood)}</span>` : ""}
        </div>
        <div class="profile-grid">
          <div><span>Era</span><b>${esc(snap.era)}</b></div>
          <div><span>Climate</span><b>${esc(snap.climate.regime)}</b></div>
          <div><span>Knowledge</span><b>${Math.round(snap.knowledge)}</b></div>
          <div><span>Sky</span><b>${esc(data.spacecraftMode ? "Deep Space" : data.moonPhase)}</b></div>
        </div>
        ${flags.length > 0 ? `<div class="profile-flags">${flags.map((f) => `<div>${esc(f)}</div>`).join("")}</div>` : ""}
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Notable Citizens (${data.notables.length}) · click to visit</div>
        <div class="notable-list">${notableRows}</div>
        ${ancestorRows}
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Cultural Character</div>
        ${traitRows}
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Rival Council Blocs</div>
        <div class="bloc-list">${blocRows}</div>
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Institutions (Legitimacy ${Math.round(snap.institutions.legitimacy * 100)}%)</div>
        <div class="muted-note" style="margin-bottom:6px">${esc(politicalSummary(snap.institutions))}</div>
        <div class="pill-wrap">${institutions}</div>
        <div class="panel-card-title" style="margin-top:10px">Innovations</div>
        <div class="pill-wrap">${innovations}</div>
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Living Practices (${snap.culture.practices.length})</div>
        <ul class="practice-list">${practices}</ul>
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Neighboring Societies (${data.neighbors.length}) · click to visit</div>
        <div class="neighbor-list">${neighborRows}</div>
      </div>
    `;
  }

  private renderEras(data: ObserverPanelData): void {
    if (!this.body) return;
    const currentEra = data.snapshot.era;
    const monument = ERA_MONUMENT_TITLES[currentEra];

    // Build chronological epoch spans from recorded checkpoints + current snapshot.
    type EpochRecap = {
      era: EvolutionEra;
      startYear: number;
      endYear: number;
      peakPop: number;
      peakKnowledge: number;
      practice: string;
    };
    const epochs: EpochRecap[] = [];
    const reached = new Set<EvolutionEra>([currentEra]);
    const timeline = data.checkpoints.length > 0
      ? data.checkpoints
      : [{ year: data.year, snapshot: data.snapshot }];

    for (const cp of timeline) {
      const era = cp.snapshot.era;
      reached.add(era);
      const pop = cp.snapshot.demographics.children + cp.snapshot.demographics.adults + cp.snapshot.demographics.elders;
      const last = epochs[epochs.length - 1];
      if (!last || last.era !== era) {
        epochs.push({
          era,
          startYear: cp.year,
          endYear: cp.year,
          peakPop: pop,
          peakKnowledge: cp.snapshot.knowledge,
          practice: cp.snapshot.culture.practices.at(-1)?.name ?? "founding custom",
        });
      } else {
        last.endYear = cp.year;
        if (pop > last.peakPop) last.peakPop = pop;
        if (cp.snapshot.knowledge > last.peakKnowledge) last.peakKnowledge = cp.snapshot.knowledge;
        const latestPractice = cp.snapshot.culture.practices.at(-1)?.name;
        if (latestPractice) last.practice = latestPractice;
      }
    }

    const journeyStrip = EVOLUTION_ERAS.map((era) => {
      const isCurrent = era === currentEra;
      const isReached = reached.has(era);
      const cls = isCurrent ? "era-node is-current" : isReached ? "era-node is-reached" : "era-node";
      return `<span class="${cls}">${esc(era)}</span>`;
    }).join("");

    const epochCards = epochs
      .slice()
      .reverse()
      .map((ep) => {
        const info = ERA_MONUMENT_TITLES[ep.era];
        const highlights = data.events
          .filter((e) => e.year >= ep.startYear && e.year <= Math.max(ep.endYear, ep.startYear + 1) && (e.kind === "milestone" || e.kind === "founding" || e.kind === "collapse" || e.kind === "culture"))
          .slice(-2)
          .map((e) => `<li><span class="feed-time">Y${e.year}</span> ${esc(e.message)}</li>`)
          .join("");
        return `
          <div class="epoch-card ${ep.era === currentEra ? "is-current" : ""}">
            <div class="epoch-head">
              <strong>${esc(ep.era)} · ${esc(info.name)}</strong>
              <span>Y${ep.startYear}${ep.endYear > ep.startYear ? `–Y${ep.endYear}` : ""}</span>
            </div>
            <div class="epoch-meta">Peak ${ep.peakPop} people · Knowledge ${Math.round(ep.peakKnowledge)} · ${esc(ep.practice)}</div>
            ${highlights ? `<ul class="epoch-highlights">${highlights}</ul>` : ""}
          </div>
        `;
      })
      .join("");

    const cps = data.checkpoints;
    const maxIdx = Math.max(0, cps.length - 1);
    const activeIdx = this.scrubIndex === null ? maxIdx : Math.max(0, Math.min(maxIdx, this.scrubIndex));
    const activeCp = cps[activeIdx];
    const scrubbedSnap = activeCp?.snapshot ?? data.snapshot;
    const scrubbedYear = activeCp?.year ?? data.year;
    const scrubbedPop = scrubbedSnap.demographics.children + scrubbedSnap.demographics.adults + scrubbedSnap.demographics.elders;
    const causalEvents = data.events
      .filter((e) => Math.abs(e.year - scrubbedYear) <= 1)
      .slice(-3)
      .map((e) => `<li><span class="feed-time">Y${e.year}</span> ${esc(e.message)}</li>`)
      .join("");
    const policyOptions = WHAT_IF_POLICIES
      .map((p) => `<option value="${p.id}"${p.id === this.whatIfPolicy ? " selected" : ""}>${esc(p.label)}</option>`)
      .join("");
    const branchDiffPills = this.lastBranch
      ? buildCausalDiff(this.lastBranch)
          .map((p) => `<span class="diff-pill diff-${p.tone}"><b>${esc(p.label)}</b> ${esc(p.deltaText)}</span>`)
          .join("")
      : "";
    const branchHtml = this.lastBranch ? `
      <div class="whatif-result">
        <div class="whatif-title">Alternate History from Y${this.lastBranch.fromYear} (+${this.lastBranch.yearsSimulated} yr → Y${this.lastBranch.alternate.endYear})</div>
        <div class="whatif-diff-pills">${branchDiffPills}</div>
        <div class="whatif-grid">
          <span></span><b>${esc(this.lastBranch.baseline.label)}</b><b>${esc(this.lastBranch.alternate.label)}</b>
          <span>Era</span><span>${esc(this.lastBranch.baseline.era)}</span><span class="whatif-hi">${esc(this.lastBranch.alternate.era)}</span>
          <span>Pop Cap</span><span>${this.lastBranch.baseline.populationCapacity}</span><span class="whatif-hi">${this.lastBranch.alternate.populationCapacity}</span>
          <span>Knowledge</span><span>${this.lastBranch.baseline.knowledge}</span><span class="whatif-hi">${this.lastBranch.alternate.knowledge}</span>
          <span>Soil / Forest</span><span>${this.lastBranch.baseline.soil}% / ${this.lastBranch.baseline.forest}%</span><span class="whatif-hi">${this.lastBranch.alternate.soil}% / ${this.lastBranch.alternate.forest}%</span>
          <span>Health / Stab</span><span>${this.lastBranch.baseline.health}% / ${this.lastBranch.baseline.stability}%</span><span class="whatif-hi">${this.lastBranch.alternate.health}% / ${this.lastBranch.alternate.stability}%</span>
        </div>
      </div>
    ` : "";

    const strataLayers = data.strata ?? [];
    const strataCards = strataLayers.length > 0
      ? strataLayers
          .slice(0, 8)
          .map((s) => `
            <div class="stratum-row">
              <div class="stratum-head">
                <strong>L${s.depth} · ${esc(s.title)}</strong>
                <span>Y${s.year} · ${esc(s.era)}</span>
              </div>
              <div class="stratum-relic">Relic: ${esc(s.relic)}</div>
              <div class="stratum-legend">${esc(s.legend)}</div>
            </div>
          `)
          .join("") + (strataLayers.length > 8 ? `<div class="muted-note">+${strataLayers.length - 8} deeper buried layers in chronicle archive</div>` : "")
      : `<div class="muted-note">Buried strata accumulate as eras rise, decrees are carved, and crises pass.</div>`;

    const shareCaption = data.seed !== undefined
      ? formatDailyShareCaption(data.year, data.snapshot.era, data.demographics.children + data.demographics.adults + data.demographics.elders, data.seed)
      : null;

    this.body.innerHTML = `
      ${shareCaption ? `<div class="share-caption-bar"><span>${esc(shareCaption)}</span><button type="button" class="drawer-export-btn" data-copy-caption="${esc(shareCaption)}">Copy</button></div>` : ""}
      <div class="panel-card">
        <div class="monument-banner">
          <div>
            <div class="panel-card-title">Current Era Landmark</div>
            <strong class="monument-name">${esc(monument.name)}</strong>
            <div class="monument-sub">${esc(monument.subtitle)}</div>
          </div>
          <button type="button" class="visit-monument" data-focus-monument="true">Visit</button>
        </div>
        <div class="era-journey">${journeyStrip}</div>
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Stratigraphic Archive (${strataLayers.length} layers)</div>
        <div class="strata-list">${strataCards}</div>
      </div>
      <div class="panel-card">
        <div class="panel-card-title">History Scrubber &amp; What-If Lab · Y${scrubbedYear}</div>
        ${cps.length > 1 ? `<input id="history-scrubber" class="history-scrubber" type="range" min="0" max="${maxIdx}" value="${activeIdx}" aria-label="Scrub historical checkpoint year" aria-valuetext="Year ${scrubbedYear}, ${esc(scrubbedSnap.era)}" />` : ""}
        <div class="scrub-summary"><b>${esc(scrubbedSnap.era)}</b> · ${scrubbedPop} people · Food ${Math.floor(scrubbedSnap.stores.food)} · Knowledge ${Math.round(scrubbedSnap.knowledge)} · Soil ${Math.round(scrubbedSnap.ecology.soil * 100)}%</div>
        ${causalEvents ? `<ul class="epoch-highlights">${causalEvents}</ul>` : ""}
        <div class="whatif-controls">
          <select id="whatif-policy" aria-label="Alternate history policy">${policyOptions}</select>
          <button type="button" class="visit-monument" data-run-whatif="true" ${activeCp?.snapshot.continuation ? "" : "disabled"}>Preview +25 yr</button>
          <button type="button" class="visit-monument" data-play-whatif="true" title="Fork your current live settlement into a playable alternate branch">Play Fork</button>
        </div>
        ${branchHtml}
      </div>
      <div class="panel-card">
        <div class="panel-card-title">Civilization Epochs (${epochs.length})</div>
        <div class="epoch-list">${epochCards}</div>
      </div>
    `;
  }

  private runWhatIfBranch(): void {
    if (!this.lastData) return;
    const cps = this.lastData.checkpoints;
    const maxIdx = Math.max(0, cps.length - 1);
    const activeIdx = this.scrubIndex === null ? maxIdx : Math.max(0, Math.min(maxIdx, this.scrubIndex));
    const cp = cps[activeIdx];
    if (!cp?.snapshot.continuation) return;
    this.lastBranch = simulateAlternateHistory(
      cp.snapshot,
      this.whatIfPolicy,
      25,
      this.lastData.origin as import("./config.ts").Origin,
    );
    this.render();
  }

  private renderChronicle(data: ObserverPanelData): void {
    if (!this.body) return;
    const filters: { id: ChronicleFilter; label: string }[] = [
      { id: "all", label: "All" },
      { id: "milestone", label: "Milestones" },
      { id: "trade", label: "Trade" },
      { id: "culture", label: "Culture" },
      { id: "construction", label: "Build" },
      { id: "weather", label: "Weather" },
      { id: "collapse", label: "Crises" },
    ];
    const matches = (kind: ChronicleEventKind): boolean => {
      if (this.filter === "all") return true;
      if (this.filter === "milestone") return kind === "milestone" || kind === "founding" || kind === "discovery";
      if (this.filter === "collapse") return kind === "collapse" || kind === "renewal";
      return kind === this.filter;
    };
    const filtered = data.events.filter((e) => matches(e.kind)).slice(-120).reverse();

    const chips = filters
      .map((f) => `<button type="button" class="filter-chip ${this.filter === f.id ? "active" : ""}" aria-pressed="${this.filter === f.id}" data-chronicle-filter="${f.id}">${f.label}</button>`)
      .join("");
    const items = filtered.length > 0
      ? filtered.map((e) => `<li class="feed-${e.kind}"><span class="feed-time">Y${e.year}</span> ${esc(e.message)}</li>`).join("")
      : `<li class="muted-note">No recorded events in this category yet.</li>`;

    this.body.innerHTML = `
      <div class="chronicle-toolbar">
        <div class="filter-bar">${chips}</div>
        <div class="chronicle-actions">
          <button type="button" class="visit-monument" data-export-decisions="true" title="Export resolved dilemma decision cases as portable JSON">Cases (${data.decisionCasesCount ?? 0})</button>
          <button type="button" class="visit-monument" data-download-saga="true" title="Download full Markdown history booklet">Saga (.md)</button>
        </div>
      </div>
      <ol class="chronicle-list">${items}</ol>
    `;
  }
}

export function buildNeighborSummaries(
  societies: Iterable<Society>,
  peopleCount: (islandId: string) => number,
  hasTradeRoute: (islandId: string) => boolean,
): NeighborSummary[] {
  const list: NeighborSummary[] = [];
  for (const s of societies) {
    list.push({
      id: s.islandId,
      name: s.name,
      era: s.era,
      people: peopleCount(s.islandId),
      relation: s.relation,
      hasTradeRoute: hasTradeRoute(s.islandId),
      diplomacyStatus: s.diplomacy.treaty,
    });
  }
  return list.sort((a, b) => b.relation - a.relation);
}

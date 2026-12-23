import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { SimulationEngine } from "../src/simulation/engine.ts";
import { WORLD_PRESETS, type WorldPreset } from "../src/presets.ts";
import { emptyCounts } from "../src/ai.ts";
import { ecologicalHealthVerdict } from "../src/saga-export.ts";
import type { SimulationInputs } from "../src/simulation/types.ts";

export type DashboardSample = {
  year: number;
  era: string;
  popCap: number;
  knowledge: number;
  soil: number;
  forest: number;
  disease: number;
  health: number;
  stability: number;
  legitimacy: number;
  food: number;
  gold: number;
  practices: number;
  techniques: number;
};

export type DashboardMarker = {
  year: number;
  label: string;
  color: string;
};

export type PresetDashboardSeries = {
  id: string;
  name: string;
  tagline: string;
  seed: number;
  origin: string;
  archetype: string;
  ecologicalVerdict: string;
  markers: DashboardMarker[];
  samples: DashboardSample[];
};

function inputsForPreset(preset: WorldPreset): SimulationInputs {
  const cfg = preset.config;
  const buildings = {
    ...emptyCounts(),
    hut: cfg.origin === "city" ? 6 : 3,
    farm: cfg.origin === "farmers" ? 3 : 2,
    fishery: cfg.archetype === "archipelago" ? 2 : 1,
    lumber: 1,
    market: cfg.origin === "city" ? 2 : 1,
    mine: cfg.archetype === "frontier" ? 2 : 0,
    shrine: 1,
  };
  const pop = cfg.origin === "city" ? 12 : 8;
  return {
    deltaDays: 6,
    population: pop,
    housing: buildings.hut * 2 + 2,
    annualProduction: {
      food: buildings.farm * 7.5 + buildings.fishery * 8,
      wood: buildings.lumber * 5,
      gold: buildings.market * 5 + buildings.mine * 6 + 3,
    },
    buildings,
    moodPressure: 0.08,
    infrastructure: {
      roads: 3,
      ports: cfg.archetype === "archipelago" ? 2 : 1,
      tradeRoutes: cfg.archetype === "archipelago" ? 2 : 1,
    },
    disruption: "none",
    fidelity: "remote",
    origin: cfg.origin,
    demographics: {
      children: Math.floor(pop * 0.25),
      adults: Math.ceil(pop * 0.6),
      elders: Math.max(0, pop - Math.floor(pop * 0.25) - Math.ceil(pop * 0.6)),
    },
  };
}

/** Run all 4 curated world presets deterministically and collect sampled metrics + turning points. */
export function collectPresetDashboardData(years = 200, sampleEvery = 10): PresetDashboardSeries[] {
  const safeYears = Math.max(10, Math.min(1000, Math.round(years)));
  const stride = Math.max(1, Math.round(sampleEvery));
  const results: PresetDashboardSeries[] = [];

  for (const preset of WORLD_PRESETS) {
    const cfg = preset.config;
    const startStores = cfg.resources === "lean"
      ? { food: 18, wood: 12, gold: 40 }
      : cfg.resources === "abundant"
        ? { food: 42, wood: 32, gold: 120 }
        : { food: 26, wood: 18, gold: 76 };
    const startKnowledge = cfg.technology === "advanced" ? 90 : cfg.technology === "developing" ? 30 : 4;
    const engine = new SimulationEngine(cfg.seed, startStores, startKnowledge);
    const inputs = inputsForPreset(preset);

    const samples: DashboardSample[] = [];
    const markers: DashboardMarker[] = [];
    let prevEra = engine.snapshot.era;
    let peakDiseaseNoted = false;

    for (let year = 1; year <= safeYears; year += 1) {
      engine.advance(inputs);
      engine.advance(inputs);
      const s = engine.snapshot;

      if (s.era !== prevEra) {
        markers.push({ year, label: `Entered ${s.era} era`, color: "#f0c96e" });
        prevEra = s.era;
      }
      if (!peakDiseaseNoted && s.ecology.disease >= 0.35) {
        markers.push({ year, label: `Endemic wave (${Math.round(s.ecology.disease * 100)}% disease)`, color: "#ff8c7a" });
        peakDiseaseNoted = true;
      }

      if (year === 1 || year % stride === 0 || year === safeYears) {
        samples.push({
          year,
          era: s.era,
          popCap: Math.round(s.populationCapacity),
          knowledge: Math.round(s.knowledge),
          soil: Math.round(s.ecology.soil * 100),
          forest: Math.round(s.ecology.forest * 100),
          disease: Math.round(s.ecology.disease * 100),
          health: Math.round(s.health * 100),
          stability: Math.round(s.stability * 100),
          legitimacy: Math.round(s.institutions.legitimacy * 100),
          food: Math.round(s.stores.food),
          gold: Math.round(s.stores.gold),
          practices: s.culture.practices.length,
          techniques: s.innovations.techniques.length,
        });
      }
    }

    const endSnap = engine.snapshot;
    results.push({
      id: preset.id,
      name: preset.name,
      tagline: preset.tagline,
      seed: cfg.seed,
      origin: cfg.origin,
      archetype: cfg.archetype,
      ecologicalVerdict: ecologicalHealthVerdict(endSnap.ecology.soil, endSnap.ecology.forest, endSnap.ecology.disease),
      markers: markers.slice(0, 10),
      samples,
    });
  }

  return results;
}

/** Render a self-contained interactive HTML Observatory Dashboard for the collected preset series. */
export function renderDashboardHtml(series: readonly PresetDashboardSeries[], years = 200): string {
  const safeJson = JSON.stringify(series).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Tiny Civilization — ${years}-Year Observatory Dashboard</title>
<style>
  :root {
    --bg: #081016; --card: rgba(16, 28, 36, 0.88); --border: rgba(124, 224, 194, 0.22);
    --ink: #eef4f0; --muted: #93a8a1; --accent: #7ce0c2; --gold: #f0c96e; --coral: #ff8c7a; --violet: #c4b4e8; --sky: #7cc4ff;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", system-ui, sans-serif; background: radial-gradient(circle at 20% 0%, #102530, var(--bg) 60%); color: var(--ink); padding: 28px; min-height: 100vh; }
  header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 22px; }
  h1 { margin: 0; font-family: "Iowan Old Style", Palatino, Georgia, serif; font-size: 26px; letter-spacing: 0.01em; }
  .subtitle { color: var(--muted); font-size: 13px; }
  .preset-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
  .tab { border: 1px solid var(--border); background: rgba(255,255,255,0.04); color: var(--ink); border-radius: 999px; padding: 8px 14px; font: 600 12px/1 inherit; cursor: pointer; transition: all 140ms ease; }
  .tab:hover { border-color: var(--accent); }
  .tab.active { background: rgba(124,224,194,0.2); border-color: var(--accent); color: #e6fff7; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(155px, 1fr)); gap: 12px; margin-bottom: 18px; }
  .kpi { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; }
  .kpi-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
  .kpi-val { font-size: 24px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
  .kpi-sub { font-size: 11px; color: var(--accent); margin-top: 2px; }
  .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 16px; margin-bottom: 18px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 16px 18px; }
  .card h2 { margin: 0 0 10px; font-size: 14px; font-weight: 600; color: var(--ink); display: flex; justify-content: space-between; align-items: center; }
  .legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 11px; color: var(--muted); margin-top: 8px; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 5px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid rgba(255,255,255,0.07); }
  th { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; background: rgba(124,224,194,0.16); color: var(--accent); border: 1px solid rgba(124,224,194,0.3); }
</style>
</head>
<body>
  <header>
    <div>
      <h1>Tiny Civilization · ${years}-Year Observatory Dashboard</h1>
      <div class="subtitle">Deterministic multi-preset sweep generated by <code>npm run dashboard</code></div>
    </div>
    <div id="seed-pill" class="badge"></div>
  </header>

  <div class="preset-tabs" id="tabs" role="tablist" aria-label="Curated world presets"></div>
  <div class="kpi-grid" id="kpis"></div>

  <div class="charts">
    <div class="card"><h2>Knowledge &amp; Carrying Capacity <span class="subtitle">Y1 → Y${years}</span></h2><div id="chart-growth"></div></div>
    <div class="card"><h2>Living Land &amp; Disease (%) <span class="subtitle">Soil · Canopy · Disease</span></h2><div id="chart-eco"></div></div>
    <div class="card"><h2>Society Health, Stability &amp; Legitimacy (%) <span class="subtitle">Governance</span></h2><div id="chart-gov"></div></div>
    <div class="card"><h2>Stockpiles (Food &amp; Gold) <span class="subtitle">Economy</span></h2><div id="chart-econ"></div></div>
  </div>

  <div class="card">
    <h2>All 4 Curated Presets — Year ${years} Ecological &amp; Civilization Summary</h2>
    <table id="compare"></table>
  </div>

<script>
const DATA = ${safeJson};
let activeId = DATA[0]?.id ?? "";

function esc(text) {
  return String(text).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function svgChart(samples, markers, series, fixedMax) {
  const W = 520, H = 190, pL = 36, pR = 14, pT = 14, pB = 26;
  const iW = W - pL - pR, iH = H - pT - pB;
  const maxV = fixedMax ?? Math.max(10, ...series.flatMap(s => samples.map(d => d[s.key]))) * 1.08;
  const years = samples.map(d => d.year);
  const startYear = years[0] ?? 1;
  const endYear = years[years.length - 1] ?? startYear;
  const xForYear = (yr) => {
    if (samples.length <= 1) return pL + iW / 2;
    let hi = years.findIndex(y => y >= yr);
    if (hi <= 0) return pL;
    const lo = hi - 1;
    const frac = years[hi] === years[lo] ? 0 : Math.max(0, Math.min(1, (yr - years[lo]) / (years[hi] - years[lo])));
    return pL + ((lo + frac) / (samples.length - 1)) * iW;
  };
  const grid = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const y = (pT + iH * (1 - f)).toFixed(1);
    return \`<line x1="\${pL}" y1="\${y}" x2="\${W-pR}" y2="\${y}" stroke="rgba(255,255,255,0.08)" />
            <text x="\${pL-6}" y="\${Number(y)+3}" text-anchor="end" fill="#88a098" font-size="10">\${Math.round(maxV * f)}</text>\`;
  }).join("");
  const lines = series.map(s => {
    const pts = samples.map((d, idx) => {
      const x = pL + (idx / Math.max(1, samples.length - 1)) * iW;
      const y = pT + iH * (1 - Math.min(1, d[s.key] / maxV));
      return \`\${x.toFixed(1)},\${y.toFixed(1)}\`;
    }).join(" ");
    return \`<polyline fill="none" stroke="\${s.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="\${pts}" />\`;
  }).join("");
  const markerSvg = (markers || []).filter(m => m.year >= startYear && m.year <= endYear).map(m => {
    const x = xForYear(m.year).toFixed(1);
    return \`<g><line x1="\${x}" y1="\${pT}" x2="\${x}" y2="\${pT + iH}" stroke="\${m.color}" stroke-opacity="0.4" stroke-dasharray="3 3" />
      <circle cx="\${x}" cy="\${pT + 5}" r="3.5" fill="\${m.color}"><title>Y\${m.year}: \${esc(m.label)}</title></circle></g>\`;
  }).join("");
  const xTicks = [0, Math.floor(samples.length/2), samples.length - 1].map(idx => {
    const x = (pL + (idx / Math.max(1, samples.length - 1)) * iW).toFixed(1);
    return \`<text x="\${x}" y="\${H-6}" text-anchor="middle" fill="#88a098" font-size="10">Y\${samples[idx].year}</text>\`;
  }).join("");
  const legend = series.map(s => \`<span><i class="dot" style="background:\${s.color}"></i>\${esc(s.label)}</span>\`).join("");
  return \`<svg viewBox="0 0 \${W} \${H}" width="100%" height="190">\${grid}\${lines}\${markerSvg}\${xTicks}</svg><div class="legend">\${legend}</div>\`;
}

function render() {
  const cur = DATA.find(d => d.id === activeId) || DATA[0];
  if (!cur) return;
  const last = cur.samples[cur.samples.length - 1];
  document.getElementById("seed-pill").textContent = \`Seed #\${cur.seed} · \${cur.origin} · \${cur.archetype}\`;

  document.getElementById("tabs").innerHTML = DATA.map(d =>
    \`<button role="tab" aria-selected="\${d.id === cur.id}" class="tab \${d.id === cur.id ? "active" : ""}" onclick="selectPreset('\${esc(d.id)}')">\${esc(d.name)}</button>\`
  ).join("");

  document.getElementById("kpis").innerHTML = [
    ["Era (Y" + last.year + ")", last.era, cur.tagline],
    ["Knowledge", last.knowledge, \`\${last.techniques} techniques · \${last.practices} practices\`],
    ["Living Land (" + cur.ecologicalVerdict + ")", \`\${last.soil}% / \${last.forest}%\`, \`Soil / Canopy · Disease \${last.disease}%\`],
    ["Health & Stability", \`\${last.health}% / \${last.stability}%\`, \`Legitimacy \${last.legitimacy}%\`],
    ["Stockpiles", \`\${last.food} food\`, \`\${last.gold} gold · Pop Cap \${last.popCap}\`],
  ].map(([l, v, s]) => \`<div class="kpi"><div class="kpi-label">\${esc(l)}</div><div class="kpi-val">\${esc(v)}</div><div class="kpi-sub">\${esc(s)}</div></div>\`).join("");

  document.getElementById("chart-growth").innerHTML = svgChart(cur.samples, cur.markers, [
    { key: "knowledge", label: "Knowledge", color: "#c4b4e8" },
    { key: "popCap", label: "Carrying Capacity", color: "#7ce0c2" },
  ]);
  document.getElementById("chart-eco").innerHTML = svgChart(cur.samples, cur.markers, [
    { key: "soil", label: "Soil %", color: "#f0c96e" },
    { key: "forest", label: "Forest Canopy %", color: "#7ce0c2" },
    { key: "disease", label: "Disease %", color: "#ff8c7a" },
  ], 100);
  document.getElementById("chart-gov").innerHTML = svgChart(cur.samples, cur.markers, [
    { key: "health", label: "Health %", color: "#7ce0c2" },
    { key: "stability", label: "Stability %", color: "#7cc4ff" },
    { key: "legitimacy", label: "Legitimacy %", color: "#f0c96e" },
  ], 100);
  document.getElementById("chart-econ").innerHTML = svgChart(cur.samples, cur.markers, [
    { key: "food", label: "Food", color: "#7ce0c2" },
    { key: "gold", label: "Gold", color: "#f0c96e" },
  ]);

  document.getElementById("compare").innerHTML = \`
    <thead><tr><th>Preset</th><th>Seed</th><th>Era</th><th>Ecology</th><th>Knowledge</th><th>Soil / Forest</th><th>Disease</th><th>Legitimacy</th><th>Food / Gold</th></tr></thead>
    <tbody>\${DATA.map(d => {
      const f = d.samples[d.samples.length - 1];
      return \`<tr><td><b>\${esc(d.name)}</b></td><td>#\${d.seed}</td><td><span class="badge">\${esc(f.era)}</span></td><td>\${esc(d.ecologicalVerdict)}</td><td>\${f.knowledge}</td><td>\${f.soil}% / \${f.forest}%</td><td>\${f.disease}%</td><td>\${f.legitimacy}%</td><td>\${f.food} / \${f.gold}</td></tr>\`;
    }).join("")}</tbody>\`;
}

window.selectPreset = (id) => { activeId = id; render(); };
render();
</script>
</body>
</html>`;
}

function runCli(): void {
  const years = 200;
  const series = collectPresetDashboardData(years, 10);
  const outDir = path.resolve(process.cwd(), "reports");
  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, "dashboard.html");
  const jsonPath = path.join(outDir, "dashboard-data.json");
  fs.writeFileSync(htmlPath, renderDashboardHtml(series, years), "utf8");
  fs.writeFileSync(jsonPath, JSON.stringify(series, null, 2), "utf8");
  console.log(`Generated ${htmlPath}`);
  for (const r of series) {
    const f = r.samples[r.samples.length - 1]!;
    console.log(
      `${r.name.padEnd(24)} | Seed #${String(r.seed).padEnd(6)} | Era=${f.era.padEnd(10)} | Eco=${r.ecologicalVerdict.padEnd(8)} | Know=${String(f.knowledge).padStart(4)} | Soil=${f.soil}% | Forest=${f.forest}% | Dis=${f.disease}%`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runCli();
}

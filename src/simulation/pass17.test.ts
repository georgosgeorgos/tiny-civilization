import assert from "node:assert/strict";
import test from "node:test";
import { buildSagaMarkdown, ecologicalHealthVerdict } from "../saga-export.ts";
import { SimulationEngine } from "./engine.ts";

test("ecologicalHealthVerdict classifies thriving, balanced, strained, and degraded land", () => {
  assert.equal(ecologicalHealthVerdict(0.82, 0.78, 0.08), "Thriving");
  assert.equal(ecologicalHealthVerdict(0.58, 0.54, 0.15), "Balanced");
  assert.equal(ecologicalHealthVerdict(0.42, 0.36, 0.25), "Strained");
  assert.equal(ecologicalHealthVerdict(0.22, 0.2, 0.45), "Degraded");
});

test("buildSagaMarkdown formats eras, dilemmas, monument relics, surviving dynasties, and ecological health", () => {
  const engine = new SimulationEngine(42, { food: 40, wood: 24, gold: 30 }, 60);
  const snap = engine.snapshot;

  const md = buildSagaMarkdown(
    {
      year: 24,
      season: "Autumn",
      origin: "camp",
      snapshot: snap,
      demographics: { children: 4, adults: 12, elders: 3 },
      housing: 24,
      neighbors: [],
      checkpoints: [{ year: 1, snapshot: snap }, { year: 24, snapshot: snap }],
      events: [
        { id: 1, day: 108, year: 9, kind: "culture", message: "Council chose Grove Stewardship decree.", regions: ["player"], metrics: { population: 16, food: 40, gold: 30, knowledge: 45, towns: 1 } },
        { id: 2, day: 216, year: 18, kind: "milestone", message: "Entered the Agrarian era.", regions: ["player"], metrics: { population: 19, food: 44, gold: 38, knowledge: 75, towns: 1 } },
      ],
      spacecraftMode: false,
      notables: [
        {
          id: "c1",
          name: "Lyra",
          title: "Land Steward",
          role: "farmer",
          age: 41,
          notedYear: 11,
          story: "Gen 2 of House Lyra — Land Steward guiding harvests.",
          techniques: ["crop-rotation"],
          living: true,
          house: "House Lyra",
          generation: 2,
          ethos: { cooperation: 72, reserve: 64, stewardship: 85 },
        },
      ],
      ancestors: [
        {
          id: "c0",
          name: "Orin",
          title: "Hearth-Builder",
          role: "farmer",
          age: 68,
          notedYear: 2,
          passedYear: 17,
          story: "Founder of the valley hearth.",
          techniques: [],
          living: false,
          house: "House Lyra",
          generation: 1,
        },
      ],
      moonPhase: "Waxing Gibbous",
      celestialEvent: null,
    },
    {
      seed: 42,
      originTitle: "First Camp",
      monumentRelics: ["grove-stewardship", "sky-reckoning"],
    },
  );

  assert.ok(md.includes("## Surviving Dynasties & Honored Ancestors"));
  assert.ok(md.includes("**Lyra** (House Lyra · Gen 2)"));
  assert.ok(md.includes("Ethos: Coop 72% · Reserve 64% · Steward 85%"));
  assert.ok(md.includes("## Key Historical Dilemmas & Monument Relics"));
  assert.ok(md.includes("grove stewardship, sky reckoning"));
  assert.ok(md.includes("Council chose Grove Stewardship decree."));
  assert.ok(md.includes("| Living Land ("));
});

import assert from "node:assert/strict";
import test from "node:test";
import { SimulationEngine } from "./engine.ts";
import { buildSagaMarkdown } from "../saga-export.ts";

test("buildSagaMarkdown renders epochs, notables, neighbors, and chronicle annals", () => {
  const engine = new SimulationEngine(104729, { food: 40, wood: 24, gold: 80 }, 35);
  const snap = engine.snapshot;
  const md = buildSagaMarkdown(
    {
      year: 24,
      season: "Autumn",
      origin: "farmers",
      snapshot: snap,
      demographics: { children: 3, adults: 9, elders: 2 },
      housing: 16,
      neighbors: [
        { id: "isle-1", name: "Palm Kin", era: "Maritime", people: 11, relation: 18, hasTradeRoute: true, diplomacyStatus: "trade-pact" },
      ],
      checkpoints: [{ year: 1, snapshot: snap }, { year: 24, snapshot: snap }],
      events: [
        { id: 1, day: 12, year: 2, kind: "milestone", message: "Prosperity milestone complete.", regions: ["player"], metrics: { population: 10, food: 35, gold: 80, knowledge: 20, towns: 1 } },
      ],
      spacecraftMode: false,
      notables: [
        { id: "p1", name: "Maren", title: "Keeper of Lore", role: "farmer", age: 42, notedYear: 12, story: "Guards crop rotation.", techniques: ["crop-rotation"], living: true },
      ],
      ancestors: [
        { id: "p0", name: "Bram", title: "Elder Chronicler", role: "villager", age: 74, notedYear: 3, passedYear: 19, story: "Remembered.", techniques: [], living: false },
      ],
      moonPhase: "Full Moon",
      celestialEvent: "Great Comet",
    },
    { seed: 104729, originTitle: "Farmers’ village" },
  );

  assert.ok(md.includes("# The Saga of Farmers’ village"));
  assert.ok(md.includes("Seed #104729"));
  assert.ok(md.includes("Full Moon · Great Comet"));
  assert.ok(md.includes("**Maren** — *Keeper of Lore*"));
  assert.ok(md.includes("*In Memory:* **Bram**"));
  assert.ok(md.includes("| Palm Kin | Maritime | 11 | +18 | Active route |"));
  assert.ok(md.includes("**Y2** [milestone] Prosperity milestone complete."));
});

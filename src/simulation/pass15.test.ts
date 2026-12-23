import assert from "node:assert/strict";
import test from "node:test";
import { CellularEcology } from "./cellular.ts";
import { computeWarStakes } from "./warfare.ts";
import { NotableRegistry } from "../notables.ts";
import { emptyCounts } from "../ai.ts";

test("endogenous wildfire clears dry dense forest fuel during severe drought and pulses soil ash", () => {
  const dryLand = new CellularEcology(7);
  const cp = dryLand.checkpoint;
  cp.fields.forest.fill(0.92);
  cp.fields.soil.fill(0.45);
  dryLand.restore(cp);

  const wetLand = new CellularEcology(7);
  wetLand.restore(cp);

  const dryAfter = dryLand.advance(
    emptyCounts(),
    "none",
    12,
    undefined,
    { rainfall: 0.12, temperature: 0.7, seaState: 0.3, drought: 0.85, floodRisk: 0, regime: "dry", regimeIntensity: 0.8 },
  );
  const wetAfter = wetLand.advance(
    emptyCounts(),
    "none",
    12,
    undefined,
    { rainfall: 0.72, temperature: 0.2, seaState: 0.3, drought: 0, floodRisk: 0, regime: "wet", regimeIntensity: 0.5 },
  );

  assert.ok(dryAfter.forest < wetAfter.forest, "severe drought on dense forest should spark endogenous fuel burn");
  assert.ok(dryAfter.soil > 0.45, "endogenous wildfire ash should pulse nutrients into soil");
});

test("computeWarStakes computes bounded tribute on victory and reparations on defeat", () => {
  const win = computeWarStakes("victory", { gold: 40, food: 30 }, { gold: 100, food: 50 });
  assert.equal(win.goldTransfer, 18);
  assert.equal(win.foodTransfer, 6);
  assert.ok(win.summary.includes("Tribute"));

  const loss = computeWarStakes("defeat", { gold: 100, food: 50 }, { gold: 40, food: 30 });
  assert.equal(loss.goldTransfer, -15);
  assert.ok(loss.summary.includes("Reparations"));

  const peace = computeWarStakes("negotiated-peace", { gold: 50, food: 50 }, { gold: 50, food: 50 });
  assert.equal(peace.goldTransfer, 0);
});

test("NotableRegistry captures inherited ethos percentages on notable citizens", () => {
  const reg = new NotableRegistry();
  reg.sync(
    [
      {
        id: "n1",
        name: "Sera",
        age: 30,
        role: "farmer",
        strategy: { mobility: 0.4, reserve: 0.62, tradeOpenness: 0.5, cooperation: 0.74, curiosity: 0.5, culturalMobility: 0.4, stewardship: 0.78, resilience: 0.6 },
        knowledgeCarrier: [],
      },
    ],
    5,
    "Agrarian",
  );
  const sera = reg.findById("n1");
  assert.deepEqual(sera?.ethos, { cooperation: 74, reserve: 62, stewardship: 78 });
});

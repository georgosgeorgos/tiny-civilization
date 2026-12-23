import assert from "node:assert/strict";
import test from "node:test";
import { collectPresetDashboardData, renderDashboardHtml } from "../../scripts/generate-dashboard.ts";
import { WORLD_PRESETS } from "../presets.ts";

test("dashboard generator produces valid multi-preset data and self-contained HTML", () => {
  const series = collectPresetDashboardData(40, 10);
  assert.equal(series.length, WORLD_PRESETS.length);

  for (const item of series) {
    assert.ok(item.samples.length >= 5, `${item.id} should contain sampled checkpoints`);
    assert.ok(["Thriving", "Balanced", "Strained", "Degraded"].includes(item.ecologicalVerdict));
    const last = item.samples[item.samples.length - 1]!;
    assert.equal(last.year, 40);
    assert.ok(Number.isFinite(last.knowledge) && last.knowledge > 0);
    assert.ok(last.soil >= 0 && last.soil <= 100);
    assert.ok(last.forest >= 0 && last.forest <= 100);
    assert.ok(last.legitimacy >= 0 && last.legitimacy <= 100);
  }

  const html = renderDashboardHtml(series, 40);
  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(html.includes("40-Year Observatory Dashboard"));
  assert.ok(html.includes("Temperate Archipelago"));
  assert.ok(html.includes("Volcanic Frontier"));
  assert.ok(html.includes("Frozen Fjord"));
  assert.ok(html.includes("Lush Atoll"));
  assert.ok(html.includes("chart-growth") && html.includes("chart-eco") && html.includes("chart-gov") && html.includes("chart-econ"));
});

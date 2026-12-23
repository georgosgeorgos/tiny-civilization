import assert from "node:assert/strict";
import test from "node:test";
import { AutoTourController, type TourStop } from "../tour.ts";

const stops: TourStop[] = [
  { kind: "settlement", label: "Home Settlement", distance: 42, x: 0, y: 1, z: 0 },
  { kind: "monument", label: "Harvest Monolith", distance: 26, x: 4, y: 1, z: 2 },
  { kind: "ship", label: "Trade Ship", distance: 24, x: 12, y: 0.2, z: -8 },
];

test("AutoTourController triggers immediately on start, cycles stops, and stops cleanly", () => {
  const tour = new AutoTourController(8);
  assert.equal(tour.isActive(), false);
  assert.equal(tour.tick(10, stops), null);

  tour.start();
  assert.equal(tour.isActive(), true);
  assert.equal(tour.tick(0.016, stops)?.kind, "settlement");
  assert.equal(tour.tick(4, stops), null);
  assert.equal(tour.tick(4.1, stops)?.kind, "monument");
  assert.equal(tour.tick(8.1, stops)?.kind, "ship");
  assert.equal(tour.tick(8.1, stops)?.kind, "settlement");

  assert.equal(tour.stop(), true);
  assert.equal(tour.stop(), false);
  assert.equal(tour.tick(20, stops), null);
});

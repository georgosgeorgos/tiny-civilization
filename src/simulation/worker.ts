/// <reference lib="webworker" />
import { SimulationEngine } from "./engine.ts";
import type { SimulationRequest, SimulationResponse } from "./protocol.ts";
import { addStores } from "./stores.ts";

let engine: SimulationEngine | null = null;
const regions = new Map<string, SimulationEngine>();

function seedFor(id: string, seed: number): number {
  let hash = seed | 0;
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 0x45d9f3b);
  return hash >>> 0;
}

self.onmessage = (event: MessageEvent<SimulationRequest>) => {
  const message = event.data;
  if (message.type === "init") {
    engine = new SimulationEngine(message.seed, message.stores, message.knowledge);
  } else if (message.type === "load-checkpoint" && engine) {
    engine.loadCheckpoint(message.snapshot);
  } else if (message.type === "advance" && engine) {
    engine.setStores(addStores(engine.snapshot.stores, message.storeChange));
    engine.advance(message.inputs);
  } else if (message.type === "advance-years" && engine) {
    engine.setStores(addStores(engine.snapshot.stores, message.storeChange));
    engine.advanceYears(message.inputs, message.years);
  } else if (message.type === "add-practice" && engine) {
    engine.addPractice(message.practice);
  } else if (message.type === "add-knowledge" && engine) {
    engine.addKnowledge(message.delta);
  } else if (message.type === "advance-regions") {
    const snapshots = message.regions.map((region) => {
      let regional = regions.get(region.id);
      if (!regional) {
        regional = new SimulationEngine(seedFor(region.id, message.seed), region.stores, region.knowledge);
        regions.set(region.id, regional);
      } else {
        regional.setStores(addStores(regional.snapshot.stores, region.storeChange));
      }
      regional.advance(region.inputs);
      return { id: region.id, snapshot: regional.checkpoint };
    });
    const response: SimulationResponse = { type: "region-snapshots", snapshots };
    self.postMessage(response);
    return;
  } else if (message.type === "retire-region") {
    regions.delete(message.id);
    return;
  }
  if (!engine) return;
  const response: SimulationResponse = { type: "snapshot", snapshot: engine.checkpoint };
  self.postMessage(response);
};

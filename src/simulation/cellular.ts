import type { BuildingId } from "../buildings.ts";
import { SeededRandom } from "./random.ts";
import type { ClimateForcing } from "./climate.ts";
import type { CultureTraits, GenerativePractice, SimulationInputs } from "./types.ts";

const LAND_USE: Record<BuildingId, number> = {
  hut: 1, farm: 2, orchard: 3, lumber: 4, fishery: 5, mine: 6, market: 7, shrine: 8, forge: 9,
};
const BUILDING_FOR_USE = Object.entries(LAND_USE).map(([building, use]) => ({ building: building as BuildingId, use }));

export type CellularMetrics = {
  soil: number;
  forest: number;
  fish: number;
  water: number;
  minerals: number;
  disease: number;
  habitatDiversity: number;
  settlementFootprint: number;
};

const clamp = (value: number) => Math.max(0, Math.min(1, value));

const GRID_SIZE = 14;
const GRID_LENGTH = GRID_SIZE * GRID_SIZE;
const NEIGHBOR_INDEX = new Int16Array(GRID_LENGTH * 6);
const NEIGHBOR_COUNT = new Uint8Array(GRID_LENGTH);
const IS_COAST = new Uint8Array(GRID_LENGTH);

for (let i = 0; i < GRID_LENGTH; i += 1) {
  const x = i % GRID_SIZE;
  const y = Math.floor(i / GRID_SIZE);
  IS_COAST[i] = x === 0 || x === GRID_SIZE - 1 ? 1 : 0;
  const offsets = y % 2 === 0
    ? [[-1, 0], [1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]]
    : [[-1, 0], [1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];
  let count = 0;
  const base = i * 6;
  for (let k = 0; k < 6; k += 1) {
    const nx = x + offsets[k]![0]!;
    const ny = y + offsets[k]![1]!;
    if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
      NEIGHBOR_INDEX[base + count] = ny * GRID_SIZE + nx;
      count += 1;
    }
  }
  NEIGHBOR_COUNT[i] = count;
}

const CELL_FIELDS = ["soil", "forest", "fish", "water", "minerals", "disease", "settlement", "suitability", "landUse"] as const;
export type CellularCheckpoint = {
  fields: Record<(typeof CELL_FIELDS)[number], number[]>;
  rebalanceDays: number;
};

/**
 * A small deterministic hex-like ecology. It gives the simulation local
 * feedback loops without requiring every rendered terrain tile in the worker.
 * Cells exchange recovery pressure with their neighbours, while settlement,
 * farming, logging and fishing leave distinct, persistent footprints.
 */
export class CellularEcology {
  private readonly size = GRID_SIZE;
  private readonly soil: Float32Array;
  private readonly forest: Float32Array;
  private readonly fish: Float32Array;
  private readonly water: Float32Array;
  private readonly minerals: Float32Array;
  private readonly disease: Float32Array;
  private readonly settlement: Float32Array;
  private readonly suitability: Float32Array;
  /** Reusable double-buffers eliminate per-step typed-array allocations. */
  private readonly soilNext: Float32Array;
  private readonly forestNext: Float32Array;
  private readonly fishNext: Float32Array;
  private readonly waterNext: Float32Array;
  private readonly mineralsNext: Float32Array;
  private readonly diseaseNext: Float32Array;
  private readonly settlementNext: Float32Array;
  private readonly useCountsScratch = new Uint16Array(10);
  /** A persistent micro-land-use map. Counts still keep the simulation cheap,
   * but every work occupies one actual cell and competes for an eligible site. */
  private readonly landUse: Uint8Array;
  private rebalanceDays = 0;

  get checkpoint(): CellularCheckpoint {
    const fields = Object.fromEntries(CELL_FIELDS.map((field) => [field, Array.from(this[field])])) as CellularCheckpoint["fields"];
    return { fields, rebalanceDays: this.rebalanceDays };
  }

  restore(checkpoint: CellularCheckpoint): void {
    for (const field of CELL_FIELDS) this[field].set(checkpoint.fields[field]);
    this.rebalanceDays = checkpoint.rebalanceDays;
  }

  constructor(seed: number) {
    const length = this.size * this.size;
    this.soil = new Float32Array(length);
    this.forest = new Float32Array(length);
    this.fish = new Float32Array(length);
    this.water = new Float32Array(length);
    this.minerals = new Float32Array(length);
    this.disease = new Float32Array(length);
    this.settlement = new Float32Array(length);
    this.suitability = new Float32Array(length);
    this.landUse = new Uint8Array(length);
    this.soilNext = new Float32Array(length);
    this.forestNext = new Float32Array(length);
    this.fishNext = new Float32Array(length);
    this.waterNext = new Float32Array(length);
    this.mineralsNext = new Float32Array(length);
    this.diseaseNext = new Float32Array(length);
    this.settlementNext = new Float32Array(length);
    const random = new SeededRandom(seed ^ 0x6d2b79f5);
    for (let i = 0; i < length; i += 1) {
      this.suitability[i] = 0.35 + random.next() * 0.65;
      this.soil[i] = 0.58 + random.next() * 0.34;
      this.forest[i] = 0.35 + random.next() * 0.5;
      this.fish[i] = 0.52 + random.next() * 0.36;
      // Water follows a separate basin field; mineral seams recover very
      // slowly, so mining leaves a regional historical footprint.
      this.water[i] = 0.3 + random.next() * 0.62;
      this.minerals[i] = 0.42 + random.next() * 0.5;
      this.disease[i] = random.next() * 0.06;
    }
  }

  advance(buildings: Record<BuildingId, number>, disruption: SimulationInputs["disruption"], days: number, culture?: CultureTraits, climate?: ClimateForcing, diseaseImport = 0, practices: GenerativePractice[] = [], cultureToEcology = true): CellularMetrics {
    // Long-horizon simulation converges in bounded batches rather than replaying every day.
    const iterations = Math.max(1, Math.min(240, Math.ceil(days * 2)));
    const dt = Math.min(0.5, days / iterations);
    const length = this.soil.length;
    const soil = this.soil;
    const forest = this.forest;
    const fish = this.fish;
    const water = this.water;
    const minerals = this.minerals;
    const disease = this.disease;
    const settlement = this.settlement;
    const suitabilityArr = this.suitability;
    const landUse = this.landUse;
    const soilNext = this.soilNext;
    const forestNext = this.forestNext;
    const fishNext = this.fishNext;
    const waterNext = this.waterNext;
    const mineralsNext = this.mineralsNext;
    const diseaseNext = this.diseaseNext;
    const settlementNext = this.settlementNext;
    this.reconcileLandUse(buildings);
    this.rebalanceDays += days;
    if (this.rebalanceDays >= 3) {
      this.rebalanceDays = 0;
      this.rebalanceLandUse();
    }
    const stewardship = culture?.stewardship ?? 0.45;
    const cooperation = culture?.cooperation ?? 0.45;
    const resilience = culture?.resilience ?? 0.45;
    const useCounts = this.landUseCounts();
    // A work's cell is the intense local footprint; dust, runoff, roads, and
    // harvesting pressure also extend lightly across its region. This avoids
    // a saturated single cell masking a real regional carrying-cost.
    const regionalFarmPressure = ((useCounts[LAND_USE.farm] ?? 0) + (useCounts[LAND_USE.orchard] ?? 0)) / length * 0.34 * (1 - stewardship * 0.24);
    const regionalWoodPressure = (useCounts[LAND_USE.lumber] ?? 0) / length * (0.25 + (useCounts[LAND_USE.lumber] ?? 0) * 0.3) * (1 - stewardship * 0.32);
    const regionalFishPressure = (useCounts[LAND_USE.fishery] ?? 0) / length * 0.3 * (1 - stewardship * 0.2);
    const regionalMinePressure = (useCounts[LAND_USE.mine] ?? 0) / length * 0.025;
    const disaster = disruption === "drought" ? 0.11 : disruption === "flood" ? 0.07 : disruption === "wildfire" ? 0.16 : disruption === "ash" ? 0.05 : 0;
    const rainfall = climate?.rainfall ?? 0.58;
    const drought = Math.max(disruption === "drought" ? 0.68 : 0, climate?.drought ?? 0);
    const flood = Math.max(disruption === "flood" ? 0.6 : 0, climate?.floodRisk ?? 0);

    let pSoil = 0;
    let pForest = 0;
    let pFish = 0;
    let pWater = 0;
    let pDisease = 0;
    if (cultureToEcology) {
      for (const practice of practices) {
        pSoil += practice.effects.soil;
        pForest += practice.effects.forest;
        pFish += practice.effects.water * 0.4;
        pWater += practice.effects.water;
        pDisease -= (practice.effects.food + practice.effects.stability) * 0.2;
      }
    }

    // Practices modify recovery within a bounded range. Adding many customs
    // cannot create unlimited nutrients or permanently negate natural regrowth.
    pSoil = Math.tanh(pSoil * 5) * 0.01;
    pForest = Math.tanh(pForest * 5) * 0.01;
    pFish = Math.tanh(pFish * 5) * 0.01;
    pWater = Math.tanh(pWater * 5) * 0.01;
    pDisease = Math.tanh(pDisease * 5) * 0.015;

    for (let step = 0; step < iterations; step += 1) {
      for (let i = 0; i < length; i += 1) {
        const base = i * 6;
        const nCount = NEIGHBOR_COUNT[i]!;
        let nForest = 0;
        let nFish = 0;
        let nWater = 0;
        let nMinerals = 0;
        let nDisease = 0;
        for (let k = 0; k < nCount; k += 1) {
          const nb = NEIGHBOR_INDEX[base + k]!;
          nForest += forest[nb]!;
          nFish += fish[nb]!;
          nWater += water[nb]!;
          nMinerals += minerals[nb]!;
          nDisease += disease[nb]!;
        }
        const invCount = 1 / nCount;
        nForest *= invCount;
        nFish *= invCount;
        nWater *= invCount;
        nMinerals *= invCount;
        nDisease *= invCount;

        const coast = IS_COAST[i]!;
        const suitability = suitabilityArr[i]!;
        const localSettlement = settlement[i]!;
        const use = landUse[i]!;
        const farmPressure = regionalFarmPressure + ((use === LAND_USE.farm || use === LAND_USE.orchard) ? 0.035 * (1 - stewardship * 0.24) : 0);
        const woodPressure = regionalWoodPressure + (use === LAND_USE.lumber ? 0.06 * (1 - stewardship * 0.32) : 0);
        const fishPressure = regionalFishPressure + (use === LAND_USE.fishery ? (1 - stewardship * 0.2) : 0);
        const minePressure = regionalMinePressure + (use === LAND_USE.mine ? 1 : 0);
        const buildingHere = use === 0 ? 0 : Math.max(0, 0.25 + suitability * 1.6 - localSettlement * 0.04);
        const curSoil = soil[i]!;
        const curForest = forest[i]!;
        const curFish = fish[i]!;
        const curWater = water[i]!;
        const curMinerals = minerals[i]!;
        const curDisease = disease[i]!;
        const soilLogistic = curSoil * (1 - curSoil) * 4;
        const forestLogistic = curForest * (1 - curForest) * 4;
        const fishLogistic = curFish * (1 - curFish) * 4;
        const waterLogistic = curWater * (1 - curWater) * 4;
        // Endogenous wildfire: dense dry forest fuel during drought sparks burns that clear canopy and pulse nutrient ash.
        const endogenousFire = drought > 0.42 && curForest > 0.65
          ? (curForest - 0.65) * (drought - 0.42) * 0.45 * (1 - resilience * 0.3)
          : 0;
        // Ecological tipping point: severely degraded cells recover slowly unless aided by healthy neighbors or stewardship.
        const soilAllee = curSoil < 0.14 && nForest < 0.25 && pSoil <= 0 ? 0.45 : 1;
        const forestAllee = curForest < 0.12 && nForest < 0.25 && pForest <= 0 ? 0.45 : 1;
        soilNext[i] = clamp(curSoil + dt * ((0.022 * nForest + 0.012 * suitability + stewardship * 0.012 + pSoil) * soilLogistic * soilAllee + Math.max(0, 0.8 - curSoil) * 0.045 * soilAllee + endogenousFire * 0.38 - farmPressure * (0.32 + suitability) - disaster * (1 - resilience * 0.28) - localSettlement * 0.018));
        forestNext[i] = clamp(curForest + dt * ((0.03 * curSoil * (1 - localSettlement) + 0.04 * (nForest - curForest) + stewardship * 0.009 + pForest) * forestLogistic * forestAllee + (use === 0 ? 0.006 * (1 - curForest) * forestAllee : 0) - endogenousFire - woodPressure * 0.8 - (disruption === "wildfire" ? 0.24 * (1 - resilience * 0.3) : 0)));
        const fishPractice = pFish * (coast ? 1 : 0.5);
        // Farm & mine runoff gently stresses coastal fisheries; forest canopy retains watershed moisture.
        const runoff = (farmPressure * 0.035 + minePressure * 0.06) * coast;
        const canopyDrought = drought * (1 + (1 - curForest) * 0.22);
        fishNext[i] = clamp(curFish + dt * ((0.028 * coast + 0.018 * (nFish - curFish) + stewardship * 0.006 + fishPractice) * fishLogistic - fishPressure * (0.4 + coast * 0.7) - runoff + (disruption === "storm" ? 0.015 : 0)));
        waterNext[i] = clamp(curWater + dt * (
          (0.024 * suitability + 0.012 * curForest + 0.065 * (nWater - curWater) + coast * 0.028 + stewardship * 0.006 + pWater) * waterLogistic -
          farmPressure * (0.16 + suitability * 0.18) + rainfall * 0.025 - canopyDrought * 0.18 - localSettlement * 0.011
        ));
        // Geological seams neither regrow to 100% overnight nor vanish instantly:
        // unmined cells slowly drift toward a natural baseline while active mines draw them down over centuries.
        const mineralDrift = use !== LAND_USE.mine ? (0.72 - curMinerals) * 0.00025 : 0;
        mineralsNext[i] = clamp(curMinerals + dt * (mineralDrift + 0.004 * (nMinerals - curMinerals) - minePressure * (0.025 + suitability * 0.02)));
        // Spatial contagion diffuses and amplifies disease across dense, flooded neighboring cells.
        const contagion = 0.02 * (nDisease - curDisease) * (0.4 + localSettlement * 0.8 + flood * 0.5) + nDisease * localSettlement * 0.012;
        diseaseNext[i] = clamp(curDisease + dt * (
          localSettlement * (0.035 + (1 - curWater) * 0.05) + flood * 0.035 + diseaseImport * 0.12 + contagion + pDisease -
          curDisease * (0.06 + cooperation * 0.025 + resilience * 0.018)
        ));
        settlementNext[i] = clamp(localSettlement + dt * (buildingHere * (1.12 + cooperation * 0.45) - (1 - suitability) * 0.015 - disaster * 0.09));
      }
      soil.set(soilNext);
      forest.set(forestNext);
      fish.set(fishNext);
      water.set(waterNext);
      minerals.set(mineralsNext);
      disease.set(diseaseNext);
      settlement.set(settlementNext);
    }
    return this.metrics();
  }

  /** Add works to their best remaining cells and remove only surplus works.
   * Existing choices persist, which lets a settlement remember its land use. */
  private reconcileLandUse(buildings: Record<BuildingId, number>): void {
    for (const { building, use } of BUILDING_FOR_USE) {
      const desired = Math.max(0, Math.floor(buildings[building] ?? 0));
      const occupied: number[] = [];
      for (let i = 0; i < this.landUse.length; i += 1) if (this.landUse[i] === use) occupied.push(i);
      if (occupied.length > desired) {
        for (const index of occupied.slice(desired)) this.landUse[index] = 0;
        continue;
      }
      for (let needed = desired - occupied.length; needed > 0; needed -= 1) {
        let best = -1;
        let bestScore = -Infinity;
        for (let i = 0; i < this.landUse.length; i += 1) {
          if (this.landUse[i] !== 0) continue;
          const score = this.siteScore(i, building);
          if (score > bestScore) { best = i; bestScore = score; }
        }
        if (best < 0) break;
        this.landUse[best] = use;
      }
    }
  }

  private siteScore(index: number, building: BuildingId): number {
    const coast = index % this.size === 0 || index % this.size === this.size - 1 ? 1 : 0;
    const tieBreaker = ((index * 47) % 29) * 0.0001;
    if (building === "farm") return this.soil[index] * 1.1 + this.water[index] * 0.8 + this.suitability[index] * 0.25 + tieBreaker;
    if (building === "orchard") return this.soil[index] * 0.8 + this.forest[index] * 0.55 + this.water[index] * 0.35 + tieBreaker;
    if (building === "lumber") return this.forest[index] * 1.3 + this.suitability[index] * 0.2 + tieBreaker;
    if (building === "fishery") return coast * 1.6 + this.fish[index] * 0.7 + tieBreaker;
    if (building === "mine") return this.minerals[index] * 1.35 + (1 - this.water[index]) * 0.12 + tieBreaker;
    if (building === "hut") return this.suitability[index] * 0.75 + this.water[index] * 0.28 + this.soil[index] * 0.16 + tieBreaker;
    return this.suitability[index] * 0.65 + this.settlement[index] * 0.2 + tieBreaker;
  }

  /** A settlement may slowly abandon a damaged plot for a better vacant one.
   * At most one work of each kind moves per seasonal interval, preserving
   * history without allowing a frozen first-build order to decide everything. */
  private rebalanceLandUse(): void {
    for (const { building, use } of BUILDING_FOR_USE) {
      let worst = -1;
      let worstScore = Infinity;
      let best = -1;
      let bestScore = -Infinity;
      for (let i = 0; i < this.landUse.length; i += 1) {
        const score = this.siteScore(i, building);
        if (this.landUse[i] === use && score < worstScore) { worst = i; worstScore = score; }
        if (this.landUse[i] === 0 && score > bestScore) { best = i; bestScore = score; }
      }
      if (worst >= 0 && best >= 0 && bestScore > worstScore + 0.12) {
        this.landUse[worst] = 0;
        this.landUse[best] = use;
      }
    }
  }

  private landUseCounts(): Uint16Array {
    const counts = this.useCountsScratch;
    counts.fill(0);
    for (let i = 0; i < this.landUse.length; i += 1) counts[this.landUse[i]!] += 1;
    return counts;
  }

  private metrics(): CellularMetrics {
    let soil = 0;
    let forest = 0;
    let fish = 0;
    let water = 0;
    let minerals = 0;
    let disease = 0;
    let settlement = 0;
    let diverse = 0;
    for (let i = 0; i < this.soil.length; i += 1) {
      soil += this.soil[i] ?? 0;
      forest += this.forest[i] ?? 0;
      fish += this.fish[i] ?? 0;
      water += this.water[i] ?? 0;
      minerals += this.minerals[i] ?? 0;
      disease += this.disease[i] ?? 0;
      settlement += this.settlement[i] ?? 0;
      if ((this.forest[i] ?? 0) > 0.35 && (this.fish[i] ?? 0) > 0.35 && (this.soil[i] ?? 0) > 0.35) diverse += 1;
    }
    const length = this.soil.length;
    return {
      soil: soil / length, forest: forest / length, fish: fish / length,
      water: water / length, minerals: minerals / length, disease: disease / length,
      habitatDiversity: diverse / length, settlementFootprint: settlement / length,
    };
  }
}

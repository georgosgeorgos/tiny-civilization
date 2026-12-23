import type { BuildingId } from "../buildings.ts";
import { SeededRandom } from "./random.ts";
import { CellularEcology } from "./cellular.ts";
import { evolveSociety } from "./evolution.ts";
import { createCulture, evolvePracticesAndLanguage } from "./culture.ts";
import { ClimateSystem } from "./climate.ts";
import { evolveInstitutions, institutionEffects } from "./institutions.ts";
import { evolveInnovations, innovationEffects } from "./innovation.ts";
import type { Demographics, Ecology, GenerativePractice, OriginCrisis, SimulationInputs, SimulationSnapshot, Stores } from "./types.ts";

const DAYS_PER_YEAR = 12;
const LOCAL_STEP_DAYS = 1 / 8;
const REMOTE_STEP_DAYS = 1;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export class SimulationEngine {
  private accumulator = 0;
  private readonly random: SeededRandom;
  private readonly cells: CellularEcology;
  private readonly climate: ClimateSystem;
  private state: SimulationSnapshot;
  private lastPandemicYear = -100;
  private lastCultureToEcology = true;

  constructor(seed: number, stores: Stores, knowledge = 0) {
    this.random = new SeededRandom(seed);
    this.cells = new CellularEcology(seed);
    this.climate = new ClimateSystem(seed);
    this.state = {
      elapsedDays: 0,
      stores: { ...stores },
      ecology: { soil: 0.92, forest: 0.88, fish: 0.9, water: 0.76, minerals: 0.72, disease: 0.04 },
      demographics: { children: 0, adults: 0, elders: 0 },
      health: 0.72,
      stability: 0.62,
      knowledge,
      birthReadiness: 0,
      mortalityRisk: 0,
      lastFlow: { food: 0, wood: 0, gold: 0 },
      flowBreakdown: {
        food: { production: 0, consumption: 0, spoilage: 0, maintenance: 0 },
        wood: { production: 0, consumption: 0, spoilage: 0, maintenance: 0 },
        gold: { production: 0, consumption: 0, spoilage: 0, maintenance: 0 },
      },
      cropHealth: 0.86,
      seasonalStress: 0,
      habitatDiversity: 0.7,
      settlementFootprint: 0,
      era: "Camp",
      capabilities: { agricultural: 0, maritime: 0, institutional: 0, extractive: 0, ecological: 0 },
      populationCapacity: 1,
      populationTrend: 0,
      institutionalStrength: 0,
      migrationPressure: 0,
      culture: createCulture(seed),
      climate: this.climate.current,
      institutions: { forms: [], legitimacy: 0.38, commonReserve: 0, inequality: 0.1 },
      innovations: { techniques: [], provenance: {} },
      originCrisis: null,
      bioculturalDiversity: 0.5,
      practiceVulnerability: {},
      diseaseOutbreak: false,
      pandemic: null,
      alienContact: null,
    };
  }

  get snapshot(): Readonly<SimulationSnapshot> {
    return this.state;
  }

  get checkpoint(): SimulationSnapshot {
    return {
      ...structuredClone(this.state),
      continuation: {
        randomState: this.random.checkpoint,
        cells: this.cells.checkpoint,
        accumulator: this.accumulator,
        lastPandemicYear: this.lastPandemicYear,
        cultureToEcology: this.lastCultureToEcology,
      },
    };
  }

  setStores(stores: Stores): void {
    this.state.stores = { ...stores };
  }

  addPractice(practice: GenerativePractice): void {
    if (this.state.culture.practices.some((existing) => existing.name === practice.name)) return;
    this.state.culture.practices.push(structuredClone(practice));
  }

  addKnowledge(delta: number): void {
    if (!Number.isFinite(delta) || delta === 0) return;
    this.state.knowledge = Math.max(0, Math.min(1_000_000_000, this.state.knowledge + delta));
  }

  loadCheckpoint(snapshot: SimulationSnapshot): void {
    if (!snapshot.continuation) throw new Error("Cannot continue a lightweight simulation snapshot; use a portable checkpoint.");
    this.state = structuredClone(snapshot);
    delete this.state.continuation;
    this.climate.restore(snapshot.elapsedDays);
    this.accumulator = snapshot.continuation.accumulator;
    this.lastPandemicYear = snapshot.continuation.lastPandemicYear;
    this.lastCultureToEcology = snapshot.continuation.cultureToEcology;
    this.random.restore(snapshot.continuation.randomState);
    this.cells.restore(snapshot.continuation.cells);
  }

  advance(inputs: SimulationInputs): Readonly<SimulationSnapshot> {
    if (!Number.isFinite(inputs.deltaDays)) throw new RangeError("deltaDays must be finite");
    this.accumulator += Math.max(0, inputs.deltaDays);
    const stepDays = inputs.fidelity === "remote" ? REMOTE_STEP_DAYS : LOCAL_STEP_DAYS;
    while (this.accumulator >= stepDays) {
      this.step(inputs, stepDays);
      this.accumulator -= stepDays;
    }
    return this.state;
  }

  /**
   * A stable long-horizon projection for observer requests such as "show one
   * million years". It intentionally converges recurring systems instead of
   * replaying millions of daily random events.
   */
  advanceYears(inputs: SimulationInputs, years: number): Readonly<SimulationSnapshot> {
    if (!Number.isFinite(years)) throw new RangeError("years must be finite");
    const span = Math.max(0, Math.min(1_000_000_000, years));
    if (span === 0) return this.state;
    this.lastCultureToEcology = inputs.cultureToEcology !== false;
    this.reconcilePopulation(inputs.population, inputs.demographics);
    const infrastructure = clamp01(
      inputs.infrastructure.roads * 0.035 + inputs.infrastructure.ports * 0.07 + inputs.infrastructure.tradeRoutes * 0.16,
    );
    const institutionRules = institutionEffects(this.state.institutions);
    const innovationRules = innovationEffects(this.state.innovations);
    const recoveryYears = Math.min(span, 80);
    const climate = this.climate.advance(span * DAYS_PER_YEAR);
    this.updateEcology(inputs.workedBuildings ?? inputs.buildings, inputs.disruption, recoveryYears * DAYS_PER_YEAR, climate, inputs.diseaseImport ?? 0);
    this.updateBioculturalDiversity();
    const foodNeed = inputs.population * 1.5;
    const crisisRules = this.crisisRules();
    const foodProduction = inputs.annualProduction.food * institutionRules.labor * innovationRules.food * crisisRules.food * this.state.ecology.soil * (0.36 + this.state.ecology.water * 0.28 + this.state.cropHealth * 0.2 + climate.rainfall * 0.16);
    const spoilage = this.state.stores.food * 0.022 * (1 - infrastructure * 0.48) * (1 - institutionRules.spoilageProtection);
    const maintenance = this.totalBuildings(inputs.buildings) * 0.08 * (1 - infrastructure * 0.16);
    const annualFlow = {
      food: foodProduction - foodNeed - spoilage,
      wood: inputs.annualProduction.wood * innovationRules.extraction * this.state.ecology.forest - maintenance,
      gold: inputs.annualProduction.gold * innovationRules.trade * innovationRules.extraction - maintenance * 0.35,
    };
    const storage = this.storageCapacity(inputs);
    this.state.stores.food = Math.max(0, Math.min(storage.food, this.state.stores.food + annualFlow.food * span));
    this.state.stores.wood = Math.max(0, Math.min(storage.wood, this.state.stores.wood + annualFlow.wood * span));
    this.state.stores.gold = Math.max(0, Math.min(storage.gold, this.state.stores.gold + annualFlow.gold * span));
    this.state.lastFlow = annualFlow;
    this.state.flowBreakdown = {
      food: { production: foodProduction, consumption: foodNeed, spoilage, maintenance: 0 },
      wood: { production: inputs.annualProduction.wood * innovationRules.extraction, consumption: 0, spoilage: 0, maintenance },
      gold: { production: inputs.annualProduction.gold * innovationRules.trade * innovationRules.extraction, consumption: 0, spoilage: 0, maintenance: maintenance * 0.35 },
    };

    const foodSecurity = clamp01(this.state.stores.food / Math.max(2, inputs.population * 2.5) + institutionRules.foodSecurity);
    const crowding = inputs.population > inputs.housing ? 0.18 : 0;
    const disaster = (inputs.disruption === "none" ? 0 : inputs.disruption === "storm" ? 0.04 : 0.09) + climate.drought * 0.04 + climate.floodRisk * 0.025;
    const diseaseBurden = this.diseaseBurden(inputs, institutionRules.healthProtection + innovationRules.healthProtection);
    const healthTarget = clamp01(0.32 + foodSecurity * 0.62 + infrastructure * 0.045 - crowding - disaster - diseaseBurden * 0.5);
    const stabilityTarget = clamp01(this.state.stability + inputs.moodPressure * 0.22 + infrastructure * 0.12 + institutionRules.stability - crowding - disaster * 0.75 - diseaseBurden * 0.035);
    const bcdDeep = 1 + (this.state.bioculturalDiversity - 0.5) * 0.4;
    const convergence = 1 - Math.exp(-span * 0.45);
    this.state.health += (healthTarget - this.state.health) * convergence * bcdDeep;
    this.state.stability += (stabilityTarget - this.state.stability) * convergence;
    this.state.cropHealth += (clamp01(0.78 + this.state.ecology.soil * 0.28 - disaster * 1.8) - this.state.cropHealth) * convergence;
    this.state.birthReadiness = clamp01((this.state.health - 0.5) * 1.8 + (this.state.stability - 0.5) * 0.35);
    this.state.mortalityRisk = clamp01((0.42 - this.state.health) * 2.2 + (1 - foodSecurity) * 0.55 + disaster * 1.6 + diseaseBurden * 0.8);
    const civicWorks = inputs.buildings.market + inputs.buildings.shrine + inputs.buildings.forge;
    this.state.knowledge = Math.min(1_000_000_000, this.state.knowledge + (inputs.population * 0.22 + civicWorks * 1.6) * institutionRules.knowledgeMultiplier * innovationRules.knowledge * crisisRules.knowledge * span * (0.65 + this.state.stability * 0.5));
    this.state.seasonalStress = clamp01(disaster * 0.7 + (1 - foodSecurity) * 0.3);
    this.state.diseaseOutbreak = this.state.ecology.disease > 0.55;
    this.state.climate = climate;
    this.updateCulture(inputs, span);
    this.updatePracticeVulnerability(span);
    this.releaseFamineBuffer(inputs.population);
    this.updateInstitutions(inputs, span);
    this.updateInnovations(inputs);
    this.updateEvolution(inputs);
    this.state.elapsedDays += span * DAYS_PER_YEAR;
    this.advancePandemic(inputs, span, institutionRules.healthProtection + innovationRules.healthProtection);
    this.advanceAlienContact(inputs, span);
    this.resolveOriginCrisis(inputs);
    return this.state;
  }

  private step(inputs: SimulationInputs, stepDays: number): void {
    const yearPart = stepDays / DAYS_PER_YEAR;
    this.lastCultureToEcology = inputs.cultureToEcology !== false;
    this.reconcilePopulation(inputs.population, inputs.demographics);
    const climate = this.climate.advance(stepDays);
    const foodNeed = inputs.population * 1.5 * yearPart;
    const infrastructure = clamp01(
      inputs.infrastructure.roads * 0.035 + inputs.infrastructure.ports * 0.07 + inputs.infrastructure.tradeRoutes * 0.16,
    );
    const institutionRules = institutionEffects(this.state.institutions);
    const innovationRules = innovationEffects(this.state.innovations);
    const crisisRules = this.crisisRules();
    // Better-connected settlements move and preserve staples more reliably, without tracking every cart.
    const spoilage = this.state.stores.food * 0.022 * yearPart * (1 - infrastructure * 0.48) * (1 - institutionRules.spoilageProtection);
    const maintenance = this.totalBuildings(inputs.buildings) * 0.08 * yearPart * (1 - infrastructure * 0.16);
    const thermalStress = Math.max(0, Math.abs(climate.temperature) - 0.58) * 0.18;
    const cropTarget = clamp01(
      0.58 + this.state.ecology.soil * 0.25 + climate.rainfall * 0.28 - thermalStress - (inputs.disruption === "drought" ? 0.38 : 0) - (inputs.disruption === "flood" ? 0.16 : 0),
    );
    this.state.cropHealth += (cropTarget - this.state.cropHealth) * Math.min(1, stepDays * 0.1);
    const production = {
      food: inputs.annualProduction.food * institutionRules.labor * innovationRules.food * crisisRules.food * this.state.ecology.soil * (0.36 + this.state.ecology.water * 0.28 + this.state.cropHealth * 0.2 + climate.rainfall * 0.16) * yearPart,
      wood: inputs.annualProduction.wood * innovationRules.extraction * this.state.ecology.forest * yearPart,
      gold: inputs.annualProduction.gold * innovationRules.trade * innovationRules.extraction * yearPart,
    };
    this.state.lastFlow = {
      food: production.food - foodNeed - spoilage,
      wood: production.wood - maintenance,
      gold: production.gold - maintenance * 0.35,
    };
    this.state.flowBreakdown = {
      food: { production: production.food, consumption: foodNeed, spoilage, maintenance: 0 },
      wood: { production: production.wood, consumption: 0, spoilage: 0, maintenance },
      gold: { production: production.gold, consumption: 0, spoilage: 0, maintenance: maintenance * 0.35 },
    };
    const storage = this.storageCapacity(inputs);
    this.state.stores.food = Math.max(0, Math.min(storage.food, this.state.stores.food + this.state.lastFlow.food));
    this.state.stores.wood = Math.max(0, Math.min(storage.wood, this.state.stores.wood + this.state.lastFlow.wood));
    this.state.stores.gold = Math.max(0, Math.min(storage.gold, this.state.stores.gold + this.state.lastFlow.gold));

    const foodSecurity = clamp01(this.state.stores.food / Math.max(2, inputs.population * 2.5) + institutionRules.foodSecurity);
    const crowding = inputs.population > inputs.housing ? 0.18 : 0;
    const disaster = (inputs.disruption === "none" ? 0 : inputs.disruption === "storm" ? 0.04 : 0.09) + climate.drought * 0.04 + climate.floodRisk * 0.025;
    const diseaseBurden = this.diseaseBurden(inputs, institutionRules.healthProtection + innovationRules.healthProtection);
    const bcdMultiplier = 1 + (this.state.bioculturalDiversity - 0.5) * 0.4;
    const healthTarget = clamp01(0.32 + foodSecurity * 0.62 + infrastructure * 0.045 + institutionRules.stability * 0.08 - crowding - disaster - diseaseBurden * 0.5);
    this.state.health += (healthTarget - this.state.health) * Math.min(1, 0.16 * stepDays * bcdMultiplier);
    const noise = (this.random.next() - 0.5) * 0.012 * Math.sqrt(stepDays);
    this.state.stability = clamp01(this.state.stability + (inputs.moodPressure * 0.015 + infrastructure * 0.008 - crowding * 0.08 - disaster * 0.12 - diseaseBurden * 0.009) * stepDays + noise);
    const spareHousing = inputs.housing <= 0 ? 0 : clamp01((inputs.housing - inputs.population) / Math.max(2, inputs.housing));
    this.state.birthReadiness = clamp01((this.state.health - 0.5) * 1.8 + spareHousing * 0.65 + (this.state.stability - 0.5) * 0.35);
    this.state.mortalityRisk = clamp01((0.42 - this.state.health) * 2.2 + (1 - foodSecurity) * 0.55 + disaster * 1.6 + diseaseBurden * 0.8);

    this.state.seasonalStress = clamp01(this.state.seasonalStress + (disaster * 0.5 + (1 - foodSecurity) * 0.08 - 0.035) * stepDays);
    this.updateEcology(inputs.workedBuildings ?? inputs.buildings, inputs.disruption, stepDays, climate, inputs.diseaseImport ?? 0);
    this.state.diseaseOutbreak = this.state.ecology.disease > 0.55;
    this.updateBioculturalDiversity();
    this.state.climate = climate;
    const civicWorks = inputs.buildings.market + inputs.buildings.shrine + inputs.buildings.forge;
    const elderBonus = this.state.demographics.elders * 0.6 * (this.state.institutions.forms.includes("elders") ? 1.4 : 1);
    this.state.knowledge += ((inputs.population * 0.22 + civicWorks * 1.6) * institutionRules.knowledgeMultiplier * innovationRules.knowledge * crisisRules.knowledge + elderBonus) * yearPart * (0.65 + this.state.stability * 0.5);
    this.updateCulture(inputs, yearPart);
    this.updatePracticeVulnerability(yearPart);
    this.releaseFamineBuffer(inputs.population);
    this.updateInstitutions(inputs, yearPart);
    this.updateInnovations(inputs);
    this.updateEvolution(inputs);
    this.state.elapsedDays += stepDays;
    this.resolveOriginCrisis(inputs);
    this.advancePandemic(inputs, yearPart, institutionRules.healthProtection + innovationRules.healthProtection);
    this.advanceAlienContact(inputs, yearPart);
  }

  private updateEcology(buildings: Record<BuildingId, number>, disruption: SimulationInputs["disruption"], stepDays: number, climate = this.state.climate, diseaseImport = 0): void {
    const ecology: Ecology = this.state.ecology;
    const cellular = this.cells.advance(buildings, disruption, stepDays, this.state.culture.traits, climate, diseaseImport, this.state.culture.practices, this.lastCultureToEcology);
    ecology.soil = cellular.soil;
    ecology.forest = cellular.forest;
    ecology.fish = cellular.fish;
    ecology.water = cellular.water;
    ecology.minerals = cellular.minerals;
    ecology.disease = cellular.disease;
    this.state.habitatDiversity = cellular.habitatDiversity;
    this.state.settlementFootprint = cellular.settlementFootprint;
  }

  private reconcilePopulation(total: number, provided?: Demographics): void {
    const demographics: Demographics = this.state.demographics;
    if (provided) {
      demographics.children = provided.children;
      demographics.adults = provided.adults;
      demographics.elders = provided.elders;
    } else {
      demographics.children = Math.round(total * 0.22);
      demographics.elders = Math.round(total * 0.12);
      demographics.adults = Math.max(0, total - demographics.children - demographics.elders);
    }
  }

  private updateEvolution(inputs: SimulationInputs): void {
    const evolution = evolveSociety({
      knowledge: this.state.knowledge,
      health: this.state.health,
      stability: this.state.stability,
      ecology: this.state.ecology,
      landscape: {
        soil: this.state.ecology.soil,
        forest: this.state.ecology.forest,
        fish: this.state.ecology.fish,
        water: this.state.ecology.water,
        minerals: this.state.ecology.minerals,
        disease: this.state.ecology.disease,
        habitatDiversity: this.state.habitatDiversity,
        settlementFootprint: this.state.settlementFootprint,
      },
      stores: this.state.stores,
      culture: this.state.culture,
      inputs,
      innovations: this.state.innovations,
    });
    this.state.era = evolution.era;
    this.state.capabilities = evolution.capabilities;
    this.state.populationCapacity = evolution.populationCapacity;
    this.state.populationTrend = evolution.populationTrend;
    this.state.institutionalStrength = evolution.institutionalStrength;
    this.state.migrationPressure = evolution.migrationPressure;
  }

  private updateCulture(inputs: SimulationInputs, elapsedYears: number): void {
    if (inputs.aggregateTraits) {
      this.state.culture.traits = { ...inputs.aggregateTraits };
    }
    const blockedSlots = Object.values(this.state.practiceVulnerability).filter(v => v < 0).length;
    this.state.culture = evolvePracticesAndLanguage(this.state.culture, {
      elapsedDays: this.state.elapsedDays,
      ecology: this.state.ecology,
      landscape: {
        soil: this.state.ecology.soil,
        forest: this.state.ecology.forest,
        fish: this.state.ecology.fish,
        water: this.state.ecology.water,
        minerals: this.state.ecology.minerals,
        disease: this.state.ecology.disease,
        habitatDiversity: this.state.habitatDiversity,
        settlementFootprint: this.state.settlementFootprint,
      },
      stores: this.state.stores,
      health: this.state.health,
      stability: this.state.stability,
      inputs,
    }, this.random, elapsedYears, blockedSlots);
  }

  private updateInstitutions(inputs: SimulationInputs, elapsedYears: number): void {
    this.state.institutions = evolveInstitutions(this.state.institutions, {
      inputs, culture: this.state.culture, stores: this.state.stores, health: this.state.health, stability: this.state.stability,
    }, elapsedYears);
  }

  private updateInnovations(inputs: SimulationInputs): void {
    this.state.innovations = evolveInnovations(this.state.innovations, {
      inputs, ecology: this.state.ecology, culture: this.state.culture, knowledge: this.state.knowledge,
    }, this.random);
  }

  private crisisRules(): { food: number; knowledge: number } {
    const outcome = this.state.originCrisis?.outcome;
    if (outcome === "seasonal diaspora") return { food: 0.92, knowledge: 1.14 };
    if (outcome === "soil covenant") return { food: 1.12, knowledge: 1.04 };
    if (outcome === "fortified quarters") return { food: 0.94, knowledge: 0.94 };
    if (outcome === "civic reform") return { food: 1.03, knowledge: 1.12 };
    if (outcome === "emergency rationing") return { food: 0.88, knowledge: 1.06 };
    if (outcome === "redundant loop") return { food: 1.08, knowledge: 1.15 };
    return { food: 1, knowledge: 1 };
  }

  private resolveOriginCrisis(inputs: SimulationInputs): void {
    if (this.state.originCrisis || !inputs.origin || this.state.elapsedDays < 36 * DAYS_PER_YEAR) return;
    const origin = inputs.origin;
    let outcome: string;
    if (origin === "camp") outcome = this.state.ecology.soil < 0.7 || this.state.stores.food < inputs.population * 2 ? "seasonal diaspora" : "border commons";
    else if (origin === "farmers") outcome = this.state.ecology.soil < 0.76 || this.state.ecology.water < 0.5 ? "soil covenant" : "new fields";
    else if (origin === "city") outcome = this.state.stability < 0.64 || this.state.institutions.inequality > 0.35 ? "civic reform" : "fortified quarters";
    else outcome = this.state.health < 0.68 || this.state.stores.wood < inputs.population * 5 ? "emergency rationing" : "redundant loop";
    const crisis: OriginCrisis = { origin, outcome, year: Math.floor(this.state.elapsedDays / DAYS_PER_YEAR) };
    this.state.originCrisis = crisis;
    const crisisPractice: import("./types.ts").GenerativePractice = {
      id: `p-crisis-${crisis.year}`,
      effects: outcome === "soil covenant" ? { soil: 0.025, forest: 0.01, food: 0.01, water: 0, knowledge: 0.005, stability: 0.008 }
        : outcome === "civic reform" ? { soil: 0, forest: 0, food: 0.005, water: 0, knowledge: 0.02, stability: 0.025 }
        : outcome === "redundant loop" ? { soil: 0.005, forest: 0, food: 0.015, water: 0.005, knowledge: 0.02, stability: 0 }
        : { soil: 0, forest: 0, food: 0.008, water: 0, knowledge: 0.008, stability: 0.01 },
      name: outcome,
      parentId: null,
      discoveredDay: this.state.elapsedDays,
    };
    this.state.culture = { ...this.state.culture, practices: [...this.state.culture.practices, crisisPractice] };
    if (outcome === "civic reform" || outcome === "soil covenant" || outcome === "redundant loop") this.state.stability = clamp01(this.state.stability + 0.08);
    if (outcome === "fortified quarters" || outcome === "emergency rationing") this.state.stability = clamp01(this.state.stability - 0.06);
  }

  private advancePandemic(inputs: SimulationInputs, yearPart: number, healthProtection: number): void {
    const currentYear = Math.floor(this.state.elapsedDays / DAYS_PER_YEAR);
    if (this.state.pandemic && !this.state.pandemic.resolved) {
      this.state.mortalityRisk = clamp01(
        this.state.mortalityRisk + this.state.pandemic.virulence * 0.08 * yearPart * (1 - clamp01(healthProtection)),
      );
      this.state.stability = clamp01(this.state.stability - this.state.pandemic.virulence * 0.006 * yearPart);
      const minDurationYears = 2;
      const elapsed = currentYear - this.state.pandemic.startYear;
      // Environmental disease pressure can remain endemic. An acute outbreak
      // still wanes as its susceptible population shrinks; it must not remain
      // the same pandemic for centuries waiting for the land to become clean.
      const waveDuration = 2 + Math.ceil(this.state.pandemic.virulence * 8 + this.state.pandemic.transmissibility * 4);
      if (elapsed >= minDurationYears && (this.state.ecology.disease < 0.3 || elapsed >= waveDuration)) {
        this.state.pandemic.resolved = true;
        this.lastPandemicYear = currentYear;
        if (!this.state.culture.practices.some(p => p.name.includes("plague"))) {
          const plagueMemory: import("./types.ts").GenerativePractice = {
            id: `p-plague-${currentYear}`,
            effects: { soil: 0, forest: 0, food: 0.005, water: 0, knowledge: 0.01, stability: 0.012 },
            name: "plague-memory rite",
            parentId: null,
            discoveredDay: this.state.elapsedDays,
          };
          this.state.culture = {
            ...this.state.culture,
            practices: [...this.state.culture.practices, plagueMemory],
          };
        }
      }
      return;
    }
    if (this.state.pandemic?.resolved) {
      this.state.pandemic = null;
    }
    const prevYear = Math.floor((this.state.elapsedDays - yearPart * DAYS_PER_YEAR) / DAYS_PER_YEAR);
    if (currentYear === prevYear) return;
    if (this.state.ecology.disease <= 0.65) return;
    if (inputs.population <= 12) return;
    if (inputs.infrastructure.tradeRoutes <= 0) return;
    if (currentYear - this.lastPandemicYear < 40) return;
    const roll = this.random.next();
    if (roll >= (this.state.ecology.disease - 0.65) * 0.12) return;
    this.state.pandemic = {
      id: currentYear,
      virulence: 0.15 + this.random.next() * 0.4,
      transmissibility: 0.15 + this.random.next() * 0.4,
      originRegion: "local",
      startYear: currentYear,
      affectedRegions: ["local"],
      resolved: false,
    };
  }

  private advanceAlienContact(inputs: SimulationInputs, yearPart: number): void {
    const currentYear = Math.floor(this.state.elapsedDays / DAYS_PER_YEAR);
    const contact = this.state.alienContact;
    if (contact && !contact.outcome) {
      if (contact.phase === "signal") {
        contact.phase = "interpretation";
      }
      if (contact.phase === "interpretation") {
        if (inputs.population <= 0) {
          contact.phase = "resolved";
          contact.outcome = "withdrawal";
          return;
        }
        const hasArchive = this.state.innovations.techniques.includes("public-archive");
        const curiosity = this.state.culture.traits.curiosity;
        const rate = 0.08 + (hasArchive ? 0.06 : 0) + curiosity * 0.04;
        contact.interpretationProgress = Math.min(1, contact.interpretationProgress + rate * yearPart);
        if (contact.interpretationProgress >= 1) {
          const resilience = this.state.culture.traits.resilience;
          const boundary = this.state.culture.language.boundary;
          if (curiosity > 0.6 && hasArchive) {
            contact.outcome = "knowledge-exchange";
          } else if (resilience > 0.6 && boundary > 0.5) {
            contact.outcome = "observation";
          } else {
            contact.outcome = this.random.next() < 0.25 ? "withdrawal" : "observation";
          }
          contact.phase = "response";
        }
      }
      return;
    }
    if (contact?.phase === "response" && contact.outcome) {
      if (contact.outcome === "observation") {
        this.state.knowledge += 15 * yearPart;
        this.state.stability = clamp01(this.state.stability + 0.003 * (yearPart * DAYS_PER_YEAR));
      } else if (contact.outcome === "knowledge-exchange") {
        this.state.knowledge += 40 * yearPart;
        this.state.stability = clamp01(this.state.stability + 0.005 * (yearPart * DAYS_PER_YEAR));
        contact.culturalImpact = Math.min(1, contact.culturalImpact + 0.02 * yearPart);
      } else if (contact.outcome === "withdrawal") {
        this.state.knowledge += 5;
        this.state.stability = clamp01(this.state.stability - 0.08);
        contact.phase = "resolved";
      }
      if (inputs.population <= 0) {
        contact.phase = "resolved";
        contact.outcome = "withdrawal";
      }
      return;
    }
    const prevYear = Math.floor((this.state.elapsedDays - yearPart * DAYS_PER_YEAR) / DAYS_PER_YEAR);
    if (currentYear === prevYear) return;
    if (this.state.alienContact !== null) return;
    const era = this.state.era;
    if (era !== "Adaptive" && era !== "Orbital") return;
    const eraMultiplier = 3;
    const archiveMultiplier = this.state.innovations.techniques.includes("public-archive") ? 1.5 : 1;
    const spaceMultiplier = inputs.origin === "spacecraft" ? 2.5 : 1;
    const knowledgeFactor = Math.min(2.0, this.state.knowledge / 100);
    const probability = Math.min(0.08, 0.002 * eraMultiplier * archiveMultiplier * spaceMultiplier * knowledgeFactor);
    if (this.random.next() >= probability) return;
    this.state.alienContact = {
      phase: "signal",
      detectedYear: currentYear,
      interpretationProgress: 0,
      outcome: null,
      culturalImpact: 0,
    };
  }

  private updateBioculturalDiversity(): void {
    const culture = this.state.culture;
    const ecology = this.state.ecology;
    const linguisticDiv = clamp01(
      0.3 + culture.language.boundary * 0.4
      + (culture.language.dialect !== culture.language.family ? 0.2 : 0)
      + culture.language.lexicon.filter(w => w.includes("memory")).length * 0.05
    );
    let practiceDiv = clamp01(culture.practices.length / 8);
    if (culture.practices.length >= 2) {
      let totalDist = 0;
      let pairs = 0;
      const effectKeys: (keyof import("./types.ts").PracticeEffects)[] = ["soil", "forest", "food", "water", "knowledge", "stability"];
      for (let i = 0; i < culture.practices.length; i++) {
        for (let j = i + 1; j < culture.practices.length; j++) {
          let dist = 0;
          for (const k of effectKeys) dist += (culture.practices[i].effects[k] - culture.practices[j].effects[k]) ** 2;
          totalDist += Math.sqrt(dist);
          pairs++;
        }
      }
      const meanDist = totalDist / pairs;
      practiceDiv = clamp01(culture.practices.length / 8 + meanDist * 4);
    }
    const ecologicalDiv = (ecology.soil + ecology.forest + ecology.fish + ecology.water) / 4;
    this.state.bioculturalDiversity = Math.cbrt(linguisticDiv * practiceDiv * ecologicalDiv);
  }

  private updatePracticeVulnerability(yearPart: number): void {
    const ecology = this.state.ecology;
    const effectToEco: Record<string, keyof Ecology> = { soil: "soil", forest: "forest", water: "water", food: "soil" };
    const vuln = this.state.practiceVulnerability;
    // Lost practices are no longer in the active list, but their cooldowns
    // must still expire or each loss permanently removes an innovation slot.
    for (const [id, cooldown] of Object.entries(vuln)) {
      if (cooldown >= 0) continue;
      vuln[id] += yearPart;
      if (vuln[id] >= 0) delete vuln[id];
    }

    for (const practice of this.state.culture.practices) {
      const pid = practice.id;
      if (vuln[pid] !== undefined && vuln[pid] < 0) continue;
      let dominantField: keyof Ecology = "soil";
      let dominantVal = -Infinity;
      for (const key of Object.keys(effectToEco) as (keyof typeof effectToEco)[]) {
        if (practice.effects[key as keyof import("./types.ts").PracticeEffects] > dominantVal) {
          dominantVal = practice.effects[key as keyof import("./types.ts").PracticeEffects];
          dominantField = effectToEco[key]!;
        }
      }
      if (ecology[dominantField] < 0.2) {
        vuln[pid] = (vuln[pid] ?? 0) + yearPart;
        if (vuln[pid] >= 5) {
          this.state.culture = {
            ...this.state.culture,
            practices: this.state.culture.practices.filter(p => p.id !== pid),
          };
          vuln[pid] = -2;
        }
      } else {
        if (vuln[pid] !== undefined && vuln[pid] >= 0) vuln[pid] = 0;
      }
    }

    for (const key of Object.keys(vuln)) {
      if (vuln[key] >= 0 && !this.state.culture.practices.some(p => p.id === key)) {
        delete vuln[key];
      }
    }
  }

  private releaseFamineBuffer(population: number): void {
    if (this.state.stores.food >= population * 2.0) return;
    if (!this.state.institutions.forms.includes("commons")) return;
    if (this.state.institutions.commonReserve <= 0.5) return;
    const deficit = population * 2.0 - this.state.stores.food;
    const release = Math.min(this.state.institutions.commonReserve * 0.6, deficit);
    this.state.stores.food += release;
    this.state.institutions.commonReserve -= release;
  }

  private totalBuildings(buildings: Record<BuildingId, number>): number {
    return Object.values(buildings).reduce((sum, count) => sum + count, 0);
  }

  /** Stores are physical stockpiles, not an unbounded score. Markets, homes,
   * and productive works expand reserves; overflow is lost to decay or theft. */
  private storageCapacity(inputs: SimulationInputs): Stores {
    const { buildings, population, infrastructure } = inputs;
    const access = infrastructure.roads * 2 + infrastructure.ports * 7 + infrastructure.tradeRoutes * 10;
    return {
      food: Math.max(12, population * 5.5 + buildings.hut * 7 + (buildings.farm + buildings.orchard + buildings.fishery) * 5 + buildings.market * 28 + access),
      wood: Math.max(12, population * 7 + buildings.hut * 8 + buildings.lumber * 15 + buildings.forge * 14 + buildings.market * 10 + access),
      gold: Math.max(8, population * 4 + buildings.mine * 22 + buildings.forge * 24 + buildings.market * 30 + access),
    };
  }

  private diseaseBurden(inputs: SimulationInputs, care: number): number {
    const density = inputs.population / Math.max(1, inputs.housing);
    const plagueMemory = this.state.culture.practices.some(p => p.name.includes("plague") || p.name.includes("memory")) ? 0.1 : 0;
    return clamp01((this.state.ecology.disease - 0.08) * 1.35 + Math.max(0, density - 0.72) * 0.32 - care - plagueMemory);
  }
}

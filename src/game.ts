import { allocateLabor } from "./simulation/labor.ts";
import { runWorldYears } from "./simulation/world-run.ts";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { chooseNextBuilding, emptyCounts, eraName, SOCIETY_NAMES, SOCIETY_PLANS, type CivSnapshot } from "./ai";
import { BUILDINGS, biomeAllows, type BuildingId } from "./buildings";
import { hash2, hexDistance, hexesInRadius, hexKey, hexNeighbors, hexToWorld, worldToHex } from "./hex";
import {
  createAurora,
  createClouds,
  createComet,
  createEnvironment,
  createHexRing,
  createSky,
  createSkyDome,
  createStars,
  createWater,
  sunFromHour,
  type WaterSystem,
} from "./look";
import {
  applySeasonPalette,
  makeBuilding,
  makeCliffMaterial,
  makeFlowers,
  makeGrassMaterial,
  makeHexColumn,
  makeHuman,
  makeLandmark,
  makeLavaMaterial,
  makePavementMaterial,
  makeSandMaterial,
  makeSheep,
  makeTileDecor,
  SHARED_MODEL_MATERIALS,
  type PersonRole,
} from "./models";
import { LivingWorld, type Weather } from "./life";
import {
  SECONDS_PER_DAY,
  YEAR_SECONDS,
  dayOfSeason,
  daylight,
  farmSeasonYield,
  hourFromDays,
  isNight,
  seasonFromDays,
  timeOfDay,
  yearFromDays,
  type Season,
} from "./time";
import { DISCOVER_COPY, UNLOAD_RADIUS, VIEW_RADIUS, sampleWorld, styleForKind, type LandKind, type WorldSample } from "./world";
import { Hud } from "./ui";
import { developmentStage, isUnlocked, specialtyFor } from "./civilization";
import { goalCopy, type SimulationConfig } from "./config";
import { createCosmicSystem, type CosmicSystem } from "./cosmos";
import { DIRECTIVE_COPY, directivesFromText, speedFromText, yearsFromText, type Directive } from "./directive";
import { DEFAULT_OPENROUTER_MODEL, interpretCouncilInstruction } from "./openrouter.ts";
import { institutionEffects } from "./simulation/institutions.ts";
import { innovationEffects } from "./simulation/innovation.ts";
import { SimulationClient } from "./simulation/client.ts";
import type { CulturalState, CultureTraits, RegionSimulationInput, SimulationInputs } from "./simulation/types.ts";
import type { Capabilities, EvolutionEra } from "./simulation/evolution.ts";
import { disposeEraMonument, ERA_MONUMENT_TITLES, makeDilemmaRelic, makeDynastyBeacon, makeEraMonument, updateEraMonument } from "./era-monuments";
import { chooseCouncilAutoOption, pickNextDilemma, practiceFromDilemmaOption, type DilemmaOption, type HistoricalDilemma } from "./dilemmas";
import { blocBackingForOption, computeCouncilBlocs, COUNCIL_BLOC_META, dilemmaBlocReaction } from "./council-blocs";
import { downloadPostcardPng } from "./postcard";
import { seedQueryUrlFromConfig, shareableUrlFromConfig } from "./presets";
import { NotableRegistry } from "./notables";
import { StratigraphicArchive, type StratumKind } from "./strata";
import { advanceCelestialEvent, moonPhaseFromDays, rollCelestialEvent, type CelestialEventState } from "./celestial";
import { CelebrationSystem } from "./celebration";
import { isSoftwareRenderer, nextQuality, parseQuality, QUALITY_PROFILES, QUALITY_STORAGE_KEY, type GraphicsQuality } from "./quality";
import { ECOLOGY_LENS_HINTS, ECOLOGY_LENS_LABELS, ecologyLensColorHex, nextEcologyLens, tileEcologyMetric, type EcologyLensMode } from "./ecology-lens";
import { computeAtmosphereState, type AtmosphereState } from "./atmosphere-state";
import { animateTradeBoat, makeTradeBoat } from "./trade-ships";
import { AutoTourController, type TourStop } from "./tour";
import { computeEraProgress, stepSimulationSpeed } from "./era-progress";
import { downloadSagaMarkdown } from "./saga-export";
import { buildDecisionCaseBundle, createDecisionCaseRecord, downloadDecisionCasesJson, sanitizeDecisionCaseRecords, type DecisionCaseRecord } from "./decision-export";
import { disposeObject3D } from "./dispose";
import { exchangeRegions, type NetworkConnection, type NetworkRegion } from "./simulation/network.ts";
import { forkCulture, forkInnovations, shouldSocietyCollapse, shouldSocietyFragment } from "./simulation/lineage.ts";
import { generatePersonName } from "./simulation/culture.ts";
import { annualBirths, hardshipLosses, computeDeaths } from "./population.ts";
import { DiplomacyManager } from "./diplomacy-manager.ts";
import { createWorldManifest, serializeExperiment, type WorldManifest } from "./simulation/manifest.ts";
import { classifyChronicleEvent, EventChronicle } from "./simulation/chronicle.ts";
import { HouseholdSystem, inheritBehavioralStrategy, initialBehavioralStrategy, type HouseholdMetrics } from "./simulation/households.ts";
import { settleShipment } from "./simulation/market.ts";
import { resolveConflict } from "./simulation/conflict.ts";
import { advanceDiplomaticChannel, channelSupportsContact, channelSupportsTrade, createDiplomaticChannel, dispatchMessage, type DiplomaticMessageKind } from "./simulation/diplomacy.ts";
import { advanceRegionalRelation, createRegionalRelation, regionalRelationMode, type RegionalRelation } from "./simulation/interregional.ts";
import { TerrainChunks } from "./terrain-chunks";
import { WorldState } from "./world-state";
import type { HistoryLayer, HistoryMark, TerritorialClaim } from "./world-state";
import { createSpacecraftSystem, type SpacecraftSystem } from "./spacecraft";
import { createSubatomicSystem, type SubatomicSystem } from "./subatomic";
import { originProfile, type OriginProfile } from "./origins";
import { advanceWar, computeStrength, computeWarStakes, createWar, type WarState } from "./simulation/warfare.ts";
import { SeededRandom } from "./simulation/random.ts";
import { applyLocustDamage, resolveCatastropheDamage, rollCatastrophe } from "./catastrophes";
import { AmbienceEngine } from "./ambience";
import { buildNeighborSummaries, ObserverPanel } from "./observer-panel";
import { forkWorldSaveWithDirective, type WhatIfPolicyId } from "./timeline-lab";
import { parseWorldSave, PENDING_LOAD_STORAGE_KEY, serializeWorldSave, WORLD_SAVE_SCHEMA, type WorldSaveFile } from "./world-save";
import { matchKeybinding, shouldIgnoreShortcutTarget, visibleShortcutsByGroup } from "./keybindings";
import { computeDemographics, type CatastropheState, type CivilizationGoal, type CommunicationLink, type Critter, type District, type ObservatoryView, type ObserverLens, type Person, type Society, type Tile, type TradeRoute, type WorldEvent } from "./game-types";



const JOB_FOR_ROLE: Partial<Record<PersonRole, BuildingId>> = {
  farmer: "farm",
  miner: "mine",
  fisher: "fishery",
  woodcutter: "lumber",
  keeper: "shrine",
  merchant: "market",
  grower: "orchard",
  smith: "forge",
};

const DISTRICT_FOR_BUILDING: Record<BuildingId, District> = {
  hut: "homes", farm: "fields", orchard: "fields", lumber: "works", mine: "works", forge: "works", shrine: "civic", market: "civic", fishery: "harbor",
};
const DISTRICT_OFFSETS: Record<District, readonly [number, number]> = {
  homes: [0, 0], fields: [-4, 3], works: [4, -3], civic: [2, 2], harbor: [-2, -4],
};
const BUILDING_TECH: Record<BuildingId, number> = { hut: 1, farm: 1, fishery: 1, lumber: 1, orchard: 2, market: 2, shrine: 2, mine: 3, forge: 4 };

const WEATHER_COPY: Record<Weather, string> = {
  clear: "Skies clear. Good traveling weather.",
  overcast: "Cloud cover settles in. The air is cool, but travel is still open.",
  rain: "Rain on the fields. Crops drink deep.",
  storm: "A storm rolls in. People slow, seas rise.",
};

const HEX_SIZE = 1;
const VIEW_OFFSETS = hexesInRadius(VIEW_RADIUS);
const SPACECRAFT_DECK = hexesInRadius(10);

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly clock = new THREE.Clock();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly tiles = new Map<string, Tile>();
  private readonly tileGroup = new THREE.Group();
  private readonly worldState: WorldState;
  private readonly terrainChunks: TerrainChunks;
  private readonly roadGroup = new THREE.Group();
  private readonly roadEdges = new Map<string, THREE.Group>();
  private readonly tradeGroup = new THREE.Group();
  private readonly tradeRoutes = new Map<string, TradeRoute>();
  private readonly communicationGroup = new THREE.Group();
  private readonly communicationLinks = new Map<string, CommunicationLink>();
  private readonly regionalRelations = new Map<string, RegionalRelation>();
  private readonly activityLog: { message: string; kind: import("./simulation/manifest.ts").ChronicleEventKind; year: number; season: string }[] = [];
  private readonly water: WaterSystem;
  private readonly clouds: THREE.Group;
  private readonly cosmos: CosmicSystem;
  private readonly spacecraft: SpacecraftSystem | null;
  private readonly subatomic: SubatomicSystem;
  private readonly popIns: { object: THREE.Object3D; t: number; target: number }[] = [];
  private readonly swaying: THREE.Object3D[] = [];
  private readonly smokeStacks: THREE.Object3D[] = [];
  private readonly shrineOrbs: THREE.Object3D[] = [];
  private readonly nightLights: THREE.Mesh[] = [];
  private readonly peopleGroup = new THREE.Group();
  private readonly people: Person[] = [];
  private readonly peopleByRegion = new Map<string, Person[]>();
  private readonly households = new HouseholdSystem();
  private householdMetrics: HouseholdMetrics | null = null;
  private personSerial = 0;
  private readonly hexGeo = makeHexColumn();
  private readonly hud = new Hud();
  private readonly discovered = new Set<LandKind>(["home"]);
  private readonly playerIslands = new Set<string>(["0,0"]);
  private lastFocus = "";
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly fill: THREE.DirectionalLight;
  private readonly sunDisc: THREE.Mesh;
  private readonly moonDisc: THREE.Mesh;
  private readonly aurora: THREE.Group;
  private readonly comet: THREE.Group;
  private readonly skyDome: THREE.Mesh;
  private readonly stars: THREE.Points;
  private simDays = 0.4;
  /** Observer time deliberately advances at a fixed visual pace. */
  private visualDays = 0.4;
  private weatherDays = 0.4;
  private speed = 1;
  private season: Season = "Spring";
  private visualSeason: Season = "Spring";
  private gold = 72;
  private food = 22;
  private wood = 16;
  private mood = 52;
  private technology = 0;
  private hullIntegrity = 97;
  private culturalInfluence: Partial<CultureTraits> = {};
  private playerDiseaseImport = 0;
  private readonly societyDiseaseImport = new Map<string, number>();
  private weather: Weather = "clear";
  private weatherUntil = 1.1;
  private readonly weatherPace: number;
  private event: WorldEvent = "none";
  private eventUntil = 0;
  private goal: CivilizationGoal;
  private goalTier = 1;
  private migrationResolved = false;
  private readonly auto = true;
  private directive: Directive = "balanced";
  private directiveQueue: Directive[] = [];
  private autoTimer = 0;
  private societyTimer = 0;
  private diplomacyTimer = 0;
  private regionalNetworkTimer = 0;
  private lifecycleTimer = 0;
  private readonly fragmentationCooldown = new Map<string, number>();
  private readonly diplomacyMgr = new DiplomacyManager();
  private readonly fallenLineages = new Map<string, CulturalState>();
  private readonly renewalUntil = new Map<string, number>();
  private societyLensIndex = 0;
  private prevCrisisState = { pandemic: false, war: false, catastrophe: false, alien: false, collapse: false };
  private growTimer = 0;
  private hungerTimer = 0;
  private seeded = false;
  private readonly founded = new Set<string>();
  private readonly societies = new Map<string, Society>();
  private readonly animals: Critter[] = [];
  private readonly life = new LivingWorld();
  private readonly celebrations = new CelebrationSystem();
  private readonly tour = new AutoTourController(9.5);
  private readonly strata = new StratigraphicArchive(18);
  private readonly decisionCases: DecisionCaseRecord[] = [];
  private running = true;
  private hudTimer = 0;
  private qualityPreset: GraphicsQuality = "balanced";
  private ecologyLens: EcologyLensMode = "normal";
  private atmosphereState: AtmosphereState = computeAtmosphereState({
    legitimacy: 0.65,
    drought: 0,
    disease: 0.05,
    majorityBloc: "commons",
    pandemicActive: false,
  });
  private renderScale = 1.25;
  private qualityTimer = 0;
  private qualityFrames = 0;
  private lastRenderMs = 0;
  private cosmicMode = false;
  private observatoryView: ObservatoryView = "world";
  private readonly visualStyle: SimulationConfig["visualStyle"];
  private readonly origin: SimulationConfig["origin"];
  private readonly originProfile: OriginProfile;
  private readonly spacecraftMode: boolean;
  private readonly simulation: SimulationClient;
  private readonly manifest: WorldManifest;
  private readonly chronicle: EventChronicle;
  private readonly observerPanel: ObserverPanel;
  private readonly ambience = new AmbienceEngine();
  private readonly selectionRing: THREE.Line;
  private readonly monumentGroup = new THREE.Group();
  private eraMonument: THREE.Group | null = null;
  private monumentEra: EvolutionEra | null = null;
  private monumentTarget = new THREE.Vector3();
  private readonly monumentRelics: string[] = [];
  private readonly seenDilemmas = new Set<string>();
  private activeDilemma: { dilemma: HistoricalDilemma; remaining: number; duration: number } | null = null;
  private nextDilemmaYear = 8;
  private readonly notables = new NotableRegistry();
  private celestialEvent: CelestialEventState | null = null;
  private lastCelestialEventDay = -300;
  private readonly coastalFoamGeo = new THREE.RingGeometry(HEX_SIZE * 0.88, HEX_SIZE * 1.1, 6);
  private readonly coastalFoamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f8fa,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private lastSavedSpeed = 4;
  private lastChronicleCheckpointYear = 0;
  private readonly directiveHistory: string[] = [];
  private lastSimulationInputs: SimulationInputs | null = null;
  private readonly hardshipCredits = new Map<string, number>();
  private readonly birthCredits = new Map<string, number>();
  private worldRun: AbortController | null = null;
  private batchUpdating = false;
  private lastRunRender = 0;
  private projectedCheckpointDay: number | null = null;
  private lastRegionalSnapshots: ReadonlyMap<string, Readonly<import("./simulation/types.ts").SimulationSnapshot>> = new Map();
  private readonly lastAppliedRegionalSnapshots = new Map<string, Readonly<import("./simulation/types.ts").SimulationSnapshot>>();
  private lastOriginCrisis: string | null = null;
  private lastAlienPhase: string | null = null;
  private alienSignalBeacon: THREE.Mesh | null = null;
  private readonly gameRandom!: SeededRandom;
  private catastrophe: CatastropheState | null = null;
  private lastEruptionDay = -Infinity;
  private readonly lastKnownTechniques = new Set<string>();
  private readonly techniqueDisruption = new Map<string, number>();
  private pointerDown: { x: number; y: number } | null = null;
  private readonly navigationKeys = new Set<string>();
  private observerMove: {
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    fromPosition: THREE.Vector3;
    toPosition: THREE.Vector3;
    progress: number;
    observatoryView?: ObservatoryView;
  } | null = null;

  constructor(canvas: HTMLCanvasElement, config: SimulationConfig) {
    this.canvas = canvas;
    this.visualStyle = config.visualStyle;
    this.origin = config.origin;
    this.originProfile = originProfile(config.origin);
    this.manifest = createWorldManifest(config);
    this.chronicle = new EventChronicle();
    this.observerPanel = new ObserverPanel({
      onFocusSociety: (societyId) => {
        const home = this.settlementHome(societyId);
        if (home) {
          this.travelObserverTo(this.tileTop(home));
          const soc = this.societies.get(societyId);
          this.setHint(`Observer traveling to ${soc?.name ?? "neighboring society"}.`);
        }
      },
      onFocusMonument: () => {
        if (this.eraMonument) {
          if (this.observatoryView !== "world") this.setObservatoryView("world");
          this.frameObserver(this.monumentTarget, 28);
          const info = this.monumentEra ? ERA_MONUMENT_TITLES[this.monumentEra] : null;
          this.setHint(info ? `Visiting ${info.name} (${this.monumentEra} era landmark).` : "Visiting the civilization landmark.");
        }
      },
      onFocusCitizen: (personId) => {
        const person = this.people.find((p) => p.id === personId);
        if (!person) return;
        this.cancelAutoTour();
        if (this.observatoryView !== "world") this.setObservatoryView("world");
        const beaconTarget = person.mesh.position.clone().add(new THREE.Vector3(0, 1.35, 0));
        this.frameObserver(beaconTarget, 15);
        const beacon = person.mesh.userData.notableBeacon as THREE.Mesh | undefined;
        if (beacon) beacon.userData.highlightUntil = performance.now() + 3000;
        const citizenTile = this.tiles.get(hexKey(person.q, person.r));
        if (citizenTile) {
          const top = this.tileTop(citizenTile);
          this.selectionRing.position.set(top.x, top.y + 0.04, top.z);
          this.selectionRing.visible = !this.spacecraftMode;
        }
        const notable = this.notables.findById(personId);
        this.setHint(notable ? `Focused on ${notable.name}${notable.house ? ` (${notable.house})` : ""}, ${notable.title} (age ${notable.age}).` : `Focused on ${person.name}.`);
      },
      onDownloadSaga: (panelData) => this.exportChronicleMarkdown(panelData),
      onExportDecisions: () => {
        const bundle = buildDecisionCaseBundle(this.manifest.config.seed, this.origin, this.decisionCases);
        downloadDecisionCasesJson(bundle);
        this.setHint(`Exported ${bundle.cases.length} decision case(s) for Seed #${bundle.seed}.`);
      },
      onCopySeedLink: () => this.copySeedLink(),
      onCopyCaption: (caption) => {
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(caption).then(
            () => this.setHint("Copied shareable chronicle caption to clipboard."),
            () => this.setHint(caption),
          );
        } else {
          this.setHint(caption);
        }
      },
      onPlayWhatIfFork: (policy) => this.playAlternateTimelineFork(policy),
      onOpen: () => this.refreshHud(),
    });
    this.gameRandom = new SeededRandom(config.seed ^ 0x47414d45);
    this.spacecraftMode = config.origin === "spacecraft";
    this.worldState = new WorldState(config.seed, config.archetype);
    this.weatherPace = config.temperament === "calm" ? 1.65 : config.temperament === "wild" ? 0.72 : 1;
    this.terrainChunks = new TerrainChunks(this.worldState, 19, 128, this.visualStyle);
    const baseStores = config.resources === "lean" ? { gold: 36, food: 12, wood: 8 } : config.resources === "abundant" ? { gold: 120, food: 40, wood: 32 } : { gold: 72, food: 22, wood: 16 };
    const startingStores = {
      gold: baseStores.gold + this.originProfile.storeBonus.gold,
      food: baseStores.food + this.originProfile.storeBonus.food,
      wood: baseStores.wood + this.originProfile.storeBonus.wood,
    };
    this.gold = startingStores.gold;
    this.food = startingStores.food;
    this.wood = startingStores.wood;
    this.mood = this.originProfile.startingMood;
    this.goal = config.goal;
    this.speed = config.speed;
    this.technology = Math.max(config.technology === "advanced" ? 90 : config.technology === "developing" ? 30 : 0, this.originProfile.knowledgeFloor);
    this.simulation = new SimulationClient(config.seed, startingStores, this.technology);
    this.weatherUntil = this.weatherDays + 0.75 * this.weatherPace;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "default" });
    this.renderer.setClearColor(0x000000, this.spacecraftMode ? 0 : 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.renderScale));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.4, 9000);
    this.camera.position.set(28, 34, 38);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.panSpeed = 2.1;
    this.controls.maxPolarAngle = Math.PI / 2.18;
    this.controls.minPolarAngle = 0.18;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 7000;
    this.controls.target.set(0, 1.2, 0);

    this.scene.fog = new THREE.FogExp2(0x9ec9c8, 0.00115);
    this.scene.background = new THREE.Color(0x8ec8c4);

    const sky = createSky();
    this.scene.environment = createEnvironment(this.renderer, sky);
    this.scene.environmentIntensity = 0.28;
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome);
    this.stars = createStars();
    this.scene.add(this.stars);
    this.aurora = createAurora();
    this.scene.add(this.aurora);
    this.comet = createComet();
    this.scene.add(this.comet);

    this.hemi = new THREE.HemisphereLight(0xd7ecff, 0x6a4a2c, 0.42);
    this.scene.add(this.hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff0d2, 3.1);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.035;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.camera.left = -48;
    this.sunLight.shadow.camera.right = 48;
    this.sunLight.shadow.camera.top = 48;
    this.sunLight.shadow.camera.bottom = -48;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fill = new THREE.DirectionalLight(0x9ad0ff, 0.22);
    this.fill.position.set(-14, 10, -12);
    this.scene.add(this.fill);

    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false }),
    );
    this.scene.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xcdd6e8, fog: false }),
    );
    this.scene.add(this.moonDisc);

    this.water = createWater();
    this.scene.add(this.water.mesh);
    this.clouds = createClouds();
    this.scene.add(this.clouds);
    this.cosmos = createCosmicSystem();
    this.scene.add(this.cosmos.group);
    this.subatomic = createSubatomicSystem(config.seed);
    this.scene.add(this.subatomic.group);
    this.spacecraft = this.spacecraftMode ? createSpacecraftSystem() : null;
    if (this.spacecraft) this.scene.add(this.spacecraft.group);
    this.scene.add(this.roadGroup);
    this.scene.add(this.terrainChunks.group);
    this.scene.add(this.tileGroup);
    this.scene.add(this.tradeGroup);
    this.scene.add(this.communicationGroup);
    this.scene.add(this.peopleGroup);
    this.scene.add(this.life.group);
    this.scene.add(this.celebrations.group);
    this.scene.add(this.monumentGroup);
    this.selectionRing = createHexRing(HEX_SIZE * 0.96);
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);
    if (this.spacecraftMode) {
      this.camera.position.set(23, 28, 30);
      this.controls.target.set(0, 0, 0);
      this.terrainChunks.group.visible = false;
      this.water.mesh.visible = false;
      this.clouds.visible = false;
      this.life.group.visible = false;
    }
    this.ensureWorld();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.05, 0.2, 0.94);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.bindUi();
    this.initQualityPreset();
    this.initWelcomeToast();
    this.bindObserverNavigation();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    applySeasonPalette(this.season);
    this.updateLighting();
    this.seedCivilization();
    this.notables.sync(this.citizens(), yearFromDays(this.simDays), this.simulation.snapshot.era);
    this.syncNotableBeacons();
    this.syncEraMonument(this.simulation.snapshot.era, false);
    this.captureChronicleCheckpoint();
    this.refreshHud();
    (window as unknown as { game: Game }).game = this;
    this.setHint(`${goalCopy(config.goal)} Write “speed 2×” or “pause time” to set the observer pace.`);
    this.loop();
  }

  private ensureWorld(): void {
    if (this.spacecraftMode) {
      this.ensureSpacecraftDeck();
      return;
    }
    const focus = worldToHex(this.controls.target.x, this.controls.target.z, HEX_SIZE);
    const focusKey = `${Math.round(focus.q / 3)},${Math.round(focus.r / 3)}`;
    const first = this.tiles.size === 0;
    if (!first && focusKey === this.lastFocus) return;
    this.lastFocus = focusKey;

    for (const offset of VIEW_OFFSETS) {
      const q = focus.q + offset.q;
      const r = focus.r + offset.r;
      if (this.tiles.has(hexKey(q, r))) continue;
      const sample = this.worldState.sample(q, r);
      if (!sample) continue;
      this.stampTile(q, r, sample);
      if (!this.discovered.has(sample.kind)) {
        this.discovered.add(sample.kind);
        this.setHint(DISCOVER_COPY[sample.kind]);
      }
    }
    this.terrainChunks.update(focus.q, focus.r);
    this.pruneWorld(focus.q, focus.r);
    if (this.seeded) this.tryFoundSocieties();
  }

  /** The orbital scenario uses a finite, sealed hex deck rather than a procedural planet. */
  private ensureSpacecraftDeck(): void {
    if (this.tiles.size > 0) return;
    for (const offset of SPACECRAFT_DECK) {
      const distance = hexDistance(offset.q, offset.r);
      const sample: WorldSample = {
        land: true,
        kind: "metro",
        biome: distance < 3 ? "urban" : "plaza",
        height: 0.42,
        terrain: "plain",
        coast: false,
        buildable: distance < 9,
        landmark: "none",
        islandId: "0,0",
      };
      this.stampTile(offset.q, offset.r, sample);
    }
  }

  private pruneWorld(fq: number, fr: number): void {
    const occupied = new Set<string>();
    for (const person of this.people) {
      occupied.add(hexKey(person.q, person.r));
      occupied.add(hexKey(person.destQ, person.destR));
    }
    const keepIslands = new Set<string>(["0,0", ...this.societies.keys()]);
    for (const [key, tile] of this.tiles) {
      if (tile.building) continue;
      if (occupied.has(key)) continue;
      if (keepIslands.has(tile.islandId)) continue;
      if (hexDistance(tile.q - fq, tile.r - fr) <= UNLOAD_RADIUS) continue;
      this.tileGroup.remove(tile.mesh);
      this.disposeTileSubtree(tile.mesh);
      this.tiles.delete(key);
    }
    this.pruneAnimatedRegistries();
  }

  private disposeTileSubtree(object: THREE.Object3D): void {
    disposeObject3D(object, {
      skipGeometries: new Set<THREE.BufferGeometry>([this.hexGeo, this.coastalFoamGeo]),
      skipMaterials: new Set<THREE.Material>([this.coastalFoamMat, ...SHARED_MODEL_MATERIALS]),
    });
  }

  private pruneAnimatedRegistries(): void {
    const isLive = (obj: THREE.Object3D) => obj.parent !== null;
    this.swaying.splice(0, this.swaying.length, ...this.swaying.filter(isLive));
    this.smokeStacks.splice(0, this.smokeStacks.length, ...this.smokeStacks.filter(isLive));
    this.shrineOrbs.splice(0, this.shrineOrbs.length, ...this.shrineOrbs.filter(isLive));
    this.nightLights.splice(0, this.nightLights.length, ...this.nightLights.filter(isLive));
  }

  private stampTile(q: number, r: number, sample: NonNullable<ReturnType<typeof sampleWorld>>): void {
    const { x, z } = hexToWorld(q, r, HEX_SIZE);
    const n = hash2(q, r);
    const scaleY = Math.max(0.55, sample.height);
    const baseY = scaleY * 0.5 - 0.14;
    const tint = new THREE.Color();
    const cliff = makeCliffMaterial();

    if (this.spacecraftMode) {
      tint.setHSL(sample.biome === "urban" ? 0.58 : 0.56, 0.13, sample.biome === "urban" ? 0.24 + n * 0.04 : 0.37 + n * 0.04);
      cliff.color.setHex(0x1b2632);
    } else

    if (sample.biome === "sand") {
      tint.setHSL(0.09, 0.46, 0.5 + n * 0.05);
      cliff.color.setHex(0xc49a6a);
    } else if (sample.biome === "desert") {
      tint.setHSL(0.11, 0.62, 0.58 + n * 0.08);
      cliff.color.setHex(0xc4a060);
    } else if (sample.biome === "volcanic") {
      tint.setHex(0x4a2018);
      cliff.color.setHex(0x2c201c);
    } else if (sample.biome === "crystal") {
      tint.setHSL(0.55, 0.35, 0.42 + n * 0.08);
      cliff.color.setHex(0x4a6070);
    } else if (sample.biome === "ruin") {
      tint.setHSL(0.12, 0.18, 0.42);
      cliff.color.setHex(0x8a8074);
    } else if (sample.biome === "snow") {
      tint.setHSL(0.55, 0.08, 0.82);
      cliff.color.setHex(0x8f8680);
    } else if (sample.biome === "rock") {
      if (sample.kind === "mesa") {
        tint.setHSL(0.05, 0.48, 0.42 + n * 0.08);
        cliff.color.setHex(0x8a3a22);
      } else {
        tint.setHSL(0.08, 0.12, 0.38 + n * 0.06);
        cliff.color.setHex(0x6a5a4c);
      }
    } else if (sample.biome === "jungle") {
      tint.setHSL(0.32, 0.62, 0.22 + n * 0.06);
      cliff.color.setHex(0x3a2814);
    } else if (sample.biome === "swamp") {
      tint.setHSL(0.22, 0.28, 0.22 + n * 0.05);
      cliff.color.setHex(0x3a3420);
    } else if (sample.biome === "urban") {
      tint.setHSL(0.62, 0.05, 0.2 + n * 0.07);
      cliff.color.setHex(0x3a3e44);
    } else if (sample.biome === "plaza") {
      tint.setHSL(0.1, 0.07, 0.64 + n * 0.05);
      cliff.color.setHex(0x8a8680);
    } else {
      tint.setHSL(0.23 + n * 0.04, 0.58, 0.34 + n * 0.08);
      cliff.color.setHex(0xc49a6a);
    }
    this.applyVisualStyle(tint, cliff.color);
    this.applyOriginLandscapeStyle(tint, cliff.color);
    const stored = this.worldState.tile(q, r);

    const top =
      sample.landmark === "vent"
        ? makeLavaMaterial()
        : sample.biome === "urban" || sample.biome === "plaza"
          ? makePavementMaterial(tint)
          : sample.biome === "sand" || sample.biome === "desert"
            ? makeSandMaterial(tint)
            : makeGrassMaterial(tint);
    this.applyTerritoryColor(top.color, stored.owner, stored.territory);
    top.userData.baseColorHex = top.color.getHex();
    const bottom = new THREE.MeshStandardMaterial({ color: this.spacecraftMode ? 0x101923 : 0x3d2a1c, roughness: this.spacecraftMode ? 0.52 : 1, metalness: this.spacecraftMode ? 0.45 : 0, flatShading: true });
    const mesh = new THREE.Mesh(this.hexGeo, [cliff, top, bottom]);
    mesh.position.set(x, baseY, z);
    mesh.scale.y = scaleY;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData = { q, r };
    this.tileGroup.add(mesh);

    let decor: THREE.Object3D | null = null;
    let wooded = false;
    if (sample.landmark !== "none") {
      decor = makeLandmark(sample.landmark);
    }
    if (!decor && sample.terrain === "mountain") {
      decor = this.makeMountainDecor(sample.biome === "snow");
    } else if (!decor && sample.biome === "jungle" && n > 0.28) {
      decor = makeTileDecor("palm", n);
      wooded = true;
    } else if (!decor && sample.biome === "desert" && n > 0.45) {
      decor = makeTileDecor("cactus", n);
    } else if (!decor && sample.biome === "swamp" && n > 0.32) {
      decor = makeTileDecor("reeds", n);
    } else if (!decor && sample.biome === "snow" && n > 0.4) {
      decor = makeTileDecor(n > 0.78 ? "ice" : "pine", n);
    } else if (!decor && sample.biome === "grass" && n > 0.6) {
      decor = makeTileDecor(n > 0.82 ? "pine" : "round", n);
      wooded = true;
    } else if (!decor && sample.kind === "atoll" && n > 0.55) {
      decor = makeTileDecor("palm", n);
    } else if (!decor && sample.coast && n > 0.72) {
      decor = makeTileDecor("rocks", n);
    } else if (!decor && sample.biome === "rock" && n > 0.7) {
      decor = makeTileDecor("rocks", n);
    } else if (!decor && sample.biome === "urban" && n > 0.8 && n < 0.88) {
      decor = makeTileDecor("lamp", n);
    } else if (!decor && sample.biome === "plaza" && n > 0.35) {
      decor = makeTileDecor("planter", n);
    } else if (!decor && sample.biome === "grass" && n > 0.28 && n < 0.55) {
      decor = makeFlowers(n);
    }
    if (decor) {
      decor.position.y = 0.5;
      mesh.add(decor);
    }
    if (sample.coast && !this.spacecraftMode) {
      const foam = new THREE.Mesh(this.coastalFoamGeo, this.coastalFoamMat);
      foam.rotation.x = -Math.PI / 2;
      foam.rotation.z = Math.PI / 6;
      foam.position.y = (0.045 - baseY) / Math.max(0.1, scaleY);
      mesh.add(foam);
    }
    this.registerAnimatedObjects(mesh);

    this.tiles.set(hexKey(q, r), {
      q,
      r,
      building: null,
      mesh,
      buildingMesh: null,
      decor,
      baseY,
      scaleY,
      topMat: top,
      baseTop: tint.clone(),
      biome: sample.biome,
      terrain: sample.terrain,
      buildable: sample.buildable,
      coast: sample.coast,
      wooded,
      owner: stored.owner,
      territory: stored.territory,
      claimant: stored.claimant,
      contestedWith: stored.contestedWith,
      kind: sample.kind,
      islandId: sample.islandId,
      buildLeft: 0,
      buildTotal: 0,
      ready: false,
      historyMesh: null,
    });
    const tile = this.tiles.get(hexKey(q, r)) as Tile;
    if (this.ecologyLens !== "normal") this.applyEcologyLensToTile(tile);
    this.paintStratigraphy(tile, stored.history);
    if (stored.building) this.restoreBuilding(tile, stored);
  }

  private applyVisualStyle(top: THREE.Color, cliff: THREE.Color): void {
    if (this.visualStyle === "austere") {
      top.lerp(new THREE.Color(0x60747a), 0.32).offsetHSL(0, -0.18, -0.05);
      cliff.lerp(new THREE.Color(0x454c50), 0.32).offsetHSL(0, -0.14, -0.04);
    } else if (this.visualStyle === "radiant") {
      top.offsetHSL(0.015, 0.16, 0.09);
      cliff.offsetHSL(-0.01, 0.12, 0.045);
    }
  }

  /** A scenario's material inheritance is readable before any HUD value is. */
  private applyOriginLandscapeStyle(top: THREE.Color, cliff: THREE.Color): void {
    if (this.spacecraftMode) return;
    if (this.origin === "camp") {
      top.lerp(new THREE.Color(0x8a7547), 0.12);
      cliff.lerp(new THREE.Color(0x66503b), 0.14);
    } else if (this.origin === "farmers") {
      top.lerp(new THREE.Color(0x6e9a48), 0.16).offsetHSL(0.01, 0.04, 0.015);
      cliff.lerp(new THREE.Color(0x8b7040), 0.1);
    } else if (this.origin === "city") {
      top.lerp(new THREE.Color(0x71818b), 0.23).offsetHSL(-0.015, -0.08, -0.02);
      cliff.lerp(new THREE.Color(0x625d58), 0.22);
    }
  }

  private applyTerritoryColor(color: THREE.Color, owner: Tile["owner"], territory: TerritorialClaim = "none"): void {
    if (territory === "contested") {
      color.lerp(new THREE.Color(0xe2ad45), 0.46);
      return;
    }
    if (territory === "memory") {
      color.lerp(new THREE.Color(0x876ca0), 0.3);
      return;
    }
    if (owner === "player") color.lerp(new THREE.Color(0x4aa9d6), territory === "sovereignty" ? 0.3 : 0.18);
    if (owner === "tribe") color.lerp(new THREE.Color(0xc86d5a), territory === "sovereignty" ? 0.3 : 0.18);
  }

  private claimantFor(tile: Tile): string | null {
    if (tile.owner === "player") return "player";
    return tile.owner === "tribe" ? tile.islandId : null;
  }

  private paintTerritory(tile: Tile): void {
    const color = tile.baseTop.clone();
    this.applyTerritoryColor(color, tile.owner, tile.territory);
    tile.topMat.color.copy(color);
    tile.topMat.userData.baseColorHex = color.getHex();
    if (this.ecologyLens !== "normal") this.applyEcologyLensToTile(tile);
  }

  /** Render the durable residue of previous land use as low, translucent
   * marks: field contours, erosion, abandoned foundations and route traces. */
  private paintStratigraphy(tile: Tile, history: HistoryLayer): void {
    if (tile.historyMesh) tile.mesh.remove(tile.historyMesh);
    const layer = new THREE.Group();
    const addDisc = (radius: number, color: number, opacity: number) => {
      const mark = new THREE.Mesh(new THREE.CircleGeometry(radius, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
      mark.rotation.x = -Math.PI / 2;
      mark.position.y = 0.507;
      layer.add(mark);
    };
    if (history.cultivation > 0.03) {
      for (const radius of [0.24, 0.4]) {
        const contour = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.025, 6), new THREE.MeshBasicMaterial({ color: 0xb38b47, transparent: true, opacity: history.cultivation * 0.38, depthWrite: false, side: THREE.DoubleSide }));
        contour.rotation.x = -Math.PI / 2;
        contour.position.y = 0.509;
        layer.add(contour);
      }
    }
    if (history.erosion > 0.03) addDisc(0.34, 0x473228, history.erosion * 0.32);
    if (history.abandonment > 0.03) {
      const footprint = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.32, 4), new THREE.MeshBasicMaterial({ color: 0x9d86a5, transparent: true, opacity: history.abandonment * 0.44, depthWrite: false, side: THREE.DoubleSide }));
      footprint.rotation.x = -Math.PI / 2;
      footprint.rotation.z = Math.PI / 4;
      footprint.position.y = 0.511;
      layer.add(footprint);
    }
    if (history.trade > 0.03) {
      const route = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.455, 6), new THREE.MeshBasicMaterial({ color: 0xd8aa55, transparent: true, opacity: history.trade * 0.36, depthWrite: false, side: THREE.DoubleSide }));
      route.rotation.x = -Math.PI / 2;
      route.position.y = 0.513;
      layer.add(route);
    }
    if (layer.children.length === 0) return;
    tile.historyMesh = layer;
    tile.mesh.add(layer);
  }

  private recordStratigraphy(tile: Tile, mark: HistoryMark, amount: number): void {
    this.paintStratigraphy(tile, this.worldState.markHistory(tile.q, tile.r, mark, amount));
  }

  private recordRegionalStratigraphy(id: string, mark: HistoryMark, amount: number): void {
    const tile = id === "player"
      ? [...this.tiles.values()].find((candidate) => candidate.owner === "player" && candidate.ready)
      : [...this.tiles.values()].find((candidate) => candidate.islandId === id && candidate.owner === "tribe" && candidate.ready);
    if (tile) this.recordStratigraphy(tile, mark, amount);
  }

  private restoreBuilding(tile: Tile, stored: import("./world-state").StoredTile): void {
    if (!stored.building || !stored.owner) return;
    tile.building = stored.building;
    tile.owner = stored.owner;
    tile.buildLeft = stored.buildLeft;
    tile.buildTotal = stored.buildTotal;
    tile.ready = stored.ready;
    if (tile.decor) {
      tile.mesh.remove(tile.decor);
      tile.decor = null;
    }
    tile.buildingMesh = makeBuilding(stored.building, this.architectureFor(tile));
    tile.buildingMesh.position.y = 0.5;
    const built = stored.ready || stored.buildTotal <= 0 ? 1 : Math.max(0.28, 1 - stored.buildLeft / stored.buildTotal);
    tile.buildingMesh.scale.setScalar(built);
    tile.mesh.add(tile.buildingMesh);
    this.registerAnimatedObjects(tile.buildingMesh);
    if (tile.ready) {
      this.markRoads(tile);
      this.attachPort(tile);
    }
  }

  private makeMountainDecor(snowCapped: boolean): THREE.Group {
    const mountain = new THREE.Group();
    const rock = new THREE.MeshStandardMaterial({ color: snowCapped ? 0x74777a : 0x66574b, roughness: 1, flatShading: true });
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.05, 5), rock);
    peak.position.y = 0.5;
    peak.rotation.y = Math.PI * 0.18;
    mountain.add(peak);
    if (snowCapped) {
      const snow = new THREE.Mesh(
        new THREE.ConeGeometry(0.27, 0.32, 5),
        new THREE.MeshStandardMaterial({ color: 0xe7edf0, roughness: 0.95, flatShading: true }),
      );
      snow.position.y = 1.02;
      snow.rotation.y = peak.rotation.y;
      mountain.add(snow);
    }
    mountain.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    return mountain;
  }

  private bindUi(): void {
    document.querySelector<HTMLFormElement>("#directive-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      void this.submitCouncilInstruction();
    });
    document.querySelectorAll<HTMLButtonElement>("[data-zoom]").forEach((button) => {
      button.addEventListener("click", () => this.setZoom(Number(button.dataset.zoom)));
    });
    document.querySelectorAll<HTMLButtonElement>("[data-observatory-view]").forEach((button) => {
      button.addEventListener("click", () => this.setObservatoryView(button.dataset.observatoryView as ObservatoryView));
    });
    document.querySelectorAll<HTMLButtonElement>("[data-advance]").forEach((button) => {
      button.addEventListener("click", () => {
        const years = Number(button.dataset.advance);
        if (years > 0) this.advanceTimeStep(years);
      });
    });
    document.querySelector<HTMLButtonElement>("#recenter-view")?.addEventListener("click", () => this.recenterObserver());
    const speedSelector = document.querySelector<HTMLSelectElement>("#speed-selector");
    if (speedSelector) {
      speedSelector.value = String(this.speed);
      speedSelector.addEventListener("change", () => this.setObserverSpeed(Number(speedSelector.value)));
    }
    document.querySelector<HTMLSelectElement>("#lens-selector")?.addEventListener("change", (event) => {
      this.setObserverLens((event.target as HTMLSelectElement).value as ObserverLens);
    });
    document.querySelector("#world-run-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      void this.advanceTimeStep(document.querySelector<HTMLInputElement>("#world-run-years")!.valueAsNumber);
    });
    document.querySelector("#stop-world-run")?.addEventListener("click", () => this.worldRun?.abort());
    document.querySelector<HTMLButtonElement>("#export-manifest")?.addEventListener("click", () => this.downloadManifest());
    document.querySelector<HTMLButtonElement>("#save-world")?.addEventListener("click", () => this.downloadWorldSave());
    const loadInput = document.querySelector<HTMLInputElement>("#load-world-input");
    document.querySelector<HTMLButtonElement>("#load-world")?.addEventListener("click", () => loadInput?.click());
    loadInput?.addEventListener("change", () => {
      const file = loadInput.files?.[0];
      if (!file) return;
      void file.text().then((raw) => this.loadWorldFromJson(raw)).catch((err) => {
        this.setHint(err instanceof Error ? `Could not load save: ${err.message}` : "Could not load save file.");
      }).finally(() => { loadInput.value = ""; });
    });
    document.querySelectorAll<HTMLButtonElement>("[data-directive]").forEach((button) => {
      button.addEventListener("click", () => {
        const directive = button.dataset.directive as Directive | undefined;
        if (!directive) return;
        this.directiveQueue = [];
        this.setDirective(directive);
      });
    });
    const toggleCinematic = () => {
      const app = document.querySelector("#app");
      app?.classList.toggle("cinematic");
    };
    document.querySelector<HTMLButtonElement>("#toggle-cinematic")?.addEventListener("click", toggleCinematic);
    document.querySelector<HTMLButtonElement>("#exit-cinematic")?.addEventListener("click", toggleCinematic);
    const shortcutsDialog = document.querySelector<HTMLDialogElement>("#shortcuts-dialog");
    this.populateShortcutsDialog();
    document.querySelector<HTMLButtonElement>("#toggle-shortcuts")?.addEventListener("click", () => {
      if (shortcutsDialog?.open) shortcutsDialog.close();
      else shortcutsDialog?.showModal();
    });
    document.querySelector<HTMLButtonElement>("#close-shortcuts")?.addEventListener("click", () => shortcutsDialog?.close());
    shortcutsDialog?.addEventListener("click", (event) => {
      if (event.target === shortcutsDialog) shortcutsDialog.close();
    });
    const soundBtn = document.querySelector<HTMLButtonElement>("#toggle-sound");
    soundBtn?.addEventListener("click", () => {
      const on = this.ambience.toggle();
      soundBtn.classList.toggle("active", on);
      soundBtn.textContent = on ? "Sound: On" : "Sound";
      soundBtn.setAttribute("aria-pressed", String(on));
    });
    document.querySelector<HTMLButtonElement>("#toggle-quality")?.addEventListener("click", () => {
      this.applyQualityPreset(nextQuality(this.qualityPreset), true);
    });
    document.querySelector<HTMLButtonElement>("#toggle-eco-lens")?.addEventListener("click", () => {
      this.cycleEcologyLens();
    });
    document.querySelector<HTMLButtonElement>("#toggle-tour")?.addEventListener("click", () => {
      this.toggleAutoTour();
    });
    document.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((button) => {
      button.addEventListener("click", () => {
        const value = Number(button.dataset.speed);
        if (Number.isFinite(value)) this.setObserverSpeed(value);
      });
    });
    document.querySelector<HTMLButtonElement>("#close-inspector")?.addEventListener("click", () => {
      this.selectionRing.visible = false;
    });
    document.querySelector<HTMLButtonElement>("#dilemma-auto")?.addEventListener("click", () => {
      this.autoResolveActiveDilemma();
    });
    document.querySelector<HTMLButtonElement>("#snapshot-postcard")?.addEventListener("click", () => {
      this.capturePostcard();
    });
    document.querySelector<HTMLButtonElement>("#share-world")?.addEventListener("click", () => {
      const shareUrl = shareableUrlFromConfig(this.manifest.config, window.location.href);
      window.history.replaceState(null, "", shareUrl);
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(shareUrl).then(
          () => this.setHint(`Copied shareable world link (Seed #${this.manifest.config.seed}).`),
          () => this.setHint(`Updated address bar with shareable Seed #${this.manifest.config.seed}.`),
        );
      } else {
        this.setHint(`Updated address bar with shareable Seed #${this.manifest.config.seed}.`);
      }
    });
  }

  private capturePostcard(): void {
    const snap = this.simulation.snapshot;
    const monument = ERA_MONUMENT_TITLES[snap.era];
    // Render one fresh frame synchronously so the WebGL drawing buffer is populated for PNG export.
    this.composer.render();
    downloadPostcardPng(this.canvas, {
      title: `${this.originProfile.title} · ${snap.culture.language.dialect}`,
      era: snap.era,
      landmark: monument.name,
      year: yearFromDays(this.simDays),
      season: this.season,
      people: this.citizens().length,
      neighbors: this.societies.size,
      seed: this.manifest.config.seed,
    });
    this.setHint(`Saved postcard PNG for Year ${yearFromDays(this.simDays)} (Seed #${this.manifest.config.seed}).`);
  }

  private buildWorldSave(): WorldSaveFile {
    this.simulation.setStores({ food: this.food, wood: this.wood, gold: this.gold });
    const completed = this.simulation.drain();
    if (completed) this.applySimulationSnapshot(completed);
    this.captureChronicleCheckpoint();
    return {
      schema: WORLD_SAVE_SCHEMA,
      savedAt: new Date().toISOString(),
      config: structuredClone(this.manifest.config),
      simDays: this.simDays,
      weatherDays: this.weatherDays,
      stores: { food: this.food, wood: this.wood, gold: this.gold },
      mood: this.mood,
      technology: this.technology,
      hullIntegrity: this.hullIntegrity,
      directive: this.directive,
      directiveQueue: [...this.directiveQueue],
      directiveHistory: [...this.directiveHistory],
      engineCheckpoint: structuredClone(this.simulation.snapshot),
      worldState: this.worldState.exportState(),
      people: this.people.map((p) => ({
        id: p.id, name: p.name, q: p.q, r: p.r, homeQ: p.homeQ, homeR: p.homeR, workQ: p.workQ, workR: p.workR,
        role: p.role, tribe: p.tribe, islandId: p.islandId, seed: p.seed, age: p.age,
        strategy: structuredClone(p.strategy), knowledgeCarrier: [...p.knowledgeCarrier],
      })),
      societies: [...this.societies.values()].map((s) => structuredClone(s)),
      chronicle: { events: this.chronicle.getEvents(), checkpoints: this.chronicle.getCheckpoints() },
      notables: this.notables.exportState(),
      celestial: {
        active: this.celestialEvent ? structuredClone(this.celestialEvent) : null,
        lastEventDay: this.lastCelestialEventDay,
      },
      dilemmas: {
        seenIds: [...this.seenDilemmas],
        nextYear: this.nextDilemmaYear,
        monumentRelics: [...this.monumentRelics],
      },
      strata: this.strata.exportState(),
      decisionCases: this.decisionCases.map((c) => structuredClone(c)),
      camera: {
        target: [this.controls.target.x, this.controls.target.y, this.controls.target.z],
        position: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      },
    };
  }

  private playAlternateTimelineFork(policy: WhatIfPolicyId): void {
    const forked = forkWorldSaveWithDirective(this.buildWorldSave(), policy);
    this.loadWorldFromJson(serializeWorldSave(forked));
    this.setHint(`Forked into playable "${policy}" alternate timeline at Year ${yearFromDays(this.simDays)}.`);
  }

  private downloadWorldSave(): void {
    const save = this.buildWorldSave();
    const url = URL.createObjectURL(new Blob([serializeWorldSave(save)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${this.manifest.id}-y${yearFromDays(this.simDays)}-save.json`;
    link.click();
    URL.revokeObjectURL(url);
    this.setHint(`Saved complete world at Year ${yearFromDays(this.simDays)} (${this.people.length} people, ${this.societies.size} neighbors).`);
  }

  public loadWorldFromJson(raw: string): void {
    const save = parseWorldSave(raw);
    const sameWorld =
      save.config.seed === this.manifest.config.seed &&
      save.config.archetype === this.manifest.config.archetype &&
      save.config.origin === this.manifest.config.origin;
    if (!sameWorld && typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(PENDING_LOAD_STORAGE_KEY, raw);
        window.history.replaceState(null, "", shareableUrlFromConfig(save.config, window.location.href));
        window.location.reload();
        return;
      } catch { /* fall back to in-place hydration if sessionStorage is unavailable */ }
    }
    if (this.worldRun) this.worldRun.abort();
    this.worldState.importState(save.worldState);
    this.simDays = save.simDays;
    this.weatherDays = save.weatherDays;
    this.food = save.stores.food;
    this.wood = save.stores.wood;
    this.gold = save.stores.gold;
    this.mood = save.mood;
    this.technology = save.technology;
    this.hullIntegrity = save.hullIntegrity;
    this.directive = save.directive;
    this.directiveQueue = [...save.directiveQueue];
    this.directiveHistory.length = 0;
    this.directiveHistory.push(...save.directiveHistory);
    this.chronicle.load(save.chronicle.events, save.chronicle.checkpoints);
    this.lastChronicleCheckpointYear = yearFromDays(this.simDays);
    this.simulation.loadCheckpoint(save.engineCheckpoint);

    // Clear existing rendered people, animals, societies, and transient regional trackers before reload.
    for (const person of this.people) this.disposePersonMesh(person.mesh);
    this.people.length = 0;
    this.peopleByRegion.clear();
    for (const animal of this.animals) {
      this.peopleGroup.remove(animal.mesh);
      this.disposeTileSubtree(animal.mesh);
    }
    this.animals.length = 0;
    this.societies.clear();
    this.founded.clear();
    this.founded.add("0,0");
    for (const society of save.societies) {
      this.societies.set(society.islandId, structuredClone(society));
      this.founded.add(society.islandId);
    }
    this.fallenLineages.clear();
    this.renewalUntil.clear();
    this.fragmentationCooldown.clear();
    this.lastKnownTechniques.clear();
    this.societyDiseaseImport.clear();
    this.catastrophe = null;

    // Dispose and clear all rendered tiles, buildings, roads, ships, communication links, and animation registries.
    for (const tile of this.tiles.values()) {
      this.tileGroup.remove(tile.mesh);
      this.disposeTileSubtree(tile.mesh);
    }
    this.tiles.clear();
    for (const route of this.tradeRoutes.values()) {
      this.tradeGroup.remove(route.boat);
      this.disposeTileSubtree(route.boat);
    }
    this.tradeRoutes.clear();
    for (const link of this.communicationLinks.values()) {
      this.communicationGroup.remove(link.line);
      this.communicationGroup.remove(link.pulse);
      this.disposeTileSubtree(link.line);
      this.disposeTileSubtree(link.pulse);
    }
    this.communicationLinks.clear();
    for (const edge of this.roadEdges.values()) {
      this.roadGroup.remove(edge);
      this.disposeTileSubtree(edge);
    }
    this.roadEdges.clear();
    this.swaying.length = 0;
    this.smokeStacks.length = 0;
    this.shrineOrbs.length = 0;
    this.nightLights.length = 0;
    this.popIns.length = 0;
    this.controls.target.set(...save.camera.target);
    this.camera.position.set(...save.camera.position);
    this.ensureWorld();

    for (const saved of save.people) {
      let tile = this.tiles.get(hexKey(saved.q, saved.r));
      if (!tile && !this.spacecraftMode) {
        const sample = this.worldState.sample(saved.q, saved.r);
        if (sample) {
          this.stampTile(saved.q, saved.r, sample);
          tile = this.tiles.get(hexKey(saved.q, saved.r));
        }
      }
      tile = tile ?? this.settlementHome(saved.tribe ? saved.islandId : "player");
      if (!tile) continue;
      this.spawnOne(tile, saved.role, 0, saved.tribe, false);
      const created = this.people[this.people.length - 1];
      if (created) {
        created.id = saved.id;
        const suffix = Number.parseInt(saved.id.replace(/^resident-/, ""), 10);
        if (Number.isFinite(suffix) && suffix >= this.personSerial) this.personSerial = suffix + 1;
        created.name = saved.name;
        created.homeQ = saved.homeQ;
        created.homeR = saved.homeR;
        created.workQ = saved.workQ;
        created.workR = saved.workR;
        created.age = saved.age;
        created.seed = saved.seed;
        created.strategy = structuredClone(saved.strategy);
        created.knowledgeCarrier = [...saved.knowledgeCarrier];
      }
    }
    this.assignHomes();
    this.assignJobs();
    if (save.notables) {
      this.notables.importState(save.notables);
    } else {
      this.notables.clear();
      this.notables.sync(this.citizens(), yearFromDays(this.simDays), this.simulation.snapshot.era);
    }
    this.syncNotableBeacons();
    if (save.celestial) {
      this.celestialEvent = save.celestial.active ? structuredClone(save.celestial.active) : null;
      this.lastCelestialEventDay = save.celestial.lastEventDay;
    } else {
      this.celestialEvent = null;
      this.lastCelestialEventDay = -300;
    }
    this.monumentRelics.length = 0;
    if (save.dilemmas) {
      this.seenDilemmas.clear();
      for (const id of save.dilemmas.seenIds) this.seenDilemmas.add(id);
      this.nextDilemmaYear = save.dilemmas.nextYear;
      if (Array.isArray(save.dilemmas.monumentRelics)) {
        this.monumentRelics.push(...save.dilemmas.monumentRelics.slice(0, 6));
      }
    } else {
      this.seenDilemmas.clear();
      this.nextDilemmaYear = yearFromDays(this.simDays) + 8;
    }
    this.activeDilemma = null;
    const dilemmaCard = document.querySelector<HTMLElement>("#dilemma-card");
    dilemmaCard?.classList.remove("is-open");
    dilemmaCard?.setAttribute("aria-hidden", "true");
    this.strata.loadState(save.strata);
    this.decisionCases.length = 0;
    this.decisionCases.push(...sanitizeDecisionCaseRecords(save.decisionCases));
    this.monumentEra = null;
    this.syncEraMonument(this.simulation.snapshot.era, false);
    this.setDirective(this.directive);
    this.refreshHud();
    this.setHint(`Loaded saved world at Year ${yearFromDays(this.simDays)} (${this.people.length} residents).`);
  }

  private downloadManifest(): void {
    this.simulation.setStores({ food: this.food, wood: this.wood, gold: this.gold });
    const completed = this.simulation.drain();
    if (completed) this.applySimulationSnapshot(completed);
    this.captureChronicleCheckpoint();
    const manifest = createWorldManifest(this.manifest.config, this.directiveHistory);
    const payload = serializeExperiment({
      manifest,
      definition: {
        stores: { food: this.food, wood: this.wood, gold: this.gold },
        knowledge: this.technology,
        inputs: this.lastSimulationInputs ?? {
          population: this.citizens().length,
          housing: this.housingOf("player"),
          annualProduction: { food: 0, wood: 0, gold: 0 },
          buildings: emptyCounts(),
          moodPressure: 0,
          infrastructure: { roads: 0, ports: 0, tradeRoutes: 0 },
          disruption: "none",
        },
        years: 0,
        checkpointEvery: 1,
      },
      events: this.chronicle.getEvents(),
      checkpoints: this.chronicle.getCheckpoints(),
    });
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${manifest.id}-checkpoint.json`;
    link.click();
    URL.revokeObjectURL(url);
    this.setHint("Saved the world manifest, chronicle, and latest completed settlement checkpoint.");
  }

  /** Pointer navigation changes only the observer's point of view. It never
   * selects, moves, or constructs anything in the simulated world. */
  private bindObserverNavigation(): void {
    this.canvas.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      this.pointerDown = { x: event.clientX, y: event.clientY };
      this.cancelAutoTour();
    });
    this.canvas.addEventListener("wheel", () => {
      this.cancelAutoTour();
    }, { passive: true });
    this.canvas.addEventListener("pointerup", (event) => {
      const down = this.pointerDown;
      this.pointerDown = null;
      if (event.button !== 0 || !down) return;
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 7) return;
      this.focusClickedTile(event.clientX, event.clientY);
    });
    this.canvas.addEventListener("pointerleave", () => { this.pointerDown = null; });
    window.addEventListener("keydown", (event) => {
      if (this.isTyping()) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const openDialog = document.querySelector<HTMLDialogElement>("dialog[open]");
      const key = event.key;
      if (openDialog) {
        if (key === "?" && openDialog.id === "shortcuts-dialog" && !event.repeat) {
          openDialog.close();
        }
        return;
      }
      if (key.startsWith("Arrow") || key === "w" || key === "a" || key === "s" || key === "d" || key === "W" || key === "A" || key === "S" || key === "D") {
        this.navigationKeys.add(key.toLowerCase());
        this.observerMove = null;
        this.cancelAutoTour();
        event.preventDefault();
        return;
      }
      if (event.repeat) return;
      const action = matchKeybinding(key, event.code);
      if (!action) return;
      if (action === "pause") {
        // Don't hijack Space when focus is on an interactive button, link, summary, or tab.
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.matches("button, a[href], summary, [role='tab']")) return;
        event.preventDefault();
        if (this.speed > 0) {
          this.lastSavedSpeed = this.speed;
          this.setObserverSpeed(0);
        } else {
          this.setObserverSpeed(this.lastSavedSpeed || 4);
        }
      } else if (action === "trends") {
        this.observerPanel.toggle();
      } else if (action === "export-chronicle") {
        this.exportChronicleMarkdown(this.buildObserverPanelData());
      } else if (action === "copy-seed") {
        this.copySeedLink();
      } else if (action === "cinematic") {
        document.querySelector("#app")?.classList.toggle("cinematic");
      } else if (action === "sound") {
        const on = this.ambience.toggle();
        const soundBtn = document.querySelector<HTMLButtonElement>("#toggle-sound");
        if (soundBtn) {
          soundBtn.classList.toggle("active", on);
          soundBtn.textContent = on ? "Sound: On" : "Sound";
          soundBtn.setAttribute("aria-pressed", String(on));
        }
      } else if (action === "recenter") {
        this.recenterObserver();
      } else if (action === "postcard") {
        this.capturePostcard();
      } else if (action === "tour") {
        this.toggleAutoTour();
      } else if (action === "ecology-lens") {
        this.cycleEcologyLens();
      } else if (action === "speed-down") {
        this.setObserverSpeed(stepSimulationSpeed(this.speed, -1));
      } else if (action === "speed-up") {
        this.setObserverSpeed(stepSimulationSpeed(this.speed, 1));
      } else if (action === "shortcuts") {
        const shortcutsDialog = document.querySelector<HTMLDialogElement>("#shortcuts-dialog");
        if (shortcutsDialog?.open) shortcutsDialog.close();
        else shortcutsDialog?.showModal();
      } else if (action === "view-local") {
        this.setZoom(70);
      } else if (action === "view-world") {
        this.setObservatoryView("world");
      } else if (action === "view-universe") {
        this.setObservatoryView("universe");
      } else if (action === "view-subatomic") {
        this.setObservatoryView("subatomic");
      } else if (action === "escape") {
        this.observerPanel.hideInspection();
        this.selectionRing.visible = false;
        if (this.observerPanel.isOpen()) this.observerPanel.setOpen(false);
      }
    });
    window.addEventListener("keyup", (event) => {
      const lower = event.key.toLowerCase();
      if (!event.key.startsWith("Arrow") && lower !== "w" && lower !== "a" && lower !== "s" && lower !== "d") return;
      const wasNavigating = this.navigationKeys.has(lower);
      this.navigationKeys.delete(lower);
      if (wasNavigating) event.preventDefault();
    });
    window.addEventListener("blur", () => this.navigationKeys.clear());
  }

  private isTyping(): boolean {
    const active = document.activeElement;
    return active instanceof HTMLElement && shouldIgnoreShortcutTarget(active.tagName, active.isContentEditable);
  }

  private focusClickedTile(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (this.observatoryView === "universe") {
      this.focusClickedPlanet();
      return;
    }
    if (this.cosmicMode || !this.tileGroup.visible) return;
    const hit = this.raycaster.intersectObjects(this.tileGroup.children, true)[0];
    if (hit) {
      let object: THREE.Object3D | null = hit.object;
      while (object && (typeof object.userData.q !== "number" || typeof object.userData.r !== "number")) object = object.parent;
      const tile = object ? this.tiles.get(hexKey(object.userData.q as number, object.userData.r as number)) : undefined;
      if (tile) {
        const top = this.tileTop(tile);
        this.travelObserverTo(top);
        this.selectionRing.position.set(top.x, top.y + 0.04, top.z);
        this.selectionRing.visible = true;
        const society = tile.owner === "tribe" ? this.societies.get(tile.islandId) : null;
        const place = society?.name ?? (tile.owner === "player" ? "Home settlement" : DISCOVER_COPY[tile.kind]);
        const stored = this.worldState.tile(tile.q, tile.r);
        const historyMarks = Object.entries(stored.history)
          .filter(([, value]) => value > 0.08)
          .map(([mark, value]) => `${mark} ${Math.round(value * 100)}%`);
        const onTile = this.people.find((p) => (p.q === tile.q && p.r === tile.r) || (p.homeQ === tile.q && p.homeR === tile.r) || (p.workQ === tile.q && p.workR === tile.r));
        const notableHere = onTile ? this.notables.findById(onTile.id) : undefined;
        const bDef = tile.building ? BUILDINGS[tile.building] : null;
        const staffText = tile.building
          ? (!tile.ready ? "Under construction" : tile.building === "hut" ? `Houses ${bDef?.housing ?? 2}` : `${Math.round(this.staffFactor(tile) * 100)}% staffed`)
          : null;
        this.observerPanel.showInspection({
          title: place,
          subtitle: `${tile.biome} · ${tile.terrain}${tile.coast ? " · coast" : ""}${tile.wooded ? " · wooded" : ""}`,
          coords: `(${tile.q}, ${tile.r})`,
          building: bDef?.name ?? null,
          staffing: staffText,
          territory: tile.contestedWith ? `Contested (${tile.territory})` : tile.territory === "none" ? "Unclaimed" : tile.territory,
          history: historyMarks,
          resident: notableHere
            ? `★ ${notableHere.name} · ${notableHere.title} (age ${notableHere.age})`
            : onTile ? `${onTile.name} · age ${Math.floor(onTile.age)} · ${onTile.role}` : null,
        });
        this.setHint(`Observer traveling to ${place}.`);
        return;
      }
    }
    // Empty water and deck space are navigable too, so a click always means
    // “move the observer here” rather than only “select a rendered tile.”
    const target = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), target)) return;
    this.travelObserverTo(target);
    this.setHint("Observer traveling to the selected viewpoint.");
  }

  /** Universe clicks are visits: bodies can be inspected closely without
   * pretending that their separate societies are part of this world's model. */
  private focusClickedPlanet(): void {
    const hits = this.raycaster.intersectObjects(this.cosmos.group.children, true);
    let body: THREE.Object3D | null = null;
    for (const hit of hits) {
      let candidate: THREE.Object3D | null = hit.object;
      while (candidate && typeof candidate.userData.planetName !== "string") candidate = candidate.parent;
      if (candidate) {
        body = candidate;
        break;
      }
    }
    if (!body) {
      this.setHint("Choose a labeled planet to visit, or use World to return to Tidelight.");
      return;
    }
    const center = body.getWorldPosition(new THREE.Vector3());
    const radius = Number(body.userData.radius ?? 28);
    const direction = new THREE.Vector3().subVectors(this.camera.position, center);
    if (direction.lengthSq() < 0.001) direction.set(1.5, 0.8, 2.4);
    direction.normalize();
    this.observerMove = {
      fromTarget: this.controls.target.clone(),
      toTarget: center,
      fromPosition: this.camera.position.clone(),
      toPosition: center.clone().addScaledVector(direction, radius * 3.5),
      progress: 0,
    };
    const name = String(body.userData.planetName);
    const copy = String(body.userData.planetCopy ?? "An uncharted neighboring world.");
    const readout = document.querySelector("#planet-readout");
    if (readout) readout.textContent = `Visiting ${name} · ${copy}`;
    this.setHint(`Observer traveling to ${name}. ${copy} Its civilization is not yet simulated, but its world can be observed here.`);
  }

  private travelObserverTo(target: THREE.Vector3): void {
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const distance = THREE.MathUtils.clamp(offset.length(), 18, this.spacecraftMode ? 64 : 180);
    if (offset.lengthSq() < 0.001) offset.set(0.45, 0.7, 0.55);
    offset.normalize();
    this.observerMove = {
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      fromPosition: this.camera.position.clone(),
      toPosition: target.clone().addScaledVector(offset, distance),
      progress: 0,
    };
  }

  private advanceObserverMove(dt: number): void {
    const move = this.observerMove;
    if (!move) return;
    move.progress = Math.min(1, move.progress + dt / 0.62);
    const eased = move.progress * move.progress * (3 - 2 * move.progress);
    this.controls.target.lerpVectors(move.fromTarget, move.toTarget, eased);
    this.camera.position.lerpVectors(move.fromPosition, move.toPosition, eased);
    if (move.progress >= 1) {
      this.observerMove = null;
      if (move.observatoryView) {
        const enteringSpecialView = move.observatoryView !== "world";
        this.observatoryView = move.observatoryView;
        if (enteringSpecialView) this.cosmicMode = true;
        this.refreshViewReadout();
      }
    }
  }

  private moveObserverWithArrows(dt: number): void {
    if (this.navigationKeys.size === 0) return;
    const forward = new THREE.Vector3().subVectors(this.controls.target, this.camera.position);
    forward.y = 0;
    if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const direction = new THREE.Vector3();
    if (this.navigationKeys.has("arrowup") || this.navigationKeys.has("w")) direction.add(forward);
    if (this.navigationKeys.has("arrowdown") || this.navigationKeys.has("s")) direction.sub(forward);
    if (this.navigationKeys.has("arrowright") || this.navigationKeys.has("d")) direction.add(right);
    if (this.navigationKeys.has("arrowleft") || this.navigationKeys.has("a")) direction.sub(right);
    if (direction.lengthSq() === 0) return;
    const distance = this.camera.position.distanceTo(this.controls.target);
    direction.normalize().multiplyScalar(dt * THREE.MathUtils.clamp(distance * 0.28, 18, 120));
    this.controls.target.add(direction);
    this.camera.position.add(direction);
  }

  private setObserverSpeed(value: number): void {
    if (![0, 1, 2, 4, 8, 96].includes(value)) return;
    this.worldRun?.abort();
    this.speed = value;
    const selector = document.querySelector<HTMLSelectElement>("#speed-selector");
    if (selector) selector.value = String(value);
    document.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((button) => {
      button.classList.toggle("active", Number(button.dataset.speed) === value);
    });
    this.setHint(value === 0 ? "The observer paused time." : value === 96 ? "The observer selected years pace." : `The observer set time to ${value}×.`);
  }

  private setObserverLens(lens: ObserverLens): void {
    const playerTiles = [...this.tiles.values()].filter((tile) => tile.owner === "player" && tile.ready);
    const frame = (tile: Tile, distance: number, message: string) => {
      this.frameObserver(this.tileTop(tile), distance);
      this.setHint(message);
    };
    if (lens === "settlement") {
      const home = playerTiles.find((tile) => tile.building === "hut") ?? playerTiles[0];
      if (home) frame(home, 48, "Settlement lens. Watch the council's home district.");
      return;
    }
    if (lens === "fields") {
      const land = playerTiles.find((tile) => tile.building === "farm" || tile.building === "orchard" || tile.building === "fishery");
      if (land) frame(land, 36, "Working-lands lens. Food and ecology shape the settlement here.");
      return;
    }
    if (lens === "citizen") {
      const citizen = this.citizens()[this.societyLensIndex % Math.max(1, this.citizens().length)];
      this.societyLensIndex += 1;
      if (citizen) {
        const tile = this.tiles.get(hexKey(citizen.q, citizen.r));
        if (tile) frame(tile, 16, `Observing ${citizen.name}, age ${Math.floor(citizen.age)}. ${citizen.role === "villager" ? "A resident" : citizen.role === "fisher" ? "A fisher" : citizen.role === "farmer" ? "A farmer" : citizen.role === "miner" ? "A miner" : citizen.role === "woodcutter" ? "A woodcutter" : "A worker"} of the village.`);
      }
      return;
    }
    if (lens === "society") {
      const societies = [...this.societies.values()];
      const society = societies[this.societyLensIndex % Math.max(1, societies.length)];
      this.societyLensIndex += 1;
      const center = society && [...this.tiles.values()].find((tile) => tile.islandId === society.islandId && tile.owner === "tribe" && tile.ready);
      if (center && society) {
        const channel = society.diplomacy;
        const relation = channel.treaty === "trade-pact" ? "trade pact" : channel.treaty === "parley" ? "cautious parley" : channel.treaty === "hostile" ? "closed border" : "no accord";
        frame(center, 56, `${society.name} lens. Its needs evolve independently; current relation: ${relation}, trust ${Math.round(channel.trust * 100)}%.`);
      }
      else this.setHint("No neighboring society is within the observed world yet.");
      return;
    }
    const points = playerTiles.concat([...this.tiles.values()].filter((tile) => tile.owner === "tribe" && tile.ready));
    if (points.length === 0) return;
    const center = points.reduce((sum, tile) => sum.add(this.tileTop(tile)), new THREE.Vector3()).multiplyScalar(1 / points.length);
    this.frameObserver(center, 420);
    this.setHint("Regional-network lens. Goods, ideas, and migrants move between developing places.");
  }

  private frameObserver(target: THREE.Vector3, distance: number): void {
    const direction = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    if (direction.lengthSq() < 0.001) direction.set(0.45, 0.7, 0.55);
    direction.normalize();
    const toPosition = target.clone().addScaledVector(direction, distance);
    this.observerMove = {
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      fromPosition: this.camera.position.clone(),
      toPosition,
      progress: 0,
    };
  }

  private tileTop(tile: Tile): THREE.Vector3 {
    return new THREE.Vector3(
      tile.mesh.position.x,
      tile.mesh.position.y + 0.5 * tile.scaleY,
      tile.mesh.position.z,
    );
  }

  private advanceDeepTime(years: number): boolean {
    if (this.worldRun) { this.setHint("Stop the current run before requesting a deep-time projection."); return false; }
    if (!this.lastSimulationInputs) {
      this.setHint("The first season is still being observed. Try the deep-time request again in a moment.");
      return false;
    }
    this.simDays += years * 12;
    this.projectedCheckpointDay = Math.max(this.projectedCheckpointDay ?? 0, this.simulation.snapshot.elapsedDays) + years * 12;
    // Deep time changes the chronicle, not the observer's current sky.
    this.simulation.setStores({ food: this.food, wood: this.wood, gold: this.gold });
    const projection = this.simulation.advanceYears(this.lastSimulationInputs, years);
    if (projection) {
      this.applySimulationSnapshot(projection);
      this.captureChronicleCheckpoint();
      this.projectedCheckpointDay = null;
    }
    this.setHint(`Deep-time projection: ${years.toLocaleString()} years pass. The observer is now in year ${yearFromDays(this.simDays)}.`);
    this.refreshHud();
    return true;
  }

  private async advanceTimeStep(years: number): Promise<void> {
    if (this.worldRun) return;
    this.setObserverSpeed(0);
    this.simulation.setStores({ food: this.food, wood: this.wood, gold: this.gold });
    this.applySimulationSnapshot(this.simulation.useSynchronous());
    const run = new AbortController(); this.worldRun = run;
    const status = document.querySelector<HTMLElement>("#world-run-status");
    const controls = document.querySelectorAll<HTMLButtonElement>("[data-advance], #new-world, #export-manifest, #run-world");
    controls.forEach((button) => { button.disabled = true; });
    const cancel = document.querySelector<HTMLButtonElement>("#stop-world-run");
    if (cancel) cancel.disabled = false;
    let lastRefresh = 0;
    try {
      await runWorldYears({ years, signal: run.signal, tick: (days) => {
        this.batchUpdating = true;
        try {
          this.weatherDays += days;
          this.tickWorld(days * SECONDS_PER_DAY);
        } finally { this.batchUpdating = false; }
      }, progress: (days, total) => {
        if (performance.now() - lastRefresh < 200 && days < total) return;
        lastRefresh = performance.now();
        if (status) status.textContent = `Simulating ${(days / 12).toFixed(1)} / ${total / 12} years · population, construction, trade, and generations are active.`;
        this.refreshHud();
      } });
      this.captureChronicleCheckpoint();
      if (status) status.textContent = `${run.signal.aborted ? "Stopped" : "Completed"} at year ${yearFromDays(this.simDays)}. Continue from here with Play or another run.`;
    } catch (error) {
      if (status) status.textContent = error instanceof Error ? error.message : "The run stopped unexpectedly.";
    } finally {
      this.worldRun = null;
      controls.forEach((button) => { button.disabled = false; });
      if (cancel) cancel.disabled = true;
      this.refreshHud();
    }
  }

  private placeBuilding(
    tile: Tile,
    id: BuildingId,
    opts: { owner: "player" | "tribe"; free?: boolean; silent?: boolean; treasury?: Society },
  ): boolean {
    const def = BUILDINGS[id];
    if (tile.building || !tile.buildable || !biomeAllows(def, tile.biome) || !this.terrainAllows(id, tile)) return false;
    if (tile.owner && tile.owner !== opts.owner) return false;
    if (!opts.free) {
      if (opts.owner === "player") {
        if (this.gold < def.goldCost || this.wood < def.woodCost) return false;
        this.gold -= def.goldCost;
        this.wood -= def.woodCost;
      } else if (opts.treasury) {
        if (opts.treasury.gold < def.goldCost || opts.treasury.wood < def.woodCost) return false;
        opts.treasury.gold -= def.goldCost;
        opts.treasury.wood -= def.woodCost;
      } else return false;
    }

    tile.building = def.id;
    tile.owner = opts.owner;
    tile.claimant = this.claimantFor(tile);
    tile.contestedWith = null;
    tile.territory = id === "hut" ? "habitation" : "sovereignty";
    if (tile.decor) {
      tile.mesh.remove(tile.decor);
      tile.decor = null;
    }
    tile.buildingMesh = makeBuilding(def.id, this.architectureFor(tile));
    tile.buildingMesh.position.y = 0.5;
    const instant = Boolean(opts.free);
    tile.buildTotal = instant ? 0 : 0.28 + (def.goldCost + def.woodCost) * 0.012;
    tile.buildLeft = tile.buildTotal;
    tile.buildingMesh.scale.setScalar(instant ? 0.01 : 0.28);
    tile.mesh.add(tile.buildingMesh);
    this.persistTile(tile);
    this.registerAnimatedObjects(tile.buildingMesh);
    this.refreshHud();
    if (instant) {
      this.popIns.push({ object: tile.buildingMesh, t: 0, target: 1.22 });
      this.finishBuilding(tile, opts.silent, true);
    } else if (!opts.silent && opts.owner === "player") {
      this.setHint(`Work begins on a ${def.name.toLowerCase()}.`);
    }
    return true;
  }

  private finishBuilding(tile: Tile, silent = true, founding = false): void {
    if (!tile.building || tile.ready) return;
    tile.ready = true;
    tile.buildLeft = 0;
    if (tile.buildingMesh) {
      this.popIns.push({ object: tile.buildingMesh, t: 0, target: 1.22 });
    }
    const def = BUILDINGS[tile.building];
    if (tile.building === "farm" || tile.building === "orchard") this.recordStratigraphy(tile, "cultivation", 0.28);
    if (tile.building === "lumber" || tile.building === "mine") this.recordStratigraphy(tile, "erosion", 0.16);
    this.claimTerritory(tile);
    this.markRoads(tile);
    this.attachPort(tile);
    this.persistTile(tile);
    if (tile.building === "hut" && founding) {
      for (let index = 0; index < def.housing; index++) this.spawnOne(tile, "villager", index, tile.owner === "tribe");
    }
    this.assignHomes();
    this.assignJobs();
    this.refreshHud();
    if (silent) return;
    if (tile.owner === "player") {
      this.setHint(`The ${def.name.toLowerCase()} is ready.`);
    } else {
      const society = this.societies.get(tile.islandId);
      if (society) this.setHint(`${society.name} finished a ${def.name.toLowerCase()}.`);
    }
  }

  /**
   * Settlements project claims rather than painting every region as permanently
   * owned. Overlap produces a durable contested frontier; collapse preserves a
   * subdued memory claim for later societies to inherit or erase.
   */
  private claimTerritory(center: Tile): void {
    const claimant = this.claimantFor(center);
    if (!center.owner || !claimant) return;
    const traits = center.owner === "player"
      ? this.simulation.snapshot.culture.traits
      : this.societies.get(center.islandId)?.culture.traits;
    const reach = 1 + Math.floor(((traits?.cooperation ?? 0.45) + (traits?.mobility ?? 0.45)) * 1.35);
    for (const offset of hexesInRadius(Math.min(3, reach))) {
      const tile = this.tiles.get(hexKey(center.q + offset.q, center.r + offset.r));
      if (!tile || tile === center) continue;
      const foreignClaim = tile.claimant && tile.claimant !== claimant && tile.territory !== "memory";
      if (foreignClaim) {
        tile.territory = "contested";
        tile.contestedWith = claimant;
      } else {
        tile.claimant = claimant;
        tile.contestedWith = null;
        tile.territory = "economic";
        // Administrative ownership remains local to a society's home region;
        // claims can nevertheless meet across procedural regional boundaries.
        if (tile.islandId === center.islandId && !tile.owner) tile.owner = center.owner;
      }
      this.paintTerritory(tile);
      this.persistTile(tile);
    }
  }

  private markRoads(tile: Tile): void {
    for (const hex of hexNeighbors(tile.q, tile.r)) {
      const next = this.tiles.get(hexKey(hex.q, hex.r));
      if (!next?.building || !next.ready || !tile.ready || next.owner !== tile.owner) continue;
      const edge = [hexKey(tile.q, tile.r), hexKey(next.q, next.r)].sort().join(":");
      if (this.roadEdges.has(edge)) continue;
      const nextBase = new THREE.Color(typeof next.topMat.userData.baseColorHex === "number" ? next.topMat.userData.baseColorHex : next.topMat.color.getHex());
      nextBase.lerp(new THREE.Color(0x6b5344), 0.18);
      next.topMat.userData.baseColorHex = nextBase.getHex();
      if (this.ecologyLens === "normal") next.topMat.color.copy(nextBase);

      const tileBase = new THREE.Color(typeof tile.topMat.userData.baseColorHex === "number" ? tile.topMat.userData.baseColorHex : tile.topMat.color.getHex());
      tileBase.lerp(new THREE.Color(0x6b5344), 0.12);
      tile.topMat.userData.baseColorHex = tileBase.getHex();
      if (this.ecologyLens === "normal") tile.topMat.color.copy(tileBase);
      this.recordStratigraphy(next, "trade", 0.06);
      this.recordStratigraphy(tile, "trade", 0.06);
      const start = this.tileTop(tile);
      const end = this.tileTop(next);
      const direction = new THREE.Vector3().subVectors(end, start);
      const length = Math.hypot(direction.x, direction.z);
      const road = new THREE.Group();
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(length * 0.94, 0.035, 0.23),
        new THREE.MeshStandardMaterial({ color: 0x654737, roughness: 0.96, flatShading: true }),
      );
      const ruts = new THREE.Mesh(
        new THREE.BoxGeometry(length * 0.91, 0.012, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x987159, roughness: 1, flatShading: true }),
      );
      ruts.position.y = 0.025;
      road.add(bed, ruts);
      road.position.copy(start).lerp(end, 0.5);
      road.position.y += 0.032;
      road.rotation.y = Math.atan2(direction.z, direction.x);
      road.castShadow = true;
      road.receiveShadow = true;
      road.userData.owner = tile.owner;
      this.roadGroup.add(road);
      this.roadEdges.set(edge, road);
    }
  }

  /** Coastal fisheries and markets become ports once their construction is complete. */
  private attachPort(tile: Tile): void {
    if (!tile.coast || !tile.buildingMesh || (tile.building !== "fishery" && tile.building !== "market")) return;
    if (tile.buildingMesh.userData.port) return;
    const port = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x765038, roughness: 0.9, flatShading: true });
    const cloth = new THREE.MeshStandardMaterial({ color: tile.owner === "player" ? 0x7ce0c2 : 0xe5b36c, roughness: 0.72, flatShading: true, side: THREE.DoubleSide });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.055, 0.16), wood);
    pier.position.set(0.32, 0.03, 0.28);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.52, 6), wood);
    mast.position.set(0.18, 0.28, 0.2);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.13), cloth);
    flag.position.set(0.29, 0.42, 0.2);
    flag.rotation.y = Math.PI / 2;
    port.add(pier, mast, flag);
    port.position.set(-0.22, 0.04, 0.04);
    port.userData.port = true;
    tile.buildingMesh.userData.port = true;
    tile.buildingMesh.add(port);
  }

  private disposePersonMesh(mesh: THREE.Object3D): void {
    this.peopleGroup.remove(mesh);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    mesh.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    for (let index = this.popIns.length - 1; index >= 0; index--) if (this.popIns[index].object === mesh) this.popIns.splice(index, 1);
  }

  private setRole(person: Person, role: PersonRole): void {
    if (person.role === role) return;
    const visible = person.mesh.visible;
    const position = person.mesh.position.clone();
    const rotation = person.mesh.rotation.clone();
    const scale = person.mesh.scale.clone();
    this.disposePersonMesh(person.mesh);
    person.role = role;
    const mesh = makeHuman(role, person.seed);
    mesh.position.copy(position);
    mesh.rotation.copy(rotation);
    mesh.scale.copy(scale.lengthSq() < 0.01 ? new THREE.Vector3(2.45, 2.45, 2.45) : scale);
    mesh.visible = visible;
    person.mesh = mesh;
    this.peopleGroup.add(mesh);
    if (this.notables.findById(person.id)) this.syncNotableBeacons();
  }

  private spawnOne(tile: Tile, role: PersonRole, index = 0, tribe = false, inherit = false): void {
    const seed = (hash2(tile.q + index + 3, tile.r + index) + index * 0.17 + this.people.length * 0.09) % 1;
    const regionPool = this.peopleByRegion.get(tribe ? tile.islandId : "player") ?? [];
    const parent = inherit
      ? regionPool.find((person) => person.age >= 18 && person.age < 60 && person.homeQ === tile.q && person.homeR === tile.r)
        ?? regionPool.find((person) => person.age >= 18 && person.age < 60)
      : undefined;
    const mesh = makeHuman(role, seed);
    const angle = seed * Math.PI * 2 + index * 2.15;
    const offset = new THREE.Vector3(Math.cos(angle) * 0.52, 0, Math.sin(angle) * 0.52);
    const lineage = tribe ? (this.societies.get(tile.islandId)?.culture.lineage ?? this.simulation.snapshot.culture.lineage) : this.simulation.snapshot.culture.lineage;
    const person: Person = {
      id: `resident-${this.personSerial++}`,
      name: generatePersonName(lineage, seed + this.personSerial * 0.0031),
      mesh,
      q: tile.q,
      r: tile.r,
      destQ: tile.q,
      destR: tile.r,
      homeQ: tile.q,
      homeR: tile.r,
      workQ: tile.q,
      workR: tile.r,
      progress: 1,
      wait: 0.4 + index * 0.35,
      speed: 0.7 + seed * 0.35,
      phase: seed * Math.PI * 2,
      offset,
      role,
      sleeping: false,
      tribe,
      islandId: tile.islandId,
      seed,
      age: inherit ? 0 : 18 + Math.floor(seed * 20),
      strategy: parent ? inheritBehavioralStrategy(parent.strategy, seed) : initialBehavioralStrategy(seed),
      knowledgeCarrier: [],
    };
    mesh.position.copy(this.personWorldPos(person, tile, tile, 1));
    mesh.scale.setScalar(0.01);
    this.popIns.push({ object: mesh, t: 0, target: 2.45 * (inherit ? 0.55 : 1) });
    this.peopleGroup.add(mesh);
    this.people.push(person);
    this.addToRegionIndex(person);
  }

  private personWorldPos(person: Person, from: Tile, to: Tile, t: number): THREE.Vector3 {
    const a = this.tileTop(from).add(person.offset);
    const b = this.tileTop(to).add(person.offset);
    return a.lerp(b, t);
  }

  private pickPersonDest(person: Person): void {
    const hour = hourFromDays(this.visualDays);
    const night = isNight(hour);
    if (night && person.q === person.homeQ && person.r === person.homeR) {
      person.sleeping = true;
      person.mesh.visible = false;
      person.destQ = person.q;
      person.destR = person.r;
      person.wait = 0.8;
      return;
    }

    person.sleeping = false;
    person.mesh.visible = true;
    const targetQ = night ? person.homeQ : person.workQ;
    const targetR = night ? person.homeR : person.workR;
    const land = (hex: { q: number; r: number }) => {
      const tile = this.tiles.get(hexKey(hex.q, hex.r));
      return Boolean(tile && tile.islandId === person.islandId);
    };
    if (!night && person.role === "villager" && Math.random() < 0.55) {
      const wander = hexNeighbors(person.q, person.r).filter(land);
      const next = wander[Math.floor(Math.random() * wander.length)];
      if (next) {
        person.destQ = next.q;
        person.destR = next.r;
        return;
      }
    }

    const options = hexNeighbors(person.q, person.r).filter(land);
    if (options.length === 0) {
      person.destQ = person.q;
      person.destR = person.r;
      person.wait = 1.2;
      return;
    }

    if (person.q === targetQ && person.r === targetR) {
      person.destQ = person.q;
      person.destR = person.r;
      person.wait = night ? 1 : person.role === "villager" ? 1.6 + Math.random() * 1.4 : 3.2 + Math.random() * 2.4;
      return;
    }

    const toward = options.filter(
      (hex) => hexDistance(hex.q - targetQ, hex.r - targetR) < hexDistance(person.q - targetQ, person.r - targetR),
    );
    const pool = toward.length > 0 ? toward : options;
    const next = pool[Math.floor(Math.random() * pool.length)] ?? options[0];
    person.destQ = next.q;
    person.destR = next.r;
  }

  private updatePeople(dt: number, time: number): void {
    for (const person of this.people) {
      const leftLeg = person.mesh.userData.leftLeg as THREE.Mesh;
      const rightLeg = person.mesh.userData.rightLeg as THREE.Mesh;
      const leftArm = person.mesh.userData.leftArm as THREE.Mesh;
      const rightArm = person.mesh.userData.rightArm as THREE.Mesh;

      if (person.wait > 0) {
        person.wait -= dt;
        const here = this.tiles.get(hexKey(person.q, person.r));
        if (!here) continue;
        person.mesh.position.copy(this.personWorldPos(person, here, here, 1));
        person.mesh.position.y += Math.sin(time * 2.2 + person.phase) * 0.006;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        leftArm.rotation.x = 0;
        rightArm.rotation.x = 0;
        if (person.wait <= 0) this.pickPersonDest(person);
        continue;
      }

      person.progress +=
        dt *
        person.speed *
        (this.weather === "storm" ? 0.55 : this.mood < 25 ? 0.8 : 1) *
        (hourFromDays(this.visualDays) >= 17.5 || isNight(hourFromDays(this.visualDays)) ? 1.7 : 1);
      const t = Math.min(1, person.progress);
      const from = this.tiles.get(hexKey(person.q, person.r));
      const to = this.tiles.get(hexKey(person.destQ, person.destR));
      if (!from || !to) {
        person.wait = 0.4;
        person.progress = 0;
        continue;
      }

      const pos = this.personWorldPos(person, from, to, t * t * (3 - 2 * t));
      pos.y += Math.abs(Math.sin(t * Math.PI * 2)) * 0.02;
      person.mesh.position.copy(pos);

      const dx = to.mesh.position.x + person.offset.x - (from.mesh.position.x + person.offset.x);
      const dz = to.mesh.position.z + person.offset.z - (from.mesh.position.z + person.offset.z);
      if (dx * dx + dz * dz > 0.0001) {
        person.mesh.rotation.y = Math.atan2(dx, dz);
      }

      const swing = Math.sin(t * Math.PI * 4) * 0.55;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.6;
      rightArm.rotation.x = swing * 0.6;

      if (t >= 1) {
        person.q = person.destQ;
        person.r = person.destR;
        person.progress = 0;
        person.wait = 0.35 + Math.random() * 1.4;
      }
    }
  }

  private assignHomes(): void {
    for (const person of this.people) {
      const owner = person.tribe ? "tribe" : "player";
      const huts: Tile[] = [];
      const jobs: { tile: Tile; kind: BuildingId }[] = [];
      for (const tile of this.tiles.values()) {
        if (tile.owner !== owner || tile.islandId !== person.islandId) continue;
        if (tile.building === "hut") huts.push(tile);
        if (tile.building && tile.building !== "hut") jobs.push({ tile, kind: tile.building });
      }
      const jobKind = JOB_FOR_ROLE[person.role];
      if (jobKind) {
        const job =
          jobs.find((entry) => entry.kind === jobKind && entry.tile.q === person.workQ && entry.tile.r === person.workR) ??
          jobs.find((entry) => entry.kind === jobKind);
        if (job) {
          person.workQ = job.tile.q;
          person.workR = job.tile.r;
        }
      }
      if (huts.length === 0) continue;
      let best = huts[0];
      let bestDist = 99;
      for (const hut of huts) {
        const dist = hexDistance(hut.q - person.workQ, hut.r - person.workR);
        if (dist < bestDist) {
          best = hut;
          bestDist = dist;
        }
      }
      person.homeQ = best.q;
      person.homeR = best.r;
    }
    this.assignJobs();
  }

  private assignJobs(): void {
    for (const [region, residents] of this.peopleByRegion) {
      const tribe = region !== "player";
      for (const island of new Set(residents.map((person) => person.islandId))) {
        const people = residents.filter((person) => person.islandId === island);
        const workplaces = [...this.tiles.values()].filter((tile) => tile.islandId === island && tile.building && tile.building !== "hut" && tile.ready && tile.owner === (tribe ? "tribe" : "player"));
        const byId = new Map(workplaces.map((tile) => [hexKey(tile.q, tile.r), tile]));
        const assignments = allocateLabor(people, workplaces.map((tile) => ({ id: hexKey(tile.q, tile.r), kind: tile.building!, workers: BUILDINGS[tile.building!].workers })), this.societies.get(region) ?? { food: this.food, wood: this.wood });
        for (const person of people) {
          const tile = byId.get(assignments.get(person.id) ?? "");
          person.workQ = tile?.q ?? person.homeQ;
          person.workR = tile?.r ?? person.homeR;
          this.setRole(person, tile ? BUILDINGS[tile.building!].workerRole : "villager");
        }
      }
    }
  }

  private setDirective(directive: Directive, instruction?: string): void {
    this.directive = directive;
    const record = instruction?.trim() || DIRECTIVE_COPY[directive];
    if (this.directiveHistory.at(-1) !== record) this.directiveHistory.push(record);
    document.querySelectorAll<HTMLButtonElement>("[data-directive]").forEach((button) => {
      button.classList.toggle("active", button.dataset.directive === directive);
    });
    const order = document.querySelector("#council-order");
    if (order) order.textContent = instruction?.trim() ? `Council order: “${instruction.trim()}”` : DIRECTIVE_COPY[directive];
    this.setHint(`Council directive: ${DIRECTIVE_COPY[directive]}`);
  }

  private async submitCouncilInstruction(): Promise<void> {
    const input = document.querySelector<HTMLInputElement>("#directive-input");
    const button = document.querySelector<HTMLButtonElement>("#directive-form button[type=submit]");
    const status = document.querySelector<HTMLElement>("#openrouter-status");
    const text = input?.value.trim() ?? "";
    if (!text || button?.disabled) return;
    const years = yearsFromText(text);
    const pace = speedFromText(text);

    const localDirectives = directivesFromText(text);
    let directives = localDirectives;
    const apiKey = document.querySelector<HTMLInputElement>("#openrouter-key")?.value.trim() ?? "";
    const useOpenRouter = apiKey && (localDirectives.length > 0 || (years === null && pace === null));
    if (useOpenRouter) {
      const model = document.querySelector<HTMLInputElement>("#openrouter-model")?.value.trim() || DEFAULT_OPENROUTER_MODEL;
      const snap = this.civSnapshot();
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 20_000);
      if (input) input.disabled = true;
      if (button) button.disabled = true;
      if (status) status.textContent = `Asking ${model} to interpret the council proposal…`;
      try {
        const simSnap = this.simulation.snapshot;
        const activeCrisis = simSnap.pandemic && !simSnap.pandemic.resolved
          ? "pandemic"
          : this.catastrophe && !this.catastrophe.resolved
            ? this.catastrophe.kind
            : this.event !== "none" ? this.event : null;
        const interpretation = await interpretCouncilInstruction(text, {
          year: yearFromDays(this.simDays), people: snap.people, housing: snap.housing,
          food: snap.food, wood: snap.wood, gold: snap.gold, mood: snap.mood,
          era: simSnap.era,
          climateRegime: simSnap.climate.regime,
          soil: Number(simSnap.ecology.soil.toFixed(2)),
          forest: Number(simSnap.ecology.forest.toFixed(2)),
          disease: Number(simSnap.ecology.disease.toFixed(2)),
          health: Number(simSnap.health.toFixed(2)),
          stability: Number(simSnap.stability.toFixed(2)),
          neighbors: this.societies.size,
          activeCrisis,
        }, apiKey, model, fetch, controller.signal);
        if ((window as unknown as { game: Game }).game !== this) return;
        directives = interpretation.directives.length > 0 ? interpretation.directives : localDirectives;
        if (status) status.textContent = interpretation.directives.length === 0 && localDirectives.length > 0
          ? "The model found no priority; using local rules."
          : interpretation.explanation || `Model selected ${directives.join(" → ") || "no council priority"}.`;
      } catch (error) {
        const reason = controller.signal.aborted ? "OpenRouter timed out." : error instanceof Error ? error.message : "OpenRouter is unavailable.";
        if (status) status.textContent = `${reason} ${localDirectives.length ? "Using local rules." : "Try again or remove the key for local rules."}`;
      } finally {
        window.clearTimeout(timeout);
        if (input) input.disabled = false;
        if (button) button.disabled = false;
      }
    } else if (status) status.textContent = "";

    if (years !== null) this.advanceDeepTime(years);
    if (pace !== null) this.setObserverSpeed(pace);
    const directive = directives[0];
    if (directive) {
      this.directiveQueue = directives.slice(1);
      this.setDirective(directive, text);
      if (input) input.value = "";
    } else if (years !== null || pace !== null) {
      if (input) input.value = "";
    } else {
      this.setHint("Try asking for food, growth, trade, culture, frontier, balance, or a time pace.");
    }
  }

  private setZoom(distance: number): void {
    const wasSpecialView = this.observatoryView !== "world";
    this.observatoryView = "world";
    this.cosmicMode = false;
    this.camera.near = 0.4;
    this.camera.far = 9000;
    this.camera.updateProjectionMatrix();
    this.restoreWorldVisibility();
    this.refreshViewReadout();
    const fromTarget = wasSpecialView ? new THREE.Vector3(0, 1.2, 0) : this.controls.target.clone();
    const fromPosition = wasSpecialView ? new THREE.Vector3(38, 58, 72) : this.camera.position.clone();
    if (wasSpecialView) {
      this.controls.target.copy(fromTarget);
      this.camera.position.copy(fromPosition);
    }
    const direction = new THREE.Vector3().subVectors(fromPosition, fromTarget);
    if (direction.lengthSq() < 0.001) direction.set(0.4, 0.72, 0.55);
    direction.normalize();
    this.observerMove = {
      fromTarget,
      toTarget: fromTarget.clone(),
      fromPosition,
      toPosition: fromTarget.clone().addScaledVector(direction, distance),
      progress: 0,
    };
    this.setHint(distance < 120 ? "Local view. Observe the council's work close up." : distance < 900 ? "World view. Survey the societies." : "Space view. Observe the worlds beyond Tidelight.");
  }

  private recenterObserver(): void {
    if (this.observatoryView === "universe") {
      this.transitionToObservatoryView("universe", new THREE.Vector3(-300, 0, -100), new THREE.Vector3(-145, 390, 1220));
    } else if (this.observatoryView === "subatomic") {
      this.transitionToObservatoryView("subatomic", new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 42, 132));
    } else if (this.spacecraftMode) {
      this.frameObserver(new THREE.Vector3(0, 0, 0), 48);
    } else {
      this.frameObserver(new THREE.Vector3(0, 0, 0), 430);
    }
    this.setHint("Observer recentered on the active simulation view.");
  }

  private setObservatoryView(view: ObservatoryView): void {
    if (view === "world") {
      this.camera.near = 0.4;
      this.camera.far = 9000;
      this.camera.updateProjectionMatrix();
      this.observerMove = null;
      this.observatoryView = view;
      this.cosmicMode = false;
      this.restoreWorldVisibility();
      this.refreshViewReadout();
      this.frameObserver(new THREE.Vector3(0, 0, 0), 430);
      this.setPlanetReadout("Tidelight · the simulated home world");
      this.setHint("World view. Regional terrain, settlements, and routes are visible together.");
      return;
    }
    if (view === "universe") {
      this.camera.near = 4;
      this.camera.far = 30000;
      this.camera.updateProjectionMatrix();
      this.transitionToObservatoryView(view, new THREE.Vector3(-300, 0, -100), new THREE.Vector3(-145, 390, 1220));
      this.setPlanetReadout("Select a planet to visit");
      this.setHint("Universe view. Tidelight and its neighboring worlds are shown at a stable astronomical scale.");
      return;
    }
    this.camera.near = 0.05;
    this.camera.far = 1200;
    this.camera.updateProjectionMatrix();
    this.transitionToObservatoryView(view, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 42, 132));
    this.setPlanetReadout("Subatomic observation lens");
    this.setHint("Subatomic view. This is an observational lens: a stylized atom, energy cloud, and orbitals—not a separate game system.");
  }

  private transitionToObservatoryView(view: Exclude<ObservatoryView, "world">, target: THREE.Vector3, position: THREE.Vector3): void {
    this.observerMove = {
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      fromPosition: this.camera.position.clone(),
      toPosition: position,
      progress: 0,
      observatoryView: view,
    };
  }

  private refreshViewReadout(): void {
    const copy: Record<ObservatoryView, string> = {
      world: "Settlement scale · 1 m",
      universe: "Planetary scale · 10⁹ m schematic",
      subatomic: "Subatomic scale · 10⁻¹⁰ m schematic",
    };
    const readout = document.querySelector("#view-scale");
    if (readout) readout.textContent = copy[this.observatoryView];
    document.querySelectorAll<HTMLButtonElement>("[data-observatory-view]").forEach((button) => {
      const selected = button.dataset.observatoryView === this.observatoryView;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  private setPlanetReadout(text: string): void {
    const readout = document.querySelector("#planet-readout");
    if (readout) readout.textContent = text;
  }

  private restoreWorldVisibility(): void {
    this.tileGroup.visible = true;
    this.roadGroup.visible = true;
    this.tradeGroup.visible = true;
    this.communicationGroup.visible = true;
    this.peopleGroup.visible = true;
    this.subatomic.group.visible = false;
    this.cosmos.group.visible = false;
    if (!this.spacecraftMode) {
      this.terrainChunks.group.visible = true;
      this.water.mesh.visible = true;
      this.clouds.visible = true;
      this.life.group.visible = true;
      this.skyDome.visible = true;
      if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0.00115;
    }
  }

  private sendEnvoy(cooperate: boolean): void {
    this.sendDiplomaticAction(cooperate ? "trade-proposal" : "rival-claim");
  }

  private sendDiplomaticAction(kind: DiplomaticMessageKind, targetSociety?: Society): void {
    const costs: Partial<Record<DiplomaticMessageKind, number>> = {
      "trade-proposal": 8, "rival-claim": 8, "gift": 5, "festival-invitation": 3, "marriage-alliance": 12, "defense-pact": 8,
    };
    const cost = costs[kind] ?? 8;
    const market = [...this.tiles.values()].some((tile) => tile.owner === "player" && tile.building === "market" && tile.ready);
    const shrine = [...this.tiles.values()].some((tile) => tile.owner === "player" && tile.building === "shrine" && tile.ready);
    const playerPort = this.findPort("player");
    const folk = this.citizens();
    const society = targetSociety ?? [...this.societies.values()]
      .filter((candidate) => kind !== "trade-proposal" || Boolean(playerPort && this.findPort("tribe", candidate.islandId)))
      .sort((a, b) => a.relation - b.relation)[0];
    if (!society) return this.setHint("Discover another society before sending an envoy.");
    if ((kind === "trade-proposal" || kind === "rival-claim" || kind === "gift") && !market) return this.setHint("A market is needed to send an envoy.");
    if (kind === "trade-proposal" && !playerPort) return this.setHint("Build a coastal fishery or market before sending a trade envoy.");
    if (kind === "festival-invitation" && !shrine) return this.setHint("A shrine is needed to host a festival invitation.");
    if (kind === "marriage-alliance" && folk.length <= 8) return this.setHint("The settlement needs more than 8 people for a marriage alliance.");
    if (kind === "marriage-alliance" && !channelSupportsContact(society.diplomacy)) return this.setHint("A parley or trade pact is needed before a marriage alliance.");
    if (kind === "defense-pact" && !this.simulation.snapshot.institutions.forms.includes("watch")) return this.setHint("A watch institution is needed for a defense pact.");
    if (kind === "defense-pact" && !channelSupportsContact(society.diplomacy)) return this.setHint("A parley or trade pact is needed before a defense pact.");
    if (this.gold < cost) return this.setHint(`A ${kind} needs ${cost} gold.`);
    if (society.diplomacy.messages.some((message) => message.kind === kind)) {
      this.setHint(`An earlier ${kind} message is still traveling to ${society.name}.`);
      return;
    }
    this.gold -= cost;
    const playerLanguage = this.simulation.snapshot.culture.language;
    const affinity = playerLanguage.family === society.culture.language.family ? 0.95 : Math.max(0.12, 1 - Math.abs(playerLanguage.boundary - society.culture.language.boundary) * 0.7);
    const [q, r] = society.islandId.split(",").map(Number);
    society.diplomacy = dispatchMessage(society.diplomacy, kind, yearFromDays(this.simDays), {
      distance: hexDistance(q, r), infrastructure: (playerPort ? 0.7 : 0.2) + (this.playerInfrastructure().roads > 1 ? 0.12 : 0), languageAffinity: affinity,
    });
    const labels: Partial<Record<DiplomaticMessageKind, string>> = {
      "trade-proposal": "A trade envoy", "rival-claim": "A rival claim", "gift": "A diplomatic gift",
      "festival-invitation": "A festival invitation", "marriage-alliance": "A marriage proposal", "defense-pact": "A defense pact offer",
    };
    this.setHint(`${labels[kind] ?? "A message"} departs for ${society.name}; its response will arrive after the journey.`);
  }

  private findPort(owner: "player" | "tribe", islandId?: string): Tile | null {
    return [...this.tiles.values()]
      .filter((tile) =>
        tile.owner === owner &&
        tile.ready &&
        tile.coast &&
        (tile.building === "fishery" || tile.building === "market") &&
        (!islandId || tile.islandId === islandId),
      )
      .sort((a, b) => (a.building === "market" ? -1 : 1) - (b.building === "market" ? -1 : 1))[0] ?? null;
  }

  private createTradeRoute(society: Society): void {
    if (this.tradeRoutes.has(society.islandId)) return;
    const home = this.findPort("player");
    const destination = this.findPort("tribe", society.islandId);
    if (!home || !destination) return;
    const boat = makeTradeBoat((lantern) => this.nightLights.push(lantern));
    boat.position.copy(this.tileTop(home));
    this.tradeGroup.add(boat);
    this.tradeRoutes.set(society.islandId, { societyId: society.islandId, boat, progress: 0, direction: 1, delivered: false });
  }

  private updateTradeRoutes(simDt: number, time: number): void {
    for (const route of this.tradeRoutes.values()) {
      const society = this.societies.get(route.societyId);
      const home = this.findPort("player");
      const destination = society && this.findPort("tribe", society.islandId);
      if (!society || !channelSupportsTrade(society.diplomacy) || !home || !destination) {
        route.boat.visible = false;
        continue;
      }
      route.boat.visible = true;
      const weatherFactor = this.weather === "storm" ? 0.35 : this.weather === "rain" ? 0.7 : 1;
      route.progress += route.direction * (simDt / SECONDS_PER_DAY) * 0.19 * weatherFactor;
      if (route.progress >= 1 || route.progress <= 0) {
        if (!route.delivered) {
          const risk = this.weather === "storm" ? 0.62 : this.weather === "rain" ? 0.22 : 0.04;
          const shipment = route.direction > 0
            ? settleShipment({ stores: { food: this.food, wood: this.wood, gold: this.gold }, population: this.citizens().length }, { stores: { food: society.food, wood: society.wood, gold: society.gold }, population: this.regionPeople(society.islandId).length }, 1.35, risk)
            : settleShipment({ stores: { food: society.food, wood: society.wood, gold: society.gold }, population: this.regionPeople(society.islandId).length }, { stores: { food: this.food, wood: this.wood, gold: this.gold }, population: this.citizens().length }, 1.35, risk);
          if (route.direction > 0) {
            this.food = shipment.source.food; this.wood = shipment.source.wood; this.gold = shipment.source.gold;
            society.food = shipment.destination.food; society.wood = shipment.destination.wood; society.gold = shipment.destination.gold;
          } else {
            society.food = shipment.source.food; society.wood = shipment.source.wood; society.gold = shipment.source.gold;
            this.food = shipment.destination.food; this.wood = shipment.destination.wood; this.gold = shipment.destination.gold;
          }
          if (shipment.shipment) this.setHint(`${society.name}'s boat delivers ${shipment.shipment.amount.toFixed(1)} ${shipment.shipment.good}; local scarcity sets the price.`);
          route.delivered = true;
        }
        route.progress = Math.max(0, Math.min(1, route.progress));
        route.direction = route.direction > 0 ? -1 : 1;
      } else {
        route.delivered = false;
      }
      if (this.batchUpdating) continue;
      animateTradeBoat(route.boat, this.tileTop(home), this.tileTop(destination), route.progress, route.direction, time, this.weather === "storm");
    }
  }

  private civSnapshot(): CivSnapshot {
    const counts = emptyCounts();
    let housing = 0;
    let buildingTotal = 0;
    for (const tile of this.tiles.values()) {
      if (!tile.building || tile.owner === "tribe") continue;
      counts[tile.building] += 1;
      housing += BUILDINGS[tile.building].housing;
      buildingTotal += 1;
    }
    return {
      food: this.food,
      gold: this.gold,
      wood: this.wood,
      mood: this.mood,
      people: this.citizens().length,
      housing,
      counts,
      buildingTotal,
    };
  }

  private techLevel(knowledge = this.technology): number {
    return 1 + Math.floor(Math.sqrt(knowledge / 20));
  }

  private canUseBuilding(id: BuildingId, snap: CivSnapshot): boolean {
    return isUnlocked(id, snap.people, snap.buildingTotal) && this.techLevel() >= BUILDING_TECH[id] && this.capabilityAllows(id, this.simulation.snapshot.capabilities);
  }

  private architectureFor(tile: Tile): import("./world").ArchStyle {
    if (this.spacecraftMode) return "orbital";
    if (tile.owner === "player") {
      const era = this.simulation.snapshot.era;
      if (era === "Orbital") return "orbital";
      if (era === "Industrial" || era === "Adaptive") return "metro";
      if (era === "Civic") return "ancient";
      if (era === "Maritime") return "harbor";
      if (era === "Agrarian") return "agrarian";
      if (this.origin === "city") return "metro";
      if (this.origin === "farmers") return "agrarian";
      if (this.origin === "camp") return "camp";
    }
    return styleForKind(tile.kind);
  }

  private capabilityAllows(id: BuildingId, caps: Capabilities): boolean {
    const req: Partial<Record<BuildingId, [keyof Capabilities, number]>> = {
      orchard: ["agricultural", 0.3],
      fishery: ["maritime", 0.15],
      market: ["institutional", 0.25],
      shrine: ["institutional", 0.2],
      mine: ["extractive", 0.2],
      forge: ["extractive", 0.4],
    };
    const entry = req[id];
    if (!entry) return true;
    return caps[entry[0]] >= entry[1];
  }

  private terrainAllows(id: BuildingId, tile: Tile): boolean {
    if (this.spacecraftMode) return true;
    if (id === "fishery") return tile.coast;
    if (id === "farm") return tile.terrain === "plain" || tile.terrain === "hill";
    if (id === "orchard" || id === "lumber" || id === "market") return tile.terrain !== "mountain";
    if (id === "mine") return tile.terrain === "hill" || tile.terrain === "mountain" || ["rock", "volcanic", "crystal", "urban"].includes(tile.biome);
    if (id === "forge") return tile.terrain === "hill" || tile.terrain === "mountain" || ["rock", "volcanic", "urban"].includes(tile.biome);
    return true;
  }

  private citizens(): Person[] {
    return this.peopleByRegion.get("player") ?? [];
  }

  private regionPeople(islandId: string): Person[] {
    return this.peopleByRegion.get(islandId) ?? [];
  }

  private regionKey(person: Person): string {
    return person.tribe ? person.islandId : "player";
  }

  private addToRegionIndex(person: Person): void {
    const key = this.regionKey(person);
    const list = this.peopleByRegion.get(key);
    if (list) list.push(person);
    else this.peopleByRegion.set(key, [person]);
  }

  private removeFromRegionIndex(person: Person): void {
    const key = this.regionKey(person);
    const list = this.peopleByRegion.get(key);
    if (list) {
      const idx = list.indexOf(person);
      if (idx >= 0) list.splice(idx, 1);
      if (list.length === 0) this.peopleByRegion.delete(key);
    }
  }

  private canSite(id: BuildingId, islandId?: string, treasury?: { gold: number; wood: number }): boolean {
    const def = BUILDINGS[id];
    const purse = treasury ?? (islandId ? { gold: 0, wood: 0 } : { gold: this.gold, wood: this.wood });
    return purse.gold >= def.goldCost && purse.wood >= def.woodCost && this.findSite(id, islandId) !== null;
  }

  private territoryAllows(tile: Tile, owner: "player" | "tribe", nearby: Tile[]): boolean {
    // A region needs one founding site before it can have a territorial core.
    // Subsequent expansion remains constrained to its own evolving claim.
    if (nearby.length === 0) return tile.building === null;
    const folk = owner === "player" ? this.citizens().length : this.regionPeople(tile.islandId).length;
    const morale = owner === "player" ? this.mood : this.societies.get(tile.islandId)?.mood ?? 40;
    const radius = Math.max(1.7, 1.8 + Math.min(4.5, nearby.length * 0.22 + folk * 0.08 + (morale - 45) * 0.025));
    return nearby.some((entry) => hexDistance(entry.q - tile.q, entry.r - tile.r) <= radius);
  }

  private findSite(id: BuildingId, islandId?: string): Tile | null {
    const def = BUILDINGS[id];
    const owner = islandId ? "tribe" : "player";
    const district = DISTRICT_FOR_BUILDING[id];
    const [islandQ, islandR] = (islandId ?? "0,0").split(",").map(Number);
    const [offsetQ, offsetR] = DISTRICT_OFFSETS[district];
    const anchorQ = islandQ + offsetQ;
    const anchorR = islandR + offsetR;
    const ranked: { tile: Tile; score: number }[] = [];
    const buildingsByRegion = new Map<string, Tile[]>();
    for (const entry of this.tiles.values()) {
      if (entry.owner !== owner || !entry.building) continue;
      const group = buildingsByRegion.get(entry.islandId) ?? [];
      group.push(entry); buildingsByRegion.set(entry.islandId, group);
    }
    const readyByRegion = new Map([...buildingsByRegion].map(([region, buildings]) => [region, buildings.filter((entry) => entry.ready)]));
    const districtByRegion = new Map([...buildingsByRegion].map(([region, buildings]) => [region, buildings.filter((entry) => DISTRICT_FOR_BUILDING[entry.building!] === district)]));
    for (const tile of this.tiles.values()) {
      if (tile.owner && tile.owner !== owner) continue;
      if (islandId && tile.islandId !== islandId) continue;
      if (!islandId && !this.playerIslands.has(tile.islandId)) continue;
      if (tile.building || !tile.buildable || !biomeAllows(def, tile.biome) || !this.terrainAllows(id, tile) || !this.territoryAllows(tile, owner, readyByRegion.get(tile.islandId) ?? [])) continue;
      let score = 80 - hexDistance(tile.q - anchorQ, tile.r - anchorR) * 2.2;
      if (!islandId && tile.kind === "home") score += 40;
      let adjacent = 0;
      for (const hex of hexNeighbors(tile.q, tile.r)) {
        const next = this.tiles.get(hexKey(hex.q, hex.r));
        if (!next?.building || next.owner !== owner) continue;
        if (islandId && next.islandId !== islandId) continue;
        adjacent += 1;
      }
      score += adjacent * 8;
      const localDistrict = districtByRegion.get(tile.islandId) ?? [];
      const clusterDistance = localDistrict.reduce((best, entry) => Math.min(best, hexDistance(entry.q - tile.q, entry.r - tile.r)), Infinity);
      if (Number.isFinite(clusterDistance)) score += Math.max(0, 14 - clusterDistance * 3.5);
      if (id === "fishery" && tile.coast) score += 10;
      if (id === "lumber" && tile.wooded) score += 8;
      ranked.push({ tile, score });
    }
    ranked.sort((a, b) => b.score - a.score);
    return ranked[0]?.tile ?? null;
  }

  private seedCivilization(): void {
    if (this.seeded) return;
    this.seeded = true;
    for (const id of this.originProfile.foundations) {
      const site = this.findSite(id);
      if (site) this.placeBuilding(site, id, { owner: "player", free: true, silent: true });
    }
    if (!this.spacecraftMode) {
      this.tryFoundSocieties();
      this.seedAnimals();
    }
  }

  private tryFoundSocieties(): void {
    if (this.societies.size >= 10) return;
    const groups = new Map<string, { kind: LandKind; tiles: Tile[] }>();
    for (const tile of this.tiles.values()) {
      const group = groups.get(tile.islandId) ?? { kind: tile.kind, tiles: [] };
      group.tiles.push(tile);
      groups.set(tile.islandId, group);
    }
    for (const [islandId, group] of groups) {
      if (group.kind === "home") this.founded.add(islandId);
    }
    const ordered = [...groups.entries()]
      .filter(([, group]) => group.kind !== "home" && group.tiles.length >= 8)
      .filter(([islandId]) => !this.founded.has(islandId) && !this.societies.has(islandId) && !this.fallenLineages.has(islandId))
      .filter(([islandId]) => (this.renewalUntil.get(islandId) ?? 0) <= this.simDays)
      .sort((a, b) => {
        const distA = hexDistance(Number(a[0].split(",")[0]), Number(a[0].split(",")[1]));
        const distB = hexDistance(Number(b[0].split(",")[0]), Number(b[0].split(",")[1]));
        if (distA !== distB) return distA - distB;
        return b[1].tiles.length - a[1].tiles.length;
      });
    for (const [islandId, group] of ordered) {
      if (this.societies.size >= 10) break;
      const plan = SOCIETY_PLANS[group.kind];
      if (!plan) continue;
      this.founded.add(islandId);
      this.renewalUntil.delete(islandId);
      const same = [...this.societies.values()].filter((society) => society.kind === group.kind).length;
      const inherited = this.fallenLineages.get(islandId);
      const society: Society = {
        islandId,
        kind: group.kind,
        name: same > 0 ? `${SOCIETY_NAMES[group.kind]} ${same + 1}` : SOCIETY_NAMES[group.kind],
        gold: 16 + hash2(group.tiles[0]?.q ?? 1, group.tiles[0]?.r ?? 1) * 12,
        food: 9,
        wood: 7,
      mood: 50,
        stage: "Camp",
        relation: 0,
        knowledge: 0,
        populationCapacity: 2,
        migrationPressure: 0,
        era: "Camp",
        capabilities: { agricultural: 0, maritime: 0, institutional: 0, extractive: 0, ecological: 0 },
        culture: inherited
          ? forkCulture(inherited, Math.floor(hash2(group.tiles[0]?.q ?? 1, group.tiles[0]?.r ?? 1) * 1_000_000), "renewal")
          : forkCulture(this.simulation.snapshot.culture, Math.floor(hash2(group.tiles[0]?.q ?? 1, group.tiles[0]?.r ?? 1) * 1_000_000), "diaspora"),
        culturalInfluence: {},
        diplomacy: createDiplomaticChannel(yearFromDays(this.simDays)),
      };
      this.societies.set(islandId, society);
      const forkSeed = Math.floor(hash2(group.tiles[0]?.q ?? 1, group.tiles[0]?.r ?? 1) * 1_000_000);
      for (const tech of forkInnovations(this.simulation.snapshot.innovations.techniques, forkSeed, inherited ? "renewal" : "diaspora")) {
        this.worldState.addRegionInnovation(islandId, tech);
      }
      const starter = plan.slice(0, Math.min(4, plan.length));
      let placed = 0;
      for (const id of starter) {
        const site = this.findSite(id, islandId);
        if (!site) continue;
        if (this.placeBuilding(site, id, { owner: "tribe", free: true, silent: true, treasury: society })) placed += 1;
      }
      this.rediscoverRegionInnovations(islandId, society);
      if (placed > 0) {
        this.setHint(`${society.name} keeps a camp on the ${group.kind} isle.`);
      }
    }
  }

  /** Resolve slow social transitions independently from building choice. */
  private evaluateSocietyLifecycles(): void {
    if (this.spacecraftMode) return;
    for (const society of [...this.societies.values()]) {
      const population = this.regionPeople(society.islandId).length;
      const state = { population, capacity: society.populationCapacity, food: society.food, mood: society.mood, migrationPressure: society.migrationPressure, culture: society.culture };
      if (shouldSocietyCollapse(state)) {
        this.collapseSociety(society);
        continue;
      }
      const last = this.fragmentationCooldown.get(society.islandId) ?? -Infinity;
      if (this.simDays - last < 18 || !shouldSocietyFragment(state)) continue;
      if (this.foundOffshoot(society)) this.fragmentationCooldown.set(society.islandId, this.simDays);
    }
    // Unsettled regions remain candidates after their fallow period, enabling
    // renewal even when the observer camera never moves.
    this.tryFoundSocieties();
  }

  private foundOffshoot(parent: Society): boolean {
    if (this.societies.size >= 10) return false;
    const [parentQ, parentR] = parent.islandId.split(",").map(Number);
    const groups = new Map<string, { kind: LandKind; tiles: Tile[] }>();
    for (const tile of this.tiles.values()) {
      if (tile.kind === "home" || this.founded.has(tile.islandId)) continue;
      const group = groups.get(tile.islandId) ?? { kind: tile.kind, tiles: [] };
      group.tiles.push(tile);
      groups.set(tile.islandId, group);
    }
    const target = [...groups.entries()]
      .filter(([, group]) => group.tiles.length >= 8 && Boolean(SOCIETY_PLANS[group.kind]))
      .sort((a, b) => {
        const [aq, ar] = a[0].split(",").map(Number);
        const [bq, br] = b[0].split(",").map(Number);
        return hexDistance(aq - parentQ, ar - parentR) - hexDistance(bq - parentQ, br - parentR);
      })[0];
    if (!target) return false;
    const [islandId, group] = target;
    const seed = Math.floor(hash2(parentQ + this.simDays, parentR + group.tiles.length) * 1_000_000);
    const branch = forkCulture(parent.culture, seed, "diaspora");
    const parentTechs = this.lastRegionalSnapshots.get(parent.islandId)?.innovations.techniques ?? this.worldState.getRegionInnovations(parent.islandId);
    for (const tech of forkInnovations(parentTechs, seed, "diaspora")) {
      this.worldState.addRegionInnovation(islandId, tech);
    }
    const suffix = branch.lineage.split("-").at(-1) ?? "branch";
    const child: Society = {
      ...parent,
      islandId,
      kind: group.kind,
      name: `${parent.name} ${suffix}`,
      gold: parent.gold * 0.24,
      food: parent.food * 0.28,
      wood: parent.wood * 0.26,
      mood: Math.max(35, parent.mood - 7),
      relation: Math.max(-4, parent.relation),
      knowledge: parent.knowledge * 0.62,
      populationCapacity: 2,
      migrationPressure: 0.15,
      era: "Camp",
      capabilities: { agricultural: 0, maritime: 0, institutional: 0, extractive: 0, ecological: 0 },
      stage: "Camp",
      culture: branch,
      culturalInfluence: {},
      diplomacy: createDiplomaticChannel(yearFromDays(this.simDays)),
    };
    parent.gold *= 0.76;
    parent.food *= 0.72;
    parent.wood *= 0.74;
    this.founded.add(islandId);
    this.societies.set(islandId, child);
    for (const id of (SOCIETY_PLANS[group.kind] ?? ["hut", "farm"]).slice(0, 2)) {
      const site = this.findSite(id, islandId);
      if (site) this.placeBuilding(site, id, { owner: "tribe", free: true, silent: true, treasury: child });
    }
    this.moveResident(parent.islandId, islandId);
    this.moveResident(parent.islandId, islandId);
    this.setHint(`${parent.name} sends an offshoot to the ${group.kind} isle; the ${branch.lineage} lineage begins.`);
    return true;
  }

  private collapseSociety(society: Society): void {
    this.fallenLineages.set(society.islandId, structuredClone(society.culture));
    for (let index = this.people.length - 1; index >= 0; index -= 1) {
      const person = this.people[index];
      if (!person?.tribe || person.islandId !== society.islandId) continue;
      this.disposePersonMesh(person.mesh);
      this.people.splice(index, 1);
    }
    this.peopleByRegion.delete(society.islandId);
    for (const tile of this.tiles.values()) {
      const wasHome = tile.islandId === society.islandId && tile.owner === "tribe";
      const wasClaimant = tile.claimant === society.islandId;
      const wasContender = tile.contestedWith === society.islandId;
      if (!wasHome && !wasClaimant && !wasContender) continue;
      if (wasContender && !wasClaimant) {
        // The other society retains the frontier once its counterpart vanishes.
        tile.territory = "economic";
        tile.contestedWith = null;
      } else {
        if (wasHome && tile.buildingMesh) {
          tile.mesh.remove(tile.buildingMesh);
          this.disposeTileSubtree(tile.buildingMesh);
        }
        if (wasHome) {
          this.recordStratigraphy(tile, "abandonment", 0.42);
          tile.building = null;
          tile.buildingMesh = null;
          tile.owner = null;
          tile.ready = false;
          tile.buildLeft = 0;
          tile.buildTotal = 0;
        }
        tile.territory = "memory";
        tile.claimant = society.islandId;
        tile.contestedWith = null;
      }
      this.paintTerritory(tile);
      this.persistTile(tile);
    }
    this.societies.delete(society.islandId);
    const route = this.tradeRoutes.get(society.islandId);
    if (route) {
      this.tradeGroup.remove(route.boat);
      this.disposeTileSubtree(route.boat);
      this.tradeRoutes.delete(society.islandId);
    }
    this.pruneAnimatedRegistries();
    for (const key of this.regionalRelations.keys()) {
      if (key.split("|").includes(society.islandId)) this.regionalRelations.delete(key);
    }
    this.founded.delete(society.islandId);
    this.renewalUntil.set(society.islandId, this.simDays + 18);
    this.fragmentationCooldown.delete(society.islandId);
    this.simulation.retireRegion(society.islandId);
    this.assignHomes();
    this.assignJobs();
    this.setHint(`${society.name} collapses; its abandoned works become a memory for a future settlement.`);
    this.hud.showBanner(`${society.name} has fallen`, "crisis");
  }

  private seedAnimals(): void {
    const grass = [...this.tiles.values()].filter((tile) => tile.biome === "grass" || tile.biome === "jungle");
    for (let i = 0; i < 10; i += 1) {
      const tile = grass[Math.floor(hash2(i + 2, 11) * grass.length)];
      if (!tile) continue;
      const mesh = makeSheep();
      const angle = hash2(i, tile.q) * Math.PI * 2;
      const offset = new THREE.Vector3(Math.cos(angle) * 0.28, 0, Math.sin(angle) * 0.28);
      const critter: Critter = {
        mesh,
        q: tile.q,
        r: tile.r,
        destQ: tile.q,
        destR: tile.r,
        progress: 1,
        wait: 0.5 + i * 0.2,
        speed: 0.35 + hash2(i, 3) * 0.2,
        phase: i,
        offset,
      };
      mesh.position.copy(this.tileTop(tile).add(offset));
      mesh.scale.setScalar(1.4);
      this.peopleGroup.add(mesh);
      this.animals.push(critter);
    }
  }

  private hasConstruction(islandId: string, owner: "player" | "tribe"): boolean {
    for (const tile of this.tiles.values()) {
      if (tile.islandId === islandId && tile.owner === owner && tile.buildLeft > 0) return true;
    }
    return false;
  }

  private hasPlayerConstruction(): boolean {
    return [...this.tiles.values()].some((tile) => tile.owner === "player" && tile.buildLeft > 0);
  }

  private tryAutonomousFrontier(): boolean {
    const snap = this.civSnapshot();
    if (!["Town", "City"].includes(developmentStage(snap.people, snap.buildingTotal)) || this.hasPlayerConstruction()) return false;
    const target = [...this.tiles.values()]
      .filter((tile) => tile.kind !== "home" && !this.playerIslands.has(tile.islandId) && !this.societies.has(tile.islandId))
      .filter((tile) => !tile.building && !tile.owner && tile.buildable)
      .sort((a, b) => hexDistance(a.q, a.r) - hexDistance(b.q, b.r))[0];
    if (!target || !this.placeBuilding(target, "hut", { owner: "player", silent: true })) return false;
    this.playerIslands.add(target.islandId);
    this.setHint(`The council founded a frontier on the ${target.kind} isle.`);
    return true;
  }

  private tryEmergencyFood(): void {
    this.assignJobs();
    // Reassign existing fields first. New works still require materials and a
    // workforce; hunger cannot create an unlimited landscape of free farms.
    if (this.hasPlayerConstruction()) return;
    const snap = this.civSnapshot();
    const workers = this.citizens().filter((person) => person.age >= 16 && person.age < 65).length;
    if (snap.counts.farm + snap.counts.orchard + snap.counts.fishery >= workers) return;
    for (const id of ["fishery", "farm", "orchard"] as const) {
      if (!this.canUseBuilding(id, snap) || !this.canSite(id)) continue;
      const site = this.findSite(id);
      if (site && this.placeBuilding(site, id, { owner: "player", silent: true })) {
        this.setHint(`The council funds a ${BUILDINGS[id].name.toLowerCase()} to address the food shortage.`);
        return;
      }
    }
  }

  private tryAutoExpand(): void {
    if ((this.directive === "frontier" || this.goal === "explore") && this.tryAutonomousFrontier()) return;
    if (this.hasPlayerConstruction()) return;
    const snap = this.civSnapshot();
    const localDirective = this.directive === "balanced" ? this.directiveForCulture(this.simulation.snapshot.culture.traits) : this.directive;
    const id = chooseNextBuilding(snap, (building) => this.canUseBuilding(building, snap) && this.canSite(building), localDirective, this.simulation.snapshot.ecology.minerals);
    if (!id) return;
    const site = this.findSite(id);
    if (!site) return;
    if (this.placeBuilding(site, id, { owner: "player", silent: true })) {
      this.setHint(`${this.simulation.snapshot.culture.lineage} custom favors a ${BUILDINGS[id].name.toLowerCase()}.`);
    }
  }

  private directiveForCulture(traits: CultureTraits): Directive {
    if (traits.stewardship > 0.62) return "food";
    if (traits.curiosity > 0.62) return "wealth";
    if (traits.cooperation > 0.64 || traits.resilience > 0.65) return "culture";
    if (traits.mobility > 0.68) return "frontier";
    return "growth";
  }

  private tryAutonomousDiplomacy(): void {
    if (this.directive !== "wealth" && this.goal !== "network") return;
    const targetRoutes = this.goal === "network" ? this.goalTarget() : Math.max(1, Math.ceil(this.societies.size / 3));
    if (this.tradeRoutes.size >= targetRoutes) return;
    this.sendEnvoy(true);
  }

  /** Agreements only become true when the message arrives. This separates the
   * information layer from a shipment and lets trust decay during isolation. */
  private advanceRegionalDiplomacy(): void {
    const year = yearFromDays(this.simDays);
    const playerLanguage = this.simulation.snapshot.culture.language;
    const infrastructure = this.playerInfrastructure();
    for (const society of this.societies.values()) {
      const affinity = playerLanguage.family === society.culture.language.family ? 0.95 : Math.max(0.12, 1 - Math.abs(playerLanguage.boundary - society.culture.language.boundary) * 0.7);
      const population = this.regionPeople(society.islandId).length;
      const result = advanceDiplomaticChannel(society.diplomacy, year, {
        infrastructure: Math.min(1, infrastructure.ports * 0.35 + infrastructure.roads * 0.04 + (this.findPort("tribe", society.islandId) ? 0.28 : 0)),
        languageAffinity: affinity,
        scarcity: Math.max(0, 1 - society.food / Math.max(3, population * 2.5)),
      });
      society.diplomacy = result.channel;
      for (const arrival of result.arrivals) {
        society.relation = THREE.MathUtils.clamp(society.relation + arrival.relationDelta, -60, 70);
        if (arrival.kind === "gift") {
          this.setHint(`${society.name} receives a diplomatic gift. Trust grows slowly but reliably.`);
        } else if (arrival.kind === "festival-invitation") {
          this.mood = Math.min(100, this.mood + 4);
          society.mood = Math.min(100, society.mood + 4);
          this.setHint(`${society.name} joins a shared festival. Both settlements' spirits lift.`);
        } else if (arrival.kind === "marriage-alliance") {
          this.moveResident("player", society.islandId);
          this.moveResident(society.islandId, "player");
          this.setHint(`A marriage alliance binds ${society.name} and the home settlement. Trust will decay more slowly.`);
        } else if (arrival.kind === "defense-pact") {
          this.setHint(`${society.name} accepts a defense pact. Conflict escalation between the two is now restrained.`);
        } else if (arrival.treaty === "trade-pact") {
          society.gold += 5;
          this.mood = Math.min(100, this.mood + 2);
          this.createTradeRoute(society);
          this.setHint(`${society.name} accepts a trade pact. Trust ${Math.round(society.diplomacy.trust * 100)}%; a route can now carry goods.`);
        } else if (arrival.treaty === "parley") {
          this.setHint(`${society.name} receives the envoy but only agrees to a cautious parley. Reliable contact must continue.`);
        } else if (arrival.treaty === "hostile") {
          this.setHint(`${society.name} receives the rival claim and closes its border. Trust falls before conflict begins.`);
        }
      }
    }
    this.advanceAutonomousRelations(year);
  }

  /** Neighboring societies build their own histories; player diplomacy is not
   * a hidden hub that determines every interregional relationship. */
  private advanceAutonomousRelations(year: number): void {
    const societies = [...this.societies.values()];
    for (let a = 0; a < societies.length; a += 1) {
      const left = societies[a];
      if (!left) continue;
      for (let b = a + 1; b < societies.length; b += 1) {
        const right = societies[b];
        if (!right) continue;
        const key = this.regionalRelationKey(left.islandId, right.islandId);
        const [leftQ, leftR] = left.islandId.split(",").map(Number);
        const [rightQ, rightR] = right.islandId.split(",").map(Number);
        const geometricDistance = hexDistance(leftQ - rightQ, leftR - rightR);
        // The same terrain burden that weakens exchange also lengthens the
        // social journey needed to establish a relationship.
        const distance = geometricDistance * ((this.regionalTerrainCost(left.islandId) + this.regionalTerrainCost(right.islandId)) / 2);
        const affinity = left.culture.language.family === right.culture.language.family
          ? 0.9
          : Math.max(0.1, 1 - Math.abs(left.culture.language.boundary - right.culture.language.boundary) * 0.62);
        const leftPeople = this.regionPeople(left.islandId).length;
        const rightPeople = this.regionPeople(right.islandId).length;
        const context = {
          distance,
          languageAffinity: affinity,
          infrastructure: Math.min(1, (this.findPort("tribe", left.islandId) ? 0.42 : 0.05) + (this.findPort("tribe", right.islandId) ? 0.42 : 0.05)),
          scarcityA: Math.max(0, 1 - left.food / Math.max(3, leftPeople * 2.5)),
          scarcityB: Math.max(0, 1 - right.food / Math.max(3, rightPeople * 2.5)),
          borderFriction: (distance < 28 ? 0.3 : distance < 54 ? 0.12 : 0) + (left.kind === right.kind ? 0.11 : 0),
        };
        const previous = this.regionalRelations.get(key) ?? createRegionalRelation(year, context);
        const next = advanceRegionalRelation(previous, year, context);
        this.regionalRelations.set(key, next);
        if (next.stance !== previous.stance && next.stance !== "none") {
          const action = next.stance === "trade" ? "open a direct trade corridor" : next.stance === "parley" ? "begin a cautious direct parley" : "close their border in hostility";
          this.setHint(`${left.name} and ${right.name} ${action}.`);
        }
        this.tryAutonomousDiplomaticAction(left, right, year);
      }
    }
  }

  private tryAutonomousDiplomaticAction(left: Society, right: Society, year: number): void {
    const roll = hash2(left.islandId.length + right.islandId.length, year);
    if (roll <= 0.85) return;
    const leftPop = this.regionPeople(left.islandId).length;
    const rightPop = this.regionPeople(right.islandId).length;
    const traits = left.culture.traits;
    const [leftQ, leftR] = left.islandId.split(",").map(Number);
    const distance = hexDistance(leftQ - Number(right.islandId.split(",")[0]), leftR - Number(right.islandId.split(",")[1]));
    const infrastructure = Math.min(1, (this.findPort("tribe", left.islandId) ? 0.42 : 0.05) + (this.findPort("tribe", right.islandId) ? 0.42 : 0.05));
    const affinity = left.culture.language.family === right.culture.language.family ? 0.9 : Math.max(0.1, 1 - Math.abs(left.culture.language.boundary - right.culture.language.boundary) * 0.62);
    const dispatchContext = { distance, infrastructure, languageAffinity: affinity };
    if (traits.cooperation > 0.6) {
      const shrine = [...this.tiles.values()].some((tile) => tile.islandId === left.islandId && tile.owner === "tribe" && tile.building === "shrine" && tile.ready);
      const kind: DiplomaticMessageKind = shrine && roll > 0.92 ? "festival-invitation" : "gift";
      if (left.gold >= 5 && !left.diplomacy.messages.some((m) => m.kind === kind)) {
        left.gold -= kind === "festival-invitation" ? 3 : 5;
        left.diplomacy = dispatchMessage(left.diplomacy, kind, year, dispatchContext);
        return;
      }
    }
    if (traits.mobility > 0.6 && leftPop > 8 && rightPop > 8 && channelSupportsContact(left.diplomacy) && !left.diplomacy.kinshipTie) {
      if (left.gold >= 12 && !left.diplomacy.messages.some((m) => m.kind === "marriage-alliance")) {
        left.gold -= 12;
        left.diplomacy = dispatchMessage(left.diplomacy, "marriage-alliance", year, dispatchContext);
        return;
      }
    }
    if (traits.resilience > 0.6 && channelSupportsContact(left.diplomacy)) {
      const watch = left.era !== "Camp" && (left.culture.traits.resilience > 0.62 || left.culture.practices.some(p => p.name.includes("fortified")));
      if (watch && left.gold >= 8 && !left.diplomacy.messages.some((m) => m.kind === "defense-pact")) {
        left.gold -= 8;
        left.diplomacy = dispatchMessage(left.diplomacy, "defense-pact", year, dispatchContext);
      }
    }
  }

  private regionalRelationKey(left: string, right: string): string {
    return left < right ? `${left}|${right}` : `${right}|${left}`;
  }

  /** Every modeled regional exchange must have an established social channel.
   * Player pacts and autonomous regional relationships use the same modes. */
  private networkConnection(from: NetworkRegion, to: NetworkRegion): NetworkConnection {
    const fromSociety = from.id === "player" ? null : this.societies.get(from.id);
    const toSociety = to.id === "player" ? null : this.societies.get(to.id);
    if (!fromSociety && !toSociety) return "none";
    if (!fromSociety || !toSociety) {
      const channel = fromSociety?.diplomacy ?? toSociety?.diplomacy;
      if (!channel) return "none";
      return channelSupportsTrade(channel) ? "trade" : channelSupportsContact(channel) ? "parley" : "none";
    }
    const relation = this.regionalRelations.get(this.regionalRelationKey(fromSociety.islandId, toSociety.islandId));
    return relation ? regionalRelationMode(relation) : "none";
  }

  private resolveRegionalConflicts(): void {
    const player = this.civSnapshot();
    const defense = player.counts.forge * 0.18 + this.playerInfrastructure().roads * 0.025;
    const diplomacyScore = player.counts.market * 0.24 + this.simulation.snapshot.institutions.legitimacy * 0.22;
    const year = yearFromDays(this.simDays);
    for (const society of this.societies.values()) {
      const cooldownKey = this.regionalRelationKey("player", society.islandId);
      const cooldownUntil = this.diplomacyMgr.conflictCooldown.get(cooldownKey) ?? 0;
      if (year < cooldownUntil) continue;
      const hasPact = society.diplomacy.messages.some((m) => m.kind === "defense-pact") || (society.diplomacy.kinshipTie && society.diplomacy.trust > 0.5);
      const contested = this.contestedResourcePressure(society);
      if (contested > 5 && channelSupportsContact(society.diplomacy) && society.diplomacy.trust > 0.4) {
        const roll = hash2(society.islandId.length, year);
        const negotiationChance = hasPact ? 0.25 : 0.4;
        if (roll > negotiationChance) {
          this.splitContestedTerritory(society);
          this.diplomacyMgr.conflictCooldown.set(cooldownKey, year + 5);
          this.setHint(`${society.name} negotiated a territorial settlement; contested lands are divided.`);
          continue;
        }
      }
      const population = this.regionPeople(society.islandId).length;
      const escalationFactor = hasPact ? 0.7 : 1;
      const result = resolveConflict({
        relation: society.relation,
        scarcity: Math.max(0, 1 - society.food / Math.max(3, population * 2.5)),
        grievance: Math.max(0, -society.relation / 45) * escalationFactor + contested * 0.04,
        defense,
        diplomacy: diplomacyScore,
      });
      if (result.outcome === "none") continue;
      society.relation = THREE.MathUtils.clamp(society.relation + result.relationDelta, -60, 70);
      society.food *= result.foodMultiplier;
      this.mood = THREE.MathUtils.clamp(this.mood + result.stabilityDelta * 100, 0, 100);
      this.setHint(`${society.name}: ${result.outcome} follows regional grievance and bargaining.`);
    }
    this.evaluateWarEscalation(year);
    this.advanceWars(year);
  }

  private contestedResourcePressure(society: Society): number {
    let pressure = 0;
    for (const tile of this.tiles.values()) {
      if (tile.territory !== "contested") continue;
      if (tile.contestedWith !== society.islandId && tile.claimant !== society.islandId) continue;
      pressure += 1;
      if (tile.building) pressure += 3;
      if (tile.building === "fishery" || tile.building === "mine") pressure += 2;
    }
    return pressure;
  }

  private splitContestedTerritory(society: Society): void {
    const [societyQ, societyR] = society.islandId.split(",").map(Number);
    let playerClaimed = 0;
    let societyClaimed = 0;
    for (const tile of this.tiles.values()) {
      if (tile.territory === "none" || tile.territory === "contested") continue;
      if (tile.claimant === "player") playerClaimed += 1;
      else if (tile.claimant === society.islandId) societyClaimed += 1;
    }
    for (const tile of this.tiles.values()) {
      if (tile.territory !== "contested") continue;
      if (tile.contestedWith !== society.islandId && tile.claimant !== society.islandId) continue;
      const distToPlayer = hexDistance(tile.q, tile.r);
      const distToSociety = hexDistance(tile.q - societyQ, tile.r - societyR);
      const goesToPlayer = distToPlayer < distToSociety || (distToPlayer === distToSociety && playerClaimed <= societyClaimed);
      tile.territory = "economic";
      tile.contestedWith = null;
      if (goesToPlayer) {
        tile.claimant = "player";
        if (!tile.owner) tile.owner = "player";
        playerClaimed += 1;
      } else {
        tile.claimant = society.islandId;
        if (!tile.owner) tile.owner = "tribe";
        societyClaimed += 1;
      }
      this.paintTerritory(tile);
      this.persistTile(tile);
    }
  }

  private evaluateWarEscalation(year: number): void {
    for (const society of this.societies.values()) {
      const pairKey = this.regionalRelationKey("player", society.islandId);
      if (this.diplomacyMgr.activeWars.has(pairKey)) continue;
      const cooldownEnd = this.diplomacyMgr.warCooldown.get(pairKey) ?? 0;
      if (year < cooldownEnd + 30) continue;
      if (society.relation >= -30) continue;
      if (society.diplomacy.treaty === "trade-pact" || society.diplomacy.treaty === "parley") continue;
      if (society.culture.traits.cooperation >= 0.7) continue;
      this.diplomacyMgr.activeWars.set(pairKey, createWar(society.islandId, "player", year));
      society.diplomacy.treaty = "hostile";
      this.setHint(`${society.name} enters a period of escalation; grievances are mounting toward conflict.`);
    }
    const societies = [...this.societies.values()];
    for (let a = 0; a < societies.length; a += 1) {
      for (let b = a + 1; b < societies.length; b += 1) {
        const left = societies[a];
        const right = societies[b];
        if (!left || !right) continue;
        const pairKey = this.regionalRelationKey(left.islandId, right.islandId);
        if (this.diplomacyMgr.activeWars.has(pairKey)) continue;
        const cooldownEnd = this.diplomacyMgr.warCooldown.get(pairKey) ?? 0;
        if (year < cooldownEnd + 30) continue;
        const relation = this.regionalRelations.get(pairKey);
        if (!relation || relation.stance !== "hostile") continue;
        if (left.culture.traits.cooperation >= 0.7 && right.culture.traits.cooperation >= 0.7) continue;
        if (left.relation > -20 && right.relation > -20) continue;
        this.diplomacyMgr.activeWars.set(pairKey, createWar(left.islandId, right.islandId, year));
        this.setHint(`${left.name} and ${right.name} enter a period of escalation; war may follow.`);
      }
    }
  }

  private advanceWars(year: number): void {
    for (const [key, war] of this.diplomacyMgr.activeWars) {
      const aggSociety = war.aggressorId === "player" ? null : this.societies.get(war.aggressorId);
      const defSociety = war.defenderId === "player" ? null : this.societies.get(war.defenderId);
      if (!aggSociety && war.aggressorId !== "player") { this.diplomacyMgr.activeWars.delete(key); continue; }
      if (!defSociety && war.defenderId !== "player") { this.diplomacyMgr.activeWars.delete(key); continue; }
      const aggInputs = this.lastSimulationInputs;
      const defInputs = this.lastSimulationInputs;
      const aggSnap = aggSociety ? this.lastRegionalSnapshots.get(aggSociety.islandId) : this.simulation.snapshot;
      const defSnap = defSociety ? this.lastRegionalSnapshots.get(defSociety.islandId) : this.simulation.snapshot;
      if (!aggInputs || !defInputs || !aggSnap || !defSnap) continue;
      const aggStr = computeStrength(aggInputs, aggSnap);
      const defStr = computeStrength(defInputs, defSnap);
      const scarcity = aggSociety ? Math.max(0, 1 - aggSociety.food / Math.max(3, this.regionPeople(aggSociety.islandId).length * 2.5)) : Math.max(0, 1 - this.food / Math.max(3, this.citizens().length * 2.5));
      const grievance = aggSociety ? Math.max(0, -aggSociety.relation / 45) : 0.5;
      const warRisk = grievance * 0.48 + scarcity * 0.34;
      const negotiationRoll = hash2(key.length + year, year * 7);
      const next = advanceWar(war, year, aggStr, defStr, negotiationRoll, warRisk);
      if (next.phase === "active" && war.phase !== "active") {
        if (aggSociety) aggSociety.diplomacy.treaty = "hostile";
        if (defSociety) defSociety.diplomacy.treaty = "hostile";
        this.setHint(`${aggSociety?.name ?? "Your settlement"} and ${defSociety?.name ?? "your settlement"} are now at war.`);
      }
      if (next.resolved) {
        this.resolveWarOutcome(next, aggSociety ?? null, defSociety ?? null);
        this.diplomacyMgr.warCooldown.set(key, year);
        this.diplomacyMgr.activeWars.delete(key);
      } else {
        this.diplomacyMgr.activeWars.set(key, next);
      }
    }
  }

  private resolveWarOutcome(war: WarState, aggSociety: Society | null, defSociety: Society | null): void {
    const addPractice = (society: Society | null, practiceName: string) => {
      const gp: import("./simulation/types.ts").GenerativePractice = {
        id: `p-war-${war.aggressorId}-${war.defenderId}-${war.startYear}-${society?.islandId ?? "player"}-${practiceName}`,
        effects: { soil: 0, forest: 0, food: 0, water: 0, knowledge: 0.01, stability: 0.015 },
        name: practiceName,
        parentId: null,
        discoveredDay: this.simDays,
      };
      if (!society) {
        this.simulation.addPractice(gp);
      } else if (!society.culture.practices.some(p => p.name === practiceName)) {
        society.culture.practices.push(gp);
      }
    };
    const aggStores = { gold: aggSociety ? aggSociety.gold : this.gold, food: aggSociety ? aggSociety.food : this.food };
    const defStores = { gold: defSociety ? defSociety.gold : this.gold, food: defSociety ? defSociety.food : this.food };
    const stakes = computeWarStakes(war.outcome, aggStores, defStores);

    if (war.outcome === "victory") {
      const goldTransfer = Math.max(0, stakes.goldTransfer);
      const foodTransfer = Math.max(0, stakes.foodTransfer);
      if (defSociety) {
        this.splitContestedTerritory(defSociety);
        defSociety.gold = Math.max(0, defSociety.gold - goldTransfer);
        defSociety.food = Math.max(0, defSociety.food - foodTransfer);
        addPractice(defSociety, "war-resilience");
      } else {
        this.gold = Math.max(0, this.gold - goldTransfer);
        this.food = Math.max(0, this.food - foodTransfer);
      }
      if (aggSociety) {
        aggSociety.gold += goldTransfer;
        aggSociety.food += foodTransfer;
      } else {
        this.gold += goldTransfer;
        this.food += foodTransfer;
      }
      this.setHint(`${aggSociety?.name ?? "Your settlement"} prevails; ${stakes.summary}`);
    } else if (war.outcome === "defeat") {
      const reparations = Math.max(0, -stakes.goldTransfer);
      if (aggSociety) {
        this.splitContestedTerritory(aggSociety);
        aggSociety.gold = Math.max(0, aggSociety.gold - reparations);
        addPractice(aggSociety, "war-resilience");
      } else {
        this.gold = Math.max(0, this.gold - reparations);
      }
      if (defSociety) defSociety.gold += reparations;
      else this.gold += reparations;
      this.setHint(`${defSociety?.name ?? "Your settlement"} prevails; ${stakes.summary}`);
    } else if (war.outcome === "negotiated-peace") {
      if (aggSociety) {
        this.splitContestedTerritory(aggSociety);
        aggSociety.diplomacy.trust = 0.35;
        aggSociety.diplomacy.treaty = "parley";
      }
      if (defSociety) {
        defSociety.diplomacy.trust = 0.35;
        defSociety.diplomacy.treaty = "parley";
      }
      addPractice(aggSociety, "peace-charter");
      addPractice(defSociety, "peace-charter");
      this.setHint(`${aggSociety?.name ?? "Your settlement"} and ${defSociety?.name ?? "your settlement"} negotiate a peace charter. ${stakes.summary}`);
    } else {
      if (aggSociety) aggSociety.mood = Math.max(0, aggSociety.mood - 5);
      if (defSociety) defSociety.mood = Math.max(0, defSociety.mood - 5);
      else this.mood = Math.max(0, this.mood - 5);
      addPractice(aggSociety, "war-weariness");
      addPractice(defSociety, "war-weariness");
      this.setHint(`Exhaustion ends the conflict between ${aggSociety?.name ?? "your settlement"} and ${defSociety?.name ?? "your settlement"}.`);
    }
  }


  private isMobilized(regionId: string): boolean {
    return this.diplomacyMgr.isAtWar(regionId);
  }

  private societyTurn = 0;

  private trySocietyExpand(): void {
    const list = [...this.societies.values()];
    if (list.length === 0) return;
    for (let offset = 0; offset < list.length; offset += 1) {
      const society = list[(this.societyTurn + offset) % list.length];
      if (!society || this.hasConstruction(society.islandId, "tribe")) continue;
      let buildingTotal = 0;
      const counts = emptyCounts();
      let housing = 0;
      for (const tile of this.tiles.values()) {
        if (tile.islandId !== society.islandId || tile.owner !== "tribe" || !tile.building) continue;
        counts[tile.building] += 1;
        housing += BUILDINGS[tile.building].housing;
        buildingTotal += 1;
      }
      const people = this.regionPeople(society.islandId).length;
      const stage = developmentStage(people, buildingTotal);
      society.stage = stage;
      if (buildingTotal >= 14 + ["Camp", "Hamlet", "Village", "Town", "City"].indexOf(stage) * 7) continue;
      const snap: CivSnapshot = {
        food: society.food,
        gold: society.gold,
        wood: society.wood,
        mood: society.mood,
        people,
        housing,
        counts,
        buildingTotal,
      };
      const id = chooseNextBuilding(
        snap,
        (building) =>
          isUnlocked(building, people, buildingTotal) &&
          this.techLevel(society.knowledge) >= BUILDING_TECH[building] &&
          this.capabilityAllows(building, society.capabilities) &&
          this.canSite(building, society.islandId, society),
        this.directiveForCulture(society.culture.traits),
      );
      if (!id) continue;
      const site = this.findSite(id, society.islandId);
      if (!site) continue;
      if (this.placeBuilding(site, id, { owner: "tribe", silent: true, treasury: society })) {
        this.societyTurn += offset + 1;
        this.setHint(`${society.name} starts a ${BUILDINGS[id].name.toLowerCase()}.`);
        return;
      }
    }
  }

  private updateAnimals(dt: number, time: number): void {
    for (const animal of this.animals) {
      if (animal.wait > 0) {
        animal.wait -= dt;
        const here = this.tiles.get(hexKey(animal.q, animal.r));
        if (here) {
          animal.mesh.position.copy(this.tileTop(here).add(animal.offset));
          animal.mesh.position.y += Math.sin(time * 3 + animal.phase) * 0.01;
        }
        if (animal.wait <= 0) {
          const options = hexNeighbors(animal.q, animal.r)
            .map((hex) => this.tiles.get(hexKey(hex.q, hex.r)))
            .filter((tile): tile is Tile => Boolean(tile && (tile.biome === "grass" || tile.biome === "jungle" || tile.biome === "sand")));
          const next = options[Math.floor(Math.random() * options.length)];
          if (next) {
            animal.destQ = next.q;
            animal.destR = next.r;
            animal.progress = 0;
          } else animal.wait = 1.5;
        }
        continue;
      }
      animal.progress += dt * animal.speed;
      const t = Math.min(1, animal.progress);
      const from = this.tiles.get(hexKey(animal.q, animal.r));
      const to = this.tiles.get(hexKey(animal.destQ, animal.destR));
      if (!from || !to) {
        animal.wait = 1;
        continue;
      }
      const pos = this.tileTop(from).add(animal.offset).lerp(this.tileTop(to).add(animal.offset), t);
      pos.y += Math.abs(Math.sin(t * Math.PI)) * 0.03;
      animal.mesh.position.copy(pos);
      const dx = to.mesh.position.x - from.mesh.position.x;
      const dz = to.mesh.position.z - from.mesh.position.z;
      if (dx * dx + dz * dz > 0.0001) animal.mesh.rotation.y = Math.atan2(dx, dz);
      if (t >= 1) {
        animal.q = animal.destQ;
        animal.r = animal.destR;
        animal.wait = 0.8 + Math.random() * 2.2;
      }
    }
  }

  private tickWorld(simDt: number): void {
    const beforeYear = yearFromDays(this.simDays);
    this.simDays += simDt / SECONDS_PER_DAY;
    this.season = seasonFromDays(this.simDays);
    const year = yearFromDays(this.simDays);

    if (year !== beforeYear) {
      this.gold += 6;
      this.wood += 3;
      for (const society of this.societies.values()) {
        society.gold += 4;
        society.wood += 2;
      }
      this.setHint(`Year ${year} begins. Stores are counted and shared.`);
      this.advanceAges(year);
      this.transmitCulture();
      this.tickTechniqueDisruption();
      this.checkCatastrophe(year);
      this.syncNotables(year);
      this.updateCelestialYear(year);
      if (!this.batchUpdating) this.maybeTriggerDilemma(year);
    }
    this.celestialEvent = advanceCelestialEvent(this.celestialEvent, this.simDays);

    if (this.catastrophe && !this.catastrophe.resolved) {
      this.resolveCatastrophe();
    }

    this.tickConstruction(simDt);

    if (this.simDays >= this.eventUntil && this.event !== "none") {
      this.event = "none";
      this.migrationResolved = false;
    }

    if (!this.spacecraftMode && this.weatherDays >= this.weatherUntil) {
      const roll = hash2(Math.floor(this.weatherDays * 13), Math.floor(this.weatherDays));
      // Atmospheric presentation advances with the observer, not simulation
      // speed. Overcast is deliberately separate from rain, so a lively sky
      // does not imply permanent precipitation.
      const seasonWetness = this.visualSeason === "Spring" ? 0.08 : this.visualSeason === "Autumn" ? 0.05 : this.visualSeason === "Winter" ? 0.035 : 0;
      const climateRegime = this.simulation.snapshot.climate.regime;
      const dryBias = climateRegime === "dry-cold" ? 0.22 : climateRegime === "dry" ? 0.18 : climateRegime === "wet" ? -0.12 : 0;
      const clearCutoff = 0.48 - seasonWetness + dryBias;
      const overcastCutoff = 0.84 - seasonWetness * 0.45 + dryBias * 0.5;
      const rainCutoff = 0.97 - seasonWetness * 0.2 + dryBias * 0.3;
      const next: Weather = roll < clearCutoff ? "clear" : roll < overcastCutoff ? "overcast" : roll < rainCutoff ? "rain" : "storm";
      const duration = next === "clear" ? 0.62 + roll * 0.72 : next === "overcast" ? 0.42 + roll * 0.46 : next === "rain" ? 0.16 + roll * 0.15 : 0.09 + roll * 0.11;
      this.weatherUntil = this.weatherDays + duration * this.weatherPace;
      if (next !== this.weather) {
        this.weather = next;
        this.setHint(WEATHER_COPY[next]);
      } else {
        this.weather = next;
      }
      const droughtThreshold = (climateRegime === "dry" || climateRegime === "dry-cold") ? 0.84 : 0.92;
      const floodLower = climateRegime === "wet" ? 0.60 : 0.66;
      const floodUpper = climateRegime === "wet" ? 0.72 : 0.72;
      if (roll > droughtThreshold && this.event === "none") {
        this.event = "drought";
        this.eventUntil = this.simDays + 0.9;
        this.setHint("Drought. The soil cracks and farms slow.");
      } else if (roll < 0.08 && this.event === "none") {
        this.event = "festival";
        this.eventUntil = this.simDays + 0.55;
        if (!this.batchUpdating) this.triggerCelebration();
        this.setHint("A festival night. Mood lifts across the isles.");
      } else if (roll > 0.84 && roll < 0.9 && this.discovered.has("volcano") && this.event === "none" && this.simDays - this.lastEruptionDay > 20 * 12) {
        this.event = "ash";
        this.eventUntil = this.simDays + 0.7;
        this.setHint("The volcano breathes ash. Mines run hot.");
      } else if (roll > 0.78 && roll < 0.84 && this.societies.size > 1 && this.event === "none") {
        this.event = "trade";
        this.eventUntil = this.simDays + 0.8;
        this.setHint("Trade winds rise. Markets and ports prosper.");
      } else if (roll > 0.72 && roll < 0.78 && this.event === "none") {
        this.event = "migration";
        this.eventUntil = this.simDays + 0.45;
        this.migrationResolved = false;
        this.setHint("Migrants arrive, looking for safe homes and full stores.");
      } else if (roll > floodLower && roll < floodUpper && this.event === "none") {
        this.event = "flood";
        this.eventUntil = this.simDays + 0.55;
        this.setHint("Coastal floods sweep in. Fisheries surge while fields struggle.");
      } else if (roll > 0.60 && roll < floodLower && this.event === "none") {
        this.event = "wildfire";
        this.eventUntil = this.simDays + 0.42;
        this.setHint("Wildfire runs through the wildlands. Lumber slows and spirits fall.");
      }
    }

    const weatherFarm = this.spacecraftMode ? 1.12 : this.weather === "rain" ? 1.28 : this.weather === "storm" ? 0.82 : this.weather === "overcast" ? 0.96 : 1;
    const drought = this.event === "drought" ? 0.35 : 1;
    const ashFarm = this.event === "ash" ? 0.7 : 1;
    const playerYield = { food: 0, gold: 0, wood: 0 };
    const workedByRegion = new Map<string, Record<BuildingId, number>>();
    const societyYield = new Map<string, { food: number; gold: number; wood: number }>();
    const tribeStats = new Map<string, { happiness: number; housing: number; buildings: number; counts: Record<BuildingId, number> }>();
    let housing = 0;
    let happiness = 40;
    let markets = 0;
    for (const tile of this.tiles.values()) {
      if (!tile.building) continue;
      const def = BUILDINGS[tile.building];
      if (tile.owner === "player") {
        housing += def.housing;
        happiness += def.happiness;
        if (tile.building === "market") markets += 1;
      } else if (tile.owner === "tribe") {
        let stats = tribeStats.get(tile.islandId);
        if (!stats) {
          stats = { happiness: 42, housing: 0, buildings: 0, counts: emptyCounts() };
          tribeStats.set(tile.islandId, stats);
        }
        stats.happiness += def.happiness;
        stats.housing += def.housing;
        stats.buildings += 1;
        stats.counts[tile.building] += 1;
      }
      const staff = this.staffFactor(tile);
      const region = tile.owner === "tribe" ? tile.islandId : "player";
      const worked = workedByRegion.get(region) ?? emptyCounts();
      if (tile.ready && (tile.building === "hut" || staff > 0)) worked[tile.building]++;
      workedByRegion.set(region, worked);
      if (staff <= 0) continue;
      const work = (staff * simDt) / YEAR_SECONDS;
      let foodGain = 0;
      let goldGain = 0;
      let woodGain = 0;
      if (def.foodPerYear) {
        let yieldMul = 1;
        if (tile.building === "farm") {
          yieldMul = farmSeasonYield(this.season) * weatherFarm * drought * ashFarm;
          if (this.event === "flood") yieldMul *= 0.55;
          if (tile.coast) yieldMul += 0.35;
        }
        if (tile.building === "fishery") {
          yieldMul = this.weather === "storm" ? 0.55 : this.season === "Winter" ? 1.15 : 1;
          if (this.event === "flood") yieldMul *= 1.35;
        }
        if (tile.building === "orchard") {
          yieldMul = farmSeasonYield(this.season) * 0.9 * drought;
        }
        foodGain = def.foodPerYear * yieldMul * work;
        if (tile.terrain === "hill" && (tile.building === "farm" || tile.building === "orchard")) foodGain *= 0.84;
      }
      if (def.goldPerYear) {
        let goldMul = tile.biome === "volcanic" && tile.building === "mine" ? 1.45 : 1;
        if (this.event === "ash" && (tile.building === "mine" || tile.building === "forge")) goldMul *= 1.55;
        if (this.event === "trade" && tile.building === "market") goldMul *= 1.7;
        goldGain = def.goldPerYear * goldMul * work;
        if (tile.building === "mine") {
          goldGain *= tile.terrain === "mountain" ? 1.45 : tile.terrain === "hill" ? 1.18 : 1;
          const mineralStock = this.simulation.snapshot.ecology.minerals;
          goldGain *= Math.max(0.18, Math.sqrt(mineralStock));
        }
        if (tile.building === "forge") goldGain *= tile.terrain === "mountain" ? 1.2 : 1;
      }
      if (def.woodPerYear) {
        let woodMul = 1;
        for (const neighbor of hexNeighbors(tile.q, tile.r)) {
          const next = this.tiles.get(hexKey(neighbor.q, neighbor.r));
          if (next?.wooded) woodMul += 0.2;
        }
        woodGain = def.woodPerYear * Math.min(1.8, woodMul) * work;
        if (this.event === "wildfire") woodGain *= 0.35;
      }
      if (tile.building) {
        const disruptionPenalty = this.techniqueDisruptionPenalty(tile.building);
        foodGain *= disruptionPenalty;
        goldGain *= disruptionPenalty;
        woodGain *= disruptionPenalty;
      }
      if (tile.owner === "tribe") {
        if (tile.building === specialtyFor(tile.kind)) {
          foodGain *= 1.25;
          goldGain *= 1.25;
          woodGain *= 1.25;
        }
        const bucket = societyYield.get(tile.islandId) ?? { food: 0, gold: 0, wood: 0 };
        bucket.food += foodGain;
        bucket.gold += goldGain;
        bucket.wood += woodGain;
        societyYield.set(tile.islandId, bucket);
      } else {
        playerYield.food += foodGain;
        playerYield.gold += goldGain;
        playerYield.wood += woodGain;
      }
    }

    const folk = this.citizens();
    const householdSignals = this.households.advance(
      this.people.map((person) => ({
        id: person.id,
        regionId: person.tribe ? person.islandId : "player",
        homeKey: `${person.homeQ},${person.homeR}`,
        age: person.age,
        role: person.role,
        seed: person.seed,
        strategy: person.strategy,
      })),
      [
        { id: "player", food: this.food, housing, mood: this.mood, environmentalStress: THREE.MathUtils.clamp(1 - (this.simulation.snapshot.ecology.water + this.simulation.snapshot.climate.rainfall) * 0.5, 0, 1) },
        ...[...this.societies.values()].map((society) => ({ id: society.islandId, food: society.food, housing: this.housingOf("tribe", society.islandId), mood: society.mood, environmentalStress: THREE.MathUtils.clamp(1 - society.food / Math.max(4, this.regionPeople(society.islandId).length * 2.4), 0, 1) })),
      ],
      simDt / YEAR_SECONDS,
    );
    for (const person of this.people) {
      const learned = this.households.strategyFor(person.id);
      if (learned) person.strategy = learned;
    }
    this.householdMetrics = householdSignals.get("player") ?? null;
    const household = this.householdMetrics;
    if (household) happiness += (household.cohesion - household.inequality) * 8;
    const alliedTowns = [...this.societies.values()].filter((society) => society.relation >= 16).length;
    if (folk.length > 0 && this.food < 1) happiness -= 18;
    if (folk.length > housing) happiness -= 10;
    if (!this.spacecraftMode && this.weather === "storm") happiness -= 6;
    if (!this.spacecraftMode && this.weather === "rain") happiness += 2;
    if (this.event === "festival") happiness += 16;
    if (this.event === "drought") happiness -= 8;
    if (this.event === "wildfire") happiness -= 7;
    if (this.spacecraftMode) {
      const readyModules = [...this.tiles.values()].filter((tile) => tile.owner === "player" && tile.ready).length;
      const repairCapacity = [...this.tiles.values()].filter((tile) => tile.owner === "player" && tile.ready && (tile.building === "forge" || tile.building === "mine")).length;
      const pressure = Math.max(0, folk.length - readyModules * 1.25) * 0.07;
      this.hullIntegrity = THREE.MathUtils.clamp(this.hullIntegrity + (repairCapacity * 0.018 - pressure) * simDt / SECONDS_PER_DAY, 12, 100);
      happiness += (this.hullIntegrity - 70) * 0.16;
    }
    const deltaYears = simDt / YEAR_SECONDS;
    const annualProduction = {
      food: playerYield.food / Math.max(deltaYears, 0.000001) * (household?.laborReadiness ?? 0.75) * this.originProfile.production.food,
      wood: playerYield.wood / Math.max(deltaYears, 0.000001) * (household?.laborReadiness ?? 0.75) * this.originProfile.production.wood + (this.spacecraftMode ? 2.2 : 0.5),
      gold:
        playerYield.gold / Math.max(deltaYears, 0.000001) * (household?.laborReadiness ?? 0.75) +
        (this.spacecraftMode ? 3.2 : 0.7) +
        markets * (0.8 + this.societies.size * 0.15) +
        (this.event === "trade" ? markets * 2.2 : 0) +
        (alliedTowns * markets * 0.45 + this.tradeRoutes.size * markets * 1.25) * this.originProfile.production.gold,
    };
    const playerDemographics = computeDemographics(folk);
    // allocateLabor() already excludes children (<16) and elders (>=65) from staffing workplaces,
    // so staffFactor() captures dependency directly without double-penalizing output.
    if (this.isMobilized("player")) {
      annualProduction.food *= 0.7;
      annualProduction.wood *= 0.7;
      annualProduction.gold *= 0.7;
    }
    const snap = this.civSnapshot();
    const disruption = this.event === "drought" || this.event === "flood" || this.event === "wildfire" || this.event === "ash"
      ? this.event
      : this.weather === "storm" ? "storm" : "none";
    this.simulation.setStores({ food: this.food, wood: this.wood, gold: this.gold });
    const localInputs: SimulationInputs = {
      deltaDays: simDt / SECONDS_PER_DAY,
      population: folk.length,
      housing,
      annualProduction,
      buildings: snap.counts,
      workedBuildings: workedByRegion.get("player") ?? emptyCounts(),
      moodPressure: (happiness - 50) / 50 - (household?.migrationPressure ?? 0) * 0.12 + this.originProfile.moodPressure - (this.isMobilized("player") ? 0.15 : 0),
      infrastructure: this.playerInfrastructure(),
      disruption: this.spacecraftMode && this.hullIntegrity < 38 ? "storm" : disruption,
      fidelity: "local",
      culturalInfluence: this.culturalInfluence,
      diseaseImport: this.playerDiseaseImport,
      origin: this.origin,
      demographics: playerDemographics,
      aggregateTraits: this.computeAggregateCulturalTraits(folk),
    };
    this.lastSimulationInputs = localInputs;
    const simulated = this.simulation.advance(localInputs);
    if (simulated) this.applySimulationSnapshot(simulated);

    if (this.event === "migration" && !this.migrationResolved && this.food > 7 && folk.length < housing) {
      const home = this.settlementHome("player");
      if (home) {
        this.spawnOne(home, "villager");
        this.assignHomes();
        this.assignJobs();
        this.migrationResolved = true;
        this.setHint(`${this.people[this.people.length - 1]?.name ?? "A migrant"} joins the settlement.`);
      }
    }

    const regionalInputs: RegionSimulationInput[] = [];
    for (const society of this.societies.values()) {
      const yieldNow = societyYield.get(society.islandId) ?? { food: 0, gold: 0, wood: 0 };
      const tribe = this.regionPeople(society.islandId);
      const stats = tribeStats.get(society.islandId);
      let tribeHappiness = stats?.happiness ?? 42;
      const tribeHousing = stats?.housing ?? 0;
      const counts = stats?.counts ?? emptyCounts();
      if (society.food < 1 && tribe.length > 0) tribeHappiness -= 16;
      if (tribe.length > tribeHousing) tribeHappiness -= 10;
      const tribeDemographics = computeDemographics(tribe);
      const mobilized = this.isMobilized(society.islandId);
      const warFactor = mobilized ? 0.7 : 1;
      const annual = {
        food: yieldNow.food / Math.max(deltaYears, 0.000001) * warFactor,
        wood: (yieldNow.wood / Math.max(deltaYears, 0.000001) + 0.35) * warFactor,
        gold: (yieldNow.gold / Math.max(deltaYears, 0.000001) + 0.4 + (society.relation <= -14 ? 0.7 : 0)) * warFactor,
      };
      regionalInputs.push({
        id: society.islandId,
        stores: { food: society.food, gold: society.gold, wood: society.wood },
        knowledge: 0,
        inputs: {
          deltaDays: simDt / SECONDS_PER_DAY,
          population: tribe.length,
          housing: tribeHousing,
          annualProduction: annual,
          buildings: counts,
          workedBuildings: workedByRegion.get(society.islandId) ?? emptyCounts(),
          moodPressure: (tribeHappiness - 50) / 50 - (householdSignals.get(society.islandId)?.migrationPressure ?? 0) * 0.1 - (mobilized ? 0.15 : 0),
          infrastructure: this.tribeInfrastructure(society.islandId),
          disruption,
          fidelity: "remote",
          culturalInfluence: society.culturalInfluence,
          diseaseImport: this.societyDiseaseImport.get(society.islandId) ?? 0,
          demographics: tribeDemographics,
          aggregateTraits: this.computeAggregateCulturalTraits(tribe),
        },
      });
      society.stage = developmentStage(tribe.length, stats?.buildings ?? 0);
    }
    const regionalSnapshots = this.simulation.advanceRegions(regionalInputs);
    this.lastRegionalSnapshots = regionalSnapshots;
    for (const society of this.societies.values()) {
      const remote = regionalSnapshots.get(society.islandId);
      if (!remote || this.lastAppliedRegionalSnapshots.get(society.islandId) === remote) continue;
      this.lastAppliedRegionalSnapshots.set(society.islandId, remote);
      society.food = remote.stores.food;
      society.gold = remote.stores.gold;
      society.wood = remote.stores.wood;
      society.mood = Math.round((remote.health * 0.45 + remote.stability * 0.55) * 100);
      society.knowledge = remote.knowledge;
      society.populationCapacity = remote.populationCapacity;
      society.migrationPressure = remote.migrationPressure;
      society.era = remote.era;
      society.capabilities = remote.capabilities;
      society.culture = remote.culture;
      this.trackNewTechniques(remote.innovations.techniques, society.islandId);
    }

    this.regionalNetworkTimer += simDt;
    if (this.regionalNetworkTimer >= SECONDS_PER_DAY * 0.5) {
      const networkYears = this.regionalNetworkTimer / YEAR_SECONDS;
      this.regionalNetworkTimer = 0;
      this.assignJobs();
      this.exchangeBetweenRegions(networkYears);
    }

    this.growTimer += simDt;
    if (this.growTimer >= YEAR_SECONDS) {
      this.growTimer -= YEAR_SECONDS;
      this.tryBirths();
    }

    this.hungerTimer += simDt;
    if (this.hungerTimer > SECONDS_PER_DAY * 1.4) {
      const years = this.hungerTimer / YEAR_SECONDS;
      this.hungerTimer = 0;
      this.tryHunger(years);
    }

    this.lifecycleTimer += simDt;
    if (this.lifecycleTimer > SECONDS_PER_DAY * 2.4) {
      this.lifecycleTimer = 0;
      this.evaluateSocietyLifecycles();
    }

    this.autoTimer += simDt;
    if (this.auto && this.autoTimer > SECONDS_PER_DAY * 0.45) {
      this.autoTimer = 0;
      if (this.food < 3) this.tryEmergencyFood();
      else this.tryAutoExpand();
    }
    this.societyTimer += simDt;
    if (this.societyTimer > SECONDS_PER_DAY * 0.7) {
      this.societyTimer = 0;
      this.trySocietyExpand();
    }
    this.diplomacyTimer += simDt;
    if (this.diplomacyTimer > SECONDS_PER_DAY * 3) {
      this.diplomacyTimer = 0;
      this.advanceRegionalDiplomacy();
      this.tryAutonomousDiplomacy();
      this.resolveRegionalConflicts();
    }
    this.updateTradeRoutes(simDt, this.clock.elapsedTime);
    this.evaluateGoal();
    this.advanceCouncilOrder();

    this.hudTimer += simDt;
    if (!this.batchUpdating && this.hudTimer > 0.25) {
      this.hudTimer = 0;
      this.refreshHud();
    }
  }

  private tickConstruction(simDt: number): void {
    for (const tile of this.tiles.values()) {
      if (!tile.building || tile.buildLeft <= 0 || !tile.buildingMesh) continue;
      tile.buildLeft = Math.max(0, tile.buildLeft - simDt / SECONDS_PER_DAY);
      const done = tile.buildTotal <= 0 ? 1 : 1 - tile.buildLeft / tile.buildTotal;
      tile.buildingMesh.scale.setScalar(0.28 + done * 0.72);
      this.persistTile(tile);
      if (tile.buildLeft <= 0) this.finishBuilding(tile, false);
    }
  }

  private applySimulationSnapshot(snapshot: import("./simulation/types.ts").SimulationSnapshot): void {
    this.food = snapshot.stores.food;
    this.wood = snapshot.stores.wood;
    this.gold = snapshot.stores.gold;
    this.technology = snapshot.knowledge;
    this.mood = Math.round((snapshot.health * 0.45 + snapshot.stability * 0.55) * 100);
    if (snapshot.originCrisis && snapshot.originCrisis.outcome !== this.lastOriginCrisis) {
      this.lastOriginCrisis = snapshot.originCrisis.outcome;
      this.setHint(`Year ${snapshot.originCrisis.year}: ${this.originProfile.title} faces ${snapshot.originCrisis.outcome}. Its institutions and knowledge path will now remember this fork.`);
      this.hud.showBanner(`The ${this.originProfile.title.toLowerCase()} faces its first crisis: ${snapshot.originCrisis.outcome}`, "warning");
    }
    const alien = snapshot.alienContact;
    if (alien && alien.phase !== this.lastAlienPhase) {
      this.lastAlienPhase = alien.phase;
      if (alien.phase === "interpretation") {
        this.setHint("The archive reports a structured signal from beyond Tidelight. Its origin is not terrestrial.");
      } else if (alien.phase === "response" && alien.outcome) {
        const outcomeText = alien.outcome === "knowledge-exchange" ? "A knowledge exchange begins — understanding accelerates, but local identity feels the weight of something vast."
          : alien.outcome === "observation" ? "Mutual observation established. Knowledge accelerates while local customs remain undisturbed."
          : "The signal withdraws abruptly. The scholars are left with fragments and an unanswered question.";
        this.setHint(outcomeText);
      } else if (alien.phase === "resolved") {
        this.setHint("Contact with the external signal has ended. Its effects linger in the archive.");
      }
    } else if (!alien && this.lastAlienPhase !== null) {
      this.lastAlienPhase = null;
    }
    this.syncEraMonument(snapshot.era, !this.batchUpdating);
    this.trackNewTechniques(snapshot.innovations.techniques, "player");
    if (yearFromDays(snapshot.elapsedDays) > this.lastChronicleCheckpointYear) this.captureChronicleCheckpoint(snapshot);
  }

  private syncEraMonument(era: EvolutionEra, announce = true): void {
    if (this.monumentEra === era && this.eraMonument) return;
    const prevEra = this.monumentEra;
    const home = this.settlementHome("player") ?? this.tiles.get(hexKey(0, 0));
    if (!home) return;
    // Place the landmark on an open adjacent tile near the settlement heart so it stays proud and unobstructed.
    const anchor = hexNeighbors(home.q, home.r)
      .map((coord) => this.tiles.get(hexKey(coord.q, coord.r)))
      .find((tile): tile is Tile => Boolean(tile && tile.buildable && !tile.building)) ?? home;
    if (this.eraMonument) {
      this.monumentGroup.remove(this.eraMonument);
      disposeEraMonument(this.eraMonument);
    }
    const monument = makeEraMonument(era);
    this.monumentRelics.forEach((key, idx) => {
      monument.add(makeDilemmaRelic(key, idx));
    });
    const pos = this.tileTop(anchor);
    monument.position.set(pos.x, pos.y, pos.z);
    this.monumentTarget.copy(pos);
    this.monumentGroup.add(monument);
    this.eraMonument = monument;
    this.monumentEra = era;
    if (announce && prevEra && prevEra !== era) {
      const info = ERA_MONUMENT_TITLES[era];
      this.ambience.playMilestone();
      this.triggerCelebration();
      this.hud.showBanner(`New Era: ${era} — ${info.name} rises`, "triumph");
      this.setHint(`The civilization enters the ${era} era. ${info.name} now stands at the settlement heart.`);
    }
    if ((prevEra !== null && prevEra !== era) || this.strata.getLayers().length === 0) {
      const monumentInfo = ERA_MONUMENT_TITLES[era];
      this.recordStratum("era", monumentInfo.name, `${monumentInfo.name} foundation stone`);
    }
    if (prevEra !== null && prevEra !== era) {
      this.upgradeSettlementSkyline();
    }
  }

  /** Visually remodel player settlement buildings into the new Era's 3D architecture so city evolution is unmistakable. */
  private upgradeSettlementSkyline(): void {
    for (const tile of this.tiles.values()) {
      if (tile.owner !== "player" || !tile.building || !tile.ready) continue;
      if (tile.buildingMesh) {
        tile.mesh.remove(tile.buildingMesh);
        this.disposeTileSubtree(tile.buildingMesh);
      }
      tile.buildingMesh = makeBuilding(tile.building, this.architectureFor(tile));
      tile.buildingMesh.position.y = 0.5;
      tile.buildingMesh.scale.setScalar(0.01);
      tile.mesh.add(tile.buildingMesh);
      this.registerAnimatedObjects(tile.buildingMesh);
      this.popIns.push({ object: tile.buildingMesh, t: 0, target: 1 });
    }
  }

  private recordStratum(kind: StratumKind, label: string, relic?: string): void {
    const rep = this.notables.getAncestors()[0] ?? this.notables.getLiving()[0];
    this.strata.record({
      year: yearFromDays(this.simDays),
      era: this.simulation.snapshot.era,
      kind,
      label,
      relic,
      dynasty: rep?.house,
      ancestorName: rep?.name,
    });
  }

  private trackNewTechniques(techniques: readonly string[], regionId: string): void {
    const islandId = regionId === "player" ? "0,0" : regionId;
    for (const tech of techniques) {
      const key = `${regionId}:${tech}`;
      if (this.lastKnownTechniques.has(key)) continue;
      this.lastKnownTechniques.add(key);
      this.worldState.addRegionInnovation(islandId, tech);
      this.assignKnowledgeCarrier(tech, regionId);
    }
  }

  private assignKnowledgeCarrier(technique: string, regionId: string): void {
    const roleMap: Record<string, string> = {
      "seed-selection": "farmer", "crop-rotation": "farmer", "irrigation": "farmer", "terracing": "farmer",
      "coastal-navigation": "fisher", "sailcraft": "fisher", "harbor-engineering": "fisher",
      "metallurgy": "smith", "masonry": "smith",
      "ledger": "merchant", "codified-law": "merchant", "public-archive": "keeper",
      "waterworks": "farmer", "soil-restoration": "farmer", "forestry-management": "woodcutter",
    };
    const targetRole = roleMap[technique];
    const tribe = regionId !== "player";
    const carrier = (targetRole
      ? this.people.find(p => p.role === targetRole && p.tribe === tribe && (!tribe || p.islandId === regionId))
      : undefined)
      ?? this.people.find(p => p.tribe === tribe && (!tribe || p.islandId === regionId));
    if (carrier && !carrier.knowledgeCarrier.includes(technique)) {
      carrier.knowledgeCarrier.push(technique);
    }
  }

  private checkKnowledgeLoss(departing: Person): void {
    if (departing.knowledgeCarrier.length === 0) return;
    const hasArchive = this.simulation.snapshot.institutions.forms.includes("archive");
    if (hasArchive) return;
    const regionId = departing.tribe ? departing.islandId : "player";
    for (const tech of departing.knowledgeCarrier) {
      const otherCarriers = this.people.filter(p =>
        p.id !== departing.id &&
        (p.tribe === departing.tribe) &&
        (!departing.tribe || p.islandId === regionId) &&
        p.knowledgeCarrier.includes(tech),
      );
      if (otherCarriers.length === 0) {
        this.techniqueDisruption.set(tech, 5);
        this.setHint(`The last keeper of ${tech} has passed. Production will suffer until the knowledge is relearned.`);
      }
    }
  }

  private tickTechniqueDisruption(): void {
    if (this.techniqueDisruption.size === 0) return;
    for (const [tech, years] of this.techniqueDisruption) {
      if (years <= 1) {
        this.techniqueDisruption.delete(tech);
      } else {
        this.techniqueDisruption.set(tech, years - 1);
      }
    }
  }

  private techniqueDisruptionPenalty(building: import("./buildings.ts").BuildingId): number {
    const techForBuilding: Partial<Record<import("./buildings.ts").BuildingId, string[]>> = {
      farm: ["seed-selection", "crop-rotation", "irrigation", "terracing"],
      orchard: ["seed-selection", "crop-rotation"],
      fishery: ["coastal-navigation", "sailcraft"],
      mine: ["metallurgy", "masonry"],
      forge: ["metallurgy", "masonry"],
      market: ["ledger", "codified-law"],
      lumber: ["forestry-management"],
    };
    const relevant = techForBuilding[building] ?? [];
    for (const tech of relevant) {
      if (this.techniqueDisruption.has(tech)) return 0.5;
    }
    return 1;
  }

  private captureChronicleCheckpoint(snapshot = this.simulation.snapshot): void {
    this.lastChronicleCheckpointYear = this.chronicle.checkpointSnapshot(snapshot);
  }

  private persistTile(tile: Tile): void {
    this.worldState.save(tile.q, tile.r, {
      building: tile.building,
      owner: tile.owner,
      territory: tile.territory,
      claimant: tile.claimant,
      contestedWith: tile.contestedWith,
      buildLeft: tile.buildLeft,
      buildTotal: tile.buildTotal,
      ready: tile.ready,
      history: this.worldState.tile(tile.q, tile.r).history,
    });
  }

  private staffFactor(tile: Tile): number {
    if (!tile.building || tile.building === "hut" || tile.buildLeft > 0) return 0;
    const workers = this.people.filter(
      (person) => person.age >= 16 && person.age < 65 && person.islandId === tile.islandId && person.workQ === tile.q && person.workR === tile.r,
    );
    if (workers.length === 0) return 0;
    let factor = Math.min(1, workers.length / Math.max(1, BUILDINGS[tile.building].workers));
    const outbreak = tile.owner === "player"
      ? this.simulation.snapshot.diseaseOutbreak
      : this.lastRegionalSnapshots.get(tile.islandId)?.diseaseOutbreak ?? false;
    if (outbreak) factor *= 0.7;
    return factor;
  }

  private playerInfrastructure(): { roads: number; ports: number; tradeRoutes: number } {
    let ports = 0;
    for (const tile of this.tiles.values()) {
      if (tile.owner === "player" && tile.ready && tile.coast && (tile.building === "fishery" || tile.building === "market")) ports += 1;
    }
    const roads = [...this.roadEdges.values()].filter((road) => road.userData.owner === "player").length;
    return { roads, ports, tradeRoutes: this.tradeRoutes.size };
  }

  private tribeInfrastructure(islandId: string): { roads: number; ports: number; tradeRoutes: number } {
    let ports = 0;
    for (const tile of this.tiles.values()) {
      if (tile.islandId === islandId && tile.owner === "tribe" && tile.ready && tile.coast && (tile.building === "fishery" || tile.building === "market")) ports += 1;
    }
    let tradeRoutes = 0;
    for (const relation of this.regionalRelations.values()) {
      if (relation.stance === "trade") tradeRoutes += 1;
    }
    return { roads: 0, ports, tradeRoutes };
  }

  private regionalTradeOpenness(id: string): number {
    const residents = this.peopleByRegion.get(id) ?? [];
    if (residents.length === 0) return 0.5;
    return residents.reduce((total, person) => total + person.strategy.tradeOpenness, 0) / residents.length;
  }

  private regionalTerrainCost(id: string): number {
    const hub = id === "player"
      ? [...this.tiles.values()].find((tile) => tile.owner === "player" && tile.ready)
      : [...this.tiles.values()].find((tile) => tile.islandId === id && tile.owner === "tribe" && tile.ready);
    if (!hub) return 1.25;
    let cost = hub.terrain === "mountain" ? 2.5 : hub.terrain === "hill" ? 1.45 : 1;
    if (hub.biome === "jungle" || hub.biome === "swamp") cost += 0.32;
    if (hub.biome === "desert" || hub.biome === "snow") cost += 0.22;
    if (hub.coast && (hub.building === "market" || hub.building === "fishery")) cost -= 0.22;
    return Math.max(0.7, cost);
  }

  private exchangeBetweenRegions(years: number): void {
    const player = this.civSnapshot();
    const playerSim = this.simulation.snapshot;
    const playerInfrastructure = this.playerInfrastructure();
    const playerInstEffects = institutionEffects(playerSim.institutions);
    const playerInnovEffects = innovationEffects(playerSim.innovations);
    const playerHealthProtection = playerInstEffects.healthProtection + playerInnovEffects.healthProtection;
    const regions: NetworkRegion[] = [{
      id: "player", q: 0, r: 0, population: player.people, capacity: playerSim.populationCapacity,
      food: this.food, wood: this.wood, gold: this.gold, knowledge: this.technology,
      stability: playerSim.stability, migrationPressure: playerSim.migrationPressure,
      markets: player.counts.market, ports: playerInfrastructure.ports,
      institutions: player.counts.market + player.counts.shrine + player.counts.forge,
      openness: this.regionalTradeOpenness("player"),
      terrainCost: this.regionalTerrainCost("player"),
      culture: playerSim.culture.traits,
      language: playerSim.culture.language,
      diseaseRisk: playerSim.ecology.disease,
      healthProtection: playerHealthProtection,
      techniques: [...playerSim.innovations.techniques],
      legitimacy: playerSim.institutions.legitimacy,
      inCrisis: Boolean(playerSim.pandemic && !playerSim.pandemic.resolved) || playerSim.stability < 0.35,
      practices: playerSim.culture.practices.map((p) => p.name),
    }];
    for (const society of this.societies.values()) {
      const [q, r] = society.islandId.split(",").map(Number);
      const tiles = [...this.tiles.values()].filter((tile) => tile.islandId === society.islandId && tile.owner === "tribe" && tile.building);
      const regionSnap = this.lastRegionalSnapshots.get(society.islandId);
      const regionDisease = regionSnap?.ecology.disease ?? 0.04;
      const regionHP = regionSnap
        ? institutionEffects(regionSnap.institutions).healthProtection + innovationEffects(regionSnap.innovations).healthProtection
        : 0;
      regions.push({
        id: society.islandId, q, r,
        population: this.regionPeople(society.islandId).length,
        capacity: society.populationCapacity, food: society.food, wood: society.wood, gold: society.gold,
        knowledge: society.knowledge, stability: society.mood / 100, migrationPressure: society.migrationPressure,
        markets: tiles.filter((tile) => tile.building === "market").length,
        ports: tiles.filter((tile) => tile.coast && (tile.building === "market" || tile.building === "fishery")).length,
        institutions: tiles.filter((tile) => tile.building === "market" || tile.building === "shrine" || tile.building === "forge").length,
        openness: this.regionalTradeOpenness(society.islandId),
        terrainCost: this.regionalTerrainCost(society.islandId),
        culture: society.culture.traits,
        language: society.culture.language,
        diseaseRisk: regionDisease,
        healthProtection: regionHP,
        techniques: regionSnap ? [...regionSnap.innovations.techniques] : [],
        legitimacy: regionSnap?.institutions.legitimacy ?? society.mood / 100,
        inCrisis: Boolean(regionSnap?.pandemic && !regionSnap.pandemic.resolved) || society.mood < 35,
        practices: society.culture.practices.map((p) => p.name),
      });
    }
    const effects = exchangeRegions(regions, years, (from, to) => this.networkConnection(from, to));
    const playerEffect = effects.get("player");
    if (playerEffect) {
      this.food = Math.max(0, this.food + playerEffect.food);
      this.wood = Math.max(0, this.wood + playerEffect.wood);
      this.gold = Math.max(0, this.gold + playerEffect.gold);
      this.technology = Math.max(0, this.technology + playerEffect.knowledge);
      this.mood = Math.max(0, Math.min(100, this.mood + playerEffect.stability * 100));
      this.culturalInfluence = this.blendCultureInfluence(this.culturalInfluence, playerEffect.culture);
      this.playerDiseaseImport = playerEffect.diseaseImport;
      this.applyGainedTechniques(playerEffect.techniquesGained, "player");
      for (const name of playerEffect.practicesAdopted) {
        if (!playerSim.culture.practices.some((p) => p.name === name)) {
          this.simulation.addPractice({
            id: `p-adopt-player-${name}-${Math.floor(this.simDays)}`,
            name,
            effects: { soil: 0.01, forest: 0.01, food: 0.01, water: 0, knowledge: 0.015, stability: 0.01 },
            parentId: null,
            discoveredDay: this.simDays,
          });
        }
      }
    }
    for (const society of this.societies.values()) {
      const effect = effects.get(society.islandId);
      if (!effect) continue;
      society.food = Math.max(0, Math.min(55, society.food + effect.food));
      society.wood = Math.max(0, Math.min(90, society.wood + effect.wood));
      society.gold = Math.max(0, Math.min(140, society.gold + effect.gold));
      society.knowledge = Math.max(0, society.knowledge + effect.knowledge);
      society.mood = Math.max(0, Math.min(100, society.mood + effect.stability * 100));
      society.culturalInfluence = this.blendCultureInfluence(society.culturalInfluence, effect.culture);
      this.societyDiseaseImport.set(society.islandId, effect.diseaseImport);
      this.applyGainedTechniques(effect.techniquesGained, society.islandId);
      for (const name of effect.practicesAdopted) {
        if (!society.culture.practices.some((p) => p.name === name)) {
          society.culture.practices.push({
            id: `p-adopt-${society.islandId}-${name}-${Math.floor(this.simDays)}`,
            name,
            effects: { soil: 0.01, forest: 0.01, food: 0.01, water: 0, knowledge: 0.015, stability: 0.01 },
            parentId: null,
            discoveredDay: this.simDays,
          });
        }
      }
    }
    this.reconcileCommunicationLinks(regions);
    const origins = regions.filter((region) => (effects.get(region.id)?.migrants ?? 0) < 0);
    const destinations = regions.filter((region) => (effects.get(region.id)?.migrants ?? 0) > 0);
    for (const destination of destinations) {
      let incoming = effects.get(destination.id)?.migrants ?? 0;
      while (incoming > 0) {
        const origin = origins.find((candidate) => (effects.get(candidate.id)?.migrants ?? 0) < 0);
        if (!origin || !this.moveResident(origin.id, destination.id)) break;
        const originEffect = effects.get(origin.id);
        if (originEffect) originEffect.migrants += 1;
        incoming -= 1;
      }
    }
  }

  private blendCultureInfluence(current: Partial<CultureTraits>, signal: CultureTraits): Partial<CultureTraits> {
    const next: Partial<CultureTraits> = {};
    for (const trait of Object.keys(signal) as (keyof CultureTraits)[]) {
      const prior = current[trait] ?? 0;
      // Imported practices fade unless local conditions keep selecting for them.
      next[trait] = THREE.MathUtils.clamp(prior * 0.76 + signal[trait], -0.35, 0.35);
    }
    return next;
  }

  private applyGainedTechniques(gained: string[], regionId: string): void {
    if (gained.length === 0) return;
    if (regionId === "player") {
      const innovations = this.simulation.snapshot.innovations;
      for (const tech of gained) {
        if (!innovations.techniques.includes(tech as import("./simulation/innovation.ts").Technique)) {
          (innovations as { techniques: string[] }).techniques.push(tech);
          (innovations as { provenance: Record<string, string> }).provenance[tech] = "trade diffusion";
          this.setHint(`A new technique — ${tech} — arrives through trade contact.`);
        }
      }
    } else {
      const snap = this.lastRegionalSnapshots.get(regionId);
      if (!snap) return;
      for (const tech of gained) {
        if (!snap.innovations.techniques.includes(tech as import("./simulation/innovation.ts").Technique)) {
          (snap.innovations as { techniques: string[] }).techniques.push(tech);
          (snap.innovations as { provenance: Record<string, string> }).provenance[tech] = "trade diffusion";
          const society = this.societies.get(regionId);
          if (society) this.setHint(`${society.name} acquires ${tech} through exchange.`);
        }
      }
    }
  }

  private rediscoverRegionInnovations(islandId: string, society: Society): void {
    const persisted = this.worldState.getRegionInnovations(islandId);
    if (persisted.length === 0) return;
    const buildingSet = new Set<string>();
    for (const tile of this.tiles.values()) {
      if (tile.islandId === islandId && tile.owner === "tribe" && tile.building) buildingSet.add(tile.building);
    }
    const buildingForTech: Record<string, string[]> = {
      "seed-selection": ["farm", "orchard"], "crop-rotation": ["farm", "orchard"], "irrigation": ["farm"], "terracing": ["farm"],
      "coastal-navigation": ["fishery"], "sailcraft": ["fishery"], "harbor-engineering": ["fishery", "market"],
      "metallurgy": ["forge", "mine"], "masonry": ["forge", "mine"],
      "ledger": ["market"], "codified-law": ["market"], "public-archive": ["shrine"],
      "waterworks": ["farm", "fishery"], "soil-restoration": ["farm", "orchard"], "forestry-management": ["lumber"],
    };
    let rediscovered = 0;
    for (const tech of persisted) {
      const required = buildingForTech[tech] ?? [];
      if (required.length > 0 && !required.some(b => buildingSet.has(b))) continue;
      const snap = this.lastRegionalSnapshots.get(islandId);
      if (snap && !snap.innovations.techniques.includes(tech as import("./simulation/innovation.ts").Technique)) {
        (snap.innovations as { techniques: string[] }).techniques.push(tech);
        (snap.innovations as { provenance: Record<string, string> }).provenance[tech] = "ruin rediscovery";
        rediscovered += 1;
      } else if (!snap) {
        rediscovered += 1;
      }
    }
    if (rediscovered > 0) {
      this.setHint(`${society.name} rediscovers ${rediscovered} technique${rediscovered > 1 ? "s" : ""} from the ruins of a predecessor.`);
    }
  }

  /** Visualize established interregional exchange as a persistent signal and moving packet. */
  private reconcileCommunicationLinks(regions: readonly NetworkRegion[]): void {
    const player = regions.find((region) => region.id === "player");
    if (!player) return;
    const playerReady = player.markets + player.institutions >= 2;
    const wanted = new Set<string>();
    for (const region of regions) {
      if (region.id === "player") continue;
      const society = this.societies.get(region.id);
      const mode = society && channelSupportsTrade(society.diplomacy) ? "trade" : society && channelSupportsContact(society.diplomacy) ? "parley" : null;
      const ready = playerReady && Boolean(mode) && region.markets + region.institutions + region.ports >= 1;
      if (!ready || !mode) continue;
      const key = `player:${region.id}`;
      wanted.add(key);
      const existing = this.communicationLinks.get(key);
      if (existing?.mode === mode) continue;
      if (existing) {
        this.communicationGroup.remove(existing.line, existing.pulse);
        existing.line.geometry.dispose();
        (existing.line.material as THREE.Material).dispose();
        existing.pulse.geometry.dispose();
        (existing.pulse.material as THREE.Material).dispose();
        this.communicationLinks.delete(key);
      }
      const from = this.regionPoint("player");
      const to = this.regionPoint(region.id);
      if (!from || !to) continue;
      const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
      const line = new THREE.Line(geometry, new THREE.LineDashedMaterial({ color: mode === "trade" ? 0x8de9ff : 0xd6a6ff, dashSize: mode === "trade" ? 1.15 : 0.56, gapSize: mode === "trade" ? 0.72 : 1.05, transparent: true, opacity: mode === "trade" ? 0.72 : 0.46 }));
      line.computeLineDistances();
      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 10, 8),
        new THREE.MeshStandardMaterial({ color: mode === "trade" ? 0xe9fbff : 0xf0ddff, emissive: mode === "trade" ? 0x2ecff0 : 0x9b58d2, emissiveIntensity: mode === "trade" ? 2.2 : 1.25, roughness: 0.2 }),
      );
      this.communicationGroup.add(line, pulse);
      this.communicationLinks.set(key, { source: from, destination: to, line, pulse, mode });
      this.recordRegionalStratigraphy("player", "trade", mode === "trade" ? 0.14 : 0.06);
      this.recordRegionalStratigraphy(region.id, "trade", mode === "trade" ? 0.14 : 0.06);
      this.setHint(`${mode === "trade" ? "A trade corridor" : "A cautious signal corridor"} opens with ${this.societies.get(region.id)?.name ?? "a neighboring region"}. ${mode === "trade" ? "Goods, people, and knowledge" : "Ideas and customs"} can now travel visibly.`);
    }
    // Autonomous societies can communicate with one another even when the
    // observer's civilization has never met either party. These paths expose
    // the simulation's distributed diplomatic history rather than a hub.
    const autonomous = regions.filter((region) => region.id !== "player");
    for (let index = 0; index < autonomous.length; index += 1) {
      const left = autonomous[index];
      if (!left) continue;
      for (let peer = index + 1; peer < autonomous.length; peer += 1) {
        const right = autonomous[peer];
        if (!right) continue;
        const relation = this.regionalRelations.get(this.regionalRelationKey(left.id, right.id));
        const mode = relation ? regionalRelationMode(relation) : "none";
        if (mode === "none" || left.population <= 0 || right.population <= 0) continue;
        const key = `regional:${this.regionalRelationKey(left.id, right.id)}`;
        wanted.add(key);
        const existing = this.communicationLinks.get(key);
        if (existing?.mode === mode) continue;
        if (existing) {
          this.communicationGroup.remove(existing.line, existing.pulse);
          existing.line.geometry.dispose();
          (existing.line.material as THREE.Material).dispose();
          existing.pulse.geometry.dispose();
          (existing.pulse.material as THREE.Material).dispose();
          this.communicationLinks.delete(key);
        }
        const from = this.regionPoint(left.id);
        const to = this.regionPoint(right.id);
        if (!from || !to) continue;
        const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
        const line = new THREE.Line(geometry, new THREE.LineDashedMaterial({ color: mode === "trade" ? 0xffd878 : 0x8ff0c8, dashSize: mode === "trade" ? 1.05 : 0.5, gapSize: mode === "trade" ? 0.65 : 1.1, transparent: true, opacity: mode === "trade" ? 0.66 : 0.42 }));
        line.computeLineDistances();
        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 10, 8),
          new THREE.MeshStandardMaterial({ color: mode === "trade" ? 0xfff1bd : 0xd0ffea, emissive: mode === "trade" ? 0xde8e1f : 0x25bd83, emissiveIntensity: mode === "trade" ? 1.8 : 1.1, roughness: 0.2 }),
        );
        this.communicationGroup.add(line, pulse);
        this.communicationLinks.set(key, { source: from, destination: to, line, pulse, mode });
        this.recordRegionalStratigraphy(left.id, "trade", mode === "trade" ? 0.12 : 0.05);
        this.recordRegionalStratigraphy(right.id, "trade", mode === "trade" ? 0.12 : 0.05);
      }
    }
    for (const [key, link] of this.communicationLinks) {
      if (wanted.has(key)) continue;
      this.communicationGroup.remove(link.line, link.pulse);
      link.line.geometry.dispose();
      (link.line.material as THREE.Material).dispose();
      link.pulse.geometry.dispose();
      (link.pulse.material as THREE.Material).dispose();
      this.communicationLinks.delete(key);
    }
  }

  private regionPoint(id: string): THREE.Vector3 | null {
    if (id === "player") {
      const home = [...this.tiles.values()].find((tile) => tile.owner === "player" && tile.ready && tile.building === "market")
        ?? [...this.tiles.values()].find((tile) => tile.owner === "player" && tile.ready);
      return home ? this.tileTop(home).add(new THREE.Vector3(0, 0.8, 0)) : null;
    }
    const center = [...this.tiles.values()].find((tile) => tile.islandId === id && tile.owner === "tribe" && tile.ready && tile.building === "market")
      ?? [...this.tiles.values()].find((tile) => tile.islandId === id && tile.owner === "tribe" && tile.ready);
    return center ? this.tileTop(center).add(new THREE.Vector3(0, 0.8, 0)) : null;
  }

  private updateAlienSignalBeacon(time: number): void {
    const contact = this.simulation.snapshot.alienContact;
    if (!contact || contact.phase === "resolved") {
      if (this.alienSignalBeacon) this.alienSignalBeacon.visible = false;
      return;
    }
    if (!this.alienSignalBeacon) {
      const beaconColor = 0x44ccff;
      this.alienSignalBeacon = new THREE.Mesh(
        new THREE.SphereGeometry(4, 12, 10),
        new THREE.MeshStandardMaterial({ color: beaconColor, emissive: beaconColor, emissiveIntensity: 2.5, transparent: true, opacity: 0.7 }),
      );
      const target = this.cosmos.group.children.find((child) => child !== this.cosmos.planet && child.userData.planetName);
      if (target) {
        target.add(this.alienSignalBeacon);
        this.alienSignalBeacon.position.set(0, 40, 0);
      } else {
        this.cosmos.group.add(this.alienSignalBeacon);
        this.alienSignalBeacon.position.set(600, 80, -400);
      }
    }
    this.alienSignalBeacon.visible = true;
    const mat = this.alienSignalBeacon.material as THREE.MeshStandardMaterial;
    const pulse = 0.5 + Math.sin(time * 2.5) * 0.5;
    mat.emissiveIntensity = 1.5 + pulse * 2;
    mat.opacity = 0.4 + pulse * 0.4;
    const phaseColor = contact.phase === "interpretation" ? 0x4488ff : contact.outcome === "knowledge-exchange" ? 0x44ff88 : contact.outcome === "observation" ? 0x88ccff : 0xff4444;
    mat.emissive.setHex(phaseColor);
    mat.color.setHex(phaseColor);
  }

  private updateCommunicationLinks(time: number): void {
    for (const [key, link] of this.communicationLinks) {
      const phase = ((time * 0.28 + key.length * 0.13) % 1 + 1) % 1;
      link.pulse.position.copy(link.source).lerp(link.destination, phase);
      link.pulse.position.y += Math.sin(phase * Math.PI) * 1.2;
    }
  }

  private settlementHome(region: string): Tile | undefined {
    const tribe = region !== "player";
    const places = [...this.tiles.values()].filter((tile) => tile.owner === (tribe ? "tribe" : "player") && tile.ready && (!tribe || tile.islandId === region));
    const foodWorks = new Map<string, number>();
    for (const tile of places) if (tile.building && ["farm", "orchard", "fishery"].includes(tile.building)) foodWorks.set(tile.islandId, (foodWorks.get(tile.islandId) ?? 0) + 1);
    const residents = this.peopleByRegion.get(region) ?? [];
    const score = (tile: Tile) => (foodWorks.get(tile.islandId) ?? 0) * 8 / Math.max(1, residents.filter((person) => person.islandId === tile.islandId).length);
    return places.filter((tile) => tile.building === "hut").sort((left, right) => score(right) - score(left))[0];
  }

  private moveResident(originId: string, destinationId: string): boolean {
    const resident = [...(this.peopleByRegion.get(originId) ?? [])]
      .sort((left, right) => this.households.hardshipFor(right.id) - this.households.hardshipFor(left.id) || left.seed - right.seed)[0];
    const destinationTribe = destinationId !== "player";
    const home = this.settlementHome(destinationId);
    if (!resident || !home) return false;
    this.removeFromRegionIndex(resident);
    resident.tribe = destinationTribe;
    resident.islandId = home.islandId;
    this.addToRegionIndex(resident);
    resident.q = home.q;
    resident.r = home.r;
    resident.destQ = home.q;
    resident.destR = home.r;
    resident.homeQ = home.q;
    resident.homeR = home.r;
    resident.workQ = home.q;
    resident.workR = home.r;
    resident.progress = 1;
    resident.wait = 0.9;
    this.setRole(resident, "villager");
    resident.mesh.position.copy(this.tileTop(home).add(resident.offset));
    this.assignHomes();
    this.assignJobs();
    this.setHint(`${resident.name} resettled in ${destinationId === "player" ? "the village" : this.societies.get(destinationId)?.name ?? "a neighboring region"}.`);
    return true;
  }

  private housingOf(owner: "player" | "tribe", islandId?: string): number {
    let housing = 0;
    for (const tile of this.tiles.values()) {
      if (!tile.building || tile.owner !== owner || tile.buildLeft > 0) continue;
      if (islandId && tile.islandId !== islandId) continue;
      housing += BUILDINGS[tile.building].housing;
    }
    return housing;
  }

  private advanceAges(year: number): void {
    for (const person of this.people) {
      person.age += 1;
      const scale = 2.45 * (person.age < 16 ? 0.55 + 0.45 * person.age / 16 : 1);
      person.mesh.scale.setScalar(scale);
      for (const pop of this.popIns) if (pop.object === person.mesh) pop.target = scale;
    }
    const deaths = computeDeaths(this.people, year, hash2);
    for (let i = deaths.length - 1; i >= 0; i--) {
      const person = this.people[deaths[i]!.personIndex];
      this.checkKnowledgeLoss(person);
      this.removeFromRegionIndex(person);
      this.disposePersonMesh(person.mesh);
      this.people.splice(deaths[i]!.personIndex, 1);
    }
    this.assignJobs();
    if (deaths.length > 0) {
      this.assignHomes();
      this.assignJobs();
      const names = deaths.map(d => d.name);
      this.setHint(names.length === 1 ? `${names[0]} passed away.` : `${names[0]} and ${names.length - 1} other${names.length > 2 ? "s" : ""} passed away this year.`);
    }
  }

  private transmitCulture(): void {
    const culturalTraits: (keyof import("./simulation/types.ts").CultureTraits)[] = ["cooperation", "curiosity", "mobility", "stewardship", "resilience"];
    const strategyKey = (trait: keyof import("./simulation/types.ts").CultureTraits): keyof import("./simulation/households.ts").BehavioralStrategy =>
      trait === "mobility" ? "culturalMobility" : trait;
    const regionPeople = new Map<string, Person[]>();
    for (const person of this.people) {
      const key = person.tribe ? person.islandId : "player";
      const group = regionPeople.get(key) ?? [];
      group.push(person);
      regionPeople.set(key, group);
    }
    for (const group of regionPeople.values()) {
      if (group.length < 2) continue;
      const ageWeight = (p: Person) => Math.min(1, Math.max(0, p.age - 16) / 5);
      for (const person of group) {
        const neighbors = group.filter(n => n.id !== person.id);
        const totalWeight = neighbors.reduce((s, n) => s + ageWeight(n), 0);
        if (totalWeight < 0.01) continue;
        let prestigious: Person | null = null;
        let bestPrestige = -Infinity;
        for (const n of neighbors) {
          if (n.age < 25) continue;
          const prestige = -this.households.hardshipFor(n.id);
          if (prestige > bestPrestige) { prestigious = n; bestPrestige = prestige; }
        }
        for (const trait of culturalTraits) {
          const sKey = strategyKey(trait);
          const weightedMean = neighbors.reduce((s, n) => s + n.strategy[sKey] * ageWeight(n), 0) / totalWeight;
          const conformistPull = (weightedMean - person.strategy[sKey]) * 0.08;
          const prestigePull = prestigious ? (prestigious.strategy[sKey] - person.strategy[sKey]) * 0.04 : 0;
          (person.strategy as Record<string, number>)[sKey] = Math.max(0, Math.min(1, person.strategy[sKey] + conformistPull + prestigePull));
        }
      }
    }
  }

  private computeAggregateCulturalTraits(people: readonly Person[]): import("./simulation/types.ts").CultureTraits {
    if (people.length === 0) return { cooperation: 0.45, curiosity: 0.4, mobility: 0.35, stewardship: 0.4, resilience: 0.45 };
    const sum = { cooperation: 0, curiosity: 0, mobility: 0, stewardship: 0, resilience: 0 };
    for (const person of people) {
      sum.cooperation += person.strategy.cooperation;
      sum.curiosity += person.strategy.curiosity;
      sum.mobility += person.strategy.culturalMobility;
      sum.stewardship += person.strategy.stewardship;
      sum.resilience += person.strategy.resilience;
    }
    const n = people.length;
    return { cooperation: sum.cooperation / n, curiosity: sum.curiosity / n, mobility: sum.mobility / n, stewardship: sum.stewardship / n, resilience: sum.resilience / n };
  }

  private checkCatastrophe(_year: number): void {
    if (this.catastrophe && !this.catastrophe.resolved) return;
    this.catastrophe = null;
    const rolled = rollCatastrophe({
      spacecraftMode: this.spacecraftMode,
      tiles: [...this.tiles.values()],
      simDays: this.simDays,
      regime: this.simulation.snapshot.climate.regime,
      random: this.gameRandom,
      hasVentLandmark: (tile) => this.worldState.sample(tile.q, tile.r)?.landmark === "vent",
    });
    if (rolled.kind === "none") return;
    if (rolled.kind === "hull-strike") {
      this.hullIntegrity = Math.max(12, this.hullIntegrity - rolled.hullDamage);
      this.setHint(rolled.hint);
      return;
    }
    if (rolled.kind === "locusts") {
      this.catastrophe = rolled.catastrophe;
      this.food *= 0.4;
      applyLocustDamage(this.societies.values());
      this.recordStratum("catastrophe", "Locust Swarm");
      this.setHint(rolled.hint);
      return;
    }
    this.catastrophe = rolled.catastrophe;
    this.recordStratum("catastrophe", rolled.catastrophe.kind);
    if (rolled.eruption) this.lastEruptionDay = this.simDays;
    if (rolled.markCrater) this.worldState.setLandmarkOverride(rolled.markCrater.q, rolled.markCrater.r, "crater");
    this.setHint(rolled.hint);
  }

  private resolveCatastrophe(): void {
    const cat = this.catastrophe;
    if (!cat || cat.resolved) return;
    const snapshot = this.simulation.snapshot;
    const outcome = resolveCatastropheDamage(cat, {
      tiles: this.tiles.values(),
      people: this.people,
      institutionForms: snapshot.institutions.forms,
      resilience: snapshot.culture.traits.resilience,
      random: this.gameRandom,
      onDestroyBuilding: (tile) => {
        if (tile.buildingMesh) {
          tile.mesh.remove(tile.buildingMesh);
          this.disposeTileSubtree(tile.buildingMesh);
        }
        this.recordStratigraphy(tile, "abandonment", 0.65);
        tile.building = null;
        tile.buildingMesh = null;
        tile.ready = false;
        tile.buildLeft = 0;
        tile.buildTotal = 0;
        this.persistTile(tile);
      },
      onVolcanicBiome: (q, r) => this.worldState.setBiomeOverride(q, r, "volcanic"),
      onRemovePerson: (idx) => {
        const person = this.people[idx];
        if (!person) return;
        this.removeFromRegionIndex(person);
        this.disposePersonMesh(person.mesh);
        this.people.splice(idx, 1);
      },
    });
    if (outcome.destroyed > 0 || outcome.casualties > 0) {
      this.pruneAnimatedRegistries();
      this.assignHomes();
      this.assignJobs();
    }
    this.mood = Math.max(0, this.mood - outcome.moodPenalty);
    if (outcome.destroyed > 0) {
      this.setHint(`The ${cat.kind} destroyed ${outcome.destroyed} building${outcome.destroyed > 1 ? "s" : ""}. Mood falls as the settlement recovers.`);
    }
  }

  private tryBirths(): void {
    const regions = ["player", ...this.societies.keys()];
    for (const region of regions) {
      const tribe = region !== "player";
      const residents = tribe ? this.regionPeople(region) : this.citizens();
      const society = this.societies.get(region);
      const snapshot = tribe ? this.lastRegionalSnapshots.get(region) : this.simulation.snapshot;
      const food = society?.food ?? this.food;
      const readiness = Math.min(snapshot?.birthReadiness ?? 0.5, tribe ? 1 : this.householdMetrics?.birthReadiness ?? 0.5);
      const result = annualBirths({
        reproductiveAdults: residents.filter((person) => person.age >= 18 && person.age < 45).length,
        population: residents.length, housing: this.housingOf(tribe ? "tribe" : "player", tribe ? region : undefined),
        food, readiness, credit: this.birthCredits.get(region) ?? 0,
      });
      this.birthCredits.set(region, result.credit);
      const parent = residents.find((person) => person.age >= 18 && person.age < 45);
      const home = parent ? this.tiles.get(hexKey(parent.homeQ, parent.homeR)) : this.settlementHome(region);
      if (!home) continue;
      for (let index = 0; index < result.births; index++) {
        this.spawnOne(home, "villager", index, tribe, true);
        const name = this.people.at(-1)!.name;
        this.setHint(`${name} was born in ${society?.name ?? "the village"}. Children depend on the working generation until age 16.`);
      }
      if (result.births) this.assignHomes();
    }
  }

  private tryHunger(years: number): void {
    for (const region of ["player", ...this.societies.keys()]) {
      const tribe = region !== "player";
      const population = tribe ? this.regionPeople(region).length : this.citizens().length;
      const food = tribe ? this.societies.get(region)!.food : this.food;
      const risk = (tribe ? this.lastRegionalSnapshots.get(region) : this.simulation.snapshot)?.mortalityRisk ?? 0;
      const result = hardshipLosses({ population, food, risk, years, credit: this.hardshipCredits.get(region) ?? 0 });
      this.hardshipCredits.set(region, result.credit);
      for (let index = 0; index < result.losses; index++) {
        const name = this.exileHungry(tribe, tribe ? region : undefined);
        if (name) this.setHint(`${name} was lost during prolonged food shortages in ${this.societies.get(region)?.name ?? "the village"}.`);
      }
    }
  }

  private exileHungry(tribe: boolean, islandId?: string): string | null {
    const preferred = !tribe ? this.householdMetrics?.vulnerableResidentId : null;
    const regionKey = tribe ? islandId! : "player";
    const pool = this.peopleByRegion.get(regionKey) ?? [];
    const person =
      (preferred ? pool.find((entry) => entry.id === preferred) : undefined) ??
      pool.find((entry) => entry.role === "villager") ??
      pool[0] ?? null;
    if (!person) return null;
    const name = person.name;
    this.checkKnowledgeLoss(person);
    this.removeFromRegionIndex(person);
    this.disposePersonMesh(person.mesh);
    this.people.splice(this.people.indexOf(person), 1);
    this.assignJobs();
    return name;
  }

  private applySeason(season: Season): void {
    applySeasonPalette(season);
    const winter = season === "Winter" ? 1 : 0;
    const autumn = season === "Autumn" ? 1 : 0;
    for (const tile of this.tiles.values()) {
      if (tile.biome !== "grass" && tile.biome !== "jungle") continue;
      const color = tile.baseTop.clone();
      if (winter) color.lerp(new THREE.Color(0xdfe6dc), 0.55);
      else if (autumn) color.offsetHSL(-0.04, 0.05, 0.04);
      this.applyTerritoryColor(color, tile.owner, tile.territory);
      tile.topMat.userData.baseColorHex = color.getHex();
      if (this.ecologyLens === "normal") tile.topMat.color.copy(color);
      if (tile.buildingMesh) {
        tile.buildingMesh.traverse((object) => {
          if (!(object instanceof THREE.Mesh) || !object.userData.crop) return;
          object.scale.y = season === "Winter" ? 0.2 : season === "Summer" ? 1.15 : 1;
        });
      }
    }
  }

  private updateLighting(): void {
    if (this.spacecraftMode) {
      this.skyDome.visible = false;
      this.sunDisc.visible = false;
      this.moonDisc.visible = false;
      this.aurora.visible = false;
      this.comet.visible = false;
      this.clouds.visible = false;
      this.water.mesh.visible = false;
      this.scene.background = null;
      if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0;
      this.hemi.intensity = 0.18;
      this.hemi.color.setHex(0x9dc9ff);
      this.hemi.groundColor.setHex(0x111827);
      this.fill.intensity = 0.08;
      this.sunLight.intensity = 2.8;
      this.sunLight.color.setHex(0xe4f3ff);
      this.sunLight.position.set(14, 28, 12);
      this.sunLight.target.position.set(0, 0, 0);
      this.renderer.toneMappingExposure = 1.12;
      this.scene.environmentIntensity = 0.46;
      (this.stars.material as THREE.PointsMaterial).opacity = 0.92;
      return;
    }
    if (this.cosmicMode) {
      this.skyDome.visible = false;
      this.sunDisc.visible = false;
      this.moonDisc.visible = false;
      this.aurora.visible = false;
      this.comet.visible = false;
      this.scene.background = new THREE.Color(0x02040b);
      if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0;
      this.hemi.intensity = 0.18;
      this.fill.intensity = 0.08;
      this.sunLight.intensity = 0.12;
      this.sunDisc.visible = false;
      this.moonDisc.visible = false;
      return;
    }
    if (this.scene.fog instanceof THREE.FogExp2 && this.scene.fog.density === 0) {
      this.scene.fog.density = 0.00115;
    }
    this.skyDome.visible = true;
    const hour = hourFromDays(this.visualDays);
    const eclipseDip = this.celestialEvent?.kind === "eclipse"
      ? Math.sin(this.celestialEvent.progress * Math.PI) * 0.72
      : 0;
    const day = Math.max(0.04, daylight(hour) * (1 - eclipseDip));
    const dir = new THREE.Vector3();
    sunFromHour(hour, dir);
    this.sunLight.position.copy(dir).multiplyScalar(42).add(this.controls.target);
    this.sunLight.target.position.copy(this.controls.target);
    this.sunDisc.position.copy(dir).multiplyScalar(110).add(this.controls.target);
    this.moonDisc.position.copy(dir).multiplyScalar(-100).add(this.controls.target);
    const moon = moonPhaseFromDays(this.simDays);
    this.moonDisc.scale.setScalar(0.75 + moon.illumination * 0.45);
    (this.moonDisc.material as THREE.MeshBasicMaterial).color.setHSL(0.61, 0.2, 0.42 + moon.illumination * 0.48);
    this.sunLight.intensity = 0.15 + day * 2.95;
    this.hemi.intensity = 0.12 + day * 0.32;
    this.fill.intensity = 0.05 + day * 0.18;
    const goldenHour = Math.max(0, 1 - Math.abs(day - 0.24) * 4.5);
    const sunColor = new THREE.Color(day > 0.35 ? 0xfff0d2 : 0xffa65e);
    if (this.visualSeason === "Winter") sunColor.lerp(new THREE.Color(0xdcecff), 0.22);
    else if (this.visualSeason === "Autumn") sunColor.lerp(new THREE.Color(0xffd29a), 0.2);
    if (goldenHour > 0) sunColor.lerp(new THREE.Color(0xff9452), goldenHour * 0.55);
    if (this.atmosphereState.sunWarmthShift > 0) {
      sunColor.lerp(new THREE.Color(0xffb66b), Math.min(0.3, this.atmosphereState.sunWarmthShift * 3.2));
    } else if (this.atmosphereState.sunWarmthShift < 0) {
      sunColor.lerp(new THREE.Color(0xc2d4dc), Math.min(0.28, -this.atmosphereState.sunWarmthShift * 3.5));
    }
    this.sunLight.color.copy(sunColor);
    (this.sunDisc.material as THREE.MeshBasicMaterial).color.set(day > 0.2 ? 0xffe6b0 : 0xff7b42);
    this.sunDisc.visible = dir.y > -0.05;
    this.moonDisc.visible = dir.y < 0.15;
    this.renderer.toneMappingExposure = 0.72 + day * 0.42;
    this.scene.environmentIntensity = 0.14 + day * 0.22;

    const storm = this.weather === "storm" ? 0.22 : this.weather === "rain" ? 0.1 : this.weather === "overcast" ? 0.045 : 0;
    const fog = day > 0.25 ? new THREE.Color().setHSL(0.48, this.visualStyle === "austere" ? 0.1 : 0.22, 0.55 + day * 0.12 - storm * 0.18) : new THREE.Color(this.visualStyle === "radiant" ? 0x10102e : 0x0b1522);
    if (goldenHour > 0 && this.weather === "clear") fog.lerp(new THREE.Color(0xe8a57a), goldenHour * 0.28);
    if (this.visualSeason === "Winter" && day > 0.25) fog.lerp(new THREE.Color(0xc8dce8), 0.24);
    if (this.event === "ash") fog.lerp(new THREE.Color(0x6a6058), 0.35);
    if (this.event === "drought") fog.lerp(new THREE.Color(0xc4b07a), 0.2);
    if (day > 0.25 && this.atmosphereState.fogTintStrength > 0) {
      fog.lerp(new THREE.Color(this.atmosphereState.fogTintHex), this.atmosphereState.fogTintStrength);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fog);
      this.scene.fog.density = this.weather === "storm" ? 0.0024 : this.weather === "rain" ? 0.0017 : this.weather === "overcast" ? 0.00135 : 0.00115;
    }
    this.scene.background = fog.clone();
    const skyMat = this.skyDome.material as THREE.MeshBasicMaterial;
    const saturation = this.visualStyle === "radiant" ? 1.12 : this.visualStyle === "austere" ? 0.78 : 1;
    skyMat.color.setRGB((0.25 + day * 0.75 - storm + goldenHour * 0.12) * saturation, (0.28 + day * 0.72 - storm) * saturation, (0.4 + day * 0.6 - storm * 0.4 - goldenHour * 0.08) * saturation);
    const starMat = this.stars.material as THREE.PointsMaterial;
    const twinkle = 0.86 + Math.sin(this.clock.elapsedTime * 3.1) * 0.14;
    starMat.opacity = Math.max(0, 0.88 - day * 1.4) * twinkle;
    starMat.size = 0.33 + Math.sin(this.clock.elapsedTime * 2.3) * 0.05;

    // Winter aurora ribbons shimmer across clear northern night skies.
    const nightDepth = Math.max(0, 1 - day * 2.1);
    const showAurora = this.visualSeason === "Winter" && this.weather === "clear" && nightDepth > 0.15;
    this.aurora.visible = showAurora;
    if (showAurora) {
      this.aurora.position.copy(this.camera.position);
      this.aurora.rotation.y = Math.sin(this.clock.elapsedTime * 0.06) * 0.25;
      for (const child of this.aurora.children) {
        if (!(child instanceof THREE.Mesh)) continue;
        const idx = (child.userData.auroraIndex as number) ?? 0;
        const wave = 0.5 + 0.5 * Math.sin(this.clock.elapsedTime * (0.45 + idx * 0.12) + idx * 1.8);
        (child.material as THREE.MeshBasicMaterial).opacity = nightDepth * (0.12 + wave * 0.2);
      }
    }

    // Great Comet arches visibly across the sky during its apparition.
    const showComet = this.celestialEvent?.kind === "comet";
    this.comet.visible = showComet;
    if (showComet && this.celestialEvent) {
      const arc = this.celestialEvent.progress;
      const angle = -0.9 + arc * 1.8;
      const elevation = 42 + Math.sin(arc * Math.PI) * 58;
      this.comet.position.set(
        this.camera.position.x + Math.sin(angle) * 140,
        this.camera.position.y + elevation,
        this.camera.position.z - Math.cos(angle) * 140,
      );
      this.comet.lookAt(this.camera.position.x + Math.sin(angle + 0.3) * 140, this.camera.position.y + elevation + 8, this.camera.position.z - Math.cos(angle + 0.3) * 140);
    }

    const nightGlow = (1 - day) * (1 - day);
    const flicker = 0.92 + Math.sin(this.clock.elapsedTime * 5.2) * 0.08;
    for (const object of this.nightLights) {
      const material = object.material as THREE.MeshStandardMaterial;
      material.emissiveIntensity = (0.18 + nightGlow * 1.85 + (object.userData.shrineOrb ? 0.4 : 0)) * flicker;
    }
    const waterMat = this.water.mesh.material as THREE.MeshStandardMaterial;
    waterMat.color.set(day > 0.3 ? (this.weather === "storm" ? 0x0e5a62 : 0x14838a) : 0x0a2c38);
    this.sunLight.intensity = (0.15 + day * 2.95) * (this.weather === "storm" ? 0.55 : this.weather === "rain" ? 0.78 : 1);
    this.hemi.intensity = (0.12 + day * 0.32) * (this.weather === "clear" ? 1 : this.weather === "overcast" ? 0.91 : 0.82);
    this.fill.intensity = (0.05 + day * 0.18) * (this.weather === "storm" ? 0.4 : 1);
    this.renderer.toneMappingExposure = (0.72 + day * 0.42) * (this.weather === "storm" ? 0.88 : 1);
    const cloudTint = new THREE.Color(this.weather === "storm" ? 0x8a94a0 : this.weather === "rain" ? 0xc8d0d8 : this.weather === "overcast" ? 0xb4bfca : 0xfff4e4);
    if (goldenHour > 0 && this.weather === "clear") cloudTint.lerp(new THREE.Color(0xffb480), goldenHour * 0.65);
    this.clouds.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const mat = object.material as THREE.MeshStandardMaterial;
      mat.color.copy(cloudTint);
      mat.opacity = this.weather === "clear" ? 0.82 : this.weather === "overcast" ? 0.86 : 0.9;
    });
  }

  private goalTarget(): number {
    if (this.goal === "prosper") return 250 + (this.goalTier - 1) * 120;
    if (this.goal === "explore") return 3 + Math.floor((this.goalTier - 1) / 2);
    if (this.goal === "survive") return 20 + (this.goalTier - 1) * 4;
    if (this.goal === "knowledge") return 90 + (this.goalTier - 1) * 75;
    return 1 + Math.floor((this.goalTier - 1) / 2);
  }

  private goalLabel(): string {
    const target = this.goalTarget();
    if (this.goal === "prosper") return `Milestone: ${Math.floor(this.gold)} / ${target} gold`;
    if (this.goal === "explore") return `Milestone: ${this.playerIslands.size} / ${target} isles`;
    if (this.goal === "survive") return `Milestone: ${this.citizens().length} / ${target} people through winter`;
    if (this.goal === "knowledge") return `Milestone: ${Math.floor(this.technology)} / ${target} knowledge`;
    return `Milestone: ${this.tradeRoutes.size} / ${target} sea routes`;
  }

  private evaluateGoal(): void {
    const target = this.goalTarget();
    const complete =
      (this.goal === "prosper" && this.gold >= target) ||
      (this.goal === "explore" && this.playerIslands.size >= target) ||
      (this.goal === "survive" && this.citizens().length >= target && this.season === "Winter") ||
      (this.goal === "knowledge" && this.technology >= target) ||
      (this.goal === "network" && this.tradeRoutes.size >= target);
    if (!complete) return;
    const completed = this.goal;
    const cycle: CivilizationGoal[] = ["survive", "prosper", "explore", "knowledge", "network"];
    this.goal = cycle[(cycle.indexOf(completed) + 1) % cycle.length] ?? "prosper";
    this.goalTier += 1;
    if (!this.batchUpdating) {
      this.ambience.playMilestone();
      this.triggerCelebration();
    }
    this.setHint(`${completed === "network" ? "Trade-network" : completed[0].toUpperCase() + completed.slice(1)} milestone complete. The civilization enters chapter ${this.goalTier}.`);
  }

  private advanceCouncilOrder(): void {
    const next = this.directiveQueue[0];
    if (!next) return;
    const snap = this.civSnapshot();
    const ready =
      (this.directive === "food" && this.food >= Math.max(12, snap.people * 3)) ||
      (this.directive === "growth" && snap.people >= Math.max(8, snap.housing - 1)) ||
      (this.directive === "wealth" && (this.gold >= 90 || this.tradeRoutes.size > 0)) ||
      (this.directive === "culture" && this.mood >= 65) ||
      (this.directive === "frontier" && this.playerIslands.size >= 2) ||
      this.directive === "balanced";
    if (!ready) return;
    this.directiveQueue.shift();
    this.setDirective(next);
    this.setHint(`The council completed its first priority and is now turning to ${next}.`);
  }

  private computeOutlook(
    simulation: Readonly<import("./simulation/types.ts").SimulationSnapshot>,
    localFoodNeed: number,
    currentRegime: import("./simulation/climate.ts").ClimateRegime,
    regimeNote: string,
    activeCatastrophe: boolean | null | undefined,
    activePandemic: boolean | import("./simulation/types.ts").PandemicState | null,
    activeWar: boolean,
    activeAlien: boolean | import("./simulation/types.ts").AlienContactState | null,
  ): { outlook: string; cause: string } {
    if (activeCatastrophe && this.catastrophe) {
      const kind = this.catastrophe.kind;
      const label = kind === "earthquake" ? "Earthquake" : kind === "eruption" ? "Eruption" : kind === "meteorite" ? "Meteorite impact" : kind === "tsunami" ? "Tsunami" : "Locust swarm";
      return { outlook: `Catastrophe: ${label}`, cause: `A ${kind} is devastating the region. Institutional preparedness and resilience determine the damage.${regimeNote}` };
    }
    if (activePandemic)
      return { outlook: "Pandemic spreading", cause: `Disease is spreading through connected settlements. Health institutions and plague memory reduce mortality.${regimeNote}` };
    if (activeWar)
      return { outlook: "War in progress", cause: `Active conflict diverts labor and drains morale. Resolution comes through strength, exhaustion, or negotiation.${regimeNote}` };
    if (simulation.mortalityRisk > 0.48)
      return { outlook: "Demographic crisis", cause: `Scarcity, ecological stress, or disease is now affecting the population.${regimeNote}` };
    if (this.food < localFoodNeed * 0.55)
      return { outlook: "Food reserves are thinning", cause: `Production and stored staples are below the settlement's near-term needs.${regimeNote}` };
    if (simulation.migrationPressure > 0.42)
      return { outlook: "Households are looking outward", cause: `Crowding, remembered hardship, or weak local opportunity is increasing migration pressure.${regimeNote}` };
    if (simulation.ecology.disease > 0.48)
      return { outlook: "Public health is under strain", cause: `Dense settlement and stressed water create a disease burden; care institutions and waterworks help.${regimeNote}` };
    if (simulation.ecology.minerals < 0.2)
      return { outlook: "Mines are nearly exhausted", cause: `Local mineral deposits are spent; trade or new territory may be needed to sustain gold income.${regimeNote}` };
    if (simulation.ecology.minerals < 0.5)
      return { outlook: "Mineral yields are declining", cause: `Mining is drawing down deposits faster than geology can replenish them.${regimeNote}` };
    if (simulation.ecology.soil < 0.48 || simulation.ecology.water < 0.42)
      return { outlook: "The land is carrying a cost", cause: `Extraction and climate are weakening soil or water faster than they recover.${regimeNote}` };
    if (currentRegime === "dry" || currentRegime === "dry-cold")
      return { outlook: "The climate is drying", cause: currentRegime === "dry-cold" ? "Cold drought is stressing crops and morale." : "A dry decade is settling in." };
    if (currentRegime === "wet")
      return { outlook: "The climate is wetting", cause: "Wet years are favoring the fields." };
    if (activeAlien && simulation.alienContact) {
      const ac = simulation.alienContact;
      return { outlook: ac.phase === "interpretation" ? "A non-terrestrial signal is being interpreted" : `Alien contact: ${ac.outcome ?? "ongoing"}`, cause: "The archive is working to interpret an anomalous signal from beyond Tidelight." };
    }
    return { outlook: "Conditions are broadly stable", cause: "The council's current institutions, ecology, and stores are in a workable balance." };
  }

  private refreshHud(): void {
    if (this.batchUpdating) return;
    this.renderActivityLog();
    const demographics = computeDemographics(this.citizens());
    const generationReading = document.querySelector("#stat-generations");
    if (generationReading) generationReading.textContent = `${demographics.children} children · ${demographics.adults} working age · ${demographics.elders} elders`;
    const hour = hourFromDays(this.visualDays);
    const clock = `${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}`;
    const snap = this.civSnapshot();
    const sky =
      this.event === "drought"
        ? "Drought"
        : this.event === "festival"
          ? "Festival"
          : this.event === "ash"
            ? "Ashfall"
            : this.event === "trade"
              ? "Trade winds"
            : this.event === "migration"
                ? "Migration"
                : this.event === "flood"
                  ? "Flood"
                  : this.event === "wildfire"
                    ? "Wildfire"
            : this.weather === "clear"
              ? "Clear"
              : this.weather === "overcast"
                ? "Overcast"
                : this.weather === "rain"
                  ? "Rain"
                  : "Storm";
    const simulation = this.simulation.snapshot;
    const localFoodNeed = Math.max(1, snap.people * 2.5);
    const currentRegime = simulation.climate.regime;
    const regimeNote = currentRegime === "dry" ? " A dry decade is settling in."
      : currentRegime === "wet" ? " Wet years are favoring the fields."
      : currentRegime === "dry-cold" ? " Cold drought is stressing crops and morale."
      : "";
    const activeCatastrophe = this.catastrophe && !this.catastrophe.resolved;
    const activePandemic = simulation.pandemic && !simulation.pandemic.resolved;
    const activeWar = this.diplomacyMgr.activeWars.size > 0;
    const activeAlien = simulation.alienContact && (simulation.alienContact.phase === "interpretation" || simulation.alienContact.phase === "response");
    const crisisFlags: string[] = [];
    if (activeCatastrophe && this.catastrophe) {
      const kind = this.catastrophe.kind;
      crisisFlags.push(kind === "earthquake" ? "Quake" : kind === "eruption" ? "Eruption" : kind === "meteorite" ? "Impact" : kind === "tsunami" ? "Tsunami" : "Locusts");
    }
    if (activePandemic) crisisFlags.push("Plague");
    if (activeWar) crisisFlags.push("War");
    if (activeAlien) crisisFlags.push("Signal");
    if (simulation.diseaseOutbreak) crisisFlags.push("Epidemic");
    const skyWithFlags = crisisFlags.length > 0 ? `${sky} · ${crisisFlags.join(" · ")}` : sky;
    const now = { pandemic: !!activePandemic, war: activeWar, catastrophe: !!activeCatastrophe, alien: !!activeAlien, collapse: false };
    if (now.pandemic && !this.prevCrisisState.pandemic) {
      this.hud.showBanner("A plague spreads through the settlement", "crisis");
    } else if (now.war && !this.prevCrisisState.war) {
      this.hud.showBanner("War has broken out", "crisis");
    } else if (now.catastrophe && !this.prevCrisisState.catastrophe && this.catastrophe) {
      const label = this.catastrophe.kind === "earthquake" ? "An earthquake" : this.catastrophe.kind === "eruption" ? "A volcanic eruption" : this.catastrophe.kind === "meteorite" ? "A meteorite strike" : this.catastrophe.kind === "tsunami" ? "A tsunami" : "A locust swarm";
      this.hud.showBanner(`${label} strikes the region`, "crisis");
    } else if (now.alien && !this.prevCrisisState.alien) {
      this.hud.showBanner("An anomalous signal has been detected", "wonder");
    } else if (!now.pandemic && this.prevCrisisState.pandemic) {
      this.hud.showBanner("The plague has passed", "triumph");
    } else if (!now.war && this.prevCrisisState.war) {
      this.hud.showBanner("Peace has returned", "triumph");
    }
    this.prevCrisisState = now;
    const { outlook, cause } = this.computeOutlook(simulation, localFoodNeed, currentRegime, regimeNote, activeCatastrophe, activePandemic, activeWar, activeAlien);
    this.hud.refresh({
      year: yearFromDays(this.simDays), season: this.season, era: eraName(snap.people, snap.buildingTotal),
      goal: this.goalLabel(),
      clock: `${timeOfDay(hour)} ${clock}`, sky: skyWithFlags, day: dayOfSeason(this.simDays), gold: this.gold,
      food: this.food, wood: this.wood, mood: this.mood, people: snap.people,
      others: this.people.length - this.citizens().length, towns: this.societies.size, tradeRoutes: this.tradeRoutes.size, housing: snap.housing,
      technology: this.techLevel(),
      evolution: simulation.era,
      eraProgress: computeEraProgress(simulation.era, simulation.capabilities).percent,
      eraProgressDetail: computeEraProgress(simulation.era, simulation.capabilities).detail,
      capacity: simulation.populationCapacity,
      health: Math.round(simulation.health * 100),
      land: this.spacecraftMode ? Math.round(this.hullIntegrity) : Math.round(((simulation.ecology.soil + simulation.ecology.forest + simulation.ecology.fish) / 3) * 100),
      culture: `${simulation.culture.language.dialect} · ${simulation.culture.practices[0]?.name ?? "unsettled custom"} · BCD ${(simulation.bioculturalDiversity * 100).toFixed(0)}%`,
      outlook,
      cause,
      scenario: this.spacecraftMode ? "spacecraft" : "planet",
      flowBreakdown: simulation.flowBreakdown,
    });
    // Only clone chronicle checkpoints & events when the Trends/Society drawer is open
    // to avoid deep-cloning hundreds of snapshots on every HUD refresh.
    if (this.observerPanel.isOpen()) {
      this.observerPanel.update(this.buildObserverPanelData(simulation, snap.housing));
    }
    const blocs = computeCouncilBlocs(this.notables.getLiving(), simulation.institutions);
    this.atmosphereState = computeAtmosphereState({
      legitimacy: simulation.institutions.legitimacy,
      drought: simulation.climate.drought,
      disease: simulation.ecology.disease,
      majorityBloc: blocs[0]?.id ?? "commons",
      pandemicActive: Boolean(simulation.pandemic && !simulation.pandemic.resolved),
    });
    if (this.ecologyLens !== "normal") this.applyEcologyLens();
    if (this.citizens().length > 0 && this.food < 1) this.setHint("The village is hungry. Auto will try a farm or fishery.");
  }

  private cycleEcologyLens(): void {
    this.ecologyLens = nextEcologyLens(this.ecologyLens);
    const btn = document.querySelector<HTMLButtonElement>("#toggle-eco-lens");
    if (btn) {
      btn.textContent = ECOLOGY_LENS_LABELS[this.ecologyLens];
      btn.classList.toggle("active", this.ecologyLens !== "normal");
    }
    this.applyEcologyLens();
    this.setHint(ECOLOGY_LENS_HINTS[this.ecologyLens]);
  }

  private applyEcologyLens(): void {
    const snap = this.simulation.snapshot;
    const pandemicActive = Boolean(snap.pandemic && !snap.pandemic.resolved);
    for (const tile of this.tiles.values()) {
      this.applyEcologyLensToTile(tile, snap, pandemicActive);
    }
  }

  private applyEcologyLensToTile(
    tile: Tile,
    snap = this.simulation.snapshot,
    pandemicActive = Boolean(snap.pandemic && !snap.pandemic.resolved),
  ): void {
    const top = tile.topMat;
    if (this.ecologyLens === "normal") {
      if (typeof top.userData.baseColorHex === "number") {
        top.color.setHex(top.userData.baseColorHex);
      }
      return;
    }
    if (typeof top.userData.baseColorHex !== "number") {
      top.userData.baseColorHex = top.color.getHex();
    }
    const metric = tileEcologyMetric(this.ecologyLens, {
      q: tile.q,
      r: tile.r,
      coast: tile.coast,
      elevation: tile.scaleY * 0.4,
      hasBuilding: Boolean(tile.building),
      isFarmOrMine: tile.building === "farm" || tile.building === "mine" || tile.building === "lumber",
      isHub: tile.building === "market" || tile.building === "shrine" || tile.building === "hut",
      soil: snap.ecology.soil,
      water: snap.ecology.water,
      forest: snap.ecology.forest,
      disease: snap.ecology.disease,
      drought: snap.climate.drought,
      pandemicActive,
    });
    top.color.setHex(ecologyLensColorHex(this.ecologyLens, metric));
  }

  private buildObserverPanelData(
    simulation = this.simulation.snapshot,
    housing = this.civSnapshot().housing,
  ): import("./observer-panel").ObserverPanelData {
    return {
      year: yearFromDays(this.simDays),
      season: this.season,
      origin: this.origin,
      seed: this.manifest.config.seed,
      snapshot: simulation,
      demographics: computeDemographics(this.citizens()),
      housing,
      neighbors: buildNeighborSummaries(
        this.societies.values(),
        (id) => this.regionPeople(id).length,
        (id) => this.tradeRoutes.has(id),
      ),
      checkpoints: this.chronicle.getCheckpoints(),
      events: this.chronicle.getEvents(),
      spacecraftMode: this.spacecraftMode,
      notables: this.notables.getLiving(),
      ancestors: this.notables.getAncestors(),
      moonPhase: moonPhaseFromDays(this.simDays).name,
      celestialEvent: this.celestialEvent?.name ?? null,
      strata: this.strata.getLayers(),
      atmosphereMood: this.atmosphereState.moodLabel,
      atmosphereHex: this.atmosphereState.monumentAuraHex,
      decisionCasesCount: this.decisionCases.length,
    };
  }

  private exportChronicleMarkdown(panelData: import("./observer-panel").ObserverPanelData): void {
    downloadSagaMarkdown(panelData, {
      seed: this.manifest.config.seed,
      originTitle: this.originProfile.title,
      monumentRelics: this.monumentRelics,
    });
    this.setHint(`Exported World Chronicle Markdown for Year ${panelData.year} (Seed #${this.manifest.config.seed}).`);
  }

  private copySeedLink(): void {
    const shareUrl = seedQueryUrlFromConfig(this.manifest.config, window.location.href);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl).then(
        () => this.setHint(`Copied Seed #${this.manifest.config.seed} link to clipboard.`),
        () => this.setHint(`World Seed #${this.manifest.config.seed} link: ${shareUrl}`),
      );
    } else {
      this.setHint(`World Seed #${this.manifest.config.seed} link: ${shareUrl}`);
    }
  }

  private renderActivityLog(): void {
    const feed = document.querySelector("#activity-feed");
    if (!feed) return;
    feed.replaceChildren(
      ...this.activityLog.map((entry) => {
        const li = document.createElement("li");
        li.className = `feed-${entry.kind}`;
        const time = document.createElement("span");
        time.className = "feed-time";
        time.textContent = `Y${entry.year}`;
        li.append(time, document.createTextNode(` ${entry.message}`));
        return li;
      }),
    );
  }

  private setHint(text: string): void {
    if (!this.batchUpdating) this.hud.setHint(text);
    if (this.activityLog.length > 0 && this.activityLog[0]!.message === text) return;
    const kind = classifyChronicleEvent(text);
    const year = yearFromDays(this.simDays);
    this.activityLog.unshift({ message: text, kind, year, season: this.season });
    this.activityLog.splice(8);
    if (!this.batchUpdating) this.renderActivityLog();
    this.chronicle.record(
      this.simDays,
      kind,
      text,
      ["player", ...this.societies.keys()],
      { population: this.citizens().length, food: this.food, gold: this.gold, knowledge: this.technology, towns: this.societies.size },
    );
  }

  private followWorld(): void {
    const t = this.controls.target;
    this.water.mesh.position.x = t.x;
    this.water.mesh.position.z = t.z;
    this.skyDome.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
    this.clouds.position.x = t.x;
    this.clouds.position.z = t.z;
  }

  private updateScaleOfWorld(time: number): void {
    const distance = this.camera.position.distanceTo(this.controls.target);
    if (!this.spacecraftMode && this.observatoryView === "world" && !this.observerMove?.observatoryView && distance <= 5) {
      this.setObservatoryView("subatomic");
      return;
    }
    if (this.observatoryView === "subatomic" && distance > 20) {
      this.observatoryView = "world";
      this.cosmicMode = false;
      this.camera.near = 0.4;
      this.camera.far = 9000;
      this.camera.updateProjectionMatrix();
      this.restoreWorldVisibility();
      this.refreshViewReadout();
    }
    if (this.observatoryView === "subatomic") {
      this.cosmicMode = true;
      this.cosmos.group.visible = false;
      this.subatomic.group.visible = true;
      this.terrainChunks.group.visible = false;
      this.tileGroup.visible = false;
      this.roadGroup.visible = false;
      this.tradeGroup.visible = false;
      this.communicationGroup.visible = false;
      this.peopleGroup.visible = false;
      this.life.group.visible = false;
      this.clouds.visible = false;
      this.water.mesh.visible = false;
      this.subatomic.update(time);
      return;
    }
    this.subatomic.group.visible = false;
    if (this.spacecraftMode) {
      this.cosmicMode = false;
      this.cosmos.group.visible = false;
      this.terrainChunks.group.visible = false;
      this.tileGroup.visible = true;
      this.roadGroup.visible = true;
      this.tradeGroup.visible = true;
      this.communicationGroup.visible = false;
      this.peopleGroup.visible = true;
      this.spacecraft?.update(time);
      return;
    }
    if (this.observatoryView === "universe") {
      this.cosmicMode = true;
      this.cosmos.group.visible = true;
      this.cosmos.group.position.set(0, 0, 0);
      this.cosmos.group.children.forEach((child) => { child.visible = true; });
      this.cosmos.planet.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const material = object.material as THREE.Material & { opacity?: number };
        material.opacity = Number(material.userData.cosmicBaseOpacity ?? 1);
      });
      this.terrainChunks.group.visible = false;
      this.tileGroup.visible = false;
      this.roadGroup.visible = false;
      this.tradeGroup.visible = false;
      this.communicationGroup.visible = false;
      this.peopleGroup.visible = false;
      this.life.group.visible = false;
      this.clouds.visible = false;
      this.water.mesh.visible = false;
      this.cosmos.update(time, 1700);
      this.cosmos.planet.visible = true;
      this.updateAlienSignalBeacon(time);
      return;
    }
    const cosmic = this.observatoryView === "world" ? 0 : THREE.MathUtils.smoothstep(distance, 340, 680);
    this.cosmicMode = cosmic > 0.35;
    this.cosmos.group.visible = cosmic > 0.01;
    if (cosmic > 0.01) {
      this.cosmos.group.position.copy(this.controls.target);
      this.cosmos.group.children.forEach((child) => {
        if (child !== this.cosmos.planet) child.visible = cosmic > 0.62;
      });
      this.cosmos.planet.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const material = object.material as THREE.Material & { opacity?: number };
        const baseOpacity = Number(material.userData.cosmicBaseOpacity ?? 1);
        material.opacity = baseOpacity * cosmic;
        material.transparent = baseOpacity < 1 || cosmic < 0.999;
      });
      this.cosmos.update(time, distance);
    }
    this.tileGroup.visible = cosmic < 0.98;
    this.roadGroup.visible = cosmic < 0.98;
    this.tradeGroup.visible = cosmic < 0.98;
    this.communicationGroup.visible = cosmic < 0.98;
    this.peopleGroup.visible = cosmic < 0.98;
    this.life.group.visible = cosmic < 0.98;
    this.clouds.visible = cosmic < 0.75;
    this.water.mesh.visible = cosmic < 0.98;
  }

  private syncNotables(year: number): void {
    const result = this.notables.sync(this.citizens(), year, this.simulation.snapshot.era);
    this.syncNotableBeacons();
    for (const person of result.emerged) {
      if (year > 1) {
        this.setHint(`${person.name} rises to renown as ${person.title} (age ${person.age}).`);
      }
    }
    for (const ancestor of result.passed) {
      this.setHint(`${ancestor.name}, remembered as ${ancestor.title}, has passed into memory.`);
    }
  }

  private updateCelestialYear(year: number): void {
    if (this.spacecraftMode || this.celestialEvent) return;
    const event = rollCelestialEvent(this.simDays, this.gameRandom.next(), this.lastCelestialEventDay);
    if (!event) return;
    this.celestialEvent = event;
    this.lastCelestialEventDay = this.simDays;
    const knowledgeBonus = event.kind === "comet" ? 12 : 8;
    this.technology += knowledgeBonus;
    this.simulation.addKnowledge(knowledgeBonus);
    const cur = this.culturalInfluence.curiosity ?? 0.5;
    this.culturalInfluence.curiosity = Math.min(1, cur + 0.08);
    if (!this.batchUpdating) {
      this.ambience.playMilestone();
      this.triggerCelebration();
      this.hud.showBanner(
        event.kind === "comet"
          ? `Year ${year}: A Great Comet arcs across the night sky`
          : `Year ${year}: A Solar Eclipse darkens the islands`,
        "wonder",
      );
    }
    this.setHint(
      event.kind === "comet"
        ? "A Great Comet streaks across the heavens. Scholars gather to chart its path (+Curiosity, +Knowledge)."
        : "A Solar Eclipse hushes the settlement in twilight. Observers record the alignment (+Curiosity, +Knowledge).",
    );
  }

  private maybeTriggerDilemma(year: number): void {
    if (this.activeDilemma || year < this.nextDilemmaYear) return;
    const snap = this.simulation.snapshot;
    const dilemma = pickNextDilemma(
      {
        year,
        era: snap.era,
        population: this.citizens().length,
        food: this.food,
        knowledge: this.technology,
        disease: snap.ecology.disease,
        forest: snap.ecology.forest,
        minerals: snap.ecology.minerals,
        neighbors: this.societies.size,
        spacecraftMode: this.spacecraftMode,
      },
      this.seenDilemmas,
      this.gameRandom.next(),
    );
    if (!dilemma) return;
    this.seenDilemmas.add(dilemma.id);
    this.nextDilemmaYear = year + 16 + Math.floor(this.gameRandom.next() * 12);
    const duration = 18;
    this.activeDilemma = { dilemma, remaining: duration, duration };
    this.renderDilemmaCard(year);
  }

  private renderDilemmaCard(year: number): void {
    const card = document.querySelector<HTMLElement>("#dilemma-card");
    const active = this.activeDilemma;
    if (!card || !active) return;
    const eyebrow = document.querySelector<HTMLElement>("#dilemma-eyebrow");
    const title = document.querySelector<HTMLElement>("#dilemma-title");
    const prompt = document.querySelector<HTMLElement>("#dilemma-prompt");
    const optionsEl = document.querySelector<HTMLElement>("#dilemma-options");
    if (eyebrow) eyebrow.textContent = `Council Dilemma · Year ${year}`;
    if (title) title.textContent = active.dilemma.title;
    if (prompt) prompt.textContent = active.dilemma.prompt;
    if (optionsEl) {
      optionsEl.innerHTML = "";
      for (const option of active.dilemma.options) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dilemma-option";
        const backedBy = blocBackingForOption(option);
        const blocMeta = COUNCIL_BLOC_META[backedBy];
        const strong = document.createElement("strong");
        strong.textContent = option.label;
        const blocTag = document.createElement("em");
        blocTag.className = "dilemma-bloc-tag";
        blocTag.textContent = `Backed by ${blocMeta.name} bloc`;
        blocTag.style.color = blocMeta.color;
        const span = document.createElement("span");
        span.textContent = option.summary;
        btn.append(strong, blocTag, span);
        btn.addEventListener("click", () => this.resolveDilemma(option, false));
        optionsEl.appendChild(btn);
      }
    }
    card.classList.add("is-open");
    card.setAttribute("aria-hidden", "false");
  }

  private tickActiveDilemma(dt: number): void {
    if (!this.activeDilemma) return;
    this.activeDilemma.remaining = Math.max(0, this.activeDilemma.remaining - dt);
    const pct = (this.activeDilemma.remaining / this.activeDilemma.duration) * 100;
    const bar = document.querySelector<HTMLElement>("#dilemma-timer-bar");
    const text = document.querySelector<HTMLElement>("#dilemma-timer-text");
    if (bar) bar.style.width = `${pct.toFixed(1)}%`;
    if (text) text.textContent = `Council decides in ${Math.ceil(this.activeDilemma.remaining)}s`;
    if (this.activeDilemma.remaining <= 0) {
      this.autoResolveActiveDilemma();
    }
  }

  private autoResolveActiveDilemma(): void {
    if (!this.activeDilemma) return;
    const picked = chooseCouncilAutoOption(
      this.activeDilemma.dilemma,
      this.simulation.snapshot.culture.traits,
      this.directive,
    );
    this.resolveDilemma(picked, true);
  }

  private resolveDilemma(option: DilemmaOption, auto: boolean): void {
    const active = this.activeDilemma;
    if (!active) return;
    this.activeDilemma = null;
    const card = document.querySelector<HTMLElement>("#dilemma-card");
    card?.classList.remove("is-open");
    card?.setAttribute("aria-hidden", "true");

    const eff = option.effects;
    if (eff.food) this.food = Math.max(0, this.food + eff.food);
    if (eff.wood) this.wood = Math.max(0, this.wood + eff.wood);
    if (eff.gold) this.gold = Math.max(0, this.gold + eff.gold);
    const blocs = computeCouncilBlocs(this.notables.getLiving(), this.simulation.snapshot.institutions);
    const reaction = dilemmaBlocReaction(option, blocs);
    this.mood = Math.max(0, Math.min(100, this.mood + (eff.mood ?? 0) + reaction.moodDelta));
    if (eff.knowledge) {
      this.technology += eff.knowledge;
      this.simulation.addKnowledge(eff.knowledge);
    }
    if (eff.traits) {
      for (const [k, delta] of Object.entries(eff.traits) as [keyof CultureTraits, number][]) {
        const current = this.culturalInfluence[k] ?? 0.5;
        this.culturalInfluence[k] = Math.max(0, Math.min(1, current + delta));
      }
    }
    const practice = practiceFromDilemmaOption(option, this.simulation.snapshot.elapsedDays);
    if (practice) this.simulation.addPractice(practice);
    const relicKey = practice?.name ?? `${active.dilemma.id}-${option.id}`;
    if (!this.monumentRelics.includes(relicKey) && this.monumentRelics.length < 6) {
      this.monumentRelics.push(relicKey);
      this.eraMonument?.add(makeDilemmaRelic(relicKey, this.monumentRelics.length - 1));
    }
    this.recordStratum("dilemma", option.label, `${relicKey.replaceAll("-", " ")} relic`);
    this.simulation.setStores({ food: this.food, wood: this.wood, gold: this.gold });

    const actor = auto ? "The council resolved" : "Decree enacted on";
    const summaryText = `${actor} ${active.dilemma.title}: “${option.label}.” ${reaction.note}`;
    const snapNow = this.simulation.snapshot;
    this.decisionCases.push(createDecisionCaseRecord({
      year: yearFromDays(this.simDays),
      era: snapNow.era,
      dilemma: active.dilemma,
      option,
      autoResolved: auto,
      backedByBloc: reaction.backedBy,
      alignedWithMajority: reaction.alignedWithMajority,
      moodDelta: reaction.moodDelta,
      outcomeSummary: summaryText,
      population: this.citizens().length,
      legitimacy: snapNow.institutions.legitimacy,
      soil: snapNow.ecology.soil,
      forest: snapNow.ecology.forest,
      drought: snapNow.climate.drought,
      disease: snapNow.ecology.disease,
      blocs,
    }));
    this.setHint(summaryText);
    this.ambience.playMilestone();
    this.refreshHud();
  }

  private initQualityPreset(): void {
    let saved: string | null = null;
    try { saved = window.localStorage.getItem(QUALITY_STORAGE_KEY); } catch { /* ignore */ }
    if (saved) {
      this.applyQualityPreset(parseQuality(saved), false);
      return;
    }
    const gl = this.renderer.getContext();
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "") : String(gl.getParameter(gl.RENDERER) ?? "");
    const lowCpu = (navigator.hardwareConcurrency ?? 8) <= 4;
    if (isSoftwareRenderer(rendererName) || lowCpu) {
      this.applyQualityPreset("eco", false);
      this.setHint("CPU-friendly Eco graphics enabled automatically for smooth playback (click Quality to change).");
      return;
    }
    this.applyQualityPreset("balanced", false);
  }

  private applyQualityPreset(preset: GraphicsQuality, announce: boolean): void {
    this.qualityPreset = preset;
    const profile = QUALITY_PROFILES[preset];
    this.renderScale = profile.pixelRatioCap;
    this.renderer.shadowMap.enabled = profile.shadows;
    this.sunLight.castShadow = profile.shadows;
    this.bloom.enabled = profile.bloom;
    this.resize();
    const btn = document.querySelector<HTMLButtonElement>("#toggle-quality");
    if (btn) btn.textContent = `Quality: ${profile.label}`;
    try { window.localStorage.setItem(QUALITY_STORAGE_KEY, preset); } catch { /* ignore */ }
    if (announce) this.setHint(`Graphics quality set to ${profile.label}.`);
  }

  private initWelcomeToast(): void {
    const key = "tiny-civilization.welcomed.v1";
    const toast = document.querySelector<HTMLElement>("#welcome-toast");
    if (!toast) return;
    let seen = false;
    try { seen = window.localStorage.getItem(key) === "1"; } catch { /* ignore */ }
    if (seen) return;
    const dismiss = () => {
      toast.classList.remove("is-open");
      toast.setAttribute("aria-hidden", "true");
      try { window.localStorage.setItem(key, "1"); } catch { /* ignore */ }
    };
    toast.classList.add("is-open");
    toast.setAttribute("aria-hidden", "false");
    document.querySelector<HTMLButtonElement>("#dismiss-welcome")?.addEventListener("click", dismiss, { once: true });
    window.setTimeout(dismiss, 14_000);
  }

  private triggerCelebration(): void {
    const home = this.settlementHome("player");
    const origin = this.eraMonument ? this.monumentTarget : home ? this.tileTop(home) : this.controls.target;
    this.celebrations.trigger(origin);
  }

  private toggleAutoTour(): void {
    const active = this.tour.toggle();
    this.syncTourButton(active);
    if (active) {
      if (this.observatoryView !== "world") this.setObservatoryView("world");
      this.setHint("Cinematic Auto-Tour active. Drag, scroll, or press G to take back control.");
    } else {
      this.setHint("Auto-Tour paused.");
    }
  }

  private cancelAutoTour(): void {
    if (this.tour.stop()) {
      this.syncTourButton(false);
    }
  }

  private syncTourButton(active: boolean): void {
    const btn = document.querySelector<HTMLButtonElement>("#toggle-tour");
    if (!btn) return;
    btn.classList.toggle("active", active);
    btn.textContent = active ? "Tour: On" : "Tour";
    btn.setAttribute("aria-pressed", String(active));
  }

  private collectTourStops(): TourStop[] {
    const stops: TourStop[] = [];
    const home = this.settlementHome("player");
    if (home) {
      const p = this.tileTop(home);
      stops.push({ kind: "settlement", label: "Home Settlement", distance: 44, x: p.x, y: p.y, z: p.z });
    }
    if (this.eraMonument && this.monumentEra) {
      const info = ERA_MONUMENT_TITLES[this.monumentEra];
      stops.push({ kind: "monument", label: `${info.name} (${this.monumentEra})`, distance: 26, x: this.monumentTarget.x, y: this.monumentTarget.y, z: this.monumentTarget.z });
    }
    const livingNotable = this.notables.getLiving()[0];
    if (livingNotable) {
      const person = this.people.find((p) => p.id === livingNotable.id);
      if (person) {
        const pos = person.mesh.position;
        stops.push({ kind: "notable", label: `${livingNotable.name}, ${livingNotable.title}`, distance: 22, x: pos.x, y: pos.y, z: pos.z });
      }
    }
    for (const route of this.tradeRoutes.values()) {
      if (!route.boat.visible) continue;
      const pos = route.boat.position;
      stops.push({ kind: "ship", label: "Active Trade Ship", distance: 24, x: pos.x, y: pos.y, z: pos.z });
      break;
    }
    for (const society of this.societies.values()) {
      const sHome = this.settlementHome(society.islandId);
      if (!sHome) continue;
      const p = this.tileTop(sHome);
      stops.push({ kind: "neighbor", label: society.name, distance: 40, x: p.x, y: p.y, z: p.z });
      break;
    }
    return stops;
  }

  private tickAutoTour(dt: number): void {
    if (!this.tour.isActive() || this.observatoryView !== "world") return;
    // Gentle slow orbital drift around the current focus between stop glides.
    if (!this.observerMove) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.09);
      this.camera.position.copy(this.controls.target).add(offset);
    }
    const next = this.tour.tick(dt, this.collectTourStops());
    if (next) {
      this.frameObserver(new THREE.Vector3(next.x, next.y, next.z), next.distance);
      this.setHint(`Auto-Tour · ${next.label}`);
    }
  }

  private populateShortcutsDialog(): void {
    const lists = document.querySelectorAll<HTMLDListElement>("#shortcuts-dialog .shortcut-list");
    const groups: readonly ("camera" | "observatory")[] = ["camera", "observatory"];
    groups.forEach((group, idx) => {
      const list = lists[idx];
      if (!list) return;
      list.replaceChildren(
        ...visibleShortcutsByGroup(group).map((item) => {
          const row = document.createElement("div");
          const dt = document.createElement("dt");
          dt.textContent = item.displayKey;
          const dd = document.createElement("dd");
          dd.textContent = item.description;
          row.append(dt, dd);
          return row;
        }),
      );
    });
  }

  private syncNotableBeacons(): void {
    const living = new Map(this.notables.getLiving().map((n) => [n.id, n]));
    for (const person of this.people) {
      const notable = living.get(person.id);
      const existing = person.mesh.userData.notableBeacon as THREE.Mesh | undefined;
      if (notable && !existing) {
        const crest = makeDynastyBeacon(notable.generation ?? 1);
        person.mesh.add(crest);
        person.mesh.userData.notableBeacon = crest;
      } else if (!notable && existing) {
        person.mesh.remove(existing);
        this.disposeTileSubtree(existing);
        delete person.mesh.userData.notableBeacon;
      }
    }
  }

  private resize(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.bloom.setSize(width, height);
  }

  /** Catalog animated details once on creation instead of traversing the whole scene every frame. */
  private registerAnimatedObjects(root: THREE.Object3D): void {
    root.traverse((object) => {
      if (object.userData.sway) this.swaying.push(object);
      if (object.userData.smokeStack) this.smokeStacks.push(object);
      if (object.userData.shrineOrb) this.shrineOrbs.push(object);
      if (object instanceof THREE.Mesh && object.userData.nightLight) this.nightLights.push(object);
    });
  }

  private tuneQuality(dt: number): void {
    if (!QUALITY_PROFILES[this.qualityPreset].autoTune) return;
    this.qualityTimer += dt;
    this.qualityFrames += 1;
    if (this.qualityTimer < 2) return;
    const fps = this.qualityFrames / this.qualityTimer;
    this.qualityTimer = 0;
    this.qualityFrames = 0;
    if (fps < 22 && this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    }
    const maxCap = QUALITY_PROFILES[this.qualityPreset].pixelRatioCap;
    const next = fps < 36 ? Math.max(0.85, Number((this.renderScale - 0.15).toFixed(2))) : fps > 55 ? Math.min(maxCap, Number((this.renderScale + 0.1).toFixed(2))) : this.renderScale;
    if (next === this.renderScale) return;
    this.renderScale = next;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.renderScale));
    this.resize();
  }

  private loop = (): void => {
    if (!this.running) return;
    if (this.worldRun && performance.now() - this.lastRunRender < 500) { requestAnimationFrame(this.loop); return; }
    this.lastRunRender = performance.now();
    this.simulation.setStores({ food: this.food, wood: this.wood, gold: this.gold });
    const completed = this.simulation.drain();
    if (completed) {
      this.applySimulationSnapshot(completed);
      if (this.projectedCheckpointDay !== null && completed.elapsedDays >= this.projectedCheckpointDay) {
        this.captureChronicleCheckpoint();
        this.projectedCheckpointDay = null;
      }
      this.refreshHud();
    }
    const dt = Math.min(this.clock.getDelta(), 0.08);
    const time = this.clock.elapsedTime;
    const simDt = this.speed === 0 || this.worldRun ? 0 : dt * this.speed;

    this.advanceObserverMove(dt);
    this.moveObserverWithArrows(dt);
    this.tickAutoTour(dt);
    this.controls.update();
    this.followWorld();
    this.updateScaleOfWorld(time);
    this.ensureWorld();
    if (!this.spacecraftMode) {
      this.water.update(time);
      this.life.update(dt, time, this.controls.target, this.weather, this.visualSeason, daylight(hourFromDays(this.visualDays)));
    }
    if (this.selectionRing.visible) {
      const pulse = 1 + Math.sin(time * 3.4) * 0.04;
      this.selectionRing.scale.set(pulse, 1, pulse);
    }
    this.monumentGroup.visible = this.tileGroup.visible;
    if (this.eraMonument && this.monumentGroup.visible) {
      updateEraMonument(this.eraMonument, time, {
        hex: this.atmosphereState.monumentAuraHex,
        intensity: this.atmosphereState.monumentGlowIntensity,
      });
    }
    const nowMs = performance.now();
    for (const person of this.people) {
      const beacon = person.mesh.userData.notableBeacon as THREE.Mesh | undefined;
      if (beacon) {
        const highlighted = typeof beacon.userData.highlightUntil === "number" && nowMs < beacon.userData.highlightUntil;
        beacon.rotation.y = time * (highlighted ? 3.2 : 1.4);
        beacon.position.y = 0.66 + Math.sin(time * (highlighted ? 6.0 : 2.8) + person.phase) * (highlighted ? 0.08 : 0.045);
        const s = highlighted ? 1.45 + Math.sin(time * 9.0) * 0.2 : 1;
        beacon.scale.set(0.85 * s, 1.35 * s, 0.85 * s);
      }
    }
    this.celebrations.group.visible = this.tileGroup.visible;
    this.celebrations.update(dt, time);
    this.ambience.update(time, this.weather, this.spacecraftMode);
    this.tickActiveDilemma(dt);
    this.tuneQuality(dt);
    if (simDt > 0) {
      if (!this.spacecraftMode) {
        this.visualDays += dt / SECONDS_PER_DAY;
        this.weatherDays += dt / SECONDS_PER_DAY;
      }
      const nextVisualSeason = seasonFromDays(this.visualDays);
      if (nextVisualSeason !== this.visualSeason) {
        this.visualSeason = nextVisualSeason;
        this.applySeason(this.visualSeason);
      }
      this.tickWorld(simDt);
    }
    this.updateLighting();

    for (const cloud of this.clouds.children) {
      cloud.userData.angle += dt * (cloud.userData.speed as number) * 0.08;
      const radius = cloud.userData.radius as number;
      cloud.position.x = Math.cos(cloud.userData.angle) * radius;
      cloud.position.z = Math.sin(cloud.userData.angle) * radius;
    }

    const gust = this.weather === "storm" ? 0.12 : this.weather === "rain" ? 0.07 : 0.045;
    for (const object of this.swaying) {
      object.rotation.z = Math.sin(time * (this.weather === "storm" ? 2.4 : 1.2) + object.id) * gust;
    }
    const windDrift = this.weather === "storm" ? 0.24 : this.weather === "rain" ? 0.14 : 0.08;
    const winterBoost = this.visualSeason === "Winter" ? 1.35 : 1;
    const nightBoost = isNight(hourFromDays(this.visualDays)) ? 1.2 : 1;
    for (const object of this.smokeStacks) {
      const count = Math.max(1, object.children.length);
      for (const child of object.children) {
        const i = child.userData.smoke as number | undefined;
        if (i === undefined || !(child instanceof THREE.Mesh)) continue;
        const t = (time * 0.28 + i / count) % 1;
        child.position.set(
          t * windDrift + Math.sin(time * 0.9 + i * 1.4) * 0.05,
          t * 0.56,
          Math.cos(time * 0.7 + i * 1.1) * 0.04,
        );
        child.scale.setScalar(0.5 + t * 1.15);
        const mat = child.material as THREE.MeshStandardMaterial;
        mat.opacity = Math.min(0.46, Math.sin(t * Math.PI) * 0.34 * winterBoost * nightBoost);
        child.visible = true;
      }
    }
    if (!this.spacecraftMode) {
      const surf = 0.2 + Math.sin(time * 1.65) * 0.08;
      this.coastalFoamMat.opacity = this.weather === "storm" ? surf * 1.45 : surf;
    }

    for (let i = this.popIns.length - 1; i >= 0; i -= 1) {
      const pop = this.popIns[i];
      pop.t = Math.min(1, pop.t + dt * 3.4);
      const t = pop.t;
      const back = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
      pop.object.scale.setScalar(Math.max(0.01, back * pop.target));
      if (pop.t >= 1) this.popIns.splice(i, 1);
    }

    this.updatePeople(simDt, time);
    if (!this.spacecraftMode) this.updateAnimals(simDt, time);
    this.updateCommunicationLinks(time);
    for (const object of this.shrineOrbs) {
      object.rotation.y = time * 0.9;
      object.rotation.z = Math.sin(time) * 0.15;
    }

    if (!document.hidden) {
      const targetFps = QUALITY_PROFILES[this.qualityPreset].targetFps;
      const minFrameMs = targetFps < 60 ? 1000 / targetFps : 0;
      const nowRenderMs = performance.now();
      if (minFrameMs === 0 || nowRenderMs - this.lastRenderMs >= minFrameMs - 2) {
        this.lastRenderMs = nowRenderMs;
        if (this.bloom.enabled) {
          this.composer.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      }
    }
    requestAnimationFrame(this.loop);
  };
}

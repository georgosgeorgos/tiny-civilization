import { Game } from "./game";
import { configFromPrompt, configFromSearch } from "./config";
import { configFromLocation, dailyWorldConfig, presetById, seedQueryUrlFromConfig, shareableUrlFromConfig } from "./presets";
import { parseWorldSave, PENDING_LOAD_STORAGE_KEY } from "./world-save";
import "./style.css";

const canvas = document.querySelector<HTMLCanvasElement>("#scene");
if (!canvas) {
  throw new Error("Missing #scene canvas");
}

const setup = document.querySelector<HTMLDialogElement>("#setup");
const form = document.querySelector<HTMLFormElement>("#setup-form");
const start = () => {
  let pendingRaw: string | null = null;
  try {
    pendingRaw = window.sessionStorage.getItem(PENDING_LOAD_STORAGE_KEY);
    if (pendingRaw) window.sessionStorage.removeItem(PENDING_LOAD_STORAGE_KEY);
  } catch { /* ignore */ }
  if (pendingRaw) {
    try {
      const pendingSave = parseWorldSave(pendingRaw);
      const game = new Game(canvas, pendingSave.config);
      game.loadWorldFromJson(pendingRaw);
      return game;
    } catch { /* fall through to normal boot */ }
  }
  const config = configFromLocation(window.location.search, window.location.hash);
  const url = new URL(window.location.href);
  if (!url.searchParams.has("seed") && !url.hash.includes("seed=")) {
    url.searchParams.set("seed", String(config.seed));
    window.history.replaceState(null, "", url);
  }
  return new Game(canvas, config);
};
// A civilization should be observable immediately; setup is an optional new-world action.
start();

const header = document.querySelector<HTMLElement>(".hud-top");
if (header) {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--observer-top", `${header.getBoundingClientRect().bottom + 8}px`);
  }).observe(header);
}

document.querySelector("#new-world")?.addEventListener("click", () => setup?.showModal());
document.querySelector("#daily-world")?.addEventListener("click", () => {
  window.location.href = seedQueryUrlFromConfig(dailyWorldConfig(), window.location.href);
});
document.querySelector("#setup-cancel")?.addEventListener("click", () => setup?.close());

const choiceCopy: Record<string, Record<string, string>> = {
  origin: { camp: "A small camp", farmers: "A farmers’ village", city: "An established city", spacecraft: "A deep-space habitat" },
  archetype: { continental: "on a connected continent", archipelago: "among an archipelago", shattered: "on a shattered world", frontier: "at a wild frontier" },
  goal: { prosper: "seeking prosperity.", survive: "determined to endure.", explore: "looking to connect distant settlements." },
};

function refreshScenarioSummary(): void {
  if (!form) return;
  const data = new FormData(form);
  const summary = document.querySelector("#scenario-summary");
  if (summary) summary.textContent = `${choiceCopy.origin[String(data.get("origin"))] ?? "A new society"} ${choiceCopy.archetype[String(data.get("archetype"))] ?? "in an unknown place"}, ${choiceCopy.goal[String(data.get("goal"))] ?? "seeking a future."}`;
}

function selectChoice(button: HTMLButtonElement, clearPresets = true): void {
  if (!form) return;
  const field = button.dataset.choice;
  const value = button.dataset.value;
  if (!field || !value) return;
  const input = form.querySelector<HTMLInputElement>(`input[name="${field}"]`);
  if (!input) return;
  input.value = value;
  form.querySelectorAll<HTMLButtonElement>(`[data-choice="${field}"]`).forEach((candidate) => {
    const selected = candidate === button;
    candidate.classList.toggle("is-selected", selected);
    candidate.setAttribute("aria-pressed", String(selected));
  });
  if (clearPresets) {
    form.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((p) => p.classList.remove("is-selected"));
  }
  refreshScenarioSummary();
}

form?.querySelectorAll<HTMLButtonElement>("[data-choice]").forEach((button) => button.addEventListener("click", () => selectChoice(button)));
form?.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    const preset = presetById(button.dataset.preset ?? "");
    if (!preset || !form) return;
    form.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((other) => other.classList.toggle("is-selected", other === button));
    const pairs: [string, string][] = [
      ["origin", preset.config.origin],
      ["archetype", preset.config.archetype],
      ["goal", preset.config.goal],
    ];
    for (const [field, value] of pairs) {
      const choice = form.querySelector<HTMLButtonElement>(`[data-choice="${field}"][data-value="${value}"]`);
      if (choice) selectChoice(choice, false);
    }
    const setField = (name: string, value: string) => {
      const el = form.querySelector<HTMLSelectElement | HTMLInputElement>(`[name="${name}"]`);
      if (el) el.value = value;
    };
    setField("resources", preset.config.resources);
    setField("temperament", preset.config.temperament);
    setField("technology", preset.config.technology);
    setField("style", preset.config.visualStyle);
    setField("speed", String(preset.config.speed));
    setField("seed", String(preset.config.seed));
  });
});
document.querySelector<HTMLButtonElement>("#setup-surprise")?.addEventListener("click", () => {
  const options: Record<string, string[]> = { origin: ["camp", "farmers", "city", "spacecraft"], archetype: ["continental", "archipelago", "shattered", "frontier"], goal: ["prosper", "survive", "explore"] };
  for (const [field, values] of Object.entries(options)) {
    const value = values[Math.floor(Math.random() * values.length)] as string;
    const choice = form?.querySelector<HTMLButtonElement>(`[data-choice="${field}"][data-value="${value}"]`);
    if (choice) selectChoice(choice);
  }
});
refreshScenarioSummary();
form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const rawSeed = String(data.get("seed") ?? "").trim();
  const parsedSeed = rawSeed && Number.isSafeInteger(Number(rawSeed)) && Number(rawSeed) > 0 ? Number(rawSeed) >>> 0 : Math.floor(Math.random() * 2_147_483_647);
  const base = configFromSearch(new URLSearchParams({
    resources: String(data.get("resources")), temperament: String(data.get("temperament")),
    goal: String(data.get("goal")), auto: "on", speed: String(data.get("speed")),
    technology: String(data.get("technology")),
    origin: String(data.get("origin")),
    archetype: String(data.get("archetype")),
    style: String(data.get("style")),
    seed: String(parsedSeed),
  }).toString());
  const config = configFromPrompt(String(data.get("world-prompt")), base);
  window.history.replaceState(null, "", shareableUrlFromConfig(config, window.location.href));
  window.location.reload();
});

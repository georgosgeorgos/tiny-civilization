import type { ResourceBreakdown } from "./simulation/types.ts";

export type CivHudState = {
  year: number;
  season: string;
  era: string;
  goal: string;
  clock: string;
  sky: string;
  day: number;
  gold: number;
  food: number;
  wood: number;
  mood: number;
  people: number;
  others: number;
  towns: number;
  tradeRoutes: number;
  housing: number;
  technology: number;
  evolution: string;
  eraProgress?: number;
  eraProgressDetail?: string;
  capacity: number;
  health: number;
  land: number;
  culture: string;
  outlook: string;
  cause: string;
  scenario?: "planet" | "spacecraft";
  flowBreakdown?: { food: ResourceBreakdown; wood: ResourceBreakdown; gold: ResourceBreakdown };
};

/** Keeps presentation concerns out of the simulation loop. */
export class Hud {
  private readonly hint = document.querySelector<HTMLElement>("#hint");
  private readonly turn = document.querySelector<HTMLElement>("#stat-turn");
  private readonly goal = document.querySelector<HTMLElement>("#stat-goal");
  private readonly gold = document.querySelector<HTMLElement>("#stat-gold");
  private readonly food = document.querySelector<HTMLElement>("#stat-food");
  private readonly wood = document.querySelector<HTMLElement>("#stat-wood");
  private readonly mood = document.querySelector<HTMLElement>("#stat-mood");
  private readonly people = document.querySelector<HTMLElement>("#stat-people");
  private readonly towns = document.querySelector<HTMLElement>("#stat-isles");
  private readonly trade = document.querySelector<HTMLElement>("#stat-trade");
  private readonly technology = document.querySelector<HTMLElement>("#stat-tech");
  private readonly evolution = document.querySelector<HTMLElement>("#stat-evolution");
  private readonly health = document.querySelector<HTMLElement>("#stat-health");
  private readonly land = document.querySelector<HTMLElement>("#stat-land");
  private readonly culture = document.querySelector<HTMLElement>("#stat-culture");
  private readonly outlook = document.querySelector<HTMLElement>("#system-outlook");
  private readonly cause = document.querySelector<HTMLElement>("#system-cause");

  private readonly banner = document.querySelector<HTMLElement>("#event-banner");
  private bannerTimeout = 0;

  setHint(text: string): void {
    if (this.hint) this.hint.textContent = text;
  }

  showBanner(text: string, category: string): void {
    if (!this.banner) return;
    this.banner.textContent = text;
    this.banner.className = `hud event-banner event-${category}`;
    this.banner.style.display = "block";
    window.clearTimeout(this.bannerTimeout);
    this.bannerTimeout = window.setTimeout(() => {
      this.banner!.style.display = "none";
    }, 4500);
  }

  refresh(state: CivHudState): void {
    if (this.turn) {
      this.turn.textContent = `Year ${state.year} · ${state.season} · ${state.era}`;
      this.turn.title = `${state.clock} · ${state.sky} · Day ${state.day}`;
    }
    if (this.goal) this.goal.textContent = state.goal;
    const spacecraft = state.scenario === "spacecraft";
    const bd = state.flowBreakdown;
    this.setResource(this.gold, spacecraft ? "Research" : "Gold", state.gold, Math.min(100, state.gold / 1.4), bd?.gold);
    this.setResource(this.food, spacecraft ? "Nutrients" : "Food", state.food, Math.min(100, state.food / Math.max(1, state.people * 3) * 100), bd?.food);
    this.setResource(this.wood, spacecraft ? "Materials" : "Wood", state.wood, Math.min(100, state.wood / 0.9), bd?.wood);
    this.setResource(this.mood, "Mood", state.mood, state.mood);
    if (this.people) {
      const residents = state.others > 0 ? `${state.people} · ${state.others} abroad` : String(state.people);
      this.people.textContent = `People ${residents} / ${state.housing}`;
      this.people.classList.toggle("warning", state.people > state.housing);
    }
    if (this.towns) this.towns.textContent = `Towns ${state.towns}`;
    if (this.trade) this.trade.textContent = `Routes ${state.tradeRoutes}`;
    if (this.technology) this.technology.textContent = `Tech ${state.technology}`;
    if (this.evolution) {
      this.evolution.textContent = `${state.evolution} · cap ${state.capacity}`;
      if (state.eraProgress !== undefined) {
        this.evolution.style.setProperty("--level", `${Math.max(0, Math.min(100, state.eraProgress))}%`);
      }
      if (state.eraProgressDetail) this.evolution.title = state.eraProgressDetail;
    }
    if (this.culture) this.culture.textContent = state.culture;
    if (this.outlook) this.outlook.textContent = state.outlook;
    if (this.cause) this.cause.textContent = state.cause;
    this.setResource(this.health, "Health", state.health, state.health);
    this.setResource(this.land, spacecraft ? "Hull" : "Land", state.land, state.land);
  }

  private setResource(element: HTMLElement | null, label: string, value: number, level: number, breakdown?: ResourceBreakdown): void {
    if (!element) return;
    element.textContent = `${label} ${Math.floor(value)}`;
    element.style.setProperty("--level", `${Math.max(0, Math.min(100, level))}%`);
    element.classList.toggle("warning", level < 25);
    if (breakdown) {
      const parts: string[] = [];
      if (breakdown.production > 0.01) parts.push(`+${breakdown.production.toFixed(1)} production`);
      if (breakdown.consumption > 0.01) parts.push(`-${breakdown.consumption.toFixed(1)} consumption`);
      if (breakdown.spoilage > 0.01) parts.push(`-${breakdown.spoilage.toFixed(1)} spoilage`);
      if (breakdown.maintenance > 0.01) parts.push(`-${breakdown.maintenance.toFixed(1)} upkeep`);
      element.title = parts.length > 0 ? parts.join(", ") : "";
    }
  }
}

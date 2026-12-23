import type { BehavioralStrategy } from "./simulation/households.ts";

export type NotableCandidate = {
  id: string;
  name: string;
  age: number;
  role: string;
  strategy: BehavioralStrategy;
  knowledgeCarrier: readonly string[];
};

export type NotableCitizen = {
  id: string;
  name: string;
  title: string;
  role: string;
  age: number;
  notedYear: number;
  story: string;
  techniques: string[];
  living: boolean;
  passedYear?: number;
  house?: string;
  generation?: number;
  ethos?: { cooperation: number; reserve: number; stewardship: number };
};

export function titleForCitizen(person: NotableCandidate): string {
  if (person.knowledgeCarrier.length > 0) return "Keeper of Lore";
  if (person.age >= 58) return "Elder Chronicler";
  if (person.role === "keeper") return "Shrine Keeper";
  if (person.role === "smith" || person.role === "miner") return "Master Artificer";
  if (person.role === "merchant" || person.role === "fisher") return "Sea Wayfarer";
  if (person.strategy.curiosity >= 0.65) return "Star-Watcher";
  if (person.strategy.stewardship >= 0.65) return "Land Steward";
  if (person.strategy.cooperation >= 0.65) return "Council Voice";
  return "Hearth-Builder";
}

function storyForCitizen(person: NotableCandidate, title: string, era: string, house: string, generation: number): string {
  const lineagePrefix = generation > 1 ? `Gen ${generation} of ${house} — ` : "";
  if (person.knowledgeCarrier.length > 0) {
    const tech = person.knowledgeCarrier[0]!.replaceAll("-", " ");
    return `${lineagePrefix}${title} guarding the craft of ${tech} in the ${era} era.`;
  }
  if (person.age >= 58) {
    return `${lineagePrefix}${title} whose memory spans generations of the ${era} era.`;
  }
  if (person.role === "merchant" || person.role === "fisher") {
    return `${lineagePrefix}${title} charting coastal currents and distant harbors.`;
  }
  if (person.role === "smith" || person.role === "miner") {
    return `${lineagePrefix}${title} shaping tools and stone for the growing settlement.`;
  }
  if (person.role === "keeper") {
    return `${lineagePrefix}${title} tending shared rites and seasonal festivals.`;
  }
  return `${lineagePrefix}${title} anchoring the community through the ${era} era.`;
}

function scoreCandidate(person: NotableCandidate): number {
  return (
    person.knowledgeCarrier.length * 40 +
    (person.age >= 55 ? 22 : person.age >= 25 ? 12 : 2) +
    (person.role !== "villager" ? 10 : 0) +
    (person.strategy.curiosity + person.strategy.stewardship + person.strategy.cooperation) * 10
  );
}

/**
 * Tracks a small roster of living notable citizens and honored ancestors so
 * observers can follow real individuals across generations.
 */
export class NotableRegistry {
  private readonly living = new Map<string, NotableCitizen>();
  private readonly ancestors: NotableCitizen[] = [];
  private readonly maxLiving = 4;
  private readonly maxAncestors = 4;

  sync(
    citizens: readonly NotableCandidate[],
    year: number,
    era: string,
  ): { emerged: NotableCitizen[]; passed: NotableCitizen[] } {
    const byId = new Map(citizens.map((c) => [c.id, c]));
    const emerged: NotableCitizen[] = [];
    const passed: NotableCitizen[] = [];

    // Update living notables or move departed ones to honored ancestors.
    for (const [id, record] of [...this.living.entries()]) {
      const current = byId.get(id);
      if (!current) {
        const memorial: NotableCitizen = {
          ...record,
          living: false,
          passedYear: year,
          story: `Remembered as ${record.title} (Y${record.notedYear}–Y${year}).`,
        };
        this.living.delete(id);
        this.ancestors.unshift(memorial);
        if (this.ancestors.length > this.maxAncestors) this.ancestors.length = this.maxAncestors;
        passed.push(memorial);
      } else {
        const house = record.house ?? `House ${record.name.split(/\s+/)[0]}`;
        const generation = record.generation ?? 1;
        record.age = Math.floor(current.age);
        record.role = current.role;
        record.title = titleForCitizen(current);
        record.techniques = [...current.knowledgeCarrier];
        record.house = house;
        record.generation = generation;
        record.ethos = {
          cooperation: Math.round(current.strategy.cooperation * 100),
          reserve: Math.round(current.strategy.reserve * 100),
          stewardship: Math.round(current.strategy.stewardship * 100),
        };
        record.story = storyForCitizen(current, record.title, era, house, generation);
      }
    }

    // Promote new notable adults when slots are open, continuing honored dynasties when an ancestor has passed.
    if (this.living.size < this.maxLiving) {
      const activeHouses = new Set([...this.living.values()].map((c) => c.house).filter(Boolean));
      const candidates = citizens
        .filter((c) => c.age >= 18 && !this.living.has(c.id))
        .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
      for (const candidate of candidates) {
        if (this.living.size >= this.maxLiving) break;
        const title = titleForCitizen(candidate);
        const inheritable = this.ancestors.find((a) => a.house && !activeHouses.has(a.house));
        const house = inheritable?.house ?? `House ${candidate.name.split(/\s+/)[0]}`;
        const generation = inheritable ? (inheritable.generation ?? 1) + 1 : 1;
        activeHouses.add(house);
        const record: NotableCitizen = {
          id: candidate.id,
          name: candidate.name,
          title,
          role: candidate.role,
          age: Math.floor(candidate.age),
          notedYear: year,
          story: storyForCitizen(candidate, title, era, house, generation),
          techniques: [...candidate.knowledgeCarrier],
          living: true,
          house,
          generation,
          ethos: {
            cooperation: Math.round(candidate.strategy.cooperation * 100),
            reserve: Math.round(candidate.strategy.reserve * 100),
            stewardship: Math.round(candidate.strategy.stewardship * 100),
          },
        };
        this.living.set(candidate.id, record);
        emerged.push(record);
      }
    }

    return { emerged, passed };
  }

  getLiving(): NotableCitizen[] {
    return [...this.living.values()].sort((a, b) => b.age - a.age);
  }

  getAncestors(): NotableCitizen[] {
    return [...this.ancestors];
  }

  findById(id: string): NotableCitizen | undefined {
    return this.living.get(id);
  }

  clear(): void {
    this.living.clear();
    this.ancestors.length = 0;
  }

  exportState(): { living: NotableCitizen[]; ancestors: NotableCitizen[] } {
    return {
      living: this.getLiving().map((c) => ({ ...c, techniques: [...c.techniques] })),
      ancestors: this.getAncestors().map((c) => ({ ...c, techniques: [...c.techniques] })),
    };
  }

  importState(data: { living: readonly NotableCitizen[]; ancestors: readonly NotableCitizen[] }): void {
    this.clear();
    for (const citizen of data.living.slice(0, this.maxLiving)) {
      this.living.set(citizen.id, { ...citizen, techniques: [...citizen.techniques], living: true });
    }
    for (const ancestor of data.ancestors.slice(0, this.maxAncestors)) {
      this.ancestors.push({ ...ancestor, techniques: [...ancestor.techniques], living: false });
    }
  }
}

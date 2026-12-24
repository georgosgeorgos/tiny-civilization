import type { DilemmaOption } from "./dilemmas.ts";
import type { NotableCitizen } from "./notables.ts";
import type { InstitutionState } from "./simulation/institutions.ts";

export type CouncilBlocId = "commons" | "guild" | "stewards";

export type CouncilBlocSummary = {
  id: CouncilBlocId;
  name: string;
  color: string;
  share: number;
  isMajority: boolean;
  dynasties: string[];
};

export const COUNCIL_BLOC_META: Record<CouncilBlocId, { name: string; color: string }> = {
  commons: { name: "Commons", color: "#7cc4ff" },
  guild: { name: "Guild", color: "#f0c96e" },
  stewards: { name: "Stewards", color: "#7ce0c2" },
};

/** Align a living Notable Citizen/Dynasty to one of the three Rival Council Blocs via inherited ethos. */
export function blocForCitizen(citizen: NotableCitizen): CouncilBlocId {
  if (citizen.ethos) {
    const { cooperation, reserve, stewardship } = citizen.ethos;
    if (stewardship >= cooperation && stewardship >= reserve) return "stewards";
    if (reserve >= cooperation && reserve >= stewardship) return "guild";
    return "commons";
  }
  if (citizen.role === "merchant" || citizen.role === "smith" || citizen.role === "miner") return "guild";
  if (citizen.role === "keeper" || citizen.role === "farmer" || citizen.role === "grower") return "stewards";
  return "commons";
}

/** Compute live Rival Council Bloc influence shares (summing to 100%) and aligned Notable Dynasties. */
export function computeCouncilBlocs(
  notables: readonly NotableCitizen[],
  institutions: InstitutionState,
): CouncilBlocSummary[] {
  const forms = new Set(institutions.forms);
  const legitimacy = Number.isFinite(institutions.legitimacy) ? Math.max(0, Math.min(1, institutions.legitimacy)) : 0.5;
  const inequality = Number.isFinite(institutions.inequality) ? Math.max(0, Math.min(1, institutions.inequality)) : 0.25;
  const weights: Record<CouncilBlocId, number> = {
    commons: 1 + (forms.has("commons") ? 1.4 : 0) + (forms.has("council") ? 0.9 : 0) + legitimacy * 0.6,
    guild: 1 + (forms.has("guild") ? 1.5 : 0) + (forms.has("archive") ? 0.6 : 0) + (forms.has("faction") ? 0.8 : 0) + inequality * 1.1,
    stewards: 1 + (forms.has("sanctuary") ? 1.2 : 0) + (forms.has("elders") ? 1.0 : 0) + (forms.has("maintenance") ? 1.0 : 0) + (forms.has("watch") ? 0.5 : 0),
  };

  const dynasties: Record<CouncilBlocId, string[]> = {
    commons: [],
    guild: [],
    stewards: [],
  };

  for (const citizen of notables) {
    if (!citizen.living) continue;
    const bloc = blocForCitizen(citizen);
    weights[bloc] += 1.25;
    dynasties[bloc].push(citizen.house ?? citizen.name);
  }

  const total = weights.commons + weights.guild + weights.stewards;
  const ids: CouncilBlocId[] = ["commons", "guild", "stewards"];
  const rawShares = ids.map((id) => ({ id, exact: (weights[id] / Math.max(0.0001, total)) * 100 }));
  const floors = rawShares.map((s) => ({ ...s, share: Math.floor(s.exact), rem: s.exact - Math.floor(s.exact) }));
  let remainder = 100 - floors.reduce((sum, item) => sum + item.share, 0);
  const byRem = [...floors].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < remainder; i += 1) {
    byRem[i % byRem.length]!.share += 1;
  }

  const maxShare = Math.max(...floors.map((f) => f.share));
  let majorityAssigned = false;

  return floors
    .map((f) => {
      const isMajority = !majorityAssigned && f.share === maxShare;
      if (isMajority) majorityAssigned = true;
      return {
        id: f.id,
        name: COUNCIL_BLOC_META[f.id].name,
        color: COUNCIL_BLOC_META[f.id].color,
        share: f.share,
        isMajority,
        dynasties: dynasties[f.id],
      };
    })
    .sort((a, b) => b.share - a.share);
}

/** Determine which Rival Council Bloc backs a given Historical Dilemma option via weighted trait/directive scoring. */
export function blocBackingForOption(option: DilemmaOption): CouncilBlocId {
  const scores: Record<CouncilBlocId, number> = { commons: 0, guild: 0, stewards: 0 };
  for (const t of option.affinity.traits) {
    if (t === "cooperation") scores.commons += 2;
    else if (t === "stewardship" || t === "resilience") scores.stewards += 2;
    else if (t === "mobility" || t === "curiosity") scores.guild += 2;
  }
  for (const d of option.affinity.directives) {
    if (d === "food" || d === "balanced") scores.commons += 1.2;
    else if (d === "culture") scores.stewards += 1.2;
    else if (d === "wealth" || d === "growth" || d === "frontier") scores.guild += 1.2;
  }
  if (scores.commons >= scores.stewards && scores.commons >= scores.guild) return "commons";
  if (scores.stewards >= scores.guild) return "stewards";
  return "guild";
}

export type DilemmaBlocReaction = {
  backedBy: CouncilBlocId;
  blocName: string;
  alignedWithMajority: boolean;
  moodDelta: number;
  note: string;
};

/** Compute a bounded political reaction when enacting a dilemma option relative to the majority Council Bloc. */
export function dilemmaBlocReaction(
  option: DilemmaOption,
  blocs: readonly CouncilBlocSummary[],
): DilemmaBlocReaction {
  const backedBy = blocBackingForOption(option);
  const blocName = COUNCIL_BLOC_META[backedBy].name;
  const majority = blocs.find((b) => b.isMajority) ?? blocs[0];
  const alignedWithMajority = !majority || majority.id === backedBy;
  if (alignedWithMajority) {
    return {
      backedBy,
      blocName,
      alignedWithMajority: true,
      moodDelta: 4,
      note: `Backed by majority ${blocName} bloc (+4 mood).`,
    };
  }
  return {
    backedBy,
    blocName,
    alignedWithMajority: false,
    moodDelta: -4,
    note: `${blocName} decree overruled majority ${majority.name} bloc (-4 mood).`,
  };
}

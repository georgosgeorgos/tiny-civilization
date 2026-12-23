export type MoonPhaseName =
  | "New Moon"
  | "Waxing Crescent"
  | "First Quarter"
  | "Waxing Gibbous"
  | "Full Moon"
  | "Waning Gibbous"
  | "Last Quarter"
  | "Waning Crescent";

export type MoonPhase = {
  name: MoonPhaseName;
  /** 0 = new moon, 1 = full moon. */
  illumination: number;
  /** Normalized lunar cycle position in [0, 1). */
  cycle: number;
};

export type CelestialEventKind = "none" | "comet" | "eclipse";

export type CelestialEventState = {
  kind: CelestialEventKind;
  name: string;
  startDay: number;
  endDay: number;
  /** 0..1 progress across the event window. */
  progress: number;
};

const LUNAR_CYCLE_DAYS = 3.2;

const PHASE_NAMES: readonly MoonPhaseName[] = [
  "New Moon",
  "Waxing Crescent",
  "First Quarter",
  "Waxing Gibbous",
  "Full Moon",
  "Waning Gibbous",
  "Last Quarter",
  "Waning Crescent",
];

export function moonPhaseFromDays(days: number): MoonPhase {
  const cycle = ((days % LUNAR_CYCLE_DAYS) + LUNAR_CYCLE_DAYS) % LUNAR_CYCLE_DAYS / LUNAR_CYCLE_DAYS;
  const illumination = 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
  const index = Math.floor(((cycle + 1 / 16) % 1) * 8) % 8;
  return {
    name: PHASE_NAMES[index]!,
    illumination,
    cycle,
  };
}

/** Deterministically roll whether a rare celestial spectacle occurs this year. */
export function rollCelestialEvent(
  simDays: number,
  roll: number,
  lastEventDay: number,
): CelestialEventState | null {
  // Keep rare spectacles meaningful: at least 22 years (264 days) between events.
  if (simDays - lastEventDay < 264) return null;
  if (roll < 0.025) {
    return {
      kind: "comet",
      name: "Great Comet",
      startDay: simDays,
      endDay: simDays + 9.6, // ~0.8 simulation years
      progress: 0,
    };
  }
  if (roll < 0.042) {
    return {
      kind: "eclipse",
      name: "Solar Eclipse",
      startDay: simDays,
      endDay: simDays + 1.5,
      progress: 0,
    };
  }
  return null;
}

export function advanceCelestialEvent(
  event: CelestialEventState | null,
  simDays: number,
): CelestialEventState | null {
  if (!event || event.kind === "none") return null;
  if (simDays >= event.endDay) return null;
  const span = Math.max(0.001, event.endDay - event.startDay);
  return {
    ...event,
    progress: Math.max(0, Math.min(1, (simDays - event.startDay) / span)),
  };
}

export type TourStopKind = "settlement" | "monument" | "notable" | "ship" | "neighbor";

export type TourStop = {
  kind: TourStopKind;
  label: string;
  distance: number;
  x: number;
  y: number;
  z: number;
};

/**
 * Pure state machine for the Cinematic Auto-Tour camera mode.
 * Glides smoothly between living points of interest and yields immediately on manual input.
 */
export class AutoTourController {
  private active = false;
  private elapsed = 0;
  private cursor = 0;
  private readonly intervalSeconds: number;

  constructor(intervalSeconds = 9.5) {
    this.intervalSeconds = intervalSeconds;
  }

  isActive(): boolean {
    return this.active;
  }

  start(): void {
    this.active = true;
    this.elapsed = this.intervalSeconds; // trigger first stop immediately
  }

  stop(): boolean {
    if (!this.active) return false;
    this.active = false;
    return true;
  }

  toggle(): boolean {
    if (this.active) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  /** Advance timer; returns the next TourStop whenever it's time to glide. */
  tick(dt: number, stops: readonly TourStop[]): TourStop | null {
    if (!this.active || stops.length === 0) return null;
    this.elapsed += Math.max(0, dt);
    if (this.elapsed < this.intervalSeconds) return null;
    this.elapsed = 0;
    const stop = stops[this.cursor % stops.length]!;
    this.cursor = (this.cursor + 1) % stops.length;
    return stop;
  }
}

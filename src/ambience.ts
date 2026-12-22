import type { Weather } from "./life";

/**
 * Opt-in procedural Web Audio ambience: soft ocean surf, rain/storm wind,
 * and delicate pentatonic milestone chimes. Zero external audio assets.
 */
export class AmbienceEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private oceanGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private enabled = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    if (this.enabled) {
      this.setEnabled(false);
    } else {
      this.setEnabled(true);
    }
    return this.enabled;
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.ensureGraph();
      if (this.ctx?.state === "suspended") void this.ctx.resume();
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(0.24, this.ctx.currentTime, 0.35);
      }
    } else if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
    }
  }

  update(time: number, weather: Weather, spacecraftMode: boolean): void {
    if (!this.enabled || !this.ctx || !this.oceanFilter || !this.oceanGain || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const swell = 0.5 + 0.5 * Math.sin(time * 0.28);
    if (spacecraftMode) {
      this.oceanFilter.frequency.setTargetAtTime(120 + swell * 35, now, 0.4);
      this.oceanGain.gain.setTargetAtTime(0.14, now, 0.4);
      this.rainGain.gain.setTargetAtTime(0.0001, now, 0.4);
      return;
    }
    const storm = weather === "storm";
    const rain = weather === "rain" || storm;
    this.oceanFilter.frequency.setTargetAtTime((storm ? 420 : 240) + swell * (storm ? 260 : 140), now, 0.5);
    this.oceanGain.gain.setTargetAtTime((storm ? 0.34 : 0.2) + swell * 0.1, now, 0.5);
    this.rainGain.gain.setTargetAtTime(storm ? 0.26 : rain ? 0.14 : 0.0001, now, 0.5);
  }

  playMilestone(): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33]; // G4, B4, D5
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.11 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 1.2);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 1.25);
    });
  }

  private ensureGraph(): void {
    if (this.ctx || typeof AudioContext === "undefined") return;
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    // 3-second seamless pink-ish noise buffer shared by ocean & rain layers.
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0; let b1 = 0; let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 0.5;
    }

    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = buffer;
    oceanSrc.loop = true;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = "lowpass";
    oceanFilter.frequency.value = 260;
    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0.22;
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(master);
    oceanSrc.start();

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.8;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();

    this.ctx = ctx;
    this.master = master;
    this.oceanFilter = oceanFilter;
    this.oceanGain = oceanGain;
    this.rainGain = rainGain;
  }
}

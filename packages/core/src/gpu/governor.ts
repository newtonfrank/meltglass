import type { Quality } from '../types.js';

export interface QualityLevel { quality: Quality; pixelRatio: number }

const LADDER: readonly QualityLevel[] = [
  { quality: 'high', pixelRatio: 2 },
  { quality: 'high', pixelRatio: 1.5 },
  { quality: 'medium', pixelRatio: 1.25 },
  { quality: 'low', pixelRatio: 1 },
];
const FIXED: Record<Quality, number> = { high: 2, medium: 1.5, low: 1 };
const WINDOW = 40;
const BUDGET_MS = 22;
/** Longer gaps mean the loop was idle, not slow. */
const IDLE_GAP_MS = 120;

/** Watches frame times and steps quality down when they run long. Never steps back up, which would oscillate. */
export class Governor {
  fps = 0;
  private rung: number;
  private last = 0;
  private total = 0;
  private count = 0;

  constructor(private readonly setting: Quality | 'auto', private readonly maxPixelRatio: number, startRung = 0) {
    this.rung = startRung;
  }

  level(devicePixelRatio: number): QualityLevel {
    const base = this.setting === 'auto'
      ? (LADDER[this.rung] as QualityLevel)
      : { quality: this.setting, pixelRatio: FIXED[this.setting] };
    return { quality: base.quality, pixelRatio: Math.min(base.pixelRatio, devicePixelRatio, this.maxPixelRatio) };
  }

  /** Records one drawn frame. Returns true when the level changed. */
  frame(now: number): boolean {
    const delta = now - this.last;
    this.last = now;
    if (delta <= 0 || delta > IDLE_GAP_MS) return false;
    this.total += delta;
    if (++this.count < WINDOW) return false;
    const mean = this.total / this.count;
    this.fps = 1000 / mean;
    this.total = this.count = 0;
    if (this.setting !== 'auto' || mean <= BUDGET_MS || this.rung === LADDER.length - 1) return false;
    this.rung++;
    return true;
  }
}

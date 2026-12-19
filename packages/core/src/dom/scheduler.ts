export interface FrameClock {
  request(cb: (now: number) => void): number;
  cancel(id: number): void;
}

const browserClock: FrameClock = {
  request: cb => globalThis.requestAnimationFrame(cb),
  cancel: id => globalThis.cancelAnimationFrame(id),
};

const idleFrameLimit = 10;

export class Scheduler {
  private readonly clock: FrameClock;
  private readonly read: (now: number) => boolean;
  private readonly write: (now: number) => void;
  private readonly pauseReasons = new Set<string>();
  private pending: number | undefined;
  private running = false;
  private disposed = false;
  private invalidated = false;
  private continuous = false;
  private unchangedFrames = idleFrameLimit;

  constructor(options: { read(now: number): boolean; write(now: number): void; clock?: FrameClock }) {
    this.clock = options.clock ?? browserClock;
    this.read = options.read;
    this.write = options.write;
  }

  invalidate(): void {
    if (this.disposed) return;
    this.invalidated = true;
    this.schedule();
  }

  setContinuous(on: boolean): void {
    if (this.disposed) return;
    this.continuous = on;
    this.schedule();
  }

  pause(reason: string): void {
    if (this.disposed) return;
    this.pauseReasons.add(reason);
    this.cancelPending();
  }

  resume(reason: string): void {
    if (this.disposed) return;
    if (this.pauseReasons.delete(reason) && this.pauseReasons.size === 0) {
      this.invalidate();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelPending();
    this.pauseReasons.clear();
  }

  private schedule(): void {
    if (this.disposed || this.pauseReasons.size || this.running || this.pending !== undefined) return;
    if (this.invalidated || this.continuous || this.unchangedFrames < idleFrameLimit) {
      this.pending = this.clock.request(this.frame);
    }
  }

  private cancelPending(): void {
    if (this.pending === undefined) return;
    this.clock.cancel(this.pending);
    this.pending = undefined;
  }

  private readonly frame = (now: number): void => {
    this.pending = undefined;
    if (this.disposed || this.pauseReasons.size) return;
    this.running = true;
    const invalidated = this.invalidated;
    this.invalidated = false;

    try {
      const changed = this.read(now);
      if (this.disposed || this.pauseReasons.size) return;
      if (changed || invalidated || this.continuous) {
        this.unchangedFrames = 0;
        this.write(now);
      } else {
        this.unchangedFrames++;
      }
    } catch (error) {
      this.invalidated = true;
      throw error;
    } finally {
      this.running = false;
      this.schedule();
    }
  };
}

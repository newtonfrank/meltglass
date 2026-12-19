// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest';
import { Scheduler } from '../../src/dom';
import type { FrameClock } from '../../src/dom';

class ManualClock implements FrameClock {
  private nextId = 0;
  private callbacks = new Map<number, (now: number) => void>();

  get pending(): number {
    return this.callbacks.size;
  }

  request(cb: (now: number) => void): number {
    const id = this.nextId++;
    this.callbacks.set(id, cb);
    return id;
  }

  cancel(id: number): void {
    this.callbacks.delete(id);
  }

  tick(now = 0): void {
    const callbacks = [...this.callbacks];
    for (const [id, cb] of callbacks) {
      if (this.callbacks.delete(id)) cb(now);
    }
  }
}

describe('Scheduler', () => {
  it('coalesces invalidations, reading before a forced write with the same timestamp', () => {
    const clock = new ManualClock();
    const calls: string[] = [];
    const scheduler = new Scheduler({
      clock,
      read: now => { calls.push(`read ${now}`); return false; },
      write: now => { calls.push(`write ${now}`); },
    });
    expect(clock.pending).toBe(0);
    scheduler.invalidate();
    scheduler.invalidate();
    expect(clock.pending).toBe(1);
    clock.tick(42);
    expect(calls).toEqual(['read 42', 'write 42']);
    expect(clock.pending).toBe(1);
    clock.tick(60);
    expect(calls).toEqual(['read 42', 'write 42', 'read 60']);
  });

  it('writes on changes, stops after ten unchanged frames and restarts on invalidation', () => {
    const clock = new ManualClock();
    const read = vi.fn(() => false);
    const write = vi.fn();
    const scheduler = new Scheduler({ clock, read, write });
    scheduler.invalidate();
    clock.tick();
    for (let i = 0; i < 9; i++) clock.tick();
    expect(clock.pending).toBe(1);
    read.mockReturnValueOnce(true);
    clock.tick();
    expect(write).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 9; i++) clock.tick();
    expect(clock.pending).toBe(1);
    clock.tick();
    expect(clock.pending).toBe(0);
    expect(write).toHaveBeenCalledTimes(2);
    scheduler.invalidate();
    clock.tick();
    expect(write).toHaveBeenCalledTimes(3);
  });

  it('writes continuously until disabled', () => {
    const clock = new ManualClock();
    const write = vi.fn();
    const scheduler = new Scheduler({ clock, read: () => false, write });
    scheduler.setContinuous(true);
    scheduler.setContinuous(true);
    for (let i = 0; i < 20; i++) {
      expect(clock.pending).toBe(1);
      clock.tick();
    }
    expect(write).toHaveBeenCalledTimes(20);
    scheduler.setContinuous(false);
    for (let i = 0; i < 10; i++) clock.tick();
    expect(clock.pending).toBe(0);
    expect(write).toHaveBeenCalledTimes(20);
  });

  it('pauses pending frames until every reason is resumed', () => {
    const clock = new ManualClock();
    const read = vi.fn(() => false);
    const write = vi.fn();
    const scheduler = new Scheduler({ clock, read, write });
    scheduler.invalidate();
    scheduler.pause('hidden');
    scheduler.pause('offscreen');
    expect(clock.pending).toBe(0);
    scheduler.invalidate();
    scheduler.resume('unknown');
    scheduler.resume('hidden');
    expect(clock.pending).toBe(0);
    clock.tick();
    expect(read).not.toHaveBeenCalled();
    scheduler.resume('offscreen');
    expect(clock.pending).toBe(1);
    clock.tick();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('keeps an invalidation made during write for the following frame', () => {
    const clock = new ManualClock();
    const write = vi.fn(() => {
      if (write.mock.calls.length === 1) {
        scheduler.invalidate();
        scheduler.invalidate();
      }
    });
    const scheduler = new Scheduler({ clock, read: () => false, write });
    scheduler.invalidate();
    clock.tick();
    expect(clock.pending).toBe(1);
    clock.tick();
    expect(write).toHaveBeenCalledTimes(2);
    clock.tick();
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('recovers after read throws', () => {
    const clock = new ManualClock();
    const read = vi.fn(() => false);
    const write = vi.fn();
    const scheduler = new Scheduler({ clock, read, write });
    read.mockImplementationOnce(() => { throw new Error('read failed'); });
    scheduler.invalidate();
    expect(() => clock.tick()).toThrow('read failed');
    expect(write).not.toHaveBeenCalled();
    scheduler.invalidate();
    expect(clock.pending).toBe(1);
    clock.tick();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('recovers after write throws', () => {
    const clock = new ManualClock();
    const write = vi.fn();
    const scheduler = new Scheduler({ clock, read: () => false, write });
    write.mockImplementationOnce(() => { throw new Error('write failed'); });
    scheduler.invalidate();
    expect(() => clock.tick()).toThrow('write failed');
    scheduler.invalidate();
    expect(clock.pending).toBe(1);
    clock.tick();
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('disposes during read without writing or scheduling another frame', () => {
    const clock = new ManualClock();
    const write = vi.fn();
    const scheduler = new Scheduler({
      clock,
      read: () => { scheduler.dispose(); return true; },
      write,
    });
    scheduler.setContinuous(true);
    clock.tick();
    expect(write).not.toHaveBeenCalled();
    expect(clock.pending).toBe(0);
  });

  it('disposes during write and ignores all later operations', () => {
    const clock = new ManualClock();
    const scheduler = new Scheduler({
      clock,
      read: () => true,
      write: () => { scheduler.invalidate(); scheduler.dispose(); },
    });
    scheduler.setContinuous(true);
    clock.tick();
    scheduler.dispose();
    scheduler.invalidate();
    scheduler.setContinuous(true);
    scheduler.pause('hidden');
    scheduler.resume('hidden');
    expect(clock.pending).toBe(0);
  });

  it('cancels a pending frame when disposed outside a callback', () => {
    const clock = new ManualClock();
    const read = vi.fn(() => false);
    const scheduler = new Scheduler({ clock, read, write: vi.fn() });
    scheduler.invalidate();
    scheduler.dispose();
    expect(clock.pending).toBe(0);
    clock.tick();
    expect(read).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from 'vitest';
import { Governor } from '../src/gpu/governor.js';

const feed = (governor: Governor, ms: number, frames: number, from = 0) => {
  let changes = 0;
  for (let i = 1; i <= frames; i++) if (governor.frame(from + i * ms)) changes++;
  return changes;
};

describe('Governor', () => {
  it('keeps quality at 60 fps and steps down when frames run long', () => {
    const governor = new Governor('auto', 2);
    expect(feed(governor, 16.7, 200)).toBe(0);
    expect(governor.level(2)).toEqual({ quality: 'high', pixelRatio: 2 });
    expect(feed(governor, 33, 42, 10_000)).toBe(1);
    expect(governor.level(2).pixelRatio).toBe(1.5);
  });

  it('ignores idle gaps, respects a fixed quality and caps the pixel ratio', () => {
    const idle = new Governor('auto', 2);
    expect(feed(idle, 500, 200)).toBe(0);
    const fixed = new Governor('low', 2);
    expect(feed(fixed, 60, 200)).toBe(0);
    expect(fixed.level(3)).toEqual({ quality: 'low', pixelRatio: 1 });
    expect(new Governor('high', 1.25).level(3).pixelRatio).toBe(1.25);
  });
});

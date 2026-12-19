import { describe, expect, it } from 'vitest';
import {
  bezelHeight,
  circle,
  pill,
  refractOffset,
  roundedBox,
  smoothUnion,
} from '../../src/sdf';
import type { FieldSample } from '../../src/sdf';

function seededPoints(seed: number, count: number, extent: number): [number, number][] {
  function coordinate(): number {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 2 ** 32 * 2 - 1) * extent;
  }

  return Array.from({ length: count }, () => [coordinate(), coordinate()]);
}

function expectNoOffset(offset: { x: number; y: number }): void {
  expect(offset.x).toBeCloseTo(0, 9);
  expect(offset.y).toBeCloseTo(0, 9);
}

function expectFiniteUnit(sample: FieldSample): void {
  expect(Number.isFinite(sample.d)).toBe(true);
  expect(Number.isFinite(sample.gx)).toBe(true);
  expect(Number.isFinite(sample.gy)).toBe(true);
  expect(Math.hypot(sample.gx, sample.gy)).toBeCloseTo(1, 12);
}

function expectNumericGradient(
  field: (x: number, y: number) => FieldSample,
  x: number,
  y: number,
): void {
  const step = 1e-5;
  const sample = field(x, y);
  const gx = (field(x + step, y).d - field(x - step, y).d) / (2 * step);
  const gy = (field(x, y + step).d - field(x, y - step).d) / (2 * step);
  expect(Math.abs(sample.gx - gx)).toBeLessThan(1e-4);
  expect(Math.abs(sample.gy - gy)).toBeLessThan(1e-4);
}

describe('roundedBox', () => {
  it('gives signed distances at the centre, flat edge and rounded corner', () => {
    expect(roundedBox(0, 0, 6, 4, 2).d).toBe(-4);
    expect(roundedBox(6, 0, 6, 4, 2).d).toBe(0);
    expect(roundedBox(0, -5, 6, 4, 2).d).toBe(1);
    expect(roundedBox(6, 4, 6, 4, 2).d).toBeCloseTo(Math.sqrt(8) - 2, 12);
    expect(roundedBox(4 + Math.SQRT2, 2 + Math.SQRT2, 6, 4, 2).d).toBeCloseTo(0, 12);
  });

  it('clamps radius at both ends', () => {
    for (const [x, y] of seededPoints(14, 64, 10)) {
      expect(roundedBox(x, y, 6, 4, 20)).toEqual(roundedBox(x, y, 6, 4, 4));
      expect(roundedBox(x, y, 6, 4, -2)).toEqual(roundedBox(x, y, 6, 4, 0));
    }
  });

  it('has outward unit gradients on flat edges and at rounded corners', () => {
    expect(roundedBox(-6, 0, 6, 4, 2)).toEqual({ d: 0, gx: -1, gy: 0 });
    expect(roundedBox(0, 4, 6, 4, 2)).toEqual({ d: 0, gx: 0, gy: 1 });
    const corner = roundedBox(6, -4, 6, 4, 2);
    expect(corner.gx).toBeCloseTo(Math.SQRT1_2, 12);
    expect(corner.gy).toBeCloseTo(-Math.SQRT1_2, 12);
  });

  it('agrees with central differences away from creases', () => {
    const field = (x: number, y: number) => roundedBox(x, y, 6, 4, 2);
    for (const [x, y] of seededPoints(42, 256, 12)) {
      const qx = Math.abs(x) - 4;
      const qy = Math.abs(y) - 2;
      if (Math.min(Math.abs(x), Math.abs(y), Math.abs(qx - qy)) < 0.001) continue;
      expectFiniteUnit(field(x, y));
      expectNumericGradient(field, x, y);
    }
  });

  it('is finite with unit gradients at centres, sharp corners and zero-size boxes', () => {
    for (const [hx, hy] of [[6, 4], [4, 4], [0, 4], [4, 0], [0, 0]] as const) {
      for (const r of [0, 2, 10]) {
        for (const [x, y] of [[0, 0], [hx, 0], [0, hy], [hx, hy], [-hx, -hy]] as const) {
          expectFiniteUnit(roundedBox(x, y, hx, hy, r));
        }
      }
    }
    expect(roundedBox(3, 4, 0, 0, 10).d).toBe(5);
    expect(roundedBox(3, 6, 0, 2, 10).d).toBe(5);
    expect(roundedBox(0, 0, 0, 0, 10).d).toBe(0);
  });
});

describe('circle and pill', () => {
  it('gives known circle distances and an outward radial gradient', () => {
    expect(circle(0, 0, 5).d).toBe(-5);
    expect(circle(3, 4, 5)).toEqual({ d: 0, gx: 0.6, gy: 0.8 });
    expect(circle(-6, 8, 5).d).toBe(5);
    expectFiniteUnit(circle(0, 0, 0));
    expectFiniteUnit(circle(0, 0, 5));
  });

  it('uses the smaller half extent for horizontal and vertical pills', () => {
    expect(pill(0, 0, 8, 3).d).toBe(-3);
    expect(pill(8, 0, 8, 3).d).toBe(0);
    expect(pill(5, 3, 8, 3).d).toBe(0);
    expect(pill(8, 3, 8, 3).d).toBeCloseTo(Math.sqrt(18) - 3, 12);
    expect(pill(0, 8, 3, 8).d).toBe(0);
    expect(pill(3, 5, 3, 8).d).toBe(0);
    expect(pill(3, 4, 0, 0).d).toBe(5);
    expectFiniteUnit(pill(0, 0, 8, 3));
    expectFiniteUnit(pill(0, 0, 3, 8));
  });

  it('has analytic unit gradients for circles and both pill orientations', () => {
    for (const field of [
      (x: number, y: number) => circle(x, y, 6),
      (x: number, y: number) => pill(x, y, 7, 3),
      (x: number, y: number) => pill(x, y, 3, 7),
    ]) {
      for (const [x, y] of seededPoints(117, 256, 10)) {
        if (Math.min(Math.abs(x), Math.abs(y)) < 0.001) continue;
        expectFiniteUnit(field(x, y));
        expectNumericGradient(field, x, y);
      }
    }
  });

  it('keeps distances finite and gradients unit length from a millionth of a pixel to a million pixels', () => {
    const large = 1e6;
    const small = 1e-6;
    for (const [x, y] of [[large, large], [-large, large], [small, small], [small, 0]] as const) {
      expectFiniteUnit(circle(x, y, large));
      expectFiniteUnit(circle(x, y, 0));
      expectFiniteUnit(roundedBox(x, y, large, large, 0));
      expectFiniteUnit(pill(x, y, large, 0));
    }
    expect(circle(large, large, large).d / large).toBeCloseTo(Math.SQRT2 - 1, 12);
  });
});

describe('smoothUnion', () => {
  it('uses the hard minimum outside the blend and for nonpositive k', () => {
    const a = { d: -2, gx: 1, gy: 0 };
    const b = { d: 1, gx: 0, gy: 1 };
    for (const k of [-1, 0, 1, 3]) {
      expect(smoothUnion(a, b, k)).toEqual(a);
      expect(smoothUnion(b, a, k)).toEqual(a);
    }
  });

  it('weights the farther gradient by half the blend factor', () => {
    const a = { d: 0, gx: 1, gy: 0 };
    const b = { d: 2, gx: 0, gy: 1 };
    expect(smoothUnion(a, b, 4)).toEqual({ d: -0.25, gx: 0.75, gy: 0.25 });
  });

  it('is symmetric and never exceeds the hard minimum', () => {
    for (const [x, y] of seededPoints(891, 256, 12)) {
      const a = circle(x + 3, y, 5);
      const b = circle(x - 3, y, 5);
      for (const k of [0.1, 2, 10]) {
        const ab = smoothUnion(a, b, k);
        const ba = smoothUnion(b, a, k);
        expect(ab.d).toBeLessThanOrEqual(Math.min(a.d, b.d));
        expect(ab).toEqual(ba);
        if (Math.abs(a.d - b.d) >= k) {
          expect(ab.d).toBe(Math.min(a.d, b.d));
        }
      }
    }
  });

  it('returns the exact unnormalised gradient, including cancellation at the seam', () => {
    const field = (x: number, y: number) => smoothUnion(circle(x + 3, y, 5), circle(x - 3, y, 5), 3);
    expect(field(0, 0)).toEqual({ d: -2.75, gx: 0, gy: 0 });
    expectNumericGradient(field, 0, 0);
    for (const [x, y] of seededPoints(3, 256, 10)) {
      if (Math.min(Math.hypot(x + 3, y), Math.hypot(x - 3, y)) < 0.001) continue;
      expectNumericGradient(field, x, y);
    }
  });

  it('stays finite for very distant shapes and very wide blends', () => {
    const large = 1e6;
    const a = { d: -large, gx: 1, gy: 0 };
    const b = { d: large, gx: -1, gy: 0 };
    expect(smoothUnion(a, b, large)).toEqual(a);
    const result = smoothUnion(a, a, large);
    expect(Object.values(result).every(Number.isFinite)).toBe(true);
    expect(result).toEqual({ d: -large - large / 4, gx: 1, gy: 0 });
  });
});

describe('bezelHeight', () => {
  it('clamps height outside the bezel and evaluates a known circular profile', () => {
    expect(bezelHeight(3, 10, 2).h).toBe(0);
    expect(bezelHeight(0, 10, 2).h).toBe(0);
    expect(bezelHeight(-10, 10, 2)).toEqual({ h: 1, dh: 0 });
    expect(bezelHeight(-20, 10, 2)).toEqual({ h: 1, dh: 0 });
    const result = bezelHeight(-4, 10, 2);
    expect(result.h).toBeCloseTo(0.8, 12);
    expect(result.dh).toBeCloseTo(0.75, 12);
  });

  it('floors only the derivative evaluation and supports the linear profile', () => {
    const edge = bezelHeight(0, 10, 8);
    const floor = bezelHeight(-0.2, 10, 8);
    expect(edge.h).toBe(0);
    expect(bezelHeight(-0.1, 10, 8).h).toBeLessThan(floor.h);
    expect(edge.dh).toBeCloseTo(floor.dh, 12);
    expect(bezelHeight(-0.1, 10, 8).dh).toBeCloseTo(floor.dh, 12);
    for (const t of [0, 0.01, 0.3, 1]) {
      const result = bezelHeight(-10 * t, 10, 1);
      expect(result.h).toBeCloseTo(t, 12);
      expect(result.dh).toBe(1);
    }
  });

  it('matches the derivative with respect to t across profiles 1 through 8', () => {
    const step = 1e-5;
    for (const profile of [1, 1.5, 2, 3, 4, 5, 6, 7, 8]) {
      for (const [x] of seededPoints(17, 64, 1)) {
        const t = 0.03 + Math.abs(x) * 0.93;
        const dh = (bezelHeight(-(t + step) * 10, 10, profile).h
          - bezelHeight(-(t - step) * 10, 10, profile).h) / (2 * step);
        expect(Math.abs(bezelHeight(-t * 10, 10, profile).dh - dh)).toBeLessThan(1e-4);
      }
    }
  });

  it('stays finite at edges, with zero bezel and very large distances', () => {
    for (const profile of [1, 2, 4, 8]) {
      for (const d of [-1e6, -10, -0.1, 0, 10, 1e6]) {
        for (const bezel of [0, 1e-6, 10, 1e6]) {
          const result = bezelHeight(d, bezel, profile);
          expect(Number.isFinite(result.h)).toBe(true);
          expect(Number.isFinite(result.dh)).toBe(true);
          expect(result.h).toBeGreaterThanOrEqual(0);
          expect(result.h).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe('refractOffset', () => {
  it('matches the plan reference sign and magnitude', () => {
    const offset = refractOffset(1, 0, 1, 1.5);
    expect(offset.x).toBeCloseTo(-0.3033370452904235, 12);
    expect(offset.y).toBeCloseTo(0, 12);
  });

  it('agrees with independently calculated Snell angles in arbitrary directions', () => {
    for (const [x, y] of seededPoints(905, 128, 5)) {
      const slope = Math.hypot(x, y);
      const incidentAngle = Math.atan(slope);
      for (const ior of [1.1, 1.5, 2]) {
        const transmittedAngle = Math.asin(Math.sin(incidentAngle) / ior);
        const distance = -Math.tan(incidentAngle - transmittedAngle) * 3;
        const offset = refractOffset(x, y, 3, ior);
        expect(offset.x).toBeCloseTo(distance * x / slope, 12);
        expect(offset.y).toBeCloseTo(distance * y / slope, 12);
      }
    }
  });

  it('gives zero offset for ior 1, normal incidence and zero height', () => {
    for (const [x, y] of seededPoints(64, 64, 100)) {
      expectNoOffset(refractOffset(x, y, 3, 1));
      expectNoOffset(refractOffset(x, y, 0, 1.5));
    }
    expectNoOffset(refractOffset(0, 0, 10, 1.5));
  });

  it('is finite for steep slopes, tall glass and total internal reflection', () => {
    for (const slope of [0, 1e-6, 1, 1000]) {
      for (const height of [0, 1, 1e4]) {
        for (const ior of [0.5, 1, 1.5, 4]) {
          const result = refractOffset(slope, -slope, height, ior);
          expect(Number.isFinite(result.x)).toBe(true);
          expect(Number.isFinite(result.y)).toBe(true);
        }
      }
    }
  });
});

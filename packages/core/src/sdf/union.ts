import type { FieldSample } from './shapes.js';

/** Quadratic smooth minimum. The gradient is its exact derivative, so it shortens inside the blend. */
export function smoothUnion(a: FieldSample, b: FieldSample, k: number): FieldSample {
  const [near, far] = a.d < b.d ? [a, b] : [b, a];
  const gap = far.d - near.d;
  if (k <= 0 || gap >= k) return near;
  const h = (k - gap) / k;
  const weight = h / 2;
  return {
    d: near.d - (h * h * k) / 4,
    gx: near.gx * (1 - weight) + far.gx * weight,
    gy: near.gy * (1 - weight) + far.gy * weight,
  };
}

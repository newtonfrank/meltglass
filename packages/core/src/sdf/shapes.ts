/** Signed distance in pixels (negative inside) and its outward gradient. */
export interface FieldSample {
  d: number;
  gx: number;
  gy: number;
}

export function roundedBox(px: number, py: number, hx: number, hy: number, r: number): FieldSample {
  const halfX = Math.max(0, hx);
  const halfY = Math.max(0, hy);
  const radius = Math.max(0, Math.min(r, halfX, halfY));
  const qx = Math.abs(px) - (halfX - radius);
  const qy = Math.abs(py) - (halfY - radius);
  const sx = px < 0 ? -1 : 1;
  const sy = py < 0 ? -1 : 1;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const length = Math.hypot(ox, oy);

  if (length > 0) return { d: length - radius, gx: (sx * ox) / length, gy: (sy * oy) / length };
  // Inside the straight-sided core either nearest face is a valid one-sided gradient.
  return qx > qy ? { d: qx - radius, gx: sx, gy: 0 } : { d: qy - radius, gx: 0, gy: sy };
}

export const circle = (px: number, py: number, r: number): FieldSample => roundedBox(px, py, r, r, r);

export const pill = (px: number, py: number, hx: number, hy: number): FieldSample =>
  roundedBox(px, py, hx, hy, Math.min(hx, hy));

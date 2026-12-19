/** The dome is vertical at its very edge; flooring t keeps the slope finite. */
const EDGE_FLOOR = 0.02;

/** Height from 0 at the edge to 1 on the plateau, and its derivative. */
export function bezelHeight(d: number, bezel: number, profile: number): { h: number; dh: number } {
  const t = bezel > 0 ? Math.max(0, Math.min(1, -d / bezel)) : d < 0 ? 1 : 0;
  const rest = 1 - Math.max(EDGE_FLOOR, t);
  return {
    h: (1 - (1 - t) ** profile) ** (1 / profile),
    dh: rest ** (profile - 1) * (1 - rest ** profile) ** (1 / profile - 1),
  };
}

/** Where a straight-down ray lands after bending at the surface, relative to where it entered. */
export function refractOffset(slopeX: number, slopeY: number, height: number, ior: number): { x: number; y: number } {
  const eta = 1 / ior;
  const cosI = 1 / Math.hypot(slopeX, slopeY, 1);
  const k = 1 - eta * eta * (1 - cosI * cosI);
  if (k < 0) return { x: 0, y: 0 };
  const bend = Math.sqrt(k) - eta * cosI;
  const down = Math.max(eta + bend * cosI, 1e-3);
  return { x: (-bend * slopeX * cosI * height) / down, y: (-bend * slopeY * cosI * height) / down };
}

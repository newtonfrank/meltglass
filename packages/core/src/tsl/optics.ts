import { Fn, clamp, float, max, normalize, pow, refract, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

/** The dome is vertical at its very edge; flooring t keeps the slope finite. */
export const EDGE_FLOOR = 0.05;

/** x: height from 0 at the edge to 1 on the plateau. y: its derivative. Mirrors `bezelHeight` in `src/sdf`. */
export const bezelProfile = /*@__PURE__*/ Fn(
  ([distance, bezel, profile]: [Node<'float'>, Node<'float'>, Node<'float'>]) => {
    const t = clamp(distance.negate().div(max(bezel, float(1e-3))), 0, 1).toVar();
    const inverse = profile.reciprocal();
    const height = pow(pow(t.oneMinus(), profile).oneMinus(), inverse);
    const rest = max(t, float(EDGE_FLOOR)).oneMinus().toVar();
    const slope = pow(rest, profile.sub(1)).mul(pow(pow(rest, profile).oneMinus(), inverse.sub(1)));
    return vec2(height, slope);
  },
);

/** Where a straight-down ray lands after bending at the surface, relative to where it entered. */
export const refractOffset = /*@__PURE__*/ Fn(
  ([normal, height, ior]: [Node<'vec3'>, Node<'float'>, Node<'float'>]) => {
    const ray = refract(vec3(0, 0, -1), normal, ior.reciprocal()).toVar();
    return ray.xy.div(max(ray.z.negate(), float(1e-3))).mul(height);
  },
);

/** `slope` points downhill: for a dome, outward along the field gradient. */
export const surfaceNormal = /*@__PURE__*/ Fn(([slope]: [Node<'vec2'>]) => normalize(vec3(slope, 1)));

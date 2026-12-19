import { Fn, Loop, abs, float, floor, int, length, max, min, select, vec2, vec3 } from 'three/tsl';
import type { Node, UniformArrayNode, UniformNode } from 'three/webgpu';

/**
 * A field sample: x is the signed distance in CSS pixels (negative inside),
 * yz is its gradient, pointing outward. Mirrors `FieldSample` in `src/sdf`.
 */
export type FieldNode = Node<'vec3'>;

export const MAX_GROUP_SHAPES = 16;

export const roundedBoxField = /*@__PURE__*/ Fn(
  ([p, halfSize, radius]: [Node<'vec2'>, Node<'vec2'>, Node<'float'>]) => {
    const q = abs(p).sub(halfSize.sub(radius)).toVar();
    const outer = max(q, vec2(0)).toVar();
    const len = length(outer).toVar();
    const distance = len.add(min(max(q.x, q.y), float(0))).sub(radius);
    const side = vec2(select(p.x.lessThan(0), float(-1), float(1)), select(p.y.lessThan(0), float(-1), float(1)));
    const flat = select(q.x.greaterThan(q.y), vec2(1, 0), vec2(0, 1));
    const gradient = select(len.greaterThan(1e-5), outer.div(max(len, float(1e-5))), flat).mul(side);
    return vec3(distance, gradient);
  },
);

/** Quadratic smooth minimum. Gradients are blended by the exact partial derivatives. */
export const smoothUnionField = /*@__PURE__*/ Fn(([a, b, k]: [Node<'vec3'>, Node<'vec3'>, Node<'float'>]) => {
  const reach = max(k, float(1e-4)).toVar();
  const h = max(reach.sub(abs(a.x.sub(b.x))), float(0)).div(reach).toVar();
  const aIsNear = a.x.lessThan(b.x);
  const near = select(aIsNear, a, b).toVar();
  const far = select(aIsNear, b, a).toVar();
  const weight = h.mul(0.5);
  const distance = near.x.sub(h.mul(h).mul(reach).mul(0.25));
  const gradient = near.yz.mul(weight.oneMinus()).add(far.yz.mul(weight));
  return vec3(distance, gradient);
});

export interface GroupUniforms {
  /** xy centre, zw half size, in CSS pixels. */
  boxes: UniformArrayNode<'vec4'>;
  radii: UniformArrayNode<'float'>;
  count: UniformNode<'int', number>;
  melt: UniformNode<'float', number>;
  /** A round drop that follows the pointer and melts into the group. xy centre, z radius, 0 to disable. */
  droplet?: Node<'vec3'>;
}

/** Smooth union of every shape in a merge group. Circles and pills are boxes with a full radius. */
export const groupField = (p: Node<'vec2'>, group: GroupUniforms): FieldNode =>
  Fn(() => {
    const first = group.boxes.element(int(0));
    const field = roundedBoxField(p.sub(first.xy), first.zw, group.radii.element(int(0))).toVar();
    Loop({ start: int(1), end: group.count, type: 'int', condition: '<' }, ({ i }) => {
      const box = group.boxes.element(i);
      const next = roundedBoxField(p.sub(box.xy), box.zw, group.radii.element(i));
      field.assign(smoothUnionField(field, next, group.melt));
    });
    const { droplet } = group;
    if (droplet) {
      const drop = roundedBoxField(p.sub(droplet.xy), vec2(droplet.z), droplet.z);
      field.assign(select(droplet.z.greaterThan(0.5), smoothUnionField(field, drop, group.melt), field));
    }
    return field;
  })();

export interface GridFieldOptions {
  /** Distance between tile centres. */
  pitch: Node<'vec2'>;
  halfSize: Node<'vec2'>;
  radius: Node<'float'>;
  melt: Node<'float'>;
}

/**
 * An endless lattice of rounded tiles. Only the four tiles around the pixel are
 * evaluated, so cost does not depend on how many are on screen. Joining rows
 * first and then columns keeps the result identical when the set of four changes.
 */
export const gridField = (p: Node<'vec2'>, { pitch, halfSize, radius, melt }: GridFieldOptions): FieldNode =>
  Fn(() => {
    const cell = floor(p.div(pitch)).mul(pitch).toVar();
    const local = p.sub(cell).toVar();
    const tile = (x: number, y: number) => roundedBoxField(local.sub(pitch.mul(vec2(x, y))), halfSize, radius);
    const top = smoothUnionField(tile(0, 0), tile(1, 0), melt);
    const bottom = smoothUnionField(tile(0, 1), tile(1, 1), melt);
    return smoothUnionField(top, bottom, melt);
  })();


import {
  AddEquation, Color, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, SRGBColorSpace, Vector2, Vector3, Vector4,
} from 'three/webgpu';
import type { Mesh, TextureNode, UniformNode } from 'three/webgpu';
import { uniform, uniformArray } from 'three/tsl';
import type { TrackedRect } from '../dom/index.js';
import { glassColor } from '../tsl/glass.js';
import { MAX_GROUP_SHAPES, groupField } from '../tsl/field.js';
import { getShape } from '../tsl/shapes.js';
import type { GlassOptics, Quality, Shape } from '../types.js';
import { createStageQuad } from './quad.js';

export interface StageUniforms {
  size: UniformNode<'vec2', Vector2>;
  pixelRatio: UniformNode<'float', number>;
}

export interface GroupMember { rect: Readonly<TrackedRect>; shape: Shape }

export interface GroupFrame {
  members: readonly GroupMember[];
  optics: GlassOptics;
  melt: number;
  light: { x: number; y: number };
  pointer: PointerFrame;
}

export interface PointerFrame {
  x: number;
  y: number;
  lift: number;
  droplet: { x: number; y: number; radius: number };
  ripple: { x: number; y: number; age: number; strength: number };
}

const SHADOW_MARGIN = 44;
const MIN_BEZEL = 8;
const TAPS = { low: 3, medium: 5, high: 7 } as const;
const NUMERIC = [
  'ior', 'thickness', 'bezel', 'profile', 'dispersion', 'roughness', 'fresnel', 'glint', 'vibrancy', 'scrim', 'shadow',
] as const;

const cornerRadius = ({ rect, shape }: GroupMember): number => {
  const limit = Math.min(rect.width, rect.height) / 2;
  if (shape.type !== 'rect') return limit;
  return Math.min(shape.radius === 'auto' ? rect.radius : Math.max(0, shape.radius), limit);
};

/** One merge group: a quad just large enough to cover its shapes and their shadow. */
export class GroupMesh {
  readonly mesh: Mesh;
  private readonly quad;
  private readonly boxes = Array.from({ length: MAX_GROUP_SHAPES }, () => new Vector4());
  private readonly radii = new Array<number>(MAX_GROUP_SHAPES).fill(0);
  private readonly count = uniform(1, 'int');
  private readonly melt = uniform(0);
  private readonly light = uniform(new Vector2(-0.6, -0.8));
  private readonly pointer = uniform(new Vector2());
  private readonly lift = uniform(0);
  private readonly ripple = uniform(new Vector4());
  private readonly droplet = uniform(new Vector3());
  private readonly tint = new Vector3();
  private readonly numbers = Object.fromEntries(NUMERIC.map((key) => [key, uniform(0)])) as Record<
    (typeof NUMERIC)[number], UniformNode<'float', number>
  >;
  private readonly radiiNode = uniformArray<'float'>(this.radii, 'float');
  private tintSource = '';

  constructor(stage: StageUniforms, backdrop: TextureNode, quality: Quality, customShape?: string) {
    this.quad = createStageQuad(stage.size);
    this.mesh = this.quad.mesh;
    const { position, material } = this.quad;
    const boxes = uniformArray<'vec4'>(this.boxes, 'vec4');
    const custom = customShape === undefined ? undefined : getShape(customShape);
    if (customShape !== undefined && !custom) {
      throw new Error(`meltglass: no shape is registered as "${customShape}". Call registerShape() first.`);
    }
    const first = boxes.element(0);
    const field = custom
      ? custom(position.sub(first.xy), first.zw)
      : groupField(position, { boxes, radii: this.radiiNode, count: this.count, melt: this.melt, droplet: this.droplet });
    material.transparent = true;
    material.blending = CustomBlending;
    material.blendEquation = AddEquation;
    material.blendSrc = OneFactor;
    material.blendDst = OneMinusSrcAlphaFactor;
    material.fragmentNode = glassColor({
      position, field, backdrop,
      stage: stage.size,
      pixelRatio: stage.pixelRatio,
      light: this.light,
      optics: { ...this.numbers, tint: uniform(this.tint) },
      pointer: { position: this.pointer, lift: this.lift, ripple: this.ripple },
      spectrumTaps: TAPS[quality],
    });
  }

  update({ members, optics, melt, light, pointer }: GroupFrame): void {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let used = 0;
    let tightest = Infinity;
    for (const member of members) {
      const { rect } = member;
      if (!rect.visible || rect.width <= 0 || rect.height <= 0 || used === MAX_GROUP_SHAPES) continue;
      this.boxes[used]?.set(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width / 2, rect.height / 2);
      const radius = cornerRadius(member);
      this.radii[used] = radius;
      tightest = Math.min(tightest, radius);
      minX = Math.min(minX, rect.x);
      minY = Math.min(minY, rect.y);
      maxX = Math.max(maxX, rect.x + rect.width);
      maxY = Math.max(maxY, rect.y + rect.height);
      used++;
    }
    this.mesh.visible = used > 0;
    if (used === 0) return;
    const { droplet, ripple } = pointer;
    this.pointer.value.set(pointer.x, pointer.y);
    this.lift.value = pointer.lift;
    this.ripple.value.set(ripple.x, ripple.y, ripple.age, ripple.strength);
    this.droplet.value.set(droplet.x, droplet.y, droplet.radius);
    if (droplet.radius > 0.5) {
      minX = Math.min(minX, droplet.x - droplet.radius);
      minY = Math.min(minY, droplet.y - droplet.radius);
      maxX = Math.max(maxX, droplet.x + droplet.radius);
      maxY = Math.max(maxY, droplet.y + droplet.radius);
    }
    const margin = SHADOW_MARGIN + melt / 4;
    this.quad.bounds.set(minX - margin, minY - margin, maxX + margin, maxY + margin);
    this.count.value = used;
    this.melt.value = melt;
    this.light.value.set(light.x, light.y);
    for (const key of NUMERIC) this.numbers[key].value = optics[key];
    // A rim wider than the corner radius folds into a visible diagonal crease.
    if (members[0]?.shape.type !== 'custom') this.numbers.bezel.value = Math.min(optics.bezel, Math.max(tightest * 0.85, MIN_BEZEL));
    if (optics.tint !== this.tintSource) {
      this.tintSource = optics.tint;
      const { r, g, b } = new Color(optics.tint).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
      this.tint.set(r, g, b);
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.quad.material.dispose();
  }
}

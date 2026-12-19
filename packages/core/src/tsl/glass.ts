import {
  Fn, clamp, dot, exp, float, log2, max, mix, normalize, pow, saturate, select, smoothstep,
  textureBicubicLevel, vec2, vec3, vec4,
} from 'three/tsl';
import type { Node, TextureNode } from 'three/webgpu';
import { bezelProfile, refractOffset, surfaceNormal } from './optics.js';
import type { FieldNode } from './field.js';

export interface OpticsNodes {
  ior: Node<'float'>;
  thickness: Node<'float'>;
  bezel: Node<'float'>;
  profile: Node<'float'>;
  dispersion: Node<'float'>;
  roughness: Node<'float'>;
  fresnel: Node<'float'>;
  glint: Node<'float'>;
  vibrancy: Node<'float'>;
  /** Linear RGB. */
  tint: Node<'vec3'>;
  scrim: Node<'float'>;
  shadow: Node<'float'>;
}

export interface GlassInput {
  /** Pixel position in CSS pixels, y down, origin at the stage's top left. */
  position: Node<'vec2'>;
  field: FieldNode;
  /** The stage behind the glass, in linear colour, with mipmaps. */
  backdrop: TextureNode;
  /** Stage size in CSS pixels. */
  stage: Node<'vec2'>;
  pixelRatio: Node<'float'>;
  /** Unit vector pointing toward the light, in the plane of the glass. */
  light: Node<'vec2'>;
  optics: OpticsNodes;
  /** Refraction samples across the spectrum. 3 is one per channel; 5 or more smooths the fringes. */
  spectrumTaps?: 1 | 3 | 5 | 7;
}

const LUMA = /*@__PURE__*/ vec3(0.2126, 0.7152, 0.0722);

/** Red, green and blue response at a spectral position from -1 (red) to 1 (blue). */
const spectralWeight = (s: number): [number, number, number] => [
  Math.max(0, 1 - Math.abs(s + 1)),
  Math.max(0, 1 - Math.abs(s)),
  Math.max(0, 1 - Math.abs(s - 1)),
];

/** Returns opaque linear colour: the backdrop where there is no glass, the glass where there is. */
export const glassColor = (input: GlassInput): Node<'vec3'> => {
  const { position, backdrop, stage, pixelRatio, light, optics } = input;
  const taps = input.spectrumTaps ?? 3;

  return Fn(() => {
    const field = input.field.toVar();
    const distance = field.x;
    const gradient = field.yz;

    const sharp = (p: Node<'vec2'>) => backdrop.sample(p.div(stage)).level(float(0)).rgb;
    // Blur radius in device pixels maps to a mip level; bicubic filtering hides the mip texels.
    const lod = log2(max(optics.roughness.mul(pixelRatio), float(1))).toVar();
    const frosted = (p: Node<'vec2'>) => textureBicubicLevel(backdrop.sample(p.div(stage)), lod).rgb;

    const base = sharp(position).toVar();
    const shade = exp(max(distance, float(0)).div(18).pow2().negate()).mul(optics.shadow);
    const outside = base.mul(shade.oneMinus());

    const dome = bezelProfile(distance, optics.bezel, optics.profile).toVar();
    const slope = dome.y.mul(optics.thickness).div(max(optics.bezel, float(1e-3)));
    const normal = surfaceNormal(gradient, slope).toVar();
    const height = dome.x.mul(optics.thickness).toVar();

    const refracted = vec3(0).toVar();
    const totals = [0, 0, 0];
    for (let i = 0; i < taps; i++) {
      const s = taps === 1 ? 0 : (i / (taps - 1)) * 2 - 1;
      const weight: [number, number, number] = taps === 1 ? [1, 1, 1] : spectralWeight(s);
      weight.forEach((w, c) => { totals[c] = (totals[c] ?? 0) + w; });
      const p = position.add(refractOffset(normal, height, optics.ior.add(optics.dispersion.mul(s))));
      const colour = select(optics.roughness.greaterThan(0.5), frosted(p), sharp(p));
      refracted.addAssign(colour.mul(vec3(...weight)));
    }
    refracted.divAssign(vec3(totals[0] ?? 1, totals[1] ?? 1, totals[2] ?? 1));

    const luma = dot(refracted, LUMA);
    const vivid = max(mix(vec3(luma), refracted, optics.vibrancy.add(1)), vec3(0));
    const body = mix(vivid, optics.tint, optics.scrim).toVar();

    // The far side of the scene stands in for an environment map.
    const ambient = textureBicubicLevel(backdrop.sample(position.sub(gradient.mul(60)).div(stage)), float(6)).rgb;
    const facing = clamp(normal.z, 0, 1);
    const f0 = pow(optics.ior.sub(1).div(optics.ior.add(1)), float(2));
    const schlick = f0.add(f0.oneMinus().mul(pow(facing.oneMinus(), float(5)))).mul(optics.fresnel);
    const reflected = ambient.mul(0.6).add(0.4);
    const lit = mix(body, reflected, saturate(schlick)).toVar();

    // A polished edge catches the light on the near side and, more faintly, through the far side.
    const toward = dot(normalize(gradient.add(vec2(1e-5))), light);
    const catchLight = pow(saturate(toward), float(3)).add(pow(saturate(toward.negate()), float(3)).mul(0.55));
    const edge = smoothstep(float(0), float(0.75), distance.negate())
      .mul(smoothstep(float(1.25), float(2.75), distance.negate()).oneMinus());
    lit.addAssign(edge.mul(catchLight.mul(0.9).add(0.12)).mul(optics.glint));

    const coverage = saturate(distance.mul(pixelRatio).negate().add(0.5));
    return mix(outside, lit, coverage);
  })();
};

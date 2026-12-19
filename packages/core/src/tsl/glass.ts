import {
  Fn, dot, exp, float, length, log2, max, mix, normalize, pow, saturate, smoothstep, textureBicubicLevel, vec2, vec3,
  vec4,
} from 'three/tsl';
import type { Node, TextureNode } from 'three/webgpu';
import { encodeSRGB } from './color.js';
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
  /** Display-encoded RGB. */
  tint: Node<'vec3'>;
  scrim: Node<'float'>;
  shadow: Node<'float'>;
}

/** How the glass answers the pointer. */
export interface PointerNodes {
  position: Node<'vec2'>;
  /** Height of the swelling under the pointer, in CSS pixels. */
  lift: Node<'float'>;
  /** xy origin, z seconds since the press, w strength. */
  ripple: Node<'vec4'>;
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
  pointer?: PointerNodes;
  /** Refraction samples across the spectrum. 3 is one per channel; 5 or more smooths the fringes. */
  spectrumTaps?: 1 | 3 | 5 | 7;
}

const LIFT_RADIUS = 74;
const RIPPLE_SPEED = 460;
const RIPPLE_WIDTH = 34;
const LUMA = /*@__PURE__*/ vec3(0.2126, 0.7152, 0.0722);

/** Red, green and blue response at a spectral position from -1 (red) to 1 (blue). */
const spectralWeight = (s: number): [number, number, number] => [
  Math.max(0, 1 - Math.abs(s + 1)),
  Math.max(0, 1 - Math.abs(s)),
  Math.max(0, 1 - Math.abs(s - 1)),
];

/** Returns display-encoded colour with premultiplied alpha: the glass, plus a soft shadow outside it. */
export const glassColor = (input: GlassInput): Node<'vec4'> => {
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

    const dome = bezelProfile(distance, optics.bezel, optics.profile).toVar();
    const slope = dome.y.mul(optics.thickness).div(max(optics.bezel, float(1e-3)));
    const incline = gradient.mul(slope).toVar();
    const height = dome.x.mul(optics.thickness).toVar();
    if (input.pointer) {
      const { position: at, lift, ripple } = input.pointer;
      const away = position.sub(at);
      const swell = exp(dot(away, away).div(-2 * LIFT_RADIUS ** 2)).mul(lift).mul(dome.x).toVar();
      height.addAssign(swell);
      incline.addAssign(away.mul(swell).div(LIFT_RADIUS ** 2));
      const fromPress = position.sub(ripple.xy);
      const reach = length(fromPress).toVar();
      const phase = reach.sub(ripple.z.mul(RIPPLE_SPEED)).div(RIPPLE_WIDTH).toVar();
      const ring = exp(phase.mul(phase).negate()).mul(phase).mul(exp(ripple.z.mul(-3.4))).mul(ripple.w).mul(dome.x);
      incline.addAssign(fromPress.div(max(reach, float(1))).mul(ring));
    }
    const normal = surfaceNormal(incline).toVar();

    const refracted = vec3(0).toVar();
    const totals = [0, 0, 0];
    for (let i = 0; i < taps; i++) {
      const s = taps === 1 ? 0 : (i / (taps - 1)) * 2 - 1;
      const weight: [number, number, number] = taps === 1 ? [1, 1, 1] : spectralWeight(s);
      weight.forEach((w, c) => { totals[c] = (totals[c] ?? 0) + w; });
      const p = position.add(refractOffset(normal, height, optics.ior.add(optics.dispersion.mul(s))));
      const colour = mix(sharp(p), frosted(p), smoothstep(float(0.25), float(1.25), optics.roughness));
      refracted.addAssign(colour.mul(vec3(...weight)));
    }
    refracted.divAssign(vec3(totals[0] ?? 1, totals[1] ?? 1, totals[2] ?? 1));

    const luma = dot(refracted, LUMA);
    const vivid = max(mix(vec3(luma), refracted, optics.vibrancy.add(1)), vec3(0));
    // From here on colours are display-encoded, so a 10% tint looks like 10% on any backdrop and matches the CSS tier.
    const body = mix(encodeSRGB(vivid), optics.tint, optics.scrim).toVar();

    // Reflections use a soft light above a dark floor, coloured by the scene around the glass.
    const around = encodeSRGB(textureBicubicLevel(backdrop.sample(position.sub(normal.xy.mul(60)).div(stage)), float(6)).rgb);
    const tilt = dot(normal.xy, light);
    const studio = smoothstep(float(-0.25), float(0.85), tilt).add(smoothstep(float(0.35), float(0.95), tilt.negate()).mul(0.45));
    const reflected = mix(around.mul(0.35), mix(around, vec3(1), 0.75), saturate(studio));
    const grazing = pow(saturate(normal.z).oneMinus(), float(5));
    // Above 1, fresnel also lifts the head-on reflection, which is what makes metal read as metal.
    const mirror = saturate(grazing.mul(optics.fresnel).add(max(optics.fresnel.sub(1), float(0)).mul(0.16)));
    const lit = mix(body, reflected, mirror).toVar();

    // A polished edge catches the light on the near side and, more faintly, through the far side.
    const toward = dot(normalize(gradient.add(vec2(1e-5))), light);
    const catchLight = pow(saturate(toward), float(2)).add(pow(saturate(toward.negate()), float(2)).mul(0.5));
    const edge = smoothstep(float(0), float(0.6), distance.negate())
      .mul(smoothstep(float(1), float(2.5), distance.negate()).oneMinus());
    lit.addAssign(edge.mul(catchLight.add(0.1)).mul(optics.glint));

    const coverage = saturate(distance.mul(pixelRatio).negate().add(0.5));
    const shade = exp(max(distance, float(0)).div(18).pow2().negate()).mul(optics.shadow).mul(coverage.oneMinus());
    return vec4(saturate(lit).mul(coverage), coverage.add(shade));
  })();
};

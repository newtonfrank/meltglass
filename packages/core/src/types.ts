import type { Camera, Scene } from 'three/webgpu';

export type Tier = 'webgpu' | 'webgl2' | 'css';
export type Quality = 'low' | 'medium' | 'high';
export type PresetName = 'clear' | 'frosted' | 'prism' | 'mercury';

export interface GlassOptics {
  /** Index of refraction. 1 does not bend light, window glass is about 1.5. */
  ior: number;
  /** Height of the glass above the backdrop, in CSS pixels. */
  thickness: number;
  /** Width of the curved rim, in CSS pixels. */
  bezel: number;
  /** Rim curve exponent. 2 is a round dome, higher values are flatter with a tighter edge. */
  profile: number;
  /** Difference in index of refraction between green and the red or blue end. */
  dispersion: number;
  /** Frosting blur radius, in CSS pixels. 0 is perfectly clear. */
  roughness: number;
  /** Strength of the angle-dependent reflection. */
  fresnel: number;
  /** Strength of the highlight along the edge. */
  glint: number;
  /** Saturation change. 0 leaves colour alone, -1 is greyscale. */
  vibrancy: number;
  /** Any CSS colour. Mixed in by `scrim`. */
  tint: string;
  /** Opacity of the tint, 0 to 1. Raise it to keep text readable. */
  scrim: number;
  /** Opacity of the soft shadow around the glass, 0 to 1. */
  shadow: number;
}

export type Shape =
  | { type: 'rect'; radius: number | 'auto' }
  | { type: 'circle' }
  | { type: 'pill' }
  /** A field registered with `registerShape` from `meltglass/tsl`. */
  | { type: 'custom'; id: string };

export type Backdrop =
  /** `poster` is any CSS background, shown when no GPU is available. */
  | {
      type: 'scene'; scene: Scene; camera: Camera; poster?: string;
      /** False draws the scene only after `engine.invalidateBackdrop()`, so an idle page costs nothing. Default true. */
      animated?: boolean;
    }
  | { type: 'image'; src: string }
  | { type: 'video'; element: HTMLVideoElement }
  | { type: 'canvas'; element: HTMLCanvasElement }
  /** Live HTML. Refracted where HTML-in-Canvas exists, CSS frost elsewhere. Experimental. */
  | { type: 'html'; root: HTMLElement };

export interface EngineOptions {
  container: HTMLElement;
  backdrop: Backdrop;
  tier?: Tier | 'auto';
  quality?: Quality | 'auto';
  /** Upper bound on device pixels per CSS pixel. Default 2. */
  maxPixelRatio?: number;
  /** Aborting before creation finishes returns an engine that is already disposed. */
  signal?: AbortSignal;
}

export interface SurfaceOptions {
  preset?: PresetName;
  optics?: Partial<GlassOptics>;
  shape?: Shape;
  /** Surfaces with the same group name melt together. The first one in the document sets the optics. */
  group?: string;
  /** How far apart two surfaces in a group start to melt, in CSS pixels. */
  melt?: number;
  /** Swell under the pointer, ripple on press and brighten nearby edges. 0 to 1, or true for 1. */
  interactive?: number | boolean;
  /** Radius of a glass drop that follows the pointer and melts into this group. Needs `group`. */
  droplet?: number;
}

export interface GlassSurface {
  readonly element: HTMLElement;
  update(options: Partial<SurfaceOptions>): void;
  /** Re-read the element's style after changing its border radius. */
  invalidate(): void;
  remove(): void;
}

export interface EngineStats {
  tier: Tier;
  quality: Quality;
  pixelRatio: number;
  /** Frames per second while rendering. The engine stops drawing when nothing changes. */
  fps: number;
}

export interface EngineEvents {
  tierchange: Tier;
  stats: EngineStats;
  error: Error;
}

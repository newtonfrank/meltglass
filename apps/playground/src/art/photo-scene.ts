import {
  CanvasTexture, Color, DoubleSide, LinearFilter, Mesh, NodeMaterial, OrthographicCamera, PlaneGeometry, SRGBColorSpace, Scene, Texture, TextureLoader, Vector2, VideoTexture,
} from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { Fn, abs, cos, exp, float, fract, length, max, min, mix, saturate, sin, smoothstep, sRGBTransferEOTF, sRGBTransferOETF, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import { coverScale, type Rect } from './wall-layout.js';

/** One photograph placed on the stage, in CSS pixels from its top left. */
export interface Print {
  src: string;
  rect: Rect;
  radius?: number;
  /** 1 covers the box exactly; more crops closer. */
  zoom?: number;
  /** Turns the picture inside its box, in radians. */
  angle?: number;
  /** Slides the picture inside its box, as a share of the part that is cropped away. -1 to 1. */
  shiftX?: number;
  shiftY?: number;
  /** Brightness multiplier. */
  exposure?: number;
  opacity?: number;
  /** Draws the picture's shape in one CSS colour, as for text. */
  ink?: string;
}

/** Fine lines behind everything, which swell around a point and ripple outwards from another. */
export interface Grid {
  ink: string;
  /** What the lines swell around, in CSS pixels, and how much, from 0 to 1. */
  at: { x: number; y: number };
  pull: number;
  /** A ring travelling out from a point. `strength` fades from 1 to 0. */
  ring: { x: number; y: number; radius: number; strength: number };
}

/** three leaves the result of its colour helpers untyped. */
const rgb = (node: unknown) => node as Node<'vec3'>;

/** Pixels between grid lines. The CSS grid in home.css has to match. */
const CELL = 48;

/**
 * Draws photographs as the backdrop for a glass stage. It only draws what `draw` was last given,
 * so a page where nothing moves costs nothing.
 */
export function createPhotoScene() {
  const scene = new Scene();
  const background = new Color('#808080');
  scene.background = background;
  // y runs down the page, like CSS.
  const camera = new OrthographicCamera(0, 1, 0, 1, -100, 100);
  const geometry = new PlaneGeometry(1, 1);
  const loader = new TextureLoader();
  const textures = new Map<string, Texture>();
  const pending = new Map<string, Promise<void>>();
  const pixelRatio = uniform(1);
  const blank = new Texture();
  let disposed = false;

  const createFrame = () => {
    const picture = texture(blank);
    const size = uniform(new Vector2(1, 1));
    const crop = uniform(new Vector2(1, 1));
    const shift = uniform(new Vector2());
    const radius = uniform(0);
    const angle = uniform(0);
    const exposure = uniform(1);
    const opacity = uniform(1);
    const ink = uniform(new Color());
    const inked = uniform(0);
    const material = new NodeMaterial();
    material.transparent = true;
    material.depthTest = material.depthWrite = false;
    material.side = DoubleSide;
    material.fragmentNode = Fn(() => {
      const centred = uv().sub(0.5).toVar();
      const pixel = centred.mul(size).toVar();
      const corner = abs(pixel).sub(size.mul(0.5)).add(radius).toVar();
      const distance = length(max(corner, vec2(0))).add(min(max(corner.x, corner.y), 0)).sub(radius);
      const turned = vec2(
        pixel.x.mul(cos(angle)).sub(pixel.y.mul(sin(angle))),
        pixel.x.mul(sin(angle)).add(pixel.y.mul(cos(angle))),
      ).div(size);
      const at = turned.mul(crop).add(shift).add(0.5);
      const found = picture.sample(vec2(at.x, at.y.oneMinus())).toVar();
      const colour = mix(found.rgb.mul(exposure), ink, inked);
      return vec4(colour, saturate(distance.mul(pixelRatio).negate().add(0.5)).mul(opacity).mul(found.a));
    })();
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, material, picture, size, crop, shift, radius, angle, exposure, opacity, ink, inked };
  };
  const createGrid = () => {
    const size = uniform(new Vector2(1, 1));
    const at = uniform(new Vector2());
    const pull = uniform(0);
    const centre = uniform(new Vector2());
    const radius = uniform(0);
    const strength = uniform(0);
    const ink = uniform(new Color());
    const page = uniform(new Color());
    const material = new NodeMaterial();
    material.depthTest = material.depthWrite = false;
    material.side = DoubleSide;
    material.fragmentNode = Fn(() => {
      const point = uv().mul(size).toVar();
      const away = point.sub(at).toVar();
      const reach = length(away).div(150).toVar();
      const near = exp(reach.mul(reach).negate()).mul(pull).toVar();
      const out = point.sub(centre).toVar();
      const distance = length(out).toVar();
      const band = distance.sub(radius).div(54).toVar();
      const ring = exp(band.mul(band).negate()).mul(strength).toVar();
      const bent = point.sub(away.mul(near).mul(0.5)).sub(out.div(max(distance, 1)).mul(ring).mul(18));
      const origin = vec2(size.x.mul(0.5).sub(CELL / 2 - 0.5), 0.5);
      const gap = abs(fract(bent.sub(origin).div(CELL).add(0.5)).sub(0.5)).mul(CELL);
      const line = float(1).sub(saturate(min(gap.x, gap.y).sub(0.5).mul(pixelRatio).add(0.5)));
      const edge = length(point.div(size).sub(vec2(0.5, 0.42)).div(vec2(0.5, 0.58)));
      const shown = float(1).sub(smoothstep(0.3, 1, edge));
      // Mixed the way CSS does it, so the lines are as strong on a dark page as on a light one.
      const amount = line.mul(shown).mul(near.mul(0.3).add(ring.mul(0.16)).add(0.1));
      return vec4(rgb(sRGBTransferEOTF(mix(rgb(sRGBTransferOETF(page)), rgb(sRGBTransferOETF(ink)), amount))), 1);
    })();
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    scene.add(mesh);
    return { mesh, material, size, at, pull, centre, radius, strength, ink, page };
  };
  let lines: ReturnType<typeof createGrid> | undefined;
  const frames: ReturnType<typeof createFrame>[] = [];
  const add = (name: string, map: Texture) => {
    map.colorSpace = SRGBColorSpace;
    map.generateMipmaps = false;
    map.minFilter = LinearFilter;
    textures.get(name)?.dispose();
    textures.set(name, map);
  };

  return {
    backdrop: { type: 'scene' as const, scene, camera, animated: false },
    has: (src: string) => textures.has(src),
    /** Fetches and decodes photographs. Resolves when all of them can be drawn. */
    async load(sources: readonly string[]): Promise<void> {
      await Promise.all(sources.map((src) => {
        let job = pending.get(src);
        if (!job) {
          job = loader.loadAsync(src).then((loaded) => {
            if (disposed) return loaded.dispose();
            loaded.colorSpace = SRGBColorSpace;
            textures.set(src, loaded);
          }, () => {
            // One missing photo leaves a gap; it must not stop the others. Forgotten, so it can be tried again.
            pending.delete(src);
          });
          pending.set(src, job);
        }
        return job;
      }));
    },
    /** Adds a drawing under a name, or replaces the one that has it. */
    addCanvas: (name: string, canvas: HTMLCanvasElement) => add(name, new CanvasTexture(canvas)),
    /** Adds a clip that already has a picture to show. Keep drawing while it plays. */
    addVideo: (name: string, video: HTMLVideoElement) => add(name, new VideoTexture(video)),
    /** Frees a photograph that will not be shown again soon. */
    release(src: string) {
      textures.get(src)?.dispose();
      textures.delete(src);
      pending.delete(src);
    },
    /** Later prints cover earlier ones. Photographs that are still loading are skipped. */
    draw(prints: readonly Print[], width: number, height: number, behind: string, grid?: Grid) {
      background.set(behind);
      pixelRatio.value = Math.min(2, devicePixelRatio);
      camera.right = width;
      camera.bottom = height;
      camera.updateProjectionMatrix();
      if (grid) {
        lines ??= createGrid();
        lines.mesh.position.set(width / 2, height / 2, 0);
        lines.mesh.scale.set(width, height, 1);
        lines.size.value.set(width, height);
        lines.at.value.set(grid.at.x, grid.at.y);
        lines.pull.value = grid.pull;
        lines.centre.value.set(grid.ring.x, grid.ring.y);
        lines.radius.value = grid.ring.radius;
        lines.strength.value = grid.ring.strength;
        lines.ink.value.set(grid.ink);
        lines.page.value.set(behind);
      }
      const ready = prints.filter((print) => textures.has(print.src));
      ready.forEach((print, i) => {
        const frame = (frames[i] ??= createFrame());
        const { rect, zoom = 1 } = print;
        const map = textures.get(print.src)!;
        const image = map.image as HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;
        const ratio = 'videoWidth' in image ? image.videoWidth / image.videoHeight : image.width / image.height;
        const [cropX, cropY] = coverScale(ratio, rect.width / rect.height);
        frame.picture.value = map;
        frame.mesh.visible = true;
        frame.mesh.renderOrder = i;
        frame.mesh.position.set(rect.x + rect.width / 2, rect.y + rect.height / 2, 0);
        frame.mesh.scale.set(rect.width, rect.height, 1);
        frame.size.value.set(rect.width, rect.height);
        frame.crop.value.set(cropX / zoom, cropY / zoom);
        frame.shift.value.set(((print.shiftX ?? 0) * (1 - cropX / zoom)) / 2, ((print.shiftY ?? 0) * (1 - cropY / zoom)) / 2);
        frame.radius.value = Math.min(print.radius ?? 0, rect.width / 2, rect.height / 2);
        frame.angle.value = print.angle ?? 0;
        frame.exposure.value = print.exposure ?? 1;
        frame.opacity.value = print.opacity ?? 1;
        frame.inked.value = print.ink ? 1 : 0;
        if (print.ink) frame.ink.value.set(print.ink);
      });
      for (const frame of frames.slice(ready.length)) frame.mesh.visible = false;
    },
    dispose() {
      disposed = true;
      for (const map of textures.values()) map.dispose();
      for (const { material } of frames) material.dispose();
      lines?.material.dispose();
      geometry.dispose();
      blank.dispose();
    },
  };
}

export type PhotoScene = ReturnType<typeof createPhotoScene>;

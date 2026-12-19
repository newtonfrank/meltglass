import {
  Color, DoubleSide, Mesh, NodeMaterial, OrthographicCamera, PlaneGeometry, SRGBColorSpace, Scene, Texture, TextureLoader, Vector2,
} from 'three/webgpu';
import { Fn, abs, cos, length, max, min, saturate, sin, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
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
}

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
      const colour = picture.sample(vec2(at.x, at.y.oneMinus())).rgb.mul(exposure);
      return vec4(colour, saturate(distance.mul(pixelRatio).negate().add(0.5)).mul(opacity));
    })();
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, material, picture, size, crop, shift, radius, angle, exposure, opacity };
  };
  const frames: ReturnType<typeof createFrame>[] = [];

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
          });
          pending.set(src, job);
        }
        return job;
      }));
    },
    /** Frees a photograph that will not be shown again soon. */
    release(src: string) {
      textures.get(src)?.dispose();
      textures.delete(src);
      pending.delete(src);
    },
    /** Later prints cover earlier ones. Photographs that are still loading are skipped. */
    draw(prints: readonly Print[], width: number, height: number, behind: string) {
      background.set(behind);
      pixelRatio.value = Math.min(2, devicePixelRatio);
      camera.right = width;
      camera.bottom = height;
      camera.updateProjectionMatrix();
      const ready = prints.filter((print) => textures.has(print.src));
      ready.forEach((print, i) => {
        const frame = (frames[i] ??= createFrame());
        const { rect, zoom = 1 } = print;
        const map = textures.get(print.src)!;
        const image = map.image as { width: number; height: number };
        const [cropX, cropY] = coverScale(image.width / image.height, rect.width / rect.height);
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
      });
      for (const frame of frames.slice(ready.length)) frame.mesh.visible = false;
    },
    dispose() {
      disposed = true;
      for (const map of textures.values()) map.dispose();
      for (const { material } of frames) material.dispose();
      geometry.dispose();
      blank.dispose();
    },
  };
}

export type PhotoScene = ReturnType<typeof createPhotoScene>;

import { CanvasTexture, LinearFilter, SRGBColorSpace, TextureLoader, Vector2, VideoTexture } from 'three/webgpu';
import type { Texture } from 'three/webgpu';
import { texture as textureNode, uniform, vec2 } from 'three/tsl';
import type { BackdropSource } from './source.js';

function coverSource(map: Texture, size: () => { width: number; height: number }, continuous: boolean, onDispose?: () => void): BackdropSource {
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = LinearFilter;
  const scale = uniform(new Vector2(1, 1));
  const stage = uniform(new Vector2(1, 1));
  const fit = () => {
    const { width, height } = size();
    if (!width || !height || !stage.value.x || !stage.value.y) return;
    const ratio = stage.value.x / stage.value.y / (width / height);
    scale.value.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
  };
  return {
    continuous,
    color(position) {
      const centred = position.div(stage).sub(0.5).mul(scale).add(0.5);
      return textureNode(map, vec2(centred.x, centred.y.oneMinus())).rgb;
    },
    resize(width, height) {
      stage.value.set(width, height);
      fit();
    },
    dispose() {
      map.dispose();
      onDispose?.();
    },
  };
}

export async function imageSource(src: string): Promise<BackdropSource> {
  let map: Texture;
  try {
    map = await new TextureLoader().setCrossOrigin('anonymous').loadAsync(src);
  } catch (cause) {
    throw new Error(
      `meltglass: could not read the backdrop image "${src}". If it is on another domain, that server must send an Access-Control-Allow-Origin header.`,
      { cause },
    );
  }
  const image = map.image as HTMLImageElement;
  return coverSource(map, () => ({ width: image.naturalWidth, height: image.naturalHeight }), false);
}

/** The GPU canvas draws this element's pixels, so the original is hidden while it is in use. */
function hide(element: HTMLElement): () => void {
  const previous = element.style.opacity;
  element.style.opacity = '0';
  return () => { element.style.opacity = previous; };
}

export const videoSource = (element: HTMLVideoElement): BackdropSource =>
  coverSource(new VideoTexture(element), () => ({ width: element.videoWidth, height: element.videoHeight }), true, hide(element));

export function canvasSource(element: HTMLCanvasElement): BackdropSource {
  const map = new CanvasTexture(element);
  return { ...coverSource(map, () => element, true, hide(element)), beforeFrame: () => { map.needsUpdate = true; } };
}

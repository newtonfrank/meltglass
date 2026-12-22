import { CanvasTexture, LinearFilter, SRGBColorSpace, TextureLoader, Vector2, VideoTexture } from 'three/webgpu';
import type { Texture } from 'three/webgpu';
import { texture as textureNode, uniform, vec2 } from 'three/tsl';
import type { BackdropSource, SourceContext } from './source.js';

function coverSource(map: Texture, size: () => { width: number; height: number }, continuous: boolean, onDispose?: () => void): BackdropSource & { fit(): void } {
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
    fit,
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

const VIDEO_EVENTS = ['playing', 'pause', 'ended', 'loadeddata', 'resize', 'seeked', 'emptied'] as const;

/** Chrome can report a video as ready before it has a picture to give, so ask for one. */
function hasPicture(element: HTMLVideoElement): boolean {
  if (element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return false;
  if (typeof VideoFrame === 'undefined') return true;
  try {
    new VideoFrame(element).close();
    return true;
  } catch {
    return false;
  }
}

/** Draws every frame while the video plays. At rest it draws once for each new picture, such as after a seek. */
export function videoSource(element: HTMLVideoElement, { invalidate }: SourceContext): BackdropSource {
  const show = hide(element);
  const map = new VideoTexture(element);
  const source = coverSource(map, () => ({ width: element.videoWidth, height: element.videoHeight }), false);
  const refresh = () => {
    // The clip's size may arrive, or change, long after the stage was measured.
    source.fit();
    // three uploads a picture only when the browser presents a new one, which a paused video never does.
    if (hasPicture(element)) map.needsUpdate = true;
    invalidate();
  };
  refresh();
  for (const event of VIDEO_EVENTS) element.addEventListener(event, refresh);
  // A seek can finish before its picture is ready, so the picture itself also asks for a frame.
  let request = 0;
  const watch = () => {
    invalidate();
    request = element.requestVideoFrameCallback(watch);
  };
  if ('requestVideoFrameCallback' in element) request = element.requestVideoFrameCallback(watch);
  return {
    ...source,
    get continuous() { return !element.paused && !element.ended; },
    dispose() {
      for (const event of VIDEO_EVENTS) element.removeEventListener(event, refresh);
      if (request) element.cancelVideoFrameCallback(request);
      source.dispose();
      show();
    },
  };
}

export function canvasSource(element: HTMLCanvasElement): BackdropSource {
  const map = new CanvasTexture(element);
  return { ...coverSource(map, () => element, true, hide(element)), beforeFrame: () => { map.needsUpdate = true; } };
}

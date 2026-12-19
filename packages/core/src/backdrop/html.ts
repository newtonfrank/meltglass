import { ExternalTexture, LinearFilter, Vector2 } from 'three/webgpu';
import type { WebGPURenderer } from 'three/webgpu';
import { texture as textureNode, uniform } from 'three/tsl';
import { decodeSRGB } from '../tsl/color.js';
import type { BackdropSource, SourceContext } from './source.js';

// HTML-in-Canvas as Chrome 157+ names it. three r187 still calls the removed names, so this talks to the GPU directly.
interface ElementQueue extends GPUQueue {
  drawElementImageToTexture(
    source: { source: Element },
    destination: { texture: GPUTexture; size: { width: number; height: number } },
  ): void;
}
interface ElementGL extends WebGL2RenderingContext {
  texElementSubImage2D(target: number, level: number, x: number, y: number, element: Element): void;
}
interface ElementCanvas extends HTMLCanvasElement {
  requestPaint?(): void;
  updateElementGeometry(element: Element, options: { canvasTransform: DOMMatrix }): void;
}

// Values fixed by the WebGPU spec; the type package declares only the interface.
const TEXTURE_USAGE = { COPY_DST: 0x02, TEXTURE_BINDING: 0x04, RENDER_ATTACHMENT: 0x10 } as const;

interface Uploader {
  allocate(width: number, height: number): unknown;
  draw(element: Element): void;
  free(): void;
}

function gpuUploader(device: GPUDevice): Uploader {
  let target: GPUTexture | undefined;
  return {
    allocate(width, height) {
      target?.destroy();
      target = device.createTexture({
        size: [width, height],
        format: 'rgba8unorm',
        usage: TEXTURE_USAGE.TEXTURE_BINDING | TEXTURE_USAGE.COPY_DST | TEXTURE_USAGE.RENDER_ATTACHMENT,
      });
      return target;
    },
    draw(element) {
      if (!target) return;
      const size = { width: target.width, height: target.height };
      (device.queue as ElementQueue).drawElementImageToTexture({ source: element }, { texture: target, size });
    },
    free: () => target?.destroy(),
  };
}

function glUploader(gl: ElementGL): Uploader {
  let target: WebGLTexture | null = null;
  // three caches GL state, so anything touched here is put back.
  const withBinding = (work: () => void) => {
    const bound = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
    const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL) as boolean;
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    try {
      work();
    } finally {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
      gl.bindTexture(gl.TEXTURE_2D, bound);
    }
  };
  return {
    allocate(width, height) {
      gl.deleteTexture(target);
      target = gl.createTexture();
      withBinding(() => {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [key, value] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ] as const) gl.texParameteri(gl.TEXTURE_2D, key, value);
      });
      return target;
    },
    draw(element) {
      withBinding(() => gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, element));
    },
    free: () => gl.deleteTexture(target),
  };
}

export function htmlSource(root: HTMLElement, { renderer, canvas, invalidate }: SourceContext): BackdropSource {
  const backend = renderer.backend as unknown as { device?: GPUDevice; gl?: ElementGL };
  const uploader = backend.device ? gpuUploader(backend.device) : glUploader(backend.gl as ElementGL);
  const host = canvas as ElementCanvas;
  const home = root.parentNode;
  const homeNext = root.nextSibling;

  // Both spellings: Chrome 157 renamed layoutsubtree, other Chromium builds lag behind.
  host.setAttribute('layoutsubtree', '');
  host.setAttribute('content', 'drawable');
  host.style.pointerEvents = 'auto';
  host.removeAttribute('aria-hidden');
  root.setAttribute('drawable', '');
  host.append(root);

  const stage = uniform(new Vector2(1, 1));
  const map = textureNode(makeTexture(uploader.allocate(1, 1)));
  let painted = false;

  function makeTexture(handle: unknown) {
    const texture = new ExternalTexture(handle as GPUTexture);
    texture.minFilter = LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  }
  const draw = () => {
    uploader.draw(root);
    host.updateElementGeometry(root, { canvasTransform: new DOMMatrix() });
    painted = true;
    invalidate();
  };
  host.addEventListener('paint', draw);

  return {
    continuous: false,
    color: (position) => decodeSRGB(map.sample(position.div(stage)).rgb),
    resize(width, height, pixelRatio) {
      stage.value.set(width, height);
      const previous = map.value;
      map.value = makeTexture(uploader.allocate(Math.max(1, Math.round(width * pixelRatio)), Math.max(1, Math.round(height * pixelRatio))));
      previous.dispose();
      if (painted) draw();
      host.requestPaint?.();
    },
    dispose() {
      host.removeEventListener('paint', draw);
      root.removeAttribute('drawable');
      if (home) home.insertBefore(root, homeNext?.parentNode === home ? homeNext : null);
      else root.remove();
      // The canvas outlives this source, so it goes back to being a picture that ignores the pointer.
      host.removeAttribute('layoutsubtree');
      host.removeAttribute('content');
      host.style.pointerEvents = 'none';
      host.setAttribute('aria-hidden', 'true');
      map.value.dispose();
      uploader.free();
    },
  };
}

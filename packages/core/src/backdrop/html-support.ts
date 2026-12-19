import type { Tier } from '../types.js';

interface ElementImageGlobals {
  GPUQueue?: { prototype: object };
  WebGL2RenderingContext?: { prototype: object };
  HTMLCanvasElement?: { prototype: object };
}

/** Feature detection for HTML-in-Canvas. Kept free of three so it can run before the GPU code loads. */
export function supportsHtmlBackdrop(tier: Tier): boolean {
  const scope = globalThis as ElementImageGlobals;
  if (!scope.HTMLCanvasElement || !('updateElementGeometry' in scope.HTMLCanvasElement.prototype)) return false;
  if (tier === 'webgpu') return !!scope.GPUQueue && 'drawElementImageToTexture' in scope.GPUQueue.prototype;
  if (tier === 'webgl2') return !!scope.WebGL2RenderingContext && 'texElementSubImage2D' in scope.WebGL2RenderingContext.prototype;
  return false;
}

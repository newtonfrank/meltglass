import type { Tier } from './types.js';

interface MinimalGpu { requestAdapter(): Promise<unknown> }

/** An adapter has to be granted: `navigator.gpu` exists on machines whose GPU is blocked. */
export async function hasWebGPU(): Promise<boolean> {
  const gpu = (globalThis.navigator as (Navigator & { gpu?: MinimalGpu }) | undefined)?.gpu;
  if (!gpu) return false;
  try {
    return (await gpu.requestAdapter()) != null;
  } catch {
    return false;
  }
}

export function hasWebGL2(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export const PREFERENCE_QUERIES = ['(prefers-reduced-transparency: reduce)', '(forced-colors: active)'] as const;

export function prefersPlainSurfaces(): boolean {
  return typeof matchMedia === 'function' && PREFERENCE_QUERIES.some((query) => matchMedia(query).matches);
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The best tier this browser can draw right now. Safe to call during server rendering, where it is 'css'. */
export async function detectTier(): Promise<Tier> {
  if (typeof document === 'undefined' || prefersPlainSurfaces()) return 'css';
  if (await hasWebGPU()) return 'webgpu';
  return hasWebGL2() ? 'webgl2' : 'css';
}

export const nextTierDown = (tier: Tier): Tier => (tier === 'webgpu' && hasWebGL2() ? 'webgl2' : 'css');

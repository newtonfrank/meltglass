import { useSyncExternalStore } from 'react';
import type { GlassOptics } from 'meltglass';
import './glass.css';

/**
 * Clear glass in the style of macOS: no blur, and a thick rim that bends whatever passes under it.
 * `dim` (0 to 1) adds dark tint so white text stays readable. Raise it on bright pictures.
 */
export const liquid = (dim: number, more?: Partial<GlassOptics>) => ({
  preset: 'clear' as const,
  optics: { thickness: 96, bezel: 26, dispersion: 0.04, glint: 0.95, fresnel: 1, vibrancy: 0.2, tint: '#07131c', scrim: dim, shadow: 0.2, ...more },
});

const query = '(prefers-reduced-motion: reduce)';
const subscribe = (notify: () => void) => {
  const list = matchMedia(query);
  list.addEventListener('change', notify);
  return () => list.removeEventListener('change', notify);
};

/** False while rendering on the server, then the visitor's real preference. */
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);

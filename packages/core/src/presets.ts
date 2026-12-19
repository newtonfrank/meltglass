import type { GlassOptics, PresetName } from './types.js';

export const presets: Readonly<Record<PresetName, Readonly<GlassOptics>>> = {
  clear: {
    ior: 1.5, thickness: 62, bezel: 34, profile: 2.2, dispersion: 0.022, roughness: 0, fresnel: 0.9, glint: 0.75,
    vibrancy: 0.1, tint: '#ffffff', scrim: 0.04, shadow: 0.24,
  },
  frosted: {
    ior: 1.45, thickness: 40, bezel: 26, profile: 2.5, dispersion: 0.01, roughness: 14, fresnel: 0.6, glint: 0.55,
    vibrancy: 0.35, tint: '#ffffff', scrim: 0.14, shadow: 0.2,
  },
  prism: {
    ior: 1.55, thickness: 92, bezel: 40, profile: 2, dispersion: 0.14, roughness: 0, fresnel: 0.9, glint: 0.9,
    vibrancy: 0.15, tint: '#ffffff', scrim: 0.02, shadow: 0.26,
  },
  mercury: {
    ior: 1.9, thickness: 120, bezel: 64, profile: 2, dispersion: 0.02, roughness: 3, fresnel: 5.2, glint: 0.8,
    vibrancy: -0.8, tint: '#aab2bf', scrim: 0.35, shadow: 0.36,
  },
};

export const defaultPreset: PresetName = 'clear';

export const resolveOptics = (preset: PresetName = defaultPreset, overrides?: Partial<GlassOptics>): GlassOptics => ({
  ...presets[preset],
  ...overrides,
});

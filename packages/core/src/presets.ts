import type { GlassOptics, PresetName } from './types.js';

export const presets: Readonly<Record<PresetName, Readonly<GlassOptics>>> = {
  clear: {
    ior: 1.5, thickness: 44, bezel: 30, profile: 2.2, dispersion: 0.03, roughness: 0, fresnel: 1, glint: 0.7,
    vibrancy: 0.08, tint: '#ffffff', scrim: 0.015, shadow: 0.22,
  },
  frosted: {
    ior: 1.45, thickness: 30, bezel: 24, profile: 2.5, dispersion: 0.01, roughness: 14, fresnel: 0.8, glint: 0.5,
    vibrancy: 0.35, tint: '#ffffff', scrim: 0.12, shadow: 0.2,
  },
  prism: {
    ior: 1.52, thickness: 60, bezel: 38, profile: 2, dispersion: 0.14, roughness: 0, fresnel: 1, glint: 0.9,
    vibrancy: 0.15, tint: '#ffffff', scrim: 0.01, shadow: 0.24,
  },
  mercury: {
    ior: 2.4, thickness: 130, bezel: 60, profile: 2, dispersion: 0.04, roughness: 2, fresnel: 5, glint: 1.1,
    vibrancy: -0.75, tint: '#8d97a6', scrim: 0.3, shadow: 0.36,
  },
};

export const defaultPreset: PresetName = 'clear';

export const resolveOptics = (preset: PresetName = defaultPreset, overrides?: Partial<GlassOptics>): GlassOptics => ({
  ...presets[preset],
  ...overrides,
});

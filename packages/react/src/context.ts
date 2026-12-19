import { createContext, useContext, useEffect, useRef } from 'react';
import type { FrameCallback, LiquidGlassEngine, Tier } from 'meltglass';

export interface LiquidGlassContext {
  /** Null during server rendering and until the first tier is running. */
  engine: LiquidGlassEngine | null;
  tier: Tier | null;
}

export const GlassContext = createContext<LiquidGlassContext | null>(null);

export function useLiquidGlass(): LiquidGlassContext {
  const context = useContext(GlassContext);
  if (!context) throw new Error('meltglass: useLiquidGlass and GlassPanel must be inside <LiquidGlassProvider>.');
  return context;
}

/** Runs in step with the engine without re-rendering. Return true to keep frames coming. */
export function useGlassFrame(callback: FrameCallback): void {
  const { engine } = useLiquidGlass();
  const latest = useRef(callback);
  useEffect(() => { latest.current = callback; });
  useEffect(() => engine?.onFrame((dt, now) => latest.current(dt, now)), [engine]);
}

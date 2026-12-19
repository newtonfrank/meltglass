import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from 'react';
import { LiquidGlassEngine } from 'meltglass';
import type { Backdrop, EngineOptions, Tier } from 'meltglass';
import { GlassContext } from './context.js';

/** Every core backdrop, with live HTML given as React content instead of an element. */
export type ReactBackdrop = Exclude<Backdrop, { type: 'html' }> | { type: 'html'; content: ReactNode };

export interface LiquidGlassProviderProps extends Omit<ComponentPropsWithoutRef<'div'>, 'onError'> {
  backdrop: ReactBackdrop;
  tier?: EngineOptions['tier'];
  quality?: EngineOptions['quality'];
  maxPixelRatio?: number;
  onTierChange?(tier: Tier): void;
  onError?(error: Error): void;
}

// The wrapper stays behind, empty, once the engine takes the content, so it must not catch clicks itself.
const fill: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' };
const fullSize: CSSProperties = { width: '100%', height: '100%', pointerEvents: 'auto' };

/** Object literals change identity on every render, so backdrops are compared by value. */
const sameBackdrop = (a: ReactBackdrop, b: ReactBackdrop): boolean => {
  if (a.type !== b.type) return false;
  if (a.type === 'html') return true;
  const left = a as unknown as Record<string, unknown>, right = b as unknown as Record<string, unknown>;
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].every((key) => left[key] === right[key]);
};

export function LiquidGlassProvider({
  backdrop, tier = 'auto', quality = 'auto', maxPixelRatio = 2, onTierChange, onError, children, style, ...rest
}: LiquidGlassProviderProps) {
  const container = useRef<HTMLDivElement>(null);
  const htmlRoot = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<LiquidGlassEngine | null>(null);
  const [activeTier, setActiveTier] = useState<Tier | null>(null);

  const handlers = useRef({ onTierChange, onError });
  useEffect(() => { handlers.current = { onTierChange, onError }; });

  const [stableBackdrop, setStableBackdrop] = useState(backdrop);
  if (stableBackdrop !== backdrop && !sameBackdrop(stableBackdrop, backdrop)) setStableBackdrop(backdrop);

  const toCore = (value: ReactBackdrop): Backdrop =>
    value.type === 'html' ? { type: 'html', root: htmlRoot.current as HTMLDivElement } : value;
  const applied = useRef<ReactBackdrop | null>(null);

  useEffect(() => {
    if (!container.current) return;
    // StrictMode mounts twice; aborting makes the first engine dispose itself even if it is still starting.
    const controller = new AbortController();
    applied.current = stableBackdrop;
    void LiquidGlassEngine.create({
      container: container.current, backdrop: toCore(stableBackdrop), tier, quality, maxPixelRatio, signal: controller.signal,
    }).then((created) => {
      if (controller.signal.aborted) return;
      created.on('tierchange', (next) => {
        setActiveTier(next);
        handlers.current.onTierChange?.(next);
      });
      created.on('error', (error) => {
        if (handlers.current.onError) handlers.current.onError(error);
        else console.error(error);
      });
      setEngine(created);
      setActiveTier(created.tier);
      handlers.current.onTierChange?.(created.tier);
    });
    return () => {
      controller.abort();
      setEngine(null);
      setActiveTier(null);
    };
    // The backdrop is swapped in place below; recreating the engine for it would flash.
  }, [tier, quality, maxPixelRatio]);

  useEffect(() => {
    if (!engine || applied.current === stableBackdrop) return;
    applied.current = stableBackdrop;
    void engine.setBackdrop(toCore(stableBackdrop));
  }, [engine, stableBackdrop]);

  const value = useMemo(() => ({ engine, tier: activeTier }), [engine, activeTier]);

  return (
    <GlassContext.Provider value={value}>
      <div ref={container} style={{ position: 'relative', isolation: 'isolate', ...style }} {...rest}>
        {backdrop.type === 'html' && (
          // The engine moves the inner element into its canvas, so React must keep owning an outer one.
          <div style={fill}><div ref={htmlRoot} style={fullSize}>{backdrop.content}</div></div>
        )}
        {children}
      </div>
    </GlassContext.Provider>
  );
}

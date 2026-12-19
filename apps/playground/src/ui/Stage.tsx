import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { LiquidGlassProvider, useGlassFrame, useLiquidGlass, type LiquidGlassProviderProps, type ReactBackdrop } from '@meltglass/react';
import { Spring, detectTier, type Tier } from 'meltglass';
import type { Artwork, ArtTone } from '../art/stress.js';
import { useReducedMotion } from './motion.js';

const ArtworkContext = createContext<Artwork | null>(null);
/** The stage's artwork, or null until its GPU code has loaded. */
export const useArtwork = () => useContext(ArtworkContext);

export interface StageProps extends Pick<LiquidGlassProviderProps, 'tier' | 'quality' | 'maxPixelRatio' | 'onTierChange'> {
  tone?: ArtTone;
  /** Live HTML to bend instead of the artwork. */
  content?: ReactNode;
  /** Picks a different part of the artwork. */
  seed?: number;
  className?: string;
  style?: CSSProperties;
  /** Let the pointer press on the artwork. Default true. */
  pressable?: boolean;
  children?: ReactNode;
}

/**
 * A glass stage that only holds a GPU while it is near the screen. Until then, and wherever there is
 * no GPU, it shows a still of the same artwork with CSS glass on top.
 */
export function Stage({ tone = 'light', content, seed = 0, className = '', tier = 'auto', pressable = true, children, onTierChange, ...rest }: StageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [art, setArt] = useState<Artwork | null>(null);
  const [onGpu, setOnGpu] = useState(false);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(([entry]) => setNear(!!entry?.isIntersecting), { rootMargin: '300px' });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const report = useRef(onTierChange);
  useEffect(() => { report.current = onTierChange; });

  const wantsArt = near && !content && tier !== 'css';
  useEffect(() => {
    if (!wantsArt) return;
    let current: Artwork | undefined;
    let cancelled = false;
    void (async () => {
      // Ask for a GPU first, so visitors without one never download three.js.
      if (tier === 'auto' && (await detectTier()) === 'css') {
        if (!cancelled) report.current?.('css');
        return;
      }
      const { createArtwork } = await import('../art/stress.js');
      if (cancelled) return;
      current = createArtwork(tone);
      setArt(current);
    })();
    return () => {
      cancelled = true;
      setArt(null);
      current?.dispose();
    };
  }, [wantsArt, tone, tier]);

  const still: ReactBackdrop = { type: 'image', src: `/poster-${tone}.webp` };
  const backdrop: ReactBackdrop = content ? { type: 'html', content } : (art?.backdrop ?? still);
  const ready = content ? near : !!art;

  const announce = (next: Tier) => {
    setOnGpu(next !== 'css');
    // While the stage is parked off screen it runs on CSS, which is not worth reporting.
    if (ready || tier === 'css') onTierChange?.(next);
  };

  return (
    <div ref={frame} className={`stage stage-${tone} ${onGpu ? 'stage-live' : ''} ${className}`}>
      <LiquidGlassProvider className="stage-fill" backdrop={backdrop} tier={ready ? tier : 'css'} onTierChange={announce} {...rest}>
        <ArtworkContext.Provider value={art}>
          {art && <ArtworkDriver art={art} seed={seed} pressable={pressable} />}
          {children}
        </ArtworkContext.Provider>
      </LiquidGlassProvider>
    </div>
  );
}

function ArtworkDriver({ art, seed, pressable }: { art: Artwork; seed: number; pressable: boolean }) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const marker = useRef<HTMLSpanElement>(null);
  const springs = useRef({ x: new Spring(0, { stiffness: 70, damping: 15 }), y: new Spring(0, { stiffness: 70, damping: 15 }), force: new Spring(0, { stiffness: 60, damping: 14 }) });

  useEffect(() => {
    const container = marker.current?.parentElement;
    if (!engine || !container) return;
    art.seed.value = seed;
    const { x, y, force } = springs.current;
    const measure = new ResizeObserver(() => {
      art.size.set(container.clientWidth, container.clientHeight);
      engine.invalidateBackdrop();
    });
    measure.observe(container);
    const move = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const px = event.clientX - rect.x, py = event.clientY - rect.y;
      if (force.value < 0.01) { x.snap(px); y.snap(py); }
      x.target = px;
      y.target = py;
      force.target = event.buttons ? 1 : 0.5;
      engine.invalidate();
    };
    const leave = () => { force.target = 0; engine.invalidate(); };
    if (pressable && !still) {
      container.addEventListener('pointermove', move, { passive: true });
      container.addEventListener('pointerdown', move, { passive: true });
      container.addEventListener('pointerup', move, { passive: true });
      container.addEventListener('pointerleave', leave, { passive: true });
    }
    return () => {
      measure.disconnect();
      for (const type of ['pointermove', 'pointerdown', 'pointerup'] as const) container.removeEventListener(type, move);
      container.removeEventListener('pointerleave', leave);
    };
  }, [engine, art, seed, pressable, still]);

  useGlassFrame((dt) => {
    const { x, y, force } = springs.current;
    const moving = [x.step(dt, 0.1), y.step(dt, 0.1), force.step(dt)].some(Boolean);
    if (!moving) return false;
    art.load.set(x.value, y.value, Math.max(0, force.value));
    engine?.invalidateBackdrop();
    return true;
  });

  return <span ref={marker} hidden />;
}

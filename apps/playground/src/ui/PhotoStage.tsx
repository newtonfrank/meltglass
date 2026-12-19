import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { LiquidGlassProvider, useGlassFrame, useLiquidGlass, type LiquidGlassProviderProps, type ReactBackdrop } from '@meltglass/react';
import { detectTier, type Tier } from 'meltglass';
import type { PhotoScene, Print } from '../art/photo-scene.js';
import type { Photo } from '../photos.js';
import { useDark } from './Theme.js';

const SceneContext = createContext<PhotoScene | null>(null);
/** The stage's photo scene, or null until its GPU code and first pictures have loaded. */
export const usePhotoScene = () => useContext(SceneContext);

export interface StageProps extends Pick<LiquidGlassProviderProps, 'tier' | 'quality' | 'maxPixelRatio' | 'onTierChange'> {
  /** The picture behind the glass. Shown as plain HTML until, or instead of, the GPU version. */
  photo?: Photo;
  /** Draw photographs with `usePhotoScene` instead. These are loaded before the scene takes over. */
  scene?: readonly string[];
  /** Any other backdrop, such as a video or a canvas. */
  backdrop?: ReactBackdrop;
  className?: string;
  label?: string;
  children?: ReactNode;
}

/** A glass stage that only holds a GPU while it is near the screen. */
export function PhotoStage({ photo, scene: sources, backdrop, className = '', tier = 'auto', label, children, onTierChange, ...rest }: StageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [scene, setScene] = useState<PhotoScene | null>(null);
  const [onGpu, setOnGpu] = useState(false);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(([entry]) => setNear(!!entry?.isIntersecting), { rootMargin: '300px' });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const report = useRef(onTierChange);
  useEffect(() => { report.current = onTierChange; });

  const wanted = sources?.join(' ');
  useEffect(() => {
    if (!near || !wanted || tier === 'css') return;
    let current: PhotoScene | undefined;
    let cancelled = false;
    void (async () => {
      // Ask for a GPU first, so visitors without one never download three.js.
      if (tier === 'auto' && (await detectTier()) === 'css') {
        if (!cancelled) report.current?.('css');
        return;
      }
      const { createPhotoScene } = await import('../art/photo-scene.js');
      if (cancelled) return;
      current = createPhotoScene();
      await current.load(wanted.split(' '));
      if (!cancelled) setScene(current);
    })();
    return () => {
      cancelled = true;
      setScene(null);
      current?.dispose();
    };
  }, [near, wanted, tier]);

  const still: ReactBackdrop = { type: 'image', src: photo?.large ?? '' };
  const behind = backdrop ?? scene?.backdrop ?? still;
  const ready = near && (!sources || !!scene);
  const announce = (next: Tier) => {
    setOnGpu(next !== 'css');
    // While the stage is parked off screen it runs on CSS, which is not worth reporting.
    if (ready || tier === 'css') onTierChange?.(next);
  };

  return (
    <div
      ref={frame} className={`stage ${onGpu ? 'stage-live' : ''} ${className}`}
      style={photo && { backgroundImage: `url(${photo.large})` }} {...(label && { role: 'group', 'aria-label': label })}
    >
      <LiquidGlassProvider className="stage-fill" backdrop={behind} tier={ready ? tier : 'css'} onTierChange={announce} {...rest}>
        <SceneContext.Provider value={scene}>{children}</SceneContext.Provider>
      </LiquidGlassProvider>
    </div>
  );
}

/**
 * Draws photographs behind the glass whenever they change. `compose` runs on every frame while
 * something moves and returns what to show, or null to leave the picture alone.
 */
export function usePrints(compose: (dt: number, size: { width: number; height: number }) => { prints: readonly Print[] | null; moving: boolean }) {
  const { engine } = useLiquidGlass();
  const scene = usePhotoScene();
  const dark = useDark();
  const marker = useRef<HTMLSpanElement>(null);
  const size = useRef({ width: 0, height: 0 });
  const stale = useRef(true);
  const behind = useRef('#808080');

  useEffect(() => {
    const container = marker.current?.parentElement;
    if (!container) return;
    const measure = new ResizeObserver(() => {
      size.current = { width: container.clientWidth, height: container.clientHeight };
      stale.current = true;
      engine?.invalidate();
    });
    measure.observe(container);
    return () => measure.disconnect();
  }, [engine]);

  useEffect(() => {
    const stage = marker.current?.closest('.stage');
    if (stage) behind.current = getComputedStyle(stage).backgroundColor;
    stale.current = true;
    engine?.invalidate();
  }, [engine, scene, dark]);

  useGlassFrame((dt) => {
    const { width, height } = size.current;
    if (!width || !height) return false;
    const { prints, moving } = compose(dt, size.current);
    if (scene && prints && (moving || stale.current)) {
      scene.draw(prints, width, height, behind.current);
      engine?.invalidateBackdrop();
      stale.current = false;
    }
    return moving;
  });

  return {
    /** Render this once, directly inside the stage. */
    marker: <span ref={marker} hidden />,
    /** Draw again after changing something `compose` reads. */
    refresh: () => { stale.current = true; engine?.invalidate(); },
  };
}

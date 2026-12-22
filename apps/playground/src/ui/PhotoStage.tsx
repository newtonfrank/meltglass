import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { LiquidGlassProvider, useGlassFrame, useLiquidGlass, type LiquidGlassProviderProps, type ReactBackdrop } from '@meltglass/react';
import { detectTier, type Tier } from 'meltglass';
import type { Grid, PhotoScene, Print } from '../art/photo-scene.js';
import type { Photo } from '../photos.js';
import { useDark } from './Theme.js';

const SceneContext = createContext<PhotoScene | null>(null);
/** The stage's photo scene, or null until its GPU code and first pictures have loaded. */
export const usePhotoScene = () => useContext(SceneContext);

export interface StageProps extends Pick<LiquidGlassProviderProps, 'tier' | 'quality' | 'maxPixelRatio' | 'onTierChange'> {
  /** The picture behind the glass. Shown as plain HTML until, or instead of, the GPU version. */
  photo?: Pick<Photo, 'small' | 'large'>;
  /** Draw photographs with `usePhotoScene` instead. These are loaded before the scene takes over. */
  scene?: readonly string[];
  /** Any other backdrop, such as a video or a canvas. */
  backdrop?: ReactBackdrop | undefined;
  className?: string;
  /** Loads the picture first. For the one photo at the top of a page. */
  priority?: boolean;
  /** Which part of the still picture to keep when it is cropped, as CSS `object-position`. */
  position?: string;
  children?: ReactNode;
}

/** A glass stage that only holds a GPU while it is near the screen. */
export function PhotoStage({ photo, scene: sources, backdrop, className = '', tier = 'auto', priority, position, children, onTierChange, ...rest }: StageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [scene, setScene] = useState<PhotoScene | null>(null);
  const [onGpu, setOnGpu] = useState(false);

  useEffect(() => {
    if (!frame.current) return;
    // A jump down the page can deliver "away" and "near" together, so only the newest entry counts.
    const observer = new IntersectionObserver((entries) => setNear(!!entries.at(-1)?.isIntersecting), { rootMargin: '300px' });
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
    })().catch((error: unknown) => {
      // The still picture underneath stays, so the stage keeps working as plain HTML.
      if (cancelled) return;
      console.warn('This stage could not start on the GPU.', error);
      report.current?.('css');
    });
    return () => {
      cancelled = true;
      setScene(null);
      current?.dispose();
    };
  }, [near, wanted, tier]);

  // A stage far from the screen gets no address, so a long page does not fetch every photo at once.
  const still: ReactBackdrop = { type: 'image', src: near && !sources ? (photo?.large ?? '') : '' };
  const behind = backdrop ?? scene?.backdrop ?? still;
  const ready = near && (!sources || !!scene);
  const announce = (next: Tier) => {
    setOnGpu(next !== 'css');
    // While the stage is parked off screen it runs on CSS, which is not worth reporting.
    if (ready || tier === 'css') onTierChange?.(next);
  };

  return (
    <div ref={frame} className={`stage ${onGpu ? 'stage-live' : ''} ${className}`}>
      {/* Stays underneath for good: the canvas covers it once it has drawn, so the stage is never blank. */}
      {photo && (
        <img
          className="stage-still" src={photo.large} srcSet={`${photo.small} 560w, ${photo.large} 1920w`} sizes="100vw" alt="" style={{ objectPosition: position }}
          {...(priority ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
        />
      )}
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
export function usePrints(compose: (dt: number, size: { width: number; height: number }) => { prints: readonly Print[] | null; moving: boolean; grid?: Grid }) {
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
    const { prints, moving, grid } = compose(dt, size.current);
    if (scene && prints && (moving || stale.current)) {
      scene.draw(prints, width, height, behind.current, grid);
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

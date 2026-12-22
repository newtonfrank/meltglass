import { useEffect, useRef } from 'react';
import { Spring } from 'meltglass';
import type { Photo } from '../photos.js';
import { useReducedMotion } from '@/lib/glass';
import { usePhotoScene, usePrints } from './PhotoStage.js';

export interface View { brightness: number; zoom: number; drift: boolean }
export const plainView: View = { brightness: 1, zoom: 1, drift: false };

/**
 * The stage's photo, eased toward whatever the controls on top of it ask for. A new photo fades in, and
 * `video` is drawn in place of the photo. Render it directly inside the stage.
 */
export function LivePhoto({ photo, video = null, view, focusY = 0 }: { photo: Photo; video?: HTMLVideoElement | null; view: View; focusY?: number }) {
  const still = useReducedMotion();
  const scene = usePhotoScene();
  const source = video ? video.src : photo.large;
  const shown = useRef({ current: source, previous: source });
  const fade = useRef(new Spring(1, { stiffness: 60, damping: 16 }));
  const brightness = useRef(new Spring(view.brightness, { stiffness: 120, damping: 20 }));
  const zoom = useRef(new Spring(view.zoom, { stiffness: 90, damping: 18 }));
  const time = useRef(0);
  const self = useRef<HTMLSpanElement>(null);
  const drifting = view.drift && !still;

  const { marker, refresh } = usePrints((dt, size) => {
    const springs = [brightness.current, zoom.current] as const;
    springs[0].target = view.brightness;
    // Drifting needs some picture to spare beyond the edges.
    springs[1].target = Math.max(view.zoom, view.drift ? 1.15 : 1);
    if (still) for (const spring of springs) spring.snap(spring.target);
    const moving = springs.map((spring) => spring.step(dt)).some(Boolean);
    if (drifting) time.current += dt;
    // The old picture stays until the new one has loaded.
    if (shown.current.current !== source && scene?.has(source)) {
      shown.current = { current: source, previous: shown.current.current };
      fade.current.value = still ? 1 : 0;
      fade.current.target = 1;
    }
    const fading = fade.current.step(dt);
    const placed = {
      rect: { x: 0, y: 0, ...size }, exposure: springs[0].value, zoom: springs[1].value,
      shiftX: Math.sin(time.current / 5), shiftY: Math.max(-1, Math.min(1, focusY + Math.sin(time.current / 8) * 0.4)),
    };
    const { current, previous } = shown.current;
    return {
      prints: [...(fading ? [{ src: previous, ...placed }] : []), { src: current, ...placed, opacity: Math.min(1, fade.current.value) }],
      moving: moving || drifting || fading || (!!video && !video.paused),
    };
  });

  useEffect(() => {
    if (!scene) return;
    if (!video) {
      void scene.load([photo.large]).then(refresh);
      return;
    }
    const add = () => { scene.addVideo(video.src, video); refresh(); };
    if (!('requestVideoFrameCallback' in video)) return add();
    const request = video.requestVideoFrameCallback(add);
    return () => video.cancelVideoFrameCallback(request);
  }, [scene, video, photo]);

  useEffect(() => {
    refresh();
    // Without a GPU the plain picture underneath takes the same settings.
    for (const picture of self.current?.closest('.stage')?.querySelectorAll<HTMLElement>('.stage-still, .video-picture') ?? []) {
      picture.style.filter = `brightness(${view.brightness})`;
      picture.style.scale = String(view.zoom);
    }
  }, [view, photo, video]);

  return <>{marker}<span ref={self} hidden /></>;
}

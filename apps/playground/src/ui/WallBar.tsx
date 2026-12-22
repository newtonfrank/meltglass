import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring, type GlassOptics, type PresetName } from 'meltglass';
import { Minus, Plus, X } from 'lucide-react';
import type { Photo } from '../photos.js';
import { useReducedMotion } from '@/lib/glass';

const materials: { name: PresetName; label: string }[] = [
  { name: 'clear', label: 'Clear' }, { name: 'frosted', label: 'Frosted' }, { name: 'prism', label: 'Prism' }, { name: 'mercury', label: 'Mercury' },
];
/** Enough dark tint to keep white text readable over any photograph, even a white one. */
const optics: Record<PresetName, Partial<GlassOptics>> = {
  clear: { scrim: 0.54, tint: '#07131c', thickness: 70, bezel: 20, shadow: 0.26 },
  frosted: { scrim: 0.5, tint: '#07131c', bezel: 18, shadow: 0.26 },
  prism: { scrim: 0.54, tint: '#07131c', thickness: 110, bezel: 24, shadow: 0.26 },
  mercury: { scrim: 0.62, thickness: 60, bezel: 24, tint: '#171d26', fresnel: 2.4, shadow: 0.3 },
};
const HEIGHT = 52;
const GAP = 16;
/** Small enough, closed, that the melt does not swell the bar around it. */
const HIDDEN = 4;

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * One piece of glass that pinches apart into a title and a close button when a photo opens.
 * Both pieces are always there: closed, the second hides inside the first, and the melt joins them.
 */
export function WallBar({ photo, onClose, material, onMaterial, onZoom }: {
  photo: Photo | null; onClose(): void; material: PresetName; onMaterial(next: PresetName): void; onZoom(factor: number): void;
}) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const bar = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const second = useRef<HTMLElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const split = useRef(new Spring(0, { stiffness: 190, damping: 19 }));
  const widths = useRef({ tools: 0, title: 0 });
  // Keeps the last title readable while the pieces join again.
  const [last, setLast] = useState(photo);
  if (photo && photo !== last) setLast(photo);

  const place = () => {
    const s = split.current.value;
    const { tools: closed, title: opened } = widths.current;
    if (!bar.current || !main.current || !second.current || !closed) return;
    const width = closed + (opened - closed) * s;
    const size = HIDDEN + (HEIGHT - HIDDEN) * Math.min(1, Math.max(0, s * 1.6));
    const left = -(width + s * (HEIGHT + GAP)) / 2;
    main.current.style.width = `${width}px`;
    main.current.style.translate = `${left}px 0`;
    second.current.style.width = second.current.style.height = `${size}px`;
    second.current.style.translate = `${left + width - HEIGHT * 0.5 - size / 2 + s * (HEIGHT + GAP)}px ${(HEIGHT - size) / 2}px`;
    bar.current.style.setProperty('--split', String(Math.min(1, Math.max(0, s))));
  };

  useIsomorphicLayoutEffect(() => {
    const measure = () => {
      widths.current = { tools: tools.current?.scrollWidth ?? 0, title: title.current?.scrollWidth ?? 0 };
      place();
      engine?.invalidate();
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [tools.current, title.current]) if (element) observer.observe(element);
    return () => observer.disconnect();
  }, [engine, last]);

  useEffect(() => {
    split.current.target = photo ? 1 : 0;
    if (still) split.current.snap(split.current.target);
    place();
    engine?.invalidate();
    if (photo) second.current?.focus({ preventScroll: true });
  }, [photo, still, engine]);

  useGlassFrame((dt) => {
    const moving = split.current.step(dt);
    place();
    return moving;
  });

  const shared = { group: 'wall-bar', melt: 30, preset: material, optics: optics[material], interactive: 0.5 } as const;
  return (
    <div ref={bar} className="wall-bar" data-open={!!photo}>
      <GlassPanel {...shared} ref={main} className="wall-bar-main" shape={{ type: 'pill' }}>
        <div ref={tools} className="wall-tools" inert={!!photo}>
          <div role="radiogroup" aria-label="Glass material" className="segments">
            {materials.map(({ name, label }) => (
              <label key={name}>
                <input type="radio" name="material" value={name} checked={material === name} onChange={() => onMaterial(name)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="wall-zoom">
            <button type="button" aria-label="Zoom out" onClick={() => onZoom(1 / 1.25)}><Minus aria-hidden /></button>
            <button type="button" aria-label="Zoom in" onClick={() => onZoom(1.25)}><Plus aria-hidden /></button>
          </div>
        </div>
        <div ref={title} className="wall-title" inert={!photo}>
          {last && <><strong>{last.title}</strong><a href={last.source}>{last.by}</a></>}
        </div>
      </GlassPanel>
      <GlassPanel {...shared} ref={second} as="button" type="button" className="wall-close" shape={{ type: 'pill' }} aria-label="Close photo" inert={!photo} onClick={onClose}>
        <X aria-hidden />
      </GlassPanel>
    </div>
  );
}

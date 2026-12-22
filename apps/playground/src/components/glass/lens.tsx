'use client';
import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { useReducedMotion } from '@/lib/glass';
import './lens.css';

const KEYS: Record<string, [number, number]> = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] };

/** Follows the pointer across the stage it is in. Clicks go straight through to the page beneath. */
export function Lens() {
  const { engine, tier } = useLiquidGlass();
  const still = useReducedMotion();
  const lens = useRef<HTMLElement>(null);
  const at = useRef({ x: new Spring(0, { stiffness: 230, damping: 24 }), y: new Spring(0, { stiffness: 230, damping: 24 }) });

  const aim = (x: number, y: number) => {
    const { x: sx, y: sy } = at.current, element = lens.current, stage = element?.offsetParent;
    if (!element || !stage) return;
    // Its middle may reach the edges, so every part of the page can be looked at.
    const keep = (value: number, start: number, size: number, total: number) => Math.max(-start - size / 2, Math.min(total - start - size / 2, value));
    sx.target = keep(x, element.offsetLeft, element.offsetWidth, stage.clientWidth);
    sy.target = keep(y, element.offsetTop, element.offsetHeight, stage.clientHeight);
    if (still) { sx.snap(sx.target); sy.snap(sy.target); }
    engine?.invalidate();
  };
  useGlassFrame((dt) => {
    const { x, y } = at.current;
    const moving = [x.step(dt, 0.05), y.step(dt, 0.05)].some(Boolean);
    if (lens.current) lens.current.style.translate = `${x.value}px ${y.value}px`;
    return moving;
  });

  useEffect(() => {
    const stage = lens.current?.offsetParent as HTMLElement | null | undefined;
    if (!stage) return;
    const follow = (event: PointerEvent) => {
      const element = lens.current;
      if (!element) return;
      const box = stage.getBoundingClientRect();
      aim(event.clientX - box.x - element.offsetLeft - element.offsetWidth / 2, event.clientY - box.y - element.offsetTop - element.offsetHeight / 2);
    };
    stage.addEventListener('pointermove', follow, { passive: true });
    stage.addEventListener('pointerdown', follow, { passive: true });
    return () => {
      stage.removeEventListener('pointermove', follow);
      stage.removeEventListener('pointerdown', follow);
    };
  }, [engine, still]);

  const nudge = (event: KeyboardEvent) => {
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    aim(at.current.x.target + step[0], at.current.y.target + step[1]);
  };
  return (
    <>
      <GlassPanel ref={lens} className="glass-lens" aria-hidden preset="prism" shape={{ type: 'pill' }} optics={{ thickness: 84, bezel: 70, dispersion: 0.045, shadow: 0.16 }} />
      <button type="button" className="lens-handle" onKeyDown={nudge} onPointerDown={(event: ReactPointerEvent) => event.preventDefault()}>Move the lens with the arrow keys</button>
      {tier === 'css' && <p className="lens-note">This browser can’t bend live HTML yet, so the lens is frosted.</p>}
    </>
  );
}

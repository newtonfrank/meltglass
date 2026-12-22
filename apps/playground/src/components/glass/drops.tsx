'use client';
import { useEffect, useId, useRef } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring, type SpringOptions } from 'meltglass';
import { liquid, useReducedMotion } from '@/lib/glass';
import './drops.css';

const KEYS: Record<string, [number, number]> = { ArrowLeft: [-28, 0], ArrowRight: [28, 0], ArrowUp: [0, -28], ArrowDown: [0, 28] };

/**
 * Makes a positioned element draggable by pointer or arrow keys, and keeps it inside its stage.
 * It trails the pointer on a spring and stretches along its direction of travel, the way a drop does.
 */
export function useSpringDrag<T extends HTMLElement>(options: SpringOptions = { stiffness: 190, damping: 15 }) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const ref = useRef<T>(null);
  const state = useRef({ x: new Spring(0, options), y: new Spring(0, options), grab: null as { x: number; y: number } | null });

  const limit = (x: number, y: number) => {
    const { x: sx, y: sy } = state.current;
    const element = ref.current, stage = element?.offsetParent;
    if (!element || !stage) return;
    sx.target = Math.max(-element.offsetLeft, Math.min(stage.clientWidth - element.offsetLeft - element.offsetWidth, x));
    sy.target = Math.max(-element.offsetTop, Math.min(stage.clientHeight - element.offsetTop - element.offsetHeight, y));
    if (still) { sx.snap(sx.target); sy.snap(sy.target); }
    engine?.invalidate();
  };

  useGlassFrame((dt) => {
    const { x, y } = state.current;
    const moving = [x.step(dt, 0.05), y.step(dt, 0.05)].some(Boolean);
    const element = ref.current;
    if (element) {
      const speed = Math.hypot(x.velocity, y.velocity);
      const stretch = Math.min(0.24, speed / 5200) * ((speed ? Math.abs(x.velocity) / speed : 0) * 2 - 1);
      element.style.translate = `${x.value}px ${y.value}px`;
      element.style.scale = `${1 + stretch} ${1 - stretch}`;
    }
    return moving;
  });

  // A stage that gets smaller would otherwise leave the drop outside it.
  useEffect(() => {
    const stage = ref.current?.offsetParent;
    if (!stage) return;
    const observer = new ResizeObserver(() => limit(state.current.x.target, state.current.y.target));
    observer.observe(stage);
    return () => observer.disconnect();
  }, [engine, still]);

  const release = () => { state.current.grab = null; };
  return {
    ref,
    onPointerDown(event: PointerEvent<T>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const { x, y } = state.current;
      state.current.grab = { x: event.clientX - x.target, y: event.clientY - y.target };
    },
    onPointerMove(event: PointerEvent<T>) {
      const { grab } = state.current;
      if (grab) limit(event.clientX - grab.x, event.clientY - grab.y);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onKeyDown(event: KeyboardEvent<T>) {
      const step = KEYS[event.key];
      if (!step) return;
      event.preventDefault();
      limit(state.current.x.target + step[0], state.current.y.target + step[1]);
    },
  };
}

export interface DropProps {
  name: string;
  /** Any CSS lengths. `left` and `top` are where it starts. */
  style: Pick<CSSProperties, 'width' | 'height' | 'left' | 'top'>;
  group?: string;
  /** How far apart two drops start to join, in CSS pixels. */
  melt?: number;
}

export function Drop({ name, style, group = 'drops', melt = 78 }: DropProps) {
  const hint = useId();
  const drag = useSpringDrag<HTMLElement>();
  return (
    <>
      <GlassPanel
        as="button" type="button" className="glass-ui glass-drop" aria-label={name} aria-describedby={hint}
        {...liquid(0)} shape={{ type: 'pill' }} group={group} melt={melt} interactive droplet={24} style={style} {...drag}
      />
      <span id={hint} hidden>Drag it, or use the arrow keys.</span>
    </>
  );
}

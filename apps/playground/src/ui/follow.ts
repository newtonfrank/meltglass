import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring, type SpringOptions } from 'meltglass';
import { useReducedMotion } from './motion.js';

const KEYS: Record<string, [number, number]> = { ArrowLeft: [-28, 0], ArrowRight: [28, 0], ArrowUp: [0, -28], ArrowDown: [0, 28] };

/**
 * Makes an element draggable by pointer or arrow keys. It trails the pointer on a spring
 * and stretches along its direction of travel, the way a drop does.
 */
export function useSpringDrag<T extends HTMLElement>(start: { x: number; y: number }, options: SpringOptions = { stiffness: 190, damping: 15 }) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const ref = useRef<T>(null);
  const state = useRef({ x: new Spring(0, options), y: new Spring(0, options), grab: null as { x: number; y: number } | null });

  const limit = (x: number, y: number) => {
    const { x: sx, y: sy } = state.current;
    const element = ref.current, stage = element?.offsetParent;
    if (!element || !stage) return;
    const room = (position: number, size: number, total: number) => [-position, total - position - size] as const;
    const [left, right] = room(element.offsetLeft, element.offsetWidth, stage.clientWidth);
    const [top, bottom] = room(element.offsetTop, element.offsetHeight, stage.clientHeight);
    sx.target = Math.max(left, Math.min(right, x));
    sy.target = Math.max(top, Math.min(bottom, y));
    if (still) { sx.snap(sx.target); sy.snap(sy.target); }
    engine?.invalidate();
  };

  useGlassFrame((dt) => {
    const { x, y } = state.current;
    const moving = [x.step(dt, 0.05), y.step(dt, 0.05)].some(Boolean);
    const element = ref.current;
    if (element) {
      const speed = Math.hypot(x.velocity, y.velocity);
      const stretch = Math.min(0.24, speed / 5200);
      const across = speed ? Math.abs(x.velocity) / speed : 0;
      element.style.translate = `${x.value}px ${y.value}px`;
      element.style.scale = `${1 + stretch * (across * 2 - 1)} ${1 - stretch * (across * 2 - 1)}`;
    }
    return moving;
  });
  useEffect(() => engine?.invalidate(), [engine]);

  return {
    ref,
    style: { left: `${start.x}%`, top: `${start.y}%` },
    onPointerDown(event: PointerEvent<T>) {
      event.currentTarget.setPointerCapture(event.pointerId);
      const { x, y } = state.current;
      state.current.grab = { x: event.clientX - x.target, y: event.clientY - y.target };
    },
    onPointerMove(event: PointerEvent<T>) {
      const { grab } = state.current;
      if (grab) limit(event.clientX - grab.x, event.clientY - grab.y);
    },
    onPointerUp() { state.current.grab = null; },
    onPointerCancel() { state.current.grab = null; },
    onKeyDown(event: KeyboardEvent<T>) {
      const step = KEYS[event.key];
      if (!step) return;
      event.preventDefault();
      const { x, y } = state.current;
      limit(x.target + step[0], y.target + step[1]);
    },
  };
}

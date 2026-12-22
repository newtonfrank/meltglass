import { useMotionValue, useMotionValueEvent, useSpring } from 'motion/react';
import type { PointerEvent } from 'react';
import { useReducedMotion } from '@/lib/glass';

const spring = { stiffness: 70, damping: 18, mass: 0.7 };

/**
 * Where the mouse is over an element, from -1 to 1 each way, trailing on a spring. Zero at rest,
 * for touch, and for people who asked for less motion. `onChange` runs on every step.
 */
export function useSway(onChange: (x: number, y: number) => void) {
  const still = useReducedMotion();
  const x = useMotionValue(0), y = useMotionValue(0);
  const easedX = useSpring(x, spring), easedY = useSpring(y, spring);
  const report = () => onChange(easedX.get(), easedY.get());
  useMotionValueEvent(easedX, 'change', report);
  useMotionValueEvent(easedY, 'change', report);
  return {
    x: easedX, y: easedY,
    handlers: {
      onPointerMove(event: PointerEvent<HTMLElement>) {
        if (still || event.pointerType !== 'mouse') return;
        const box = event.currentTarget.getBoundingClientRect();
        x.set(((event.clientX - box.x) / box.width) * 2 - 1);
        y.set(((event.clientY - box.y) / box.height) * 2 - 1);
      },
      onPointerLeave() { x.set(0); y.set(0); },
    },
  };
}

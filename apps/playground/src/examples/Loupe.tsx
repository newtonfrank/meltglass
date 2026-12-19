import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { useReducedMotion } from '../ui/motion.js';
import { Stage } from '../ui/Stage.js';

const KEYS: Record<string, [number, number]> = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] };

/** Ordinary HTML. Nothing in here knows about the glass. */
function Specimen() {
  const [count, setCount] = useState(0);
  return (
    <div className="specimen">
      <h3>This paragraph is real</h3>
      <p>Select it, search for it, translate it. The lens is bending the live page, and the page still works while it does.</p>
      <p>
        <button type="button" onClick={() => setCount(count + 1)}>Pressed {count} {count === 1 ? 'time' : 'times'}</button>
        <label>Your name <input type="text" autoComplete="off" placeholder="Type under the lens" /></label>
      </p>
    </div>
  );
}

function Lens() {
  const { engine, tier } = useLiquidGlass();
  const still = useReducedMotion();
  const lens = useRef<HTMLElement>(null);
  const at = useRef({ x: new Spring(0, { stiffness: 230, damping: 24 }), y: new Spring(0, { stiffness: 230, damping: 24 }) });

  const aim = (x: number, y: number) => {
    const { x: sx, y: sy } = at.current;
    sx.target = x;
    sy.target = y;
    if (still) { sx.snap(x); sy.snap(y); }
    engine?.invalidate();
  };
  useGlassFrame((dt) => {
    const { x, y } = at.current;
    const moving = [x.step(dt, 0.05), y.step(dt, 0.05)].some(Boolean);
    if (lens.current) lens.current.style.translate = `${x.value}px ${y.value}px`;
    return moving;
  });

  const follow = (event: globalThis.PointerEvent) => {
    const stage = lens.current?.offsetParent, element = lens.current;
    if (!stage || !element) return;
    const box = stage.getBoundingClientRect();
    aim(event.clientX - box.x - element.offsetLeft - element.offsetWidth / 2, event.clientY - box.y - element.offsetTop - element.offsetHeight / 2);
  };
  const listen = (node: HTMLElement | null) => {
    lens.current = node;
    const stage = node?.offsetParent as HTMLElement | null | undefined;
    stage?.addEventListener('pointermove', follow, { passive: true });
    return () => stage?.removeEventListener('pointermove', follow);
  };
  const nudge = (event: KeyboardEvent) => {
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    aim(at.current.x.target + step[0], at.current.y.target + step[1]);
  };
  return (
    <>
      <GlassPanel ref={listen} className="lens" aria-hidden preset="prism" shape={{ type: 'pill' }} optics={{ thickness: 84, bezel: 70, dispersion: 0.045, shadow: 0.28 }} />
      <button type="button" className="lens-handle" onKeyDown={nudge} onPointerDown={(event: PointerEvent) => event.preventDefault()}>Move the lens with the arrow keys</button>
      {tier === 'css' && <p className="note">This browser cannot bend live HTML yet, so the lens is frosted instead.</p>}
    </>
  );
}

export const Loupe = () => <Stage content={<Specimen />}><Lens /></Stage>;

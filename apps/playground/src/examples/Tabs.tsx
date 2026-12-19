import { useEffect, useRef, useState } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { useReducedMotion } from '../ui/motion.js';
import { Stage } from '../ui/Stage.js';

const places = ['Furnace', 'Bench', 'Kiln', 'Cold shop'];

function Bar() {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const [selected, setSelected] = useState(0);
  const hovered = useRef<number | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const glider = useRef<HTMLElement>(null);
  // The leading edge is quicker than the trailing one, so the glass stretches toward where it is going.
  const left = useRef(new Spring(0)), right = useRef(new Spring(0));
  const settled = useRef(false);

  useGlassFrame((dt) => {
    const target = buttons.current[hovered.current ?? selected];
    if (!target || !glider.current) return false;
    const [a, b] = [left.current, right.current];
    const goingRight = target.offsetLeft > a.target;
    a.target = target.offsetLeft;
    b.target = target.offsetLeft + target.offsetWidth;
    if (a.target !== a.value && Math.abs(a.target - a.value) > 1) {
      [a.stiffness, b.stiffness] = goingRight ? [170, 420] : [420, 170];
    }
    if (!settled.current || still) { a.snap(a.target); b.snap(b.target); settled.current = true; }
    const moving = [a.step(dt, 0.05), b.step(dt, 0.05)].some(Boolean);
    glider.current.style.translate = `${a.value}px 0`;
    glider.current.style.width = `${Math.max(40, b.value - a.value)}px`;
    return moving;
  });
  useEffect(() => engine?.invalidate(), [engine, selected]);

  const preview = (index: number | null) => { hovered.current = index; engine?.invalidate(); };
  return (
    <GlassPanel as="nav" className="tabs" aria-label="Studio" preset="frosted" shape={{ type: 'pill' }} optics={{ scrim: 0.3, roughness: 10 }} onPointerLeave={() => preview(null)}>
      <GlassPanel ref={glider} className="glider" aria-hidden preset="clear" shape={{ type: 'pill' }} interactive optics={{ thickness: 50, bezel: 20, shadow: 0.16 }} />
      {places.map((place, i) => (
        <button
          key={place} type="button" ref={(node) => { buttons.current[i] = node; }} aria-current={i === selected ? 'page' : undefined}
          onClick={() => setSelected(i)} onPointerEnter={() => preview(i)} onFocus={() => preview(i)} onBlur={() => preview(null)}
        >
          {place}
        </button>
      ))}
    </GlassPanel>
  );
}

export const Tabs = () => <Stage seed={11.3}><Bar /></Stage>;

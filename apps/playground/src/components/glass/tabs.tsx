'use client';
import { useEffect, useRef, useState } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { liquid, useReducedMotion } from '@/lib/glass';
import './tabs.css';

export interface TabBarProps {
  items: readonly string[];
  /** Names the bar for screen readers. */
  label: string;
  defaultValue?: string;
  onChange?(item: string): void;
}

export function TabBar({ items, label, defaultValue, onChange }: TabBarProps) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const [selected, setSelected] = useState(Math.max(0, items.indexOf(defaultValue ?? '')));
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
    if (Math.abs(a.target - a.value) > 1) [a.stiffness, b.stiffness] = goingRight ? [170, 420] : [420, 170];
    if (!settled.current || still) { a.snap(a.target); b.snap(b.target); settled.current = true; }
    const moving = [a.step(dt, 0.05), b.step(dt, 0.05)].some(Boolean);
    glider.current.style.translate = `${a.value}px 0`;
    glider.current.style.width = `${Math.max(40, b.value - a.value)}px`;
    return moving;
  });
  useEffect(() => engine?.invalidate(), [engine, selected]);

  const preview = (index: number | null) => { hovered.current = index; engine?.invalidate(); };
  return (
    <GlassPanel as="nav" className="glass-ui glass-tabs" aria-label={label} {...liquid(0.43)} shape={{ type: 'pill' }} onPointerLeave={() => preview(null)}>
      <GlassPanel ref={glider} className="tabs-glider" aria-hidden {...liquid(0.32, { thickness: 130, bezel: 22, shadow: 0.12 })} shape={{ type: 'pill' }} interactive />
      {items.map((item, i) => (
        <button
          key={item} type="button" ref={(node) => { buttons.current[i] = node; }} aria-current={i === selected ? 'page' : undefined}
          onClick={() => { setSelected(i); onChange?.(item); }} onFocus={() => preview(i)} onBlur={() => preview(null)}
          // A finger never leaves, so a tap must not leave a hover behind.
          onPointerEnter={(event) => { if (event.pointerType !== 'touch') preview(i); }}
        >
          {item}
        </button>
      ))}
    </GlassPanel>
  );
}

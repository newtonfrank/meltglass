'use client';
import { useRef, useState } from 'react';
import type { ComponentType, KeyboardEvent } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { liquid, useReducedMotion } from '@/lib/glass';
import './dock.css';

export interface DockItem { name: string; Icon: ComponentType<{ 'aria-hidden'?: boolean }> }
export interface DockProps {
  items: readonly DockItem[];
  label?: string;
  /** Name of the item that starts out open. */
  defaultOpen?: string;
  onOpen?(name: string): void;
}

const REACH = 150;

export function Dock({ items, label = 'Dock', defaultOpen, onOpen }: DockProps) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const [open, setOpen] = useState(defaultOpen ?? items[0]?.name);
  const [stop, setStop] = useState(0);
  const buttons = useRef<(HTMLElement | null)[]>([]);
  const pointer = useRef<number | null>(null);
  const springs = useRef<Spring[]>([]);

  useGlassFrame((dt) => {
    // Measure every button first, then write, so the browser lays out once per frame.
    const centres = items.map((_, i) => {
      const box = buttons.current[i]?.getBoundingClientRect();
      return box ? box.x + box.width / 2 : 0;
    });
    let moving = false;
    items.forEach((_, i) => {
      const spring = (springs.current[i] ??= new Spring(1, { stiffness: 320, damping: 22 }));
      const distance = pointer.current === null ? Infinity : pointer.current - centres[i]!;
      spring.target = still ? 1 : 1 + 0.55 * Math.exp(-(distance ** 2) / (2 * (REACH / 2) ** 2));
      moving = spring.step(dt) || moving;
      buttons.current[i]?.style.setProperty('--grow', spring.value.toFixed(4));
    });
    return moving;
  });

  const follow = (x: number | null) => { pointer.current = x; engine?.invalidate(); };
  const onKeyDown = (event: KeyboardEvent) => {
    const next = { ArrowRight: stop + 1, ArrowLeft: stop - 1, Home: 0, End: items.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons.current[(next + items.length) % items.length]?.focus();
  };
  return (
    <div className="glass-ui glass-dock" role="toolbar" aria-label={label} onKeyDown={onKeyDown} onPointerMove={(e) => follow(e.clientX)} onPointerLeave={() => follow(null)} onPointerCancel={() => follow(null)}>
      {items.map(({ name, Icon }, i) => (
        <GlassPanel
          key={name} as="button" type="button" aria-label={name} aria-current={open === name ? 'true' : undefined} tabIndex={i === stop ? 0 : -1}
          onFocus={() => setStop(i)} onClick={() => { setOpen(name); onOpen?.(name); }} ref={(node) => { buttons.current[i] = node; }}
          {...liquid(0.34, { thickness: 80, bezel: 15 })} shape={{ type: 'circle' }} group="dock" melt={26} interactive
        >
          <Icon aria-hidden />
        </GlassPanel>
      ))}
    </div>
  );
}

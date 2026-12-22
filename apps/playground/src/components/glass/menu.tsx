'use client';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentType, KeyboardEvent } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { ChevronDown } from 'lucide-react';
import { liquid, useReducedMotion } from '@/lib/glass';
import './menu.css';

export interface MenuItem { name: string; Icon?: ComponentType<{ 'aria-hidden'?: boolean }>; onSelect(): void }
export interface GlassMenuProps { label: string; items: readonly MenuItem[] }

const glass = { group: 'menu', melt: 34, ...liquid(0.49) } as const;

export function GlassMenu({ label, items }: GlassMenuProps) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const out = useRef(new Spring(0, { stiffness: 230, damping: 22 }));
  const enter = useRef<'first' | 'last' | null>(null);
  const rows = () => [...(list.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];

  useGlassFrame((dt) => {
    const moving = out.current.step(dt);
    root.current?.style.setProperty('--out', out.current.value.toFixed(4));
    return moving;
  });
  useEffect(() => {
    out.current.target = open ? 1 : 0;
    if (still) out.current.snap(out.current.target);
    engine?.invalidate();
    if (!open) return;
    if (enter.current) rows().at(enter.current === 'first' ? 0 : -1)?.focus();
    enter.current = null;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, still, engine]);

  const close = () => { setOpen(false); trigger.current?.focus(); };
  const fromTrigger = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) return close();
    const way = { ArrowDown: 'first', Enter: 'first', ' ': 'first', ArrowUp: 'last' } as const;
    const next = way[event.key as keyof typeof way];
    if (!next || (open && (event.key === 'Enter' || event.key === ' '))) return;
    event.preventDefault();
    if (open) rows().at(next === 'first' ? 0 : -1)?.focus();
    else { enter.current = next; setOpen(true); }
  };
  const inMenu = (event: KeyboardEvent) => {
    const all = rows(), at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
    if (event.key === 'Tab') setOpen(false);
    else if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if (to !== undefined) { event.preventDefault(); all.at(to % all.length)?.focus(); }
  };

  return (
    <div ref={root} className="glass-ui glass-menu">
      <GlassPanel
        {...glass} ref={trigger} as="button" type="button" className="menu-trigger" shape={{ type: 'pill' }} interactive={0.5}
        aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} onKeyDown={fromTrigger}
      >
        {label} <ChevronDown aria-hidden />
      </GlassPanel>
      <GlassPanel {...glass} ref={list} id={id} className="menu-list" role="menu" aria-label={label} shape={{ type: 'rect', radius: 24 }} inert={!open} onKeyDown={inMenu}>
        {items.map(({ name, Icon, onSelect }) => (
          <button
            key={name} type="button" role="menuitem" tabIndex={-1}
            onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })} onClick={() => { onSelect(); close(); }}
          >
            {Icon && <Icon aria-hidden />}{name}
          </button>
        ))}
      </GlassPanel>
    </div>
  );
}

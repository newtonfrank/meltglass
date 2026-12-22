'use client';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentType, CSSProperties, KeyboardEvent } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { Plus } from 'lucide-react';
import { liquid, useReducedMotion } from '@/lib/glass';
import './speed-dial.css';

export interface DialAction { name: string; Icon: ComponentType<{ 'aria-hidden'?: boolean }>; onSelect(): void }
export interface SpeedDialProps { label: string; actions: readonly DialAction[] }

const glass = { group: 'dial', melt: 30, ...liquid(0.5) } as const;

/** One round button that pours out a few actions. */
export function SpeedDial({ label, actions }: SpeedDialProps) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const springs = useRef<Spring[]>([]);

  useGlassFrame((dt) => {
    let moving = false;
    actions.forEach((_, i) => {
      // Nearer actions are stiffer, so the drops leave one after another.
      const spring = (springs.current[i] ??= new Spring(0, { stiffness: 260 - i * 45, damping: 22 - i * 1.5 }));
      spring.target = open ? 1 : 0;
      if (still) spring.snap(spring.target);
      moving = spring.step(dt) || moving;
      root.current?.style.setProperty(`--out-${i}`, spring.value.toFixed(4));
    });
    return moving;
  });
  useEffect(() => {
    engine?.invalidate();
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, engine]);

  const close = () => { setOpen(false); trigger.current?.focus(); };
  const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && open) { event.preventDefault(); close(); } };
  return (
    <div ref={root} className="glass-ui glass-dial" onKeyDown={onKeyDown}>
      <GlassPanel {...glass} ref={trigger} as="button" type="button" className="dial-trigger" shape={{ type: 'circle' }} interactive={0.5} aria-label={label} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Plus aria-hidden />
      </GlassPanel>
      <div id={id} role="group" aria-label={label} inert={!open}>
        {actions.map(({ name, Icon, onSelect }, i) => (
          <GlassPanel
            key={name} {...glass} as="button" type="button" className="dial-action" shape={{ type: 'pill' }} interactive={0.4}
            style={{ '--i': i, '--out': `var(--out-${i}, 0)` } as CSSProperties} onClick={() => { onSelect(); close(); }}
          >
            <Icon aria-hidden /><span>{name}</span>
          </GlassPanel>
        ))}
      </div>
    </div>
  );
}

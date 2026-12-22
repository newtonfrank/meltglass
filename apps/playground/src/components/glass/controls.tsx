'use client';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { liquid, useReducedMotion } from '@/lib/glass';
import './controls.css';

// Like macOS: a solid knob at rest, clear glass while it is held.
const resting = liquid(0.94, { tint: '#ffffff', thickness: 40, bezel: 10 }), holding = liquid(0, { thickness: 60, bezel: 12 });

/** Trails the knob on a spring and stretches it along the track while it travels. `at` runs from 0 to 1. */
function useKnob(at: number) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const knob = useRef<HTMLElement>(null);
  const [held, setHeld] = useState(false);
  const spring = useRef(new Spring(at, { stiffness: 420, damping: 30 }));
  useGlassFrame((dt) => {
    const moving = spring.current.step(dt);
    knob.current?.parentElement?.style.setProperty('--knob', spring.current.value.toFixed(4));
    knob.current?.style.setProperty('--stretch', Math.min(0.5, Math.abs(spring.current.velocity) * 0.07).toFixed(3));
    return moving;
  });
  useEffect(() => {
    spring.current.target = at;
    if (still) spring.current.snap(at);
    engine?.invalidate();
  }, [at, still, engine]);
  const release = () => setHeld(false);
  const glass = { ref: knob, as: 'span', className: 'knob', 'aria-hidden': true, shape: { type: 'pill' }, interactive: 0.6, ...(held ? holding : resting) } as const;
  return { glass, hold: { onPointerDown: () => setHeld(true), onPointerUp: release, onPointerCancel: release, onBlur: release } };
}

export interface GlassSliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  /** Turns the value into the text shown beside the label. */
  format?(value: number): string;
  onChange(value: number): void;
}

export function GlassSlider({ label, value, min = 0, max = 1, step = 0.01, format = (v) => `${Math.round(v * 100)}%`, onChange }: GlassSliderProps) {
  const id = useId();
  const at = (value - min) / (max - min);
  const { glass, hold } = useKnob(at);
  return (
    <div className="glass-ui glass-slider">
      <label htmlFor={id}>{label}</label><output htmlFor={id}>{format(value)}</output>
      <span className="knob-track" style={{ '--at': at, '--fill': `${at * 100}%` } as CSSProperties}>
        <input {...hold} id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={format(value)} onChange={(event) => onChange(Number(event.currentTarget.value))} />
        <GlassPanel {...glass} />
      </span>
    </div>
  );
}

export interface GlassSwitchProps { label: string; checked: boolean; onChange(checked: boolean): void }

export function GlassSwitch({ label, checked, onChange }: GlassSwitchProps) {
  const { glass, hold } = useKnob(checked ? 1 : 0);
  return (
    <label className="glass-ui glass-switch">
      <span>{label}</span>
      <span className="knob-track" data-on={checked} style={{ '--at': checked ? 1 : 0 } as CSSProperties}>
        <input {...hold} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} />
        <GlassPanel {...glass} />
      </span>
    </label>
  );
}

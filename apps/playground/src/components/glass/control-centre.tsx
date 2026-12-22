'use client';
import { useState } from 'react';
import type { ComponentType } from 'react';
import { GlassPanel } from '@meltglass/react';
import { liquid } from '@/lib/glass';
import { GlassSlider } from './controls';
import './control-centre.css';

export interface ControlTile { name: string; Icon: ComponentType<{ 'aria-hidden'?: boolean }>; on?: boolean; /** Shown under the name. Defaults to On and Off. */ status?: readonly [on: string, off: string] }
export interface ControlLevel { name: string; value: number; onChange(value: number): void }
export interface ControlCentreProps {
  /** Wide tiles with a name and a status. */
  tiles: readonly ControlTile[];
  /** Round buttons with only an icon. */
  shortcuts?: readonly ControlTile[];
  levels?: readonly ControlLevel[];
  onToggle?(name: string, on: boolean): void;
}

const glass = { group: 'control-centre', melt: 10, interactive: 0.5, ...liquid(0.58) } as const;

export function ControlCentre({ tiles, shortcuts = [], levels = [], onToggle }: ControlCentreProps) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries([...tiles, ...shortcuts].map((tile) => [tile.name, !!tile.on])));
  const toggle = (name: string) => {
    setOn({ ...on, [name]: !on[name] });
    onToggle?.(name, !on[name]);
  };
  return (
    <div className="glass-ui glass-centre" role="group" aria-label="Control centre">
      {tiles.map(({ name, Icon, status = ['On', 'Off'] }) => (
        <GlassPanel key={name} {...glass} as="button" type="button" className="centre-tile" shape={{ type: 'rect', radius: 30 }} aria-pressed={on[name]} onClick={() => toggle(name)}>
          <span className="centre-icon"><Icon aria-hidden /></span>
          <span><strong>{name}</strong><span>{status[on[name] ? 0 : 1]}</span></span>
        </GlassPanel>
      ))}
      {shortcuts.length > 0 && (
        <div className="centre-row">
          {shortcuts.map(({ name, Icon }) => (
            <GlassPanel key={name} {...glass} as="button" type="button" className="centre-round" shape={{ type: 'circle' }} aria-label={name} aria-pressed={on[name]} onClick={() => toggle(name)}>
              <Icon aria-hidden />
            </GlassPanel>
          ))}
        </div>
      )}
      {levels.length > 0 && (
        <GlassPanel {...glass} interactive={0} className="centre-levels" shape={{ type: 'rect', radius: 28 }}>
          {levels.map(({ name, value, onChange }) => <GlassSlider key={name} label={name} value={value} onChange={onChange} />)}
        </GlassPanel>
      )}
    </div>
  );
}

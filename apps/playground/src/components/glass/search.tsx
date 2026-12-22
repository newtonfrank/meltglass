'use client';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentType, KeyboardEvent } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { Search } from 'lucide-react';
import { liquid, useReducedMotion } from '@/lib/glass';
import './search.css';

export interface SearchItem { name: string; hint?: string; Icon?: ComponentType<{ 'aria-hidden'?: boolean }> }
export interface GlassSearchProps {
  items: readonly SearchItem[];
  label: string;
  placeholder?: string;
  /** Most results shown at once. */
  limit?: number;
  onSelect?(item: SearchItem): void;
}

const ROW = 48, EDGE = 8;
const glass = { group: 'search', melt: 30, ...liquid(0.6) } as const;

/** Results drop out of the field as you type. */
export function GlassSearch({ items, label, placeholder, limit = 5, onSelect }: GlassSearchProps) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const height = useRef(new Spring(0, { stiffness: 260, damping: 26 }));

  const words = query.trim().toLowerCase();
  const found = words ? items.filter(({ name, hint = '' }) => `${name} ${hint}`.toLowerCase().includes(words)).slice(0, limit) : [];
  const shown = open && words !== '';
  const target = shown ? Math.max(1, found.length) * ROW + EDGE * 2 : 0;

  useGlassFrame((dt) => {
    const moving = height.current.step(dt, 0.05);
    root.current?.style.setProperty('--height', `${Math.max(0, height.current.value).toFixed(2)}px`);
    return moving;
  });
  useEffect(() => {
    height.current.target = target;
    if (still) height.current.snap(target);
    engine?.invalidate();
  }, [target, still, engine]);

  const choose = (item: SearchItem) => {
    setQuery(item.name);
    setOpen(false);
    onSelect?.(item);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && (shown || query)) {
      event.preventDefault();
      if (shown) setOpen(false);
      else setQuery('');
    } else if (found.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      setOpen(true);
      if (shown) setActive((active + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length);
    } else if (event.key === 'Enter' && shown && found[active]) {
      event.preventDefault();
      choose(found[active]);
    }
  };

  return (
    <div ref={root} className="glass-ui glass-search" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <GlassPanel {...glass} className="search-field" shape={{ type: 'pill' }} interactive={0.3}>
        <Search aria-hidden />
        <input
          type="text" role="combobox" autoComplete="off" spellCheck={false} aria-label={label} placeholder={placeholder} value={query} aria-expanded={shown} aria-controls={id} aria-autocomplete="list"
          aria-activedescendant={shown && found[active] ? `${id}-${active}` : undefined} onKeyDown={onKeyDown} onFocus={() => setOpen(true)}
          onChange={(event) => { setQuery(event.currentTarget.value); setActive(0); setOpen(true); }}
        />
      </GlassPanel>
      <GlassPanel {...glass} className="search-results" shape={{ type: 'rect', radius: 26 }} inert={!shown}>
        <ul id={id} role="listbox" aria-label={label}>
          {found.map((item, i) => (
            // Focus stays in the field, so pressing a row must not take it.
            <li key={item.name} id={`${id}-${i}`} role="option" aria-selected={i === active} onPointerMove={() => setActive(i)} onPointerDown={(event) => event.preventDefault()} onClick={() => choose(item)}>
              {item.Icon && <item.Icon aria-hidden />}<span>{item.name}</span>{item.hint && <span>{item.hint}</span>}
            </li>
          ))}
        </ul>
        {words && !found.length && <p>Nothing matches “{query.trim()}”</p>}
      </GlassPanel>
      <span role="status" className="search-status">{shown ? `${found.length} ${found.length === 1 ? 'result' : 'results'}` : ''}</span>
    </div>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { X } from 'lucide-react';
import { liquid, useReducedMotion } from '@/lib/glass';
import './notifications.css';

export interface Notice { id: string; title: string; text: string; image: string }
export interface NotificationsProps { notices: readonly Notice[]; label?: string; onDismiss?(id: string): void }

const HEIGHT = 76;
const glass = { group: 'notices', melt: 22, ...liquid(0.58) } as const;

/** A pile of messages in one merge group. Opening the pile pulls them apart. */
export function Notifications({ notices, label = 'Notifications', onDismiss }: NotificationsProps) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const [gone, setGone] = useState<readonly string[]>([]);
  const [open, setOpen] = useState(false);
  const items = notices.filter(({ id }) => !gone.includes(id));
  const spread = open || items.length === 1;
  const root = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  // One spring per card for its place, and one for how far apart the pile is.
  const places = useRef(new Map<string, Spring>());
  const apart = useRef(new Spring(0, { stiffness: 190, damping: 21 }));

  useGlassFrame((dt) => {
    apart.current.target = spread ? 1 : 0;
    if (still) apart.current.snap(apart.current.target);
    let moving = apart.current.step(dt);
    items.forEach(({ id }, i) => {
      const place = places.current.get(id) ?? new Spring(i, { stiffness: 210, damping: 22 });
      places.current.set(id, place);
      place.target = i;
      if (still) place.snap(i);
      moving = place.step(dt) || moving;
      cards.current.get(id)?.style.setProperty('--place', place.value.toFixed(4));
    });
    root.current?.style.setProperty('--apart', apart.current.value.toFixed(4));
    return moving;
  });
  useEffect(() => engine?.invalidate(), [engine, items.length, spread]);

  const dismiss = (id: string) => {
    setGone([...gone, id]);
    onDismiss?.(id);
    // Focus would fall back to the page when its button goes.
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('.notice:not([inert]) button, .notices-toggle')?.focus());
  };
  const restore = () => {
    places.current.clear();
    setGone([]);
    setOpen(false);
  };

  return (
    <div ref={root} className="glass-ui glass-notices" role="group" aria-label={label} style={{ height: notices.length * (HEIGHT + 12) + 44 }}>
      {items.map(({ id, title, text, image }, i) => (
        <GlassPanel
          key={id} {...glass} as="article" className="notice" shape={{ type: 'rect', radius: 22 }} inert={!spread && i > 0}
          ref={(node) => { if (node) cards.current.set(id, node); else cards.current.delete(id); }} style={{ zIndex: items.length - i, '--at': i } as CSSProperties}
        >
          <div className="notice-body">
            <img src={image} alt="" width={44} height={44} />
            <div><strong>{title}</strong><span>{text}</span></div>
            <button type="button" aria-label={`Dismiss: ${title}`} onClick={() => dismiss(id)}><X aria-hidden /></button>
          </div>
        </GlassPanel>
      ))}
      {items.length !== 1 && (
        <GlassPanel
          {...glass} as="button" type="button" className="notices-toggle" shape={{ type: 'pill' }} style={{ '--rows': items.length } as CSSProperties}
          {...(items.length > 1 && { 'aria-expanded': open })} onClick={() => (items.length ? setOpen(!open) : restore())}
        >
          {items.length ? (open ? 'Show less' : `Show all ${items.length}`) : 'No notifications. Bring them back'}
        </GlassPanel>
      )}
      <p role="status" className="notices-status">{gone.length ? `${items.length} ${items.length === 1 ? 'notification' : 'notifications'} left` : ''}</p>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, RefObject } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { useReducedMotion } from './motion.js';
import { useArtwork } from './Stage.js';

const FRICTION = 2.9;
const FULL_MELT_SPEED = 2100;
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Endless glass tiles. They start as one sheet and separate once, as the page opens. Drag them and the sheet stretches; drag fast and neighbours melt together. */
export function MeltingGrid({ headline }: { headline: RefObject<HTMLElement | null> }) {
  const { engine, tier } = useLiquidGlass();
  const art = useArtwork();
  const still = useReducedMotion();
  const cover = useRef<HTMLElement>(null);
  const fallback = useRef<HTMLDivElement>(null);
  const [field, setField] = useState<typeof import('../art/melting-grid.js') | null>(null);
  const [compact, setCompact] = useState(false);
  const onGpu = tier !== null && tier !== 'css' && !!art;

  const motion = useRef({
    x: 0, y: 0, moved: false, vx: 0, vy: 0, dragging: false, lastX: 0, lastY: 0, lastTime: 0,
    farX: new Spring(0, { stiffness: 95, damping: 13 }), farY: new Spring(0, { stiffness: 95, damping: 13 }),
    melt: new Spring(1, { stiffness: 150, damping: 15 }), presence: new Spring(0, { stiffness: 140, damping: 18 }),
    strain: new Spring(0, { stiffness: 40, damping: 12 }),
  });

  useEffect(() => { if (onGpu) void import('../art/melting-grid.js').then(setField); }, [onGpu]);

  useEffect(() => {
    const element = cover.current;
    if (!element || !engine) return;
    let stopped = false;
    const layout = () => {
      const title = headline.current;
      if (!title) return;
      // Whole lines of the headline fit inside one row of tiles, so the gaps never cut through a line.
      const line = parseFloat(getComputedStyle(title).lineHeight);
      const small = line < 80;
      const pitch = line * (small ? 4 : 2);
      setCompact(small);
      const m = motion.current;
      if (!m.moved) {
        m.x = title.offsetLeft - pitch * 0.02 + pitch / 2;
        m.y = title.offsetTop + pitch / 2 - (small ? line * 0.45 : 0);
        m.farX.snap(m.x);
        m.farY.snap(m.y);
      }
      if (field) {
        const { tiles } = field;
        tiles.pitch.value.set(pitch, pitch);
        tiles.halfSize.value.set(pitch * 0.447, pitch * 0.447);
        tiles.radius.value = pitch * 0.2;
      }
      fallback.current?.style.setProperty('--pitch', `${pitch}px`);
      if (art) {
        void document.fonts.ready.then(() => import('../art/lettering.js')).then(({ paintLettering }) => {
          if (stopped) return;
          art.setLettering(paintLettering(element, title));
          title.dataset.painted = '';
          engine.invalidateBackdrop();
        });
      }
      engine.invalidate();
    };
    const observer = new ResizeObserver(layout);
    observer.observe(element);
    return () => {
      stopped = true;
      observer.disconnect();
      delete headline.current?.dataset.painted;
    };
  }, [engine, field, art, headline, onGpu]);

  useGlassFrame((dt) => {
    const m = motion.current;
    if (!m.dragging) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const slow = Math.exp(-FRICTION * dt);
      m.vx *= slow;
      m.vy *= slow;
      if (Math.hypot(m.vx, m.vy) < 4) m.vx = m.vy = 0;
    } else if (performance.now() - m.lastTime > 60) {
      m.vx = m.vy = 0;
    }
    const speed = still ? 0 : Math.min(1, Math.hypot(m.vx, m.vy) / FULL_MELT_SPEED);
    m.farX.target = m.x;
    m.farY.target = m.y;
    if (still) { m.farX.snap(m.x); m.farY.snap(m.y); }
    m.melt.target = speed;
    m.strain.target = speed;
    // Melting is quick, letting go is slower, so you can watch the necks thin out and snap.
    m.melt.stiffness = speed > m.melt.value ? 260 : 46;
    const moving = [m.farX.step(dt, 0.05), m.farY.step(dt, 0.05), m.melt.step(dt), m.presence.step(dt), m.strain.step(dt)].some(Boolean);

    if (field && art) {
      const { tiles } = field;
      tiles.near.value.set(m.x, m.y);
      tiles.far.value.set(m.farX.value, m.farY.value);
      tiles.melt.value = 4 + Math.min(1, Math.max(0, m.melt.value)) * tiles.pitch.value.x * 0.27;
      tiles.presence.value = Math.max(0, m.presence.value);
      art.pan.set(m.farX.value, m.farY.value);
      art.strain.value = Math.max(0, m.strain.value);
      if (moving || m.vx || m.vy || m.dragging) engine?.invalidateBackdrop();
    } else if (fallback.current) {
      fallback.current.style.backgroundPosition = `${m.x}px ${m.y}px`;
      fallback.current.style.setProperty('--x', `${m.x}px`);
      fallback.current.style.setProperty('--y', `${m.y}px`);
    }
    return moving || m.vx !== 0 || m.vy !== 0 || m.dragging;
  });

  const place = (event: PointerEvent) => {
    const m = motion.current;
    const box = event.currentTarget.getBoundingClientRect();
    field?.tiles.pointer.value.set(event.clientX - box.x, event.clientY - box.y);
    m.presence.target = still ? 0 : 1;
    if (m.dragging) {
      const dt = Math.max(1, event.timeStamp - m.lastTime) / 1000;
      const dx = event.clientX - m.lastX, dy = event.clientY - m.lastY;
      m.x += dx;
      m.y += dy;
      const blend = 1 - Math.exp(-dt / 0.035);
      m.vx += (dx / dt - m.vx) * blend;
      m.vy += (dy / dt - m.vy) * blend;
    }
    m.lastX = event.clientX;
    m.lastY = event.clientY;
    m.lastTime = event.timeStamp;
    engine?.invalidate();
  };
  const grab = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const m = motion.current;
    m.vx = m.vy = 0;
    m.moved = true;
    place(event);
    m.dragging = true;
  };
  const release = () => {
    const m = motion.current;
    m.dragging = false;
    if (still) m.vx = m.vy = 0;
    engine?.invalidate();
  };
  const nudge = (event: KeyboardEvent) => {
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    const m = motion.current;
    m.moved = true;
    if (still) { m.x += step[0] * 60; m.y += step[1] * 60; } else { m.vx += step[0] * 620; m.vy += step[1] * 620; }
    engine?.invalidate();
  };

  const props = {
    ref: cover, className: 'grid-cover', role: 'group', tabIndex: 0,
    'aria-label': 'Glass tiles. Drag, or press the arrow keys, to move them.',
    onPointerDown: grab, onPointerMove: place, onPointerUp: release, onPointerCancel: release, onKeyDown: nudge,
    onPointerLeave: () => { motion.current.presence.target = 0; engine?.invalidate(); },
  };
  return field && onGpu
    ? <GlassPanel {...props} preset="clear" shape={{ type: 'custom', id: 'melting-grid' }} interactive={0.6} optics={compact ? SMALL_TILE_OPTICS : TILE_OPTICS} />
    : <div {...props} ref={cover as RefObject<HTMLDivElement>}><div ref={fallback} className="grid-fallback" /></div>;
}

const TILE_OPTICS = { thickness: 44, bezel: 24, dispersion: 0.04, shadow: 0.12, scrim: 0.04 };
/** Small type needs a gentler rim to stay readable. */
const SMALL_TILE_OPTICS = { ...TILE_OPTICS, thickness: 24, bezel: 15 };

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { useLiquidGlass } from '@meltglass/react';
import { Spring, type PresetName, type Tier } from 'meltglass';
import { buildWall, centreTile, mixRect, tileAt, tilesInView, type Tile } from '../art/wall-layout.js';
import { wallPhotos, type Photo } from '../photos.js';
import { WallBar } from './WallBar.js';
import { useReducedMotion } from '@/lib/glass';
import { PhotoStage, usePhotoScene, usePrints } from './PhotoStage.js';
import '../styles/wall.css';

const COLUMNS = 5;
const wall = buildWall(wallPhotos.map((photo) => photo.tile), COLUMNS);
const smallSources = wallPhotos.map((photo) => photo.small);

/** Column width for a stage this wide. `--col` in wall.css says the same thing. */
const columnWidth = (stage: number) => Math.min(262, Math.max(164, 105 + stage * 0.166));
const RADIUS = 10;
const FRICTION = 2.6;
/** How far a press may wander and still count as a click. */
const SLOP = 6;
const KEYS: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
/** The point of the wall that starts in the middle of the stage, in column widths. */
const START = { x: 2.55, y: 1.42 };

/** Tiles placed around the middle of the stage, so the HTML version needs no measuring. */
const tilesAround = (x: number, y: number, width: number, height: number) =>
  tilesInView(wall, { x: width / 2 - x, y: height / 2 - y, width, height })
    .map((tile) => ({ ...tile, x: tile.x - width / 2, y: tile.y - height / 2 }));

interface Open { tile: Tile; photo: Photo }

function Wall({ onOpenChange, open, material, setMaterial }: {
  open: Open | null; onOpenChange(next: Open | null): void; material: PresetName; setMaterial(next: PresetName): void;
}) {
  const { engine, tier } = useLiquidGlass();
  const scene = usePhotoScene();
  const still = useReducedMotion();
  const cover = useRef<HTMLDivElement>(null);
  const plain = useRef<HTMLDivElement>(null);
  const letGo = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [plainTiles, setPlainTiles] = useState(() => tilesAround(START.x, START.y, 5.6, 3));
  const onGpu = !!scene && tier !== null && tier !== 'css';

  const motion = useRef({
    ...START, vx: 0, vy: 0, dragging: false, travelled: 0, lastX: 0, lastY: 0, lastTime: 0, greeted: false,
    zoom: new Spring(1, { stiffness: 170, damping: 24 }), openness: new Spring(0, { stiffness: 150, damping: 21 }),
    tiles: [] as Tile[], shown: null as Open | null,
  });

  // The closing photo stays drawn until it is back in its place.
  useEffect(() => {
    const m = motion.current;
    if (open) m.shown = open;
    m.openness.target = open ? 1 : 0;
    if (still) m.openness.snap(m.openness.target);
    m.vx = m.vy = 0;
    engine?.invalidate();
  }, [open, still, engine]);

  const { marker, refresh } = usePrints((dt, size) => {
    const m = motion.current;
    const column = columnWidth(size.width);
    // One slow glide as the page opens shows what the glass does before anyone touches it.
    if (onGpu && !m.greeted) { m.greeted = true; if (!still && !m.travelled) { m.vx = -1.5; m.vy = -0.35; } }
    if (!m.dragging) {
      const slow = Math.exp(-FRICTION * dt);
      m.x -= m.vx * dt; m.y -= m.vy * dt;
      m.vx *= slow; m.vy *= slow;
      if (Math.hypot(m.vx, m.vy) < 0.012) m.vx = m.vy = 0;
    } else if (performance.now() - m.lastTime > 60) m.vx = m.vy = 0;
    const moving = [m.zoom.step(dt), m.openness.step(dt)].some(Boolean) || m.vx !== 0 || m.vy !== 0 || m.dragging;

    const unit = column * m.zoom.value;
    const width = size.width / unit, height = size.height / unit;
    m.tiles = tilesInView(wall, { x: width / 2 - m.x, y: height / 2 - m.y, width, height });
    const toPixels = (tile: Tile) => ({ x: tile.x * unit, y: tile.y * unit, width: tile.width * unit, height: tile.height * unit });

    if (!onGpu) {
      if (plain.current) {
        plain.current.style.setProperty('--x', String(START.x - m.x));
        plain.current.style.setProperty('--y', String(START.y - m.y));
        plain.current.style.setProperty('--zoom', String(m.zoom.value));
      }
      const next = tilesAround(m.x, m.y, width, height).map((tile) => ({ ...tile, x: tile.x + m.x - START.x, y: tile.y + m.y - START.y }));
      if (next.length !== plainTiles.length || next.some((tile, i) => tile.key !== plainTiles[i]?.key)) setPlainTiles(next);
      return { prints: null, moving };
    }

    const p = Math.max(0, m.openness.value);
    if (!open && p < 0.002) m.shown = null;
    const { shown } = m;
    const prints = m.tiles.filter((tile) => tile.key !== shown?.tile.key)
      .map((tile) => ({ src: wallPhotos[tile.photo]!.small, rect: toPixels(tile), radius: RADIUS * m.zoom.value }));
    if (shown) {
      const home = m.tiles.find((tile) => tile.key === shown.tile.key) ?? shown.tile;
      const rect = mixRect(toPixels(home), { x: 0, y: 0, ...size }, p);
      const radius = RADIUS * Math.max(0, 1 - p);
      prints.push({ src: shown.photo.small, rect, radius });
      if (scene.has(shown.photo.large)) prints.push({ src: shown.photo.large, rect, radius });
    }
    return { prints, moving };
  });

  // The full-size picture replaces the small one when it arrives, and goes when the next is opened.
  useEffect(() => {
    if (!open || !scene) return;
    const { large } = open.photo;
    let cancelled = false;
    clearTimeout(letGo.current.get(large));
    void scene.load([large]).then(() => { if (!cancelled) refresh(); }, () => {});
    return () => {
      cancelled = true;
      // Kept until it is back in its place, and for good if the same photo is opened again before then.
      letGo.current.set(large, setTimeout(() => scene.release(large), 900));
    };
  }, [open, scene]);

  const show = (tile: Tile | undefined) => {
    if (tile) onOpenChange({ tile, photo: wallPhotos[tile.photo]! });
  };
  const close = () => {
    onOpenChange(null);
    cover.current?.focus({ preventScroll: true });
  };

  const unitOf = () => columnWidth(cover.current?.clientWidth ?? 0) * motion.current.zoom.value;
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (open || event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const m = motion.current;
    Object.assign(m, { dragging: true, travelled: 0, vx: 0, vy: 0, lastX: event.clientX, lastY: event.clientY, lastTime: event.timeStamp });
    engine?.invalidate();
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    if (!m.dragging) return;
    const unit = unitOf();
    const dt = Math.max(1, event.timeStamp - m.lastTime) / 1000;
    const dx = (event.clientX - m.lastX) / unit, dy = (event.clientY - m.lastY) / unit;
    const blend = 1 - Math.exp(-dt / 0.035);
    m.x -= dx; m.y -= dy;
    m.vx += (dx / dt - m.vx) * blend;
    m.vy += (dy / dt - m.vy) * blend;
    m.travelled += Math.hypot(dx, dy) * unit;
    m.lastX = event.clientX; m.lastY = event.clientY; m.lastTime = event.timeStamp;
    engine?.invalidate();
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    if (!m.dragging) return;
    m.dragging = false;
    if (still) m.vx = m.vy = 0;
    if (event.type === 'pointerup' && m.travelled < SLOP) {
      const box = event.currentTarget.getBoundingClientRect();
      show(tileAt(m.tiles, (event.clientX - box.x) / unitOf(), (event.clientY - box.y) / unitOf()));
    }
    engine?.invalidate();
  };
  const press = (event: KeyboardEvent) => {
    const m = motion.current;
    const step = KEYS[event.key];
    if (step && !open) {
      event.preventDefault();
      if (still) { m.x -= step[0] * 0.4; m.y -= step[1] * 0.4; } else { m.vx += step[0] * 2.2; m.vy += step[1] * 2.2; }
      refresh();
    } else if (event.key === 'Enter' && !open && event.target === cover.current) {
      event.preventDefault();
      const unit = unitOf();
      show(centreTile(m.tiles, { width: event.currentTarget.clientWidth / unit, height: event.currentTarget.clientHeight / unit }));
    }
  };
  const zoomBy = (factor: number) => {
    const { zoom } = motion.current;
    zoom.target = Math.min(1.6, Math.max(0.7, zoom.target * factor));
    if (still) zoom.snap(zoom.target);
    refresh();
  };

  const html = useMemo(() => plainTiles.map((tile) => {
    const photo = wallPhotos[tile.photo]!;
    const place = { '--left': tile.x.toFixed(4), '--top': tile.y.toFixed(4), '--height': tile.height.toFixed(4), backgroundColor: photo.colour } as CSSProperties;
    return <img key={tile.key} src={photo.small} alt="" draggable={false} decoding="async" style={place} />;
  }), [plainTiles]);

  return (
    <div className="wall" onKeyDown={(event) => { if (event.key === 'Escape' && open) close(); }}>
      {marker}
      {!onGpu && (
        <div className="wall-plain" aria-hidden>
          <div ref={plain}>{html}</div>
          {open && <img className="wall-open" src={open.photo.large} alt="" />}
        </div>
      )}
      <div
        ref={cover} className="wall-cover" role="group" tabIndex={open ? -1 : 0}
        aria-label="Photo wall" aria-describedby="wall-hint"
        onPointerDown={grab} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onKeyDown={press}
      />
      <p id="wall-hint" hidden>Drag it or press the arrow keys to move it. Press Enter to open the photo in the middle.</p>
      <WallBar photo={open?.photo ?? null} onClose={close} material={material} onMaterial={setMaterial} onZoom={zoomBy} />
      <p role="status" className="visually-hidden">{open ? `${open.photo.title}, photo by ${open.photo.by}` : ''}</p>
    </div>
  );
}

/** An endless wall of photographs that slides beneath one glass toolbar. */
export function PhotoWall({ onTierChange }: { onTierChange?(tier: Tier): void }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [material, setMaterial] = useState<PresetName>('clear');
  return (
    <PhotoStage className="wall-stage" scene={smallSources} {...(onTierChange && { onTierChange })}>
      <Wall open={open} onOpenChange={setOpen} material={material} setMaterial={setMaterial} />
    </PhotoStage>
  );
}

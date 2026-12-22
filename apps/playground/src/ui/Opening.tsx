import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { GlassPanel, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { liquid, useReducedMotion } from '@/lib/glass';
import type { Print } from '../art/photo-scene.js';
import { photos, type Photo } from '../photos.js';
import { drawText } from './draw-text.js';
import { PhotoStage, usePhotoScene, usePrints } from './PhotoStage.js';
import { useSway } from './sway.js';
import { useDark } from './Theme.js';

/** Centre as a share of the stage, from its middle and its top, then size in pixels on a 1440 px screen. */
type Place = readonly [x: number, y: number, width: number, height: number];
interface Piece { depth: number; wide: Place; phone?: Place }

const pictures: readonly (Piece & { photo: Photo })[] = [
  { photo: photos.lake, depth: 10, wide: [-0.405, 0.31, 216, 286], phone: [-0.36, 0.105, 104, 124] },
  { photo: photos.curve, depth: 18, wide: [-0.325, 0.77, 250, 168], phone: [-0.3, 0.9, 138, 98] },
  { photo: photos.rooftiles, depth: 8, wide: [-0.485, 0.81, 150, 190] },
  { photo: photos.matterhorn, depth: 16, wide: [0.385, 0.215, 262, 176], phone: [0.02, 0.09, 138, 92] },
  { photo: photos.gazania, depth: 9, wide: [0.462, 0.59, 190, 214], phone: [0.4, 0.115, 108, 128] },
  { photo: photos.stairs, depth: 20, wide: [0.325, 0.8, 196, 196], phone: [0.27, 0.9, 120, 120] },
];
const pieces: readonly Piece[] = [
  { depth: 34, wide: [-0.362, 0.5, 168, 72], phone: [-0.29, 0.148, 104, 46] },
  { depth: 42, wide: [-0.238, 0.69, 94, 94], phone: [-0.17, 0.905, 66, 66] },
  { depth: 36, wide: [0.345, 0.345, 108, 108], phone: [0.13, 0.122, 62, 62] },
  { depth: 44, wide: [0.4, 0.72, 152, 70], phone: [0.2, 0.935, 100, 44] },
];
/** Ways to end the headline, each over a picture of what it says. `shift` picks the strip that shows, `light` darkens it for white text. */
const endings: readonly { text: string; photo: Photo; src: string; shift: number; light: number }[] = [
  { text: 'what’s behind it', photo: photos.lake, src: photos.lake.large, shift: -0.1, light: 0.72 },
  { text: 'light', photo: photos.matterhorn, src: photos.matterhorn.small, shift: -0.1, light: 0.46 },
  { text: 'straight lines', photo: photos.curve, src: photos.curve.large, shift: 0, light: 0.4 },
  { text: 'colour', photo: photos.gazania, src: photos.gazania.small, shift: 0, light: 0.6 },
];
const sources = pictures.map(({ photo }) => photo.small);
const MARK = 'headline';
/** Seconds before the first drop runs across the headline, and how long it takes. */
const WAIT = 0.5, RUN = 2.8;
/** Seconds each ending stays up the first time. All of it is over within five seconds. */
const STAY = 1.1;

const place = ({ wide: [x, y, w, h], phone: [px, py, pw, ph] = [0, 0, 0, 0] }: Piece) =>
  ({ '--x': x, '--y': y, '--w': w, '--h': h, '--px': px, '--py': py, '--pw': pw, '--ph': ph }) as CSSProperties;

interface Box { x: number; y: number; width: number; height: number }
interface Measured extends Box { element: HTMLElement; depth: number; src: string | null }

/** How far a point is from a box, or 0 inside it. */
const apart = (box: Box, { x, y }: { x: number; y: number }) =>
  Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height));

function Scenery({ lead, children }: { lead: string; children: ReactNode }) {
  const { engine, tier } = useLiquidGlass();
  const scene = usePhotoScene();
  const still = useReducedMotion();
  const dark = useDark();
  const art = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLSpanElement>(null);
  const pill = useRef<HTMLElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const measured = useRef<Measured[]>([]);
  const words = useRef<Print | null>(null);
  /** Seconds into the first run, or null when there is none. */
  const run = useRef<number | null>(null);
  const played = useRef(false);
  /** Where the drop is, in stage pixels. */
  const drop = useRef<{ x: number; y: number } | null>(null);
  /** The glass that the drop may join: a piece, or -1 for the headline's ending. */
  const [nearest, setNearest] = useState(-1);
  const [ending, setEnding] = useState({ now: 0, before: -1, turn: 0 });
  /** The ending's box. It stays centred while its width follows the words. */
  const slot = useRef<Box>({ x: 0, y: 0, width: 0, height: 0 });
  const wide = useRef(new Spring(0, { stiffness: 260, damping: 24 }));
  const fade = useRef(1);
  /** Seconds since the last ripple began, or null when the grid is flat. */
  const ripple = useRef<number | null>(null);
  /** Seconds into the first showing of every ending, or null when it is over. */
  const tour = useRef<number | null>(null);
  const bulge = useRef({ x: new Spring(0, { stiffness: 170, damping: 22 }), y: new Spring(0, { stiffness: 170, damping: 22 }), pull: new Spring(0, { stiffness: 90, damping: 19 }) });
  const ink = useRef('#16181b');
  const [tall, setTall] = useState(100);
  const onGpu = !!scene && tier !== 'css';

  const { marker, refresh } = usePrints((dt) => {
    const box = slot.current, middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    if (tour.current !== null) {
      tour.current += dt;
      const turn = Math.min(endings.length, Math.floor((tour.current - WAIT) / STAY) + 1);
      if (turn > turns.current) say(turn % endings.length);
      if (turn === endings.length) tour.current = null;
    }
    if (run.current !== null && measuredLead.current) {
      run.current += dt;
      const t = Math.min(1, Math.max(0, run.current - WAIT) / RUN), s = t * t * (3 - 2 * t), r = 1 - s;
      const { x, y, width, height } = measuredLead.current, line = y + height / 2;
      // Along the first words, round the end, and into the ending's glass.
      const along = (a: number, b: number, c: number, d: number) => a * r ** 3 + 3 * b * r * r * s + 3 * c * r * s * s + d * s ** 3;
      drop.current = t < 1 ? { x: along(x - 70, x + width * 0.9, x + width * 1.35, middle.x), y: along(line, line - height * 0.35, middle.y, middle.y) } : null;
      engine?.setPointer(drop.current);
      if (t === 1) run.current = null;
    }

    const { x: bx, y: by, pull } = bulge.current;
    pull.target = drop.current && !still ? 1 : 0;
    if (drop.current) {
      // Starts where the cursor came in instead of sliding over from the last place.
      if (pull.value < 0.02) { bx.snap(drop.current.x); by.snap(drop.current.y); }
      bx.target = drop.current.x;
      by.target = drop.current.y;
    }
    if (still) pull.snap(0);
    let moving = [bx.step(dt, 0.1), by.step(dt, 0.1), pull.step(dt, 0.002)].some(Boolean);
    const ring = { ...middle, radius: 0, strength: 0 };
    if (ripple.current !== null) {
      ripple.current += dt;
      const t = Math.min(1, ripple.current / 1.1);
      ring.radius = box.width * 0.3 + 620 * t;
      ring.strength = (1 - t) ** 2;
      if (t === 1) ripple.current = null;
    }

    if (wide.current.step(dt, 0.1)) moving = true;
    const width = Math.max(box.height, wide.current.value);
    if (width && pill.current) pill.current.style.width = `${width}px`;
    if (fade.current < 1) fade.current = Math.min(1, fade.current + dt / 0.3);
    const prints: Print[] = [];
    const { now, before } = shown.current;
    for (const [index, opacity] of [[before, 1], [now, fade.current]] as const) {
      const next = endings[index];
      if (!next || (index === before && fade.current === 1)) continue;
      const src = scene?.has(next.src) ? next.src : next.photo.small;
      prints.push({ src, rect: { ...box, x: middle.x - width / 2, width }, radius: box.height / 2, shiftY: next.shift, exposure: next.light, opacity });
    }
    if (words.current) prints.push(words.current);
    for (const { element, depth, src, ...rest } of measured.current) {
      // Nearer pieces travel further, which is what gives the scene its depth.
      const x = -sway.x.get() * depth, y = -sway.y.get() * depth * 0.7;
      element.style.translate = `${x}px ${y}px`;
      if (src) prints.push({ src, rect: { ...rest, x: rest.x + x, y: rest.y + y }, radius: 18 });
    }
    // Only the glass beside the drop can join it. Keeping the others apart saves shading the whole stage.
    if (drop.current) {
      const point = drop.current, gaps = [box, ...measured.current.filter(({ src }) => !src)].map((each) => apart(each, point));
      setNearest(gaps.indexOf(Math.min(...gaps)) - 1);
    }
    // The canvas now shows the first words, so the HTML ones stay only for reading and selecting.
    heading.current?.toggleAttribute('data-drawn', onGpu && !!words.current);
    return {
      prints, grid: { ink: ink.current, at: { x: bx.value, y: by.value }, pull: pull.value, ring },
      moving: moving || run.current !== null || tour.current !== null || ripple.current !== null || fade.current < 1,
    };
  });
  const sway = useSway(refresh);
  const shown = useRef(ending);
  const turns = useRef(0);
  const measuredLead = useRef<Box | null>(null);

  /** Changes the end of the headline. */
  const say = (index: number) => {
    const next = { now: index, before: shown.current.now, turn: shown.current.turn + 1 };
    shown.current = next;
    turns.current++;
    fade.current = still ? 1 : 0;
    ripple.current = still ? null : 0;
    setEnding(next);
    refresh();
  };
  const sayNext = () => { tour.current = null; say((shown.current.now + 1) % endings.length); };
  /** Fits the glass to the words it holds. */
  const fit = (jump: boolean) => {
    if (!pill.current || !label.current) return;
    wide.current.target = label.current.offsetWidth + 2 * parseFloat(getComputedStyle(pill.current).paddingLeft);
    if (jump || still) wide.current.snap(wide.current.target);
    refresh();
  };
  useLayoutEffect(() => { if (ending.turn) fit(false); }, [ending]);

  const follow = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    drop.current = { x: event.clientX - box.x, y: event.clientY - box.y };
    sway.handlers.onPointerMove(event);
    refresh();
  };
  const leave = () => {
    drop.current = null;
    sway.handlers.onPointerLeave();
    refresh();
  };

  // Reads where CSS put everything, and draws the headline into the picture so that the glass bends it.
  useEffect(() => {
    if (!art.current || !heading.current || !opener.current || !pill.current) return;
    const container = art.current, text = heading.current, first = opener.current, last = pill.current;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      measured.current = [...container.querySelectorAll<HTMLElement>('[data-depth]')].filter((element) => element.offsetWidth).map((element) => ({
        element, depth: Number(element.dataset.depth), src: element.getAttribute('src'),
        x: element.offsetLeft, y: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight,
      }));
      const at = container.getBoundingClientRect();
      const inside = (element: HTMLElement): Box => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x: x - at.x, y: y - at.y, width, height };
      };
      measuredLead.current = inside(first);
      slot.current = inside(last);
      setTall(Math.round(slot.current.height));
      ink.current = getComputedStyle(text).color;
      fit(true);
      if (scene) {
        const { canvas, rect, ink: colour } = drawText(first, container);
        scene.addCanvas(MARK, canvas);
        words.current = { src: MARK, rect, ink: colour };
        void scene.load([...new Set(endings.map(({ src }) => src))]).then(() => { if (!cancelled) refresh(); });
      }
      refresh();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(text);
    void document.fonts.ready.then(measure);
    return () => {
      cancelled = true;
      observer.disconnect();
      words.current = null;
      text.removeAttribute('data-drawn');
    };
  }, [scene, dark, onGpu]);

  // Once per visit a drop runs across the headline, to show what the glass does before anyone moves a mouse.
  useEffect(() => {
    if (!engine || !onGpu || still || played.current || scrollY > 100) return;
    played.current = true;
    run.current = 0;
    tour.current = 0;
    engine.invalidate();
    const stop = () => { run.current = null; };
    addEventListener('pointermove', stop, { once: true });
    return () => {
      // A stage that restarts halfway through plays it again.
      if (run.current !== null) played.current = false;
      tour.current = null;
      stop();
      removeEventListener('pointermove', stop);
    };
  }, [engine, onGpu, still]);

  return (
    <div className="opening-fill" onPointerMove={follow} onPointerLeave={leave}>
      {marker}
      <div ref={art} className="opening-art" aria-hidden>
        {pictures.map((picture) => (
          <img key={picture.photo.id} src={picture.photo.small} alt="" data-depth={picture.depth} data-phone={!!picture.phone} style={place(picture)} />
        ))}
        {pieces.map((piece, i) => (
          <GlassPanel
            key={i} className="opening-glass" data-depth={piece.depth} data-phone={!!piece.phone} style={place(piece)} shape={{ type: 'pill' }}
            group={i === nearest ? 'drop' : `piece-${i}`} melt={64} droplet={i === nearest && !still ? 56 : 0} interactive={0.6} {...liquid(0, { thickness: 110, bezel: 30, shadow: 0.13 })}
          />
        ))}
      </div>
      <div className="opening-text">
        <h1 ref={heading}>
          <span ref={opener} className="opening-lead">{lead}</span>{' '}
          <GlassPanel
            as="button" type="button" ref={pill} className="opening-ending" title="Show another ending" onClick={sayNext}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') sayNext(); }}
            shape={{ type: 'pill' }} group={nearest < 0 ? 'drop' : 'ending'} melt={64} droplet={nearest < 0 && !still ? 56 : 0} interactive={0.6}
            // Thinner glass on smaller screens, or the page around it would bend in over the words.
            {...liquid(0, { thickness: tall, bezel: Math.round(tall * 0.28), shadow: 0.2 })}
          >
            <img src={endings[ending.now]!.photo.small} alt="" style={{ filter: `brightness(${(endings[ending.now]!.light ** (1 / 2.2)).toFixed(2)})` }} />
            <span ref={label} key={ending.turn} className={ending.turn ? 'ending-in' : undefined}>{endings[ending.now]!.text}</span>
            {ending.turn > 0 && <span key={`${ending.turn} out`} className="ending-out" aria-hidden>{endings[ending.before]!.text}</span>}
          </GlassPanel>
        </h1>
        {children}
      </div>
    </div>
  );
}

/** The top of the home page: a centred headline among photos, with real glass that bends both. */
export const Opening = (props: { lead: string; children: ReactNode }) => (
  // Most laptops settle here anyway. Starting here avoids a stutter during the first run.
  <PhotoStage className="opening" scene={sources} maxPixelRatio={1.5}><Scenery {...props} /></PhotoStage>
);

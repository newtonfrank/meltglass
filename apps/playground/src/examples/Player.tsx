import { useEffect, useRef, useState } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { ListMusic, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { photos } from '../photos.js';
import { useReducedMotion } from '../ui/motion.js';
import { PhotoStage, usePhotoScene, usePrints } from '../ui/PhotoStage.js';

const tracks = [
  { title: 'Low Tide', length: 222, photo: photos.shallows },
  { title: 'Terracotta', length: 187, photo: photos.rooftiles },
  { title: 'Night Crossing', length: 254, photo: photos.frames },
  { title: 'Fern Season', length: 201, photo: photos.veins },
];
const artist = 'The Long Exposures';
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const glass = { group: 'player', melt: 44, preset: 'frosted', optics: { scrim: 0.6, roughness: 16, shadow: 0.28 } } as const;

function Card() {
  const { engine } = useLiquidGlass();
  const scene = usePhotoScene();
  const still = useReducedMotion();
  const [current, setCurrent] = useState(0);
  const [previous, setPrevious] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [shown, setShown] = useState(48);
  const time = useRef(48);
  const drift = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const fade = useRef(new Spring(1, { stiffness: 60, damping: 16 }));
  const out = useRef(new Spring(0, { stiffness: 170, damping: 19 }));
  const track = tracks[current]!;

  const choose = (index: number) => {
    const next = (index + tracks.length) % tracks.length;
    if (next === current) return;
    setPrevious(current);
    setCurrent(next);
    time.current = 0;
    setShown(0);
    fade.current.value = still ? 1 : 0;
    fade.current.target = 1;
    engine?.invalidate();
  };
  const seek = (seconds: number) => {
    time.current = seconds;
    setShown(Math.floor(seconds));
  };

  // While a track plays its picture drifts, so you can watch the glass bend it.
  const { marker } = usePrints((dt, size) => {
    const fading = fade.current.step(dt);
    if (playing && !still) drift.current += dt;
    if (!scene) return { prints: null, moving: fading };
    const rect = { x: 0, y: 0, ...size };
    const move = { zoom: 1.18, shiftX: Math.sin(drift.current / 9), shiftY: Math.sin(drift.current / 13) };
    return {
      prints: [
        { src: tracks[previous]!.photo.large, rect, ...move },
        { src: track.photo.large, rect, ...move, opacity: Math.min(1, fade.current.value) },
      ],
      moving: fading || (playing && !still),
    };
  });

  useGlassFrame((dt) => {
    if (playing) time.current += dt;
    if (time.current >= track.length) choose(current + 1);
    else if (Math.floor(time.current) !== shown) setShown(Math.floor(time.current));
    const moving = out.current.step(dt);
    root.current?.style.setProperty('--out', out.current.value.toFixed(4));
    return playing || moving;
  });
  useEffect(() => {
    out.current.target = queueOpen ? 1 : 0;
    if (still) out.current.snap(out.current.target);
    engine?.invalidate();
  }, [queueOpen, playing, still, engine]);

  return (
    <div ref={root} className="player">
      {marker}
      <GlassPanel {...glass} className="player-card" shape={{ type: 'rect', radius: 28 }} interactive={0.4}>
        <div className="player-now">
          <img src={track.photo.small} alt="" width={72} height={72} />
          <div>
            <strong>{track.title}</strong>
            <span>{artist}</span>
          </div>
          <button type="button" aria-label="Queue" aria-expanded={queueOpen} onClick={() => setQueueOpen(!queueOpen)}><ListMusic aria-hidden /></button>
        </div>
        <div className="player-scrub">
          <input
            type="range" min={0} max={track.length} value={shown} aria-label="Position" aria-valuetext={`${clock(shown)} of ${clock(track.length)}`}
            style={{ '--fill': `${(shown / track.length) * 100}%` } as React.CSSProperties} onChange={(event) => seek(Number(event.currentTarget.value))}
          />
          <span>{clock(shown)}</span><span>−{clock(track.length - shown)}</span>
        </div>
        <div className="player-transport">
          <button type="button" aria-label="Previous track" onClick={() => (time.current > 3 ? seek(0) : choose(current - 1))}><SkipBack aria-hidden /></button>
          <button type="button" className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          </button>
          <button type="button" aria-label="Next track" onClick={() => choose(current + 1)}><SkipForward aria-hidden /></button>
        </div>
      </GlassPanel>
      <GlassPanel {...glass} className="player-queue" shape={{ type: 'rect', radius: 24 }} inert={!queueOpen}>
        <ol aria-label="Queue">
          {tracks.map(({ title, length, photo }, index) => (
            <li key={title}>
              <button type="button" aria-current={index === current ? 'true' : undefined} onClick={() => choose(index)}>
                <img src={photo.small} alt="" width={40} height={40} /><span>{title}</span><span>{clock(length)}</span>
              </button>
            </li>
          ))}
        </ol>
      </GlassPanel>
    </div>
  );
}

export const Player = () => (
  <PhotoStage photo={photos.shallows} scene={tracks.map((track) => track.photo.large)}><Card /></PhotoStage>
);

'use client';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { ListMusic, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { liquid, useReducedMotion } from '@/lib/glass';
import './player.css';

export interface Track { title: string; artist: string; cover: string; /** In seconds. */ length: number }
export interface PlayerProps {
  tracks: readonly Track[];
  /** Adds a button that opens the list of tracks. */
  queue?: boolean;
  /** Where the first track starts, in seconds. */
  startAt?: number;
  onChange?(state: { index: number; playing: boolean }): void;
  onSeek?(seconds: number): void;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const glass = { group: 'player', melt: 44, ...liquid(0.56) } as const;

/** The controls only. Connect `onChange` and `onSeek` to your own audio. */
export function Player({ tracks, queue = true, startAt = 0, onChange, onSeek }: PlayerProps) {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [shown, setShown] = useState(Math.floor(startAt));
  const time = useRef(startAt);
  const root = useRef<HTMLDivElement>(null);
  const out = useRef(new Spring(0, { stiffness: 170, damping: 19 }));
  const track = tracks[index]!;

  const seek = (seconds: number) => {
    time.current = seconds;
    setShown(Math.floor(seconds));
    onSeek?.(seconds);
  };
  const choose = (to: number) => {
    const next = (to + tracks.length) % tracks.length;
    setIndex(next);
    if (next !== index || tracks.length === 1) seek(0);
  };

  useGlassFrame((dt) => {
    if (playing) time.current += dt;
    if (time.current >= track.length) choose(index + 1);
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
  useEffect(() => onChange?.({ index, playing }), [index, playing]);

  return (
    <div ref={root} className="glass-ui glass-player" data-queue={queue}>
      <GlassPanel {...glass} className="player-card" role="group" aria-label="Music player" shape={{ type: 'rect', radius: 28 }} interactive={0.4}>
        <div className="player-now">
          <img src={track.cover} alt="" width={64} height={64} />
          <div><strong>{track.title}</strong><span>{track.artist}</span></div>
          {queue && <button type="button" aria-label="Queue" aria-expanded={queueOpen} onClick={() => setQueueOpen(!queueOpen)}><ListMusic aria-hidden /></button>}
        </div>
        <div className="player-scrub">
          <input
            type="range" min={0} max={track.length} value={shown} aria-label="Position" aria-valuetext={`${clock(shown)} of ${clock(track.length)}`}
            style={{ '--fill': `${(shown / track.length) * 100}%` } as CSSProperties} onChange={(event) => seek(Number(event.currentTarget.value))}
          />
          <span>{clock(shown)}</span><span>−{clock(track.length - shown)}</span>
        </div>
        <div className="player-transport">
          <button type="button" aria-label="Previous track" onClick={() => (time.current > 3 ? seek(0) : choose(index - 1))}><SkipBack aria-hidden /></button>
          <button type="button" className="player-play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          </button>
          <button type="button" aria-label="Next track" onClick={() => choose(index + 1)}><SkipForward aria-hidden /></button>
        </div>
      </GlassPanel>
      {queue && (
        <GlassPanel {...glass} className="player-queue" shape={{ type: 'rect', radius: 24 }} inert={!queueOpen}>
          <ol aria-label="Queue">
            {tracks.map(({ title, length, cover }, i) => (
              <li key={title}>
                <button type="button" aria-current={i === index ? 'true' : undefined} onClick={() => choose(i)}>
                  <img src={cover} alt="" width={40} height={40} /><span>{title}</span><span>{clock(length)}</span>
                </button>
              </li>
            ))}
          </ol>
        </GlassPanel>
      )}
    </div>
  );
}

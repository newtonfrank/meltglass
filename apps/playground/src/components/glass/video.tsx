'use client';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { GlassPanel } from '@meltglass/react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { liquid } from '@/lib/glass';
import './video.css';

export interface VideoControlsProps { /** The video these control, or null until it is on the page. */ video: HTMLVideoElement | null }

const glass = { group: 'video', melt: 26, ...liquid(0.59) } as const;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const EVENTS = ['playing', 'pause', 'ended', 'timeupdate', 'seeking', 'loadedmetadata', 'durationchange'] as const;

export function VideoControls({ video }: VideoControlsProps) {
  const [{ playing, time, length }, setState] = useState({ playing: false, time: 0, length: 0 });

  useEffect(() => {
    if (!video) return;
    const read = () => setState({ playing: !video.paused && !video.ended, time: video.currentTime, length: Number.isFinite(video.duration) ? video.duration : 0 });
    read();
    for (const event of EVENTS) video.addEventListener(event, read);
    return () => { for (const event of EVENTS) video.removeEventListener(event, read); };
  }, [video]);

  const toggle = () => {
    if (!video) return;
    // Browsers may refuse to play; the button then simply stays on Play.
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };
  const seek = (seconds: number) => { if (video) video.currentTime = seconds; };
  return (
    <div className="glass-ui glass-video" role="group" aria-label="Video controls">
      <GlassPanel {...glass} as="button" type="button" className="video-play" shape={{ type: 'circle' }} interactive={0.6} aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
      </GlassPanel>
      <GlassPanel {...glass} className="video-scrub" shape={{ type: 'pill' }}>
        <span>{clock(time)}</span>
        <input
          type="range" min={0} max={length || 1} step={0.1} value={time} aria-label="Position" aria-valuetext={`${clock(time)} of ${clock(length)}`}
          style={{ '--fill': `${(time / (length || 1)) * 100}%` } as CSSProperties} onChange={(event) => seek(Number(event.currentTarget.value))}
        />
        <span>{clock(length)}</span>
        <button type="button" aria-label="Start again" onClick={() => seek(0)}><RotateCcw aria-hidden /></button>
      </GlassPanel>
    </div>
  );
}

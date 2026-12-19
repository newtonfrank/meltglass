import { useEffect, useRef, useState } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { Icon } from '../ui/Icon.js';
import { Stage, useArtwork } from '../ui/Stage.js';

const LENGTH = 90;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function Controls() {
  const { engine } = useLiquidGlass();
  const art = useArtwork();
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(12);
  const time = useRef(12);
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const place = useRef(new Spring(12 / LENGTH, { stiffness: 260, damping: 21 }));

  useGlassFrame((dt) => {
    if (playing) time.current = (time.current + dt) % LENGTH;
    if (Math.floor(time.current) !== shown) setShown(Math.floor(time.current));
    const spring = place.current;
    spring.target = time.current / LENGTH;
    const moving = spring.step(dt, 0.0001);
    if (thumb.current && track.current) {
      const stretch = Math.min(0.5, Math.abs(spring.velocity) * 0.22);
      thumb.current.style.translate = `${spring.value * track.current.clientWidth - thumb.current.offsetWidth / 2}px 0`;
      thumb.current.style.scale = `${1 + stretch} ${1 - stretch * 0.4}`;
    }
    if (art && (playing || moving)) {
      art.seed.value = 4 + spring.value * 5;
      engine?.invalidateBackdrop();
    }
    return playing || moving;
  });
  useEffect(() => engine?.invalidate(), [engine, playing]);

  const seek = (seconds: number) => {
    time.current = Math.max(0, Math.min(LENGTH - 0.01, seconds));
    setShown(Math.floor(time.current));
    engine?.invalidate();
  };
  const button = { as: 'button', type: 'button', preset: 'clear', shape: { type: 'circle' }, group: 'transport', melt: 26, interactive: true } as const;
  return (
    <div className="player">
      <div className="transport">
        <GlassPanel {...button} aria-label="Back 10 seconds" onClick={() => seek(time.current - 10)}><Icon name="back" /></GlassPanel>
        <GlassPanel {...button} className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(!playing)}>
          <Icon name={playing ? 'pause' : 'play'} />
        </GlassPanel>
        <GlassPanel {...button} aria-label="Forward 10 seconds" onClick={() => seek(time.current + 10)}><Icon name="forward" /></GlassPanel>
      </div>
      <div className="scrubber" ref={track}>
        <input
          type="range" min={0} max={LENGTH} step={1} value={shown} aria-label="Position" aria-valuetext={`${clock(shown)} of ${clock(LENGTH)}`}
          onChange={(event) => seek(Number(event.currentTarget.value))}
        />
        <GlassPanel ref={thumb} className="thumb" aria-hidden preset="prism" shape={{ type: 'pill' }} interactive />
      </div>
      <p className="times"><span>{clock(shown)}</span><span>{clock(LENGTH)}</span></p>
    </div>
  );
}

export const Player = () => <Stage tone="dark" seed={4}><Controls /></Stage>;

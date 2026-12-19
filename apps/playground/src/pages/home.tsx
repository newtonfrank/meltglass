import { useState } from 'react';
import type { Tier } from 'meltglass';
import { Player } from '../examples/Player.js';
import playerSource from '../examples/Player.tsx?raw';
import { Command } from '../ui/Code.js';
import { Example } from '../ui/Example.js';
import { PhotoWall } from '../ui/PhotoWall.js';
import { Shell } from '../ui/Shell.js';
import '../styles/home.css';

const tierNames: Record<Tier, string> = { webgpu: 'Drawn with WebGPU', webgl2: 'Drawn with WebGL2', css: 'Drawn with CSS, no GPU in use' };

export default function Page() {
  const [tier, setTier] = useState<Tier | null>(null);
  return (
    <Shell page="Home">
      <section className="hero wide">
        <div className="hero-text">
          <h1>Glass that bends what’s behind it</h1>
          <div>
            <p>meltglass is an open source library for React and TypeScript. Its surfaces refract, frost and melt together, with WebGPU, WebGL2 and a CSS fallback.</p>
            <div className="hero-actions">
              <Command>npm i meltglass @meltglass/react three</Command>
              <a className="button" href="/docs.html">Read the docs</a>
            </div>
          </div>
        </div>
        <PhotoWall onTierChange={setTier} />
        <div className="hero-note">
          <p>Drag the wall. Click a photo to open it.</p>
          <p>{tier ? tierNames[tier] : ''}</p>
        </div>
      </section>
      <section className="wide section">
        <Example id="player" title="Music player" text="Open the queue and it pulls out of the card. Press play and the picture drifts beneath the glass." Demo={Player} source={playerSource} />
      </section>
    </Shell>
  );
}

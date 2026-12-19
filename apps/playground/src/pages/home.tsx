import { useRef, useState } from 'react';
import { GlassPanel } from '@meltglass/react';
import type { Tier } from 'meltglass';
import { Drops } from '../examples/Drops.js';
import { Loupe } from '../examples/Loupe.js';
import { Tabs } from '../examples/Tabs.js';
import { Bench } from '../ui/Bench.js';
import { Code } from '../ui/Code.js';
import { MeltingGrid } from '../ui/MeltingGrid.js';
import { Shell } from '../ui/Shell.js';
import { Stage } from '../ui/Stage.js';
import '../styles/home.css';

const sample = `import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';

<LiquidGlassProvider
  backdrop={{ type: 'image', src: '/photo.jpg' }}
  style={{ height: 480 }}
>
  <GlassPanel group="nav" melt={40} interactive>
    Sits on glass
  </GlassPanel>
</LiquidGlassProvider>`;

const tierNames: Record<Tier, string> = {
  webgpu: 'You are seeing the WebGPU version.',
  webgl2: 'You are seeing the WebGL2 version.',
  css: 'You are seeing the CSS version, because no GPU was available or you asked for plainer surfaces.',
};

export default function Page() {
  const headline = useRef<HTMLHeadingElement>(null);
  const [tier, setTier] = useState<Tier | null>(null);
  return (
    <Shell page="Home">
      <section className="hero">
        <Stage className="hero-stage" onTierChange={setTier}>
          <MeltingGrid headline={headline} />
          <h1 ref={headline}>Glass that melts together</h1>
          <GlassPanel className="hero-panel" preset="frosted" shape={{ type: 'rect', radius: 30 }} optics={{ scrim: 0.5, roughness: 18 }}>
            <p>Drag the tiles. Move slowly and they bend the light behind them. Throw them and they fuse into one sheet, then pull apart as they slow down.</p>
            <a className="button" href="/docs.html">Install meltglass</a>
          </GlassPanel>
        </Stage>
      </section>

      <section className="band">
        <h2>Follow one ray of light</h2>
        <p>Every pixel sends a ray down through the curved glass. Snell’s law decides how far it bends, and the pixel takes the colour of whatever it lands on. Move across the glass to pick a ray.</p>
        <Bench />
      </section>

      <section className="show">
        <div className="show-text">
          <h2>Pieces join like drops of water</h2>
          <p>Put surfaces in the same group and they share one outline. Pull a drop toward another, and look for the small one that follows your pointer.</p>
        </div>
        <Drops />
      </section>

      <section className="show">
        <div className="show-text">
          <h2>Controls that stretch to meet you</h2>
          <p>The front edge of the highlight moves faster than the back, so it pulls toward the tab you point at.</p>
        </div>
        <Tabs />
      </section>

      <section className="show">
        <div className="show-text">
          <h2>In Chrome, it bends live HTML</h2>
          <p>Text stays selectable and buttons still work under the lens. This part is experimental and needs Chrome 157 or later.</p>
        </div>
        <Loupe />
      </section>

      <section className="band start">
        <div>
          <h2>Start with one component</h2>
          <p>There is a plain TypeScript engine too. Both fall back to CSS glass when there is no GPU, and that version never downloads three.js.</p>
          <p className="tier" role="status">{tier ? tierNames[tier] : ''}</p>
          <p><a href="/examples.html">See all five examples</a></p>
        </div>
        <div>
          <Code label="Install command">npm i meltglass @meltglass/react three</Code>
          <Code label="React example">{sample}</Code>
        </div>
      </section>
    </Shell>
  );
}

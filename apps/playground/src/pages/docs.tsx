import { presets } from 'meltglass';
import type { GlassOptics, PresetName } from 'meltglass';
import { Code } from '../ui/Code.js';
import { Shell } from '../ui/Shell.js';
import '../styles/docs.css';

interface OpticRow {
  key: keyof GlassOptics;
  summary: string;
  unit: string;
}

const SECTIONS = [
  ['install', 'Install'],
  ['quick-start', 'Quick start'],
  ['backdrops', 'Backdrops'],
  ['optical-properties', 'Optical properties'],
  ['melting', 'Melting'],
  ['motion', 'Motion'],
  ['browser-support', 'Browser support'],
  ['accessibility', 'Accessibility'],
  ['limits', 'Limits'],
] as const;

const PRESET_NAMES: readonly PresetName[] = ['clear', 'frosted', 'prism', 'mercury'];

const OPTIC_ROWS: readonly OpticRow[] = [
  { key: 'ior', summary: 'Index of refraction. 1 does not bend light; window glass is about 1.5.', unit: 'ratio' },
  { key: 'thickness', summary: 'Height of the glass above the backdrop.', unit: 'CSS px' },
  { key: 'bezel', summary: 'Width of the curved rim.', unit: 'CSS px' },
  { key: 'profile', summary: 'Rim curve exponent. 2 is a round dome; higher values flatten the centre.', unit: 'exponent' },
  { key: 'dispersion', summary: 'Difference in index of refraction between green and the red or blue end.', unit: 'delta IOR' },
  { key: 'roughness', summary: 'Frosting blur radius. 0 is clear.', unit: 'CSS px' },
  { key: 'fresnel', summary: 'Strength of the angle-dependent reflection.', unit: 'factor' },
  { key: 'glint', summary: 'Strength of the highlight along the edge.', unit: 'factor' },
  { key: 'vibrancy', summary: 'Saturation change. 0 leaves colour alone; -1 is greyscale.', unit: 'factor' },
  { key: 'tint', summary: 'Any CSS colour, mixed in by scrim.', unit: 'CSS colour' },
  { key: 'scrim', summary: 'Opacity of the tint, from 0 to 1.', unit: '0 to 1' },
  { key: 'shadow', summary: 'Opacity of the soft shadow around the glass, from 0 to 1.', unit: '0 to 1' },
];

const formatValue = (value: string | number): string => String(value);

export default function Page() {
  return (
    <Shell page="Docs">
      <div className="docs-layout">
        <nav className="docs-nav" aria-label="On this page">
          <ol>
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`}>{label}</a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="docs-body">
          <header className="docs-intro">
            <h1>Docs</h1>
            <p>
              Reference for <code>meltglass</code> and <code>@meltglass/react</code>. Every surface uses one TSL
              shader across WebGPU and WebGL2, and drops to CSS frost when no GPU is available.
            </p>
          </header>

          <section className="docs-section" aria-labelledby="install">
            <h2 id="install">Install</h2>
            <p>Install the core library with <code>three</code>.</p>
            <Code label="Install meltglass">{`npm i meltglass three`}</Code>
            <p>For React, install the wrapper alongside both packages.</p>
            <Code label="Install meltglass for React">{`npm i meltglass @meltglass/react three`}</Code>
          </section>

          <section className="docs-section" aria-labelledby="quick-start">
            <h2 id="quick-start">Quick start</h2>
            <p>
              Give the container an explicit height. The engine sizes its canvas to the container, and a zero-height
              element renders nothing.
            </p>

            <h3>TypeScript</h3>
            <Code label="Plain TypeScript quick start">{`import { LiquidGlassEngine } from 'meltglass';

const container = document.getElementById('stage')!;
const panel = document.getElementById('panel')!;

const engine = await LiquidGlassEngine.create({
  container,
  backdrop: { type: 'image', src: '/photo.webp' },
});

const surface = engine.add(panel, {
  preset: 'clear',
  shape: { type: 'rect', radius: 'auto' },
});

// Later, when tearing down:
surface.remove();
engine.dispose();`}</Code>

            <h3>React</h3>
            <Code label="React quick start">{`import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';

export function Example() {
  return (
    <LiquidGlassProvider
      backdrop={{ type: 'image', src: '/photo.webp' }}
      style={{ height: 420 }}
    >
      <GlassPanel preset="frosted" shape={{ type: 'rect', radius: 24 }}>
        <p>Real DOM text stays sharp and selectable.</p>
      </GlassPanel>
    </LiquidGlassProvider>
  );
}`}</Code>
          </section>

          <section className="docs-section" aria-labelledby="backdrops">
            <h2 id="backdrops">Backdrops</h2>
            <p>
              Browsers do not let a page read its own pixels, so glass bends only the backdrop you hand it. Cross-origin
              images need an <code>Access-Control-Allow-Origin</code> header so the GPU can sample them.
            </p>
            <div className="docs-table-wrap" tabIndex={0} role="region" aria-label="Backdrop types">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Type</th>
                    <th scope="col">What it needs</th>
                    <th scope="col">When it redraws</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row"><code>image</code></th>
                    <td><code>src</code>: URL string. Cross-origin URLs need <code>Access-Control-Allow-Origin</code>.</td>
                    <td>Once after load, or when replaced with <code>setBackdrop</code>.</td>
                  </tr>
                  <tr>
                    <th scope="row"><code>video</code></th>
                    <td><code>element</code>: <code>HTMLVideoElement</code>.</td>
                    <td>While playing.</td>
                  </tr>
                  <tr>
                    <th scope="row"><code>canvas</code></th>
                    <td><code>element</code>: <code>HTMLCanvasElement</code>.</td>
                    <td>Every rendered frame.</td>
                  </tr>
                  <tr>
                    <th scope="row"><code>scene</code></th>
                    <td><code>scene</code>, <code>camera</code>, optional <code>poster</code>, optional <code>animated</code>.</td>
                    <td>Every frame by default. With <code>animated: false</code>, only after <code>engine.invalidateBackdrop()</code>.</td>
                  </tr>
                  <tr>
                    <th scope="row"><code>html</code></th>
                    <td><code>root</code>: <code>HTMLElement</code> (or <code>content</code> in React).</td>
                    <td>Uses HTML-in-Canvas where supported; otherwise renders CSS frost. Experimental.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              For a static 3D scene, set <code>animated: false</code> so an idle page stops drawing. Call{' '}
              <code>engine.invalidateBackdrop()</code> whenever you move the camera or change the scene.
            </p>
          </section>

          <section className="docs-section" aria-labelledby="optical-properties">
            <h2 id="optical-properties">Optical properties</h2>
            <p>
              Every key in <code>GlassOptics</code> can be passed in <code>optics</code> to override the selected
              preset. Scroll sideways on narrow screens to see all preset values.
            </p>
            <div className="docs-table-wrap" tabIndex={0} role="region" aria-label="Optical properties and preset values">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">What it does</th>
                    <th scope="col">Unit</th>
                    {PRESET_NAMES.map((name) => (
                      <th key={name} scope="col">{name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {OPTIC_ROWS.map((row) => (
                    <tr key={row.key}>
                      <th scope="row"><code>{row.key}</code></th>
                      <td>{row.summary}</td>
                      <td>{row.unit}</td>
                      {PRESET_NAMES.map((name) => (
                        <td key={name}><code>{formatValue(presets[name][row.key])}</code></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="docs-section" aria-labelledby="melting">
            <h2 id="melting">Melting</h2>
            <p>
              Surfaces that share a <code>group</code> name merge into one smooth shape. Set <code>melt</code> to the
              distance in CSS pixels where two shapes start to join.
            </p>
            <ul className="docs-list">
              <li><code>group</code>: names the merge group. The first one in the document sets the optics for the group.</li>
              <li><code>melt</code>: smooth-union distance in CSS pixels.</li>
              <li><code>droplet</code>: radius in CSS pixels of a drop that follows the pointer and melts into the group. Requires <code>group</code>.</li>
              <li><code>interactive</code>: swells under the pointer, ripples on press, and brightens nearby edges. Takes <code>0</code> to <code>1</code>, or <code>true</code> for <code>1</code>.</li>
              <li><code>registerShape</code>: exported from <code>meltglass/tsl</code> for registering a custom signed-distance field used with <code>{`{ type: 'custom', id }`}</code>.</li>
            </ul>
            <Code label="gridField sample using meltglass/tsl">{`import { float, vec2 } from 'three/tsl';
import { gridField, registerShape } from 'meltglass/tsl';

registerShape('tile-grid', (p) =>
  gridField(p, {
    pitch: vec2(120, 120),
    halfSize: vec2(44, 44),
    radius: float(16),
    melt: float(18),
  }),
);`}</Code>
          </section>

          <section className="docs-section" aria-labelledby="motion">
            <h2 id="motion">Motion</h2>
            <p>
              <code>Spring</code> advances a value with a damped spring that behaves the same way at 60 Hz and 120 Hz.
              Pass a callback to <code>engine.onFrame</code> (or <code>useGlassFrame</code> in React) to drive motion
              without re-rendering.
            </p>
            <p>
              Return <code>true</code> from the callback while something is still moving so the engine keeps scheduling
              frames. Return <code>false</code> or nothing once it settles and the engine stops.
            </p>
            <Code label="Spring with engine.onFrame">{`import { Spring } from 'meltglass';

const x = new Spring(0, { stiffness: 220, damping: 26 });
x.target = 120;

const stop = engine.onFrame((dt) => {
  const moving = x.step(dt);
  panel.style.transform = \`translateX(\${x.value}px)\`;
  return moving;
});

// Call stop() to unsubscribe.`}</Code>
            <Code label="useGlassFrame in React">{`import { useGlassFrame } from '@meltglass/react';

useGlassFrame((dt, now) => {
  return stepAnimation(dt, now);
});`}</Code>
          </section>

          <section className="docs-section" aria-labelledby="browser-support">
            <h2 id="browser-support">Browser support</h2>
            <p>
              Chrome on macOS is tested automatically. Firefox 162 on macOS has been checked by hand and uses WebGL2.
              Safari, Windows and phones are not tested yet.
            </p>
            <div className="docs-table-wrap" tabIndex={0} role="region" aria-label="Browser support tiers">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Tier</th>
                    <th scope="col">When it runs</th>
                    <th scope="col">What it renders</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row"><code>webgpu</code></th>
                    <td>A WebGPU adapter and device can be acquired.</td>
                    <td>Full TSL optics over image, video, canvas, or scene backdrops.</td>
                  </tr>
                  <tr>
                    <th scope="row"><code>webgl2</code></th>
                    <td>No WebGPU adapter, or WebGPU falls back.</td>
                    <td>The same TSL graph at a lower default quality.</td>
                  </tr>
                  <tr>
                    <th scope="row"><code>css</code></th>
                    <td>No GPU, server rendering, init failure, or reduced transparency / forced colours with <code>tier: 'auto'</code>.</td>
                    <td>CSS frost without loading <code>three</code>.</td>
                  </tr>
                  <tr>
                    <th scope="row">Live HTML</th>
                    <td>Requires HTML-in-Canvas, on by default in Chrome 157 and later.</td>
                    <td>Refracts real HTML inside the stage; uses CSS frost everywhere else.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="docs-section" aria-labelledby="accessibility">
            <h2 id="accessibility">Accessibility</h2>
            <ul className="docs-list">
              <li><code>prefers-reduced-motion</code> turns off pointer effects.</li>
              <li><code>prefers-reduced-transparency</code> and <code>forced-colors</code> switch to plain surfaces when <code>tier</code> is <code>'auto'</code>.</li>
              <li>Text stays real DOM above the glass, so screen readers, selection, and keyboard focus work normally.</li>
              <li>Behind text, pick the <code>frosted</code> preset or raise <code>scrim</code> to keep contrast at least 4.5:1.</li>
            </ul>
          </section>

          <section className="docs-section" aria-labelledby="limits">
            <h2 id="limits">Limits</h2>
            <ul className="docs-list">
              <li>At most 16 shapes merge in one group before it splits.</li>
              <li>Glass over glass bends the backdrop, not the other glass.</li>
              <li>Rotated elements use their bounding box.</li>
              <li>Only the top-left corner radius is read.</li>
              <li>In a group, the first surface in the document sets the optics.</li>
            </ul>
          </section>
        </article>
      </div>
    </Shell>
  );
}

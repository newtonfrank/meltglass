import { Shell } from '../ui/Shell.js';

const first = [
  ['Glass', ['Refraction, colour separation and edge highlights worked out from the shape of each panel.', 'Groups of up to 16 panels that join as they come close, and a drop that follows the pointer.', 'Four presets and twelve optical properties.', 'Custom shapes, through meltglass/tsl.']],
  ['Backdrops', ['Photos, videos, canvases, three.js scenes and, where the browser allows it, live HTML.', 'A paused video lets the page rest, and shows the right picture after a seek.']],
  ['Renderers', ['WebGPU and WebGL2 from one shader, and CSS glass where there is no GPU.', 'Recovery when the GPU is lost, and quality that adapts to slow machines.', 'Drawing stops when nothing changes, when the tab is hidden and when the stage is off screen.']],
  ['React', ['LiquidGlassProvider, GlassPanel, useGlassSurface, useGlassFrame and useLiquidGlass.', 'Server rendering with CSS glass already in the HTML.']],
] as const;

export default function Page() {
  return (
    <Shell page="Changelog">
      <div className="wide"><div className="reading">
        <header className="page-title">
          <h1>Changelog</h1>
          <p>Both packages are released together and share a version number.</p>
        </header>
        <section className="release">
          <h2>0.1.0</h2>
          <p>The first release. It has not been published to npm yet.</p>
          {first.map(([title, items]) => (
            <div key={title}>
              <h3>{title}</h3>
              <ul className="docs-list">{items.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          ))}
        </section>
      </div></div>
    </Shell>
  );
}

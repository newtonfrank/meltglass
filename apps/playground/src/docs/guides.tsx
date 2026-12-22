import { presets } from 'meltglass';
import type { GlassOptics, PresetName } from 'meltglass';
import { Code, Command } from '../ui/Code.js';
import { QuickStart } from '../ui/QuickStart.js';
import { Table } from '../ui/Table.js';
import type { DocSection } from './types.js';

const INSTALL = 'npm i meltglass @meltglass/react three@0.187';
const PRESETS: readonly PresetName[] = ['clear', 'frosted', 'prism', 'mercury'];

const start: DocSection[] = [
  {
    id: 'install', title: 'Install', body: (
      <>
        <p>For React, install the wrapper, the core library and three.js.</p>
        <Command>{INSTALL}</Command>
        <p>Without React, leave out the wrapper.</p>
        <Command>npm i meltglass three@0.187</Command>
        <p>three.js changes its shader language between releases, so meltglass supports one minor version at a time. This one needs <code>three</code> 0.187.</p>
      </>
    ),
  },
  {
    id: 'first-glass', title: 'Put glass on a photo', body: (
      <>
        <p>The provider is the stage. It draws the photo, and every <code>GlassPanel</code> inside it bends that photo. Panels that share a <code>group</code> join when they come close.</p>
        <QuickStart />
        <p>The glass is drawn behind your element, so the element needs a transparent background. Its corners follow your <code>border-radius</code>.</p>
      </>
    ),
  },
  {
    id: 'stage-size', title: 'Give the stage a size', body: (
      <p>The canvas fills the provider, so the provider must have a height. Ordinary content gives it one. If everything inside is absolutely positioned, set <code>height</code> or <code>min-height</code> yourself.</p>
    ),
  },
  {
    id: 'coding-agents', title: 'Use a coding agent', body: (
      <>
        <p>The <code>meltglass</code> package includes an agent skill at <code>node_modules/meltglass/skills/meltglass/SKILL.md</code>. It covers the rules that decide whether glass looks right, and links to the full API beside it. pnpm links it into your agent’s skill folder by itself. With npm or yarn, point the agent at that file.</p>
        <p>This site also publishes the API as plain text at <a href="/llms.txt">/llms.txt</a>, every docs page in one file at <a href="/llms-full.txt">/llms-full.txt</a>, and each docs page as Markdown at its own address with <code>.md</code> added. Give one of these to Claude Code, Cursor, Codex or another agent before asking it to write meltglass code.</p>
      </>
    ),
  },
];

const nextjs: DocSection[] = [
  {
    id: 'what-the-server-renders', title: 'What the server renders', body: (
      <>
        <p>Your HTML, with the CSS version of the glass already on each panel. The engine starts in an effect, so nothing touches <code>window</code> on the server.</p>
        <p>The backdrop picture arrives once the page hydrates. To have it there from the first paint, give the provider the same picture as a CSS background.</p>
        <Code label="Provider with a background for the first paint">{`<LiquidGlassProvider
  backdrop={{ type: 'image', src: '/photo.webp' }}
  style={{ height: 420, background: 'url(/photo.webp) center / cover' }}
>`}</Code>
      </>
    ),
  },
  {
    id: 'use-client', title: 'Where “use client” goes', body: (
      <>
        <p>The package already carries the directive, so a Server Component can render <code>LiquidGlassProvider</code> and <code>GlassPanel</code> directly when the props are plain data, as with an image backdrop.</p>
        <p>Add <code>'use client'</code> to your own file when it uses a hook, passes a function or an icon component, or creates a video, canvas or scene backdrop. React cannot send those from the server.</p>
      </>
    ),
  },
  {
    id: 'strict-mode', title: 'Strict Mode and React versions', body: (
      <p>Strict Mode mounts effects twice in development. The first engine is told to stop, even if it is still starting, so one canvas is left. The peer range is React 18 or later. This site runs on React 19. On React 18, only importing the packages in Node has been tested.</p>
    ),
  },
];

const troubleshooting: DocSection[] = [
  { id: 'nothing-shows', title: 'Nothing shows', body: <p>Check the height of the provider in your browser’s inspector. A stage that is 0 pixels tall draws nothing. This happens when every child is absolutely positioned.</p> },
  {
    id: 'opaque-or-square', title: 'A button is opaque or square', body: (
      <>
        <p>Browsers give buttons a background and almost square corners, and the glass is behind them. Remove the background, and set a radius or a shape.</p>
        <Code label="A button that shows its glass">{`<GlassPanel as="button" shape={{ type: 'pill' }} style={{ border: 0, background: 'none', borderRadius: 999 }}>
  Crop
</GlassPanel>`}</Code>
      </>
    ),
  },
  { id: 'photo-missing', title: 'A photo from another domain does not bend', body: <p>The graphics card may only read pictures that the other server allows. It has to send an <code>Access-Control-Allow-Origin</code> header. Without it, the engine reports an error through <code>onError</code> and switches to CSS glass. Serving the file from your own domain always works.</p> },
  { id: 'looks-frosted', title: 'It looks frosted instead of clear', body: <p>You are seeing the CSS version. CSS can blur but not bend, so it always blurs by at least 6 pixels. Read <code>tier</code> from <code>useLiquidGlass()</code> to confirm. It is <code>'css'</code> when there is no GPU, when the visitor asked for less transparency or forced colours, or when the backdrop failed to load.</p> },
  { id: 'glass-stays-behind', title: 'The glass stays behind when I move an element', body: <p>The engine watches scrolling, resizing, CSS transitions and animations. It cannot see a style you change from JavaScript. Call <code>engine.invalidate()</code> after the change, or move the element inside <code>useGlassFrame</code>. Use <code>surface.invalidate()</code> after changing a border radius.</p> },
  { id: 'rim-too-thin', title: 'The rim is thinner than I asked for', body: <p>The bezel is limited to 85% of the smallest corner radius, so a small pill cannot have a wide rim. Use a larger radius, or raise <code>thickness</code> to bend more.</p> },
  { id: 'does-not-melt', title: 'Two panels do not melt together', body: <p>They need the same <code>group</code> and a gap smaller than <code>melt</code>. The first panel in the document sets the material and the melt distance for the whole group. A custom shape never joins a group.</p> },
  { id: 'many-stages', title: 'How many stages can a page have?', body: <p>Each provider has its own canvas and renderer. Put everything that shares a backdrop in one provider, and remove stages that are far off screen, as this site does. No limit has been measured.</p> },
  { id: 'security-policy', title: 'Does it work with a Content Security Policy?', body: <p>This has not been tested. Server-rendered panels carry inline <code>style</code> attributes, which a strict <code>style-src</code> blocks until the page hydrates, and the photo’s address must be allowed by <code>img-src</code>.</p> },
];

const backdrops: DocSection[] = [
  {
    id: 'why', title: 'Why glass needs a backdrop', body: (
      <p>Browsers do not let a page read its own pixels. CSS can blur what is behind an element, but it cannot bend it. So you hand the backdrop to the engine, which draws it and the glass on one canvas underneath your HTML.</p>
    ),
  },
  {
    id: 'types', title: 'The five types', body: (
      <Table label="Backdrop types" head={['Type', 'What it needs', 'When it redraws']} rows={[
        [<code>image</code>, <><code>src</code>, a URL. Other domains must allow it.</>, 'Once, after it loads.'],
        [<code>video</code>, <><code>element</code>, a <code>video</code> element.</>, 'Every frame while it plays. Once after a pause or a seek.'],
        [<code>canvas</code>, <><code>element</code>, a <code>canvas</code> element.</>, 'Every frame while the stage is on screen.'],
        [<code>scene</code>, <>A three.js <code>scene</code> and <code>camera</code>. Optional <code>poster</code> and <code>animated</code>.</>, <>Every frame. With <code>animated: false</code>, only when you ask.</>],
        [<code>html</code>, <><code>content</code> in React, or a <code>root</code> element.</>, 'When the browser repaints it. Experimental.'],
      ]} />
    ),
  },
  {
    id: 'video', title: 'Video', body: (
      <>
        <p>Keep the <code>video</code> element on the page. The engine hides it while it draws the picture itself, and shows it again when it stops. Show a poster image until the first frame has loaded.</p>
        <Code label="Video backdrop">{`const [video, setVideo] = useState<HTMLVideoElement | null>(null);
const [ready, setReady] = useState(false);

<LiquidGlassProvider
  backdrop={video && ready
    ? { type: 'video', element: video }
    : { type: 'image', src: '/poster.webp' }}
>
  <video ref={setVideo} src="/clip.mp4" onLoadedData={() => setReady(true)} muted playsInline />
</LiquidGlassProvider>`}</Code>
      </>
    ),
  },
  {
    id: 'scene', title: 'A three.js scene', body: (
      <>
        <p>If the scene only changes now and then, set <code>animated: false</code>. The page can then rest, and you ask for a new picture after moving the camera or changing the scene. <code>poster</code> is a CSS background for visitors without a GPU.</p>
        <Code label="Still scene">{`const engine = await LiquidGlassEngine.create({
  container,
  backdrop: { type: 'scene', scene, camera, animated: false, poster: 'url(/poster.webp) center / cover' },
});

camera.position.x += 1;
engine.invalidateBackdrop();`}</Code>
      </>
    ),
  },
  {
    id: 'html', title: 'Live HTML', body: (
      <>
        <p>With HTML-in-Canvas, the glass bends a working page: the visitor can still select text, click and type. It has been tested in Chrome 159. <code>supportsHtmlBackdrop(tier)</code> tells you whether the current browser can do it. Others show the same HTML under frosted CSS.</p>
        <p>The engine moves your element into its canvas while it is in use and puts it back afterwards. See the <a href="/components/lens/">lens</a> for a full example.</p>
      </>
    ),
  },
  {
    id: 'change', title: 'Changing the backdrop', body: (
      <p>In React, pass a new <code>backdrop</code> and it is swapped in place. Backdrops are compared by value, so a new object with the same contents does nothing. Without React, call <code>engine.setBackdrop()</code>.</p>
    ),
  },
];

const OPTICS: readonly (readonly [key: keyof GlassOptics, text: string, unit: string])[] = [
  ['ior', 'Index of refraction. 1 does not bend light, and window glass is about 1.5.', 'number'],
  ['thickness', 'Height of the glass above the backdrop. Thicker glass bends further.', 'pixels'],
  ['bezel', 'Width of the curved rim, up to 85% of the smallest corner radius.', 'pixels'],
  ['profile', 'Shape of the rim. 2 is a round dome, and higher values are flatter with a tighter edge.', 'number'],
  ['dispersion', 'How far red and blue separate at the rim.', 'number'],
  ['roughness', 'Frosting blur. 0 is perfectly clear with a GPU. The CSS version blurs by at least 6.', 'pixels'],
  ['fresnel', 'Strength of the reflection at shallow angles.', 'multiplier'],
  ['glint', 'Strength of the highlight along the edge.', 'multiplier'],
  ['vibrancy', 'Saturation. 0 leaves colour alone, and −1 is greyscale.', '−1 and up'],
  ['tint', 'Colour mixed in by scrim: hex, rgb(), hsl() or a named colour. CSS variables do not work here.', 'colour'],
  ['scrim', 'Opacity of the tint. Raise it to keep text readable.', '0 to 1'],
  ['shadow', 'Opacity of the soft shadow around the glass.', '0 to 1'],
];

const materials: DocSection[] = [
  {
    id: 'presets', title: 'Start from a preset', body: (
      <>
        <p>Pick <code>clear</code>, <code>frosted</code>, <code>prism</code> or <code>mercury</code>, then change what you need with <code>optics</code>. The default is <code>clear</code>.</p>
        <Code label="Preset with changes">{`<GlassPanel preset="clear" optics={{ thickness: 90, tint: '#07131c', scrim: 0.4 }}>`}</Code>
        <Table label="Preset values" head={['Property', ...PRESETS]} rows={OPTICS.map(([key]) => [<code>{key}</code>, ...PRESETS.map((name) => <code>{String(presets[name][key])}</code>)])} />
      </>
    ),
  },
  {
    id: 'properties', title: 'What each property does', body: (
      <>
        <Table label="Optical properties" head={['Property', 'What it does', 'Unit']} rows={OPTICS.map(([key, text, unit]) => [<code>{key}</code>, text, unit])} />
        <p>The <a href="/lab/">Lab</a> has a control for each one and writes the code for you.</p>
      </>
    ),
  },
  {
    id: 'macos-look', title: 'The clear look used on this site', body: (
      <>
        <p>Every component here uses one recipe: no blur, thick glass, a wide rim, and enough dark tint for white text. The amount of tint depends on how bright the photo is.</p>
        <Code label="Clear glass with white text">{`const optics = {
  thickness: 96, bezel: 26, dispersion: 0.04, glint: 0.95,
  fresnel: 1, vibrancy: 0.2, tint: '#07131c', scrim: 0.5, shadow: 0.2,
};`}</Code>
      </>
    ),
  },
];

const melting: DocSection[] = [
  {
    id: 'groups', title: 'Groups', body: (
      <>
        <p>Surfaces with the same <code>group</code> are drawn as one shape. As the gap between two of them falls below <code>melt</code>, a neck forms and they join.</p>
        <Code label="Two buttons that join">{`<GlassPanel as="button" group="tools" melt={40}>Crop</GlassPanel>
<GlassPanel as="button" group="tools" melt={40}>Rotate</GlassPanel>`}</Code>
        <ul className="docs-list">
          <li>The first surface in the document sets the material, <code>melt</code>, <code>interactive</code> and <code>droplet</code> for the group.</li>
          <li><code>melt</code> is 24 pixels if you leave it out.</li>
          <li>A group holds 16 surfaces. More than that become separate groups that do not join each other.</li>
        </ul>
      </>
    ),
  },
  { id: 'pointer', title: 'Responding to the pointer', body: <p><code>interactive</code> makes glass swell toward the pointer, ripple when pressed and brighten at the near edge. It takes 0 to 1, or <code>true</code> for 1. <code>droplet</code> adds a drop of that radius which follows the pointer and melts into the group. Both are off for visitors who prefer reduced motion.</p> },
  {
    id: 'shapes', title: 'Shapes', body: (
      <Table label="Shapes" head={['Shape', 'Outline']} rows={[
        [<code>{"{ type: 'rect', radius: 'auto' }"}</code>, 'The default. A rounded box that follows the element’s top-left border radius.'],
        [<code>{"{ type: 'rect', radius: 24 }"}</code>, 'A rounded box with this radius, whatever the CSS says.'],
        [<code>{"{ type: 'pill' }"}</code>, 'Fully round ends.'],
        [<code>{"{ type: 'circle' }"}</code>, 'A circle as wide as the shorter side.'],
        [<code>{"{ type: 'custom', id }"}</code>, 'A shape you registered yourself. It cannot join a group.'],
      ]} />
    ),
  },
  {
    id: 'custom-shapes', title: 'Your own shapes', body: (
      <>
        <p>A custom shape is a distance field written in TSL, three.js’s shader language. Register it before a surface uses it.</p>
        <Code label="Register a grid of tiles">{`import { float, vec2 } from 'three/tsl';
import { gridField, registerShape } from 'meltglass/tsl';

const remove = registerShape('tiles', (p) =>
  gridField(p, { pitch: vec2(120, 120), halfSize: vec2(44, 44), radius: float(16), melt: float(18) }),
);

engine.add(element, { shape: { type: 'custom', id: 'tiles' } });`}</Code>
        <p>See <a href="/docs/tsl/">Shader nodes</a> for everything in that entry.</p>
      </>
    ),
  },
  {
    id: 'limits', title: 'Limits', body: (
      <ul className="docs-list">
        <li>Glass over glass bends the backdrop, not the other glass.</li>
        <li>A rotated element uses the box around it.</li>
        <li>All four corners take the radius of the top-left one.</li>
      </ul>
    ),
  },
];

const motion: DocSection[] = [
  {
    id: 'frames', title: 'Run something every frame', body: (
      <>
        <p><code>useGlassFrame</code> runs in step with the engine and does not re-render React. Return <code>true</code> while something is still moving. When you return nothing, the engine stops and the page can rest.</p>
        <Code label="A spring in React">{`const panel = useRef<HTMLElement>(null);
const x = useRef(new Spring(0, { stiffness: 220, damping: 26 }));

useGlassFrame((dt) => {
  const moving = x.current.step(dt);
  if (panel.current) panel.current.style.translate = \`\${x.current.value}px 0\`;
  return moving;
});

const { engine } = useLiquidGlass();
const open = () => { x.current.target = 120; engine?.invalidate(); };`}</Code>
        <p>Call <code>engine.invalidate()</code> after setting a new target, because a resting engine does not look for one.</p>
      </>
    ),
  },
  {
    id: 'springs', title: 'Springs', body: (
      <>
        <p><code>Spring</code> moves the same way at 60 and 120 frames a second. Higher <code>stiffness</code> is faster and higher <code>damping</code> settles sooner. Damping of at least twice the square root of the stiffness never overshoots.</p>
        <Code label="A spring without React">{`import { Spring } from 'meltglass';

const x = new Spring(0, { stiffness: 220, damping: 26 });
const stop = engine.onFrame((dt) => {
  const moving = x.step(dt);
  panel.style.translate = \`\${x.value}px 0\`;
  return moving;
});

x.target = 120;
engine.invalidate();`}</Code>
      </>
    ),
  },
  { id: 'css', title: 'CSS transitions work too', body: <p>The glass follows an element through a CSS transition or animation with no extra code. It measures the element on each frame until the movement ends.</p> },
  { id: 'reduced-motion', title: 'Reduced motion', body: <p>The engine turns off its own pointer effects for visitors who prefer reduced motion. Your springs are yours to stop: call <code>spring.snap(target)</code> instead of letting them travel. Every component on this site does that.</p> },
];

const performance: DocSection[] = [
  {
    id: 'size', title: 'What visitors download', body: (
      <>
        <Table label="Download sizes" head={['Part', 'Size, gzipped', 'Who loads it']} rows={[
          [<code>meltglass</code>, '9.4 KB', 'Everyone'], [<code>@meltglass/react</code>, '2.0 KB', 'React sites'],
          ['GPU code', '8.5 KB', 'Visitors with a GPU'], ['three.js', 'about 230 KB', 'Visitors with a GPU'],
        ]} />
        <p>The GPU code and three.js are loaded after the engine has found a working GPU. Visitors without one never download them.</p>
      </>
    ),
  },
  {
    id: 'speed', title: 'Measured speed', body: (
      <>
        <p>The benchmark drags, hovers or scrolls six stages hard for five seconds each. On an Apple M2 with 8 GB of memory, in Chrome 159 at 1440 × 900, all six held 60 frames a second on both WebGPU and WebGL2. Over two runs, 1 of about 7,200 frames was late. Other busy programs on the same computer will cause more.</p>
        <p>That clock stops at 60, so the result shows it keeps up, not how much room is left. Phones have not been measured.</p>
      </>
    ),
  },
  {
    id: 'idle', title: 'Resting', body: (
      <>
        <p>The engine stops drawing about ten frames after the last change. It also stops when its tab is hidden or its stage is off screen. Photos, live HTML, paused videos and scenes with <code>animated: false</code> all rest.</p>
        <p>A playing video, a canvas backdrop and an animated scene keep it drawing while they are visible.</p>
      </>
    ),
  },
  {
    id: 'quality', title: 'Adaptive quality', body: (
      <>
        <p>When 40 frames in a row take longer than 22 milliseconds on average, the engine lowers resolution and colour samples by one step. It does not step back up, which avoids flickering between two levels.</p>
        <Table label="Quality steps" head={['Step', 'Quality', 'Pixels per CSS pixel']} rows={[['1, where WebGPU starts', 'high', 'up to 2'], ['2, where WebGL2 starts', 'high', 'up to 1.5'], ['3', 'medium', 'up to 1.25'], ['4', 'low', '1']]} />
        <p>Set <code>quality</code> or <code>maxPixelRatio</code> on the provider to choose for yourself.</p>
      </>
    ),
  },
];

const accessibility: DocSection[] = [
  { id: 'contrast', title: 'Contrast', body: <p>Glass does not guarantee contrast, because it depends on what is behind it. Raise <code>scrim</code>, or use <code>frosted</code>, then measure the text against your real backdrop. WCAG asks for 4.5 to 1, or 3 to 1 for large text. This site’s tests measure every label on glass against the pixels drawn behind it.</p> },
  {
    id: 'preferences', title: 'Visitor preferences', body: (
      <Table label="Visitor preferences" head={['Preference', 'What happens']} rows={[
        [<code>prefers-reduced-motion</code>, 'Swelling, ripples and the pointer’s drop are turned off.'],
        [<code>prefers-reduced-transparency</code>, <>Glass becomes a plain, solid surface when <code>tier</code> is <code>'auto'</code>.</>],
        [<code>forced-colors</code>, <>The same plain surface, in the visitor’s own colours, when <code>tier</code> is <code>'auto'</code>.</>],
      ]} />
    ),
  },
  { id: 'html', title: 'Your HTML stays in charge', body: <p>Text, links and inputs sit above the canvas as ordinary elements. Selection, focus, translation and screen readers work as they did before. The canvas itself is hidden from assistive technology, unless it holds live HTML.</p> },
  { id: 'components', title: 'In the components', body: <p>Each component page lists its keyboard controls. The dock is a toolbar, the menu is a menu button and the search field is a combobox, following the ARIA patterns for each.</p> },
];

const browsers: DocSection[] = [
  {
    id: 'tested', title: 'What has been tested', body: (
      <Table label="Browsers tested" head={['Browser', 'Status']} rows={[
        ['Chrome 159, macOS', 'Tested automatically on WebGPU, WebGL2, live HTML and the CSS version'],
        ['Firefox 162, macOS', 'Checked by hand on WebGL2. Live HTML gets frosted CSS.'],
        ['Safari', 'Not tested yet'], ['Windows, Android and iOS', 'Not tested yet'],
      ]} />
    ),
  },
  {
    id: 'tiers', title: 'Which renderer runs', body: (
      <>
        <Table label="Renderers" head={['Tier', 'When it runs', 'What it draws']} rows={[
          [<code>webgpu</code>, 'The browser grants a WebGPU device.', 'Full optics.'],
          [<code>webgl2</code>, 'WebGPU is missing or fails to start.', 'The same shader, starting at a lower resolution.'],
          [<code>css</code>, 'No GPU, a backdrop that fails to load, a GPU lost twice, or a visitor preference.', 'Blur, tint and highlights. No bending or melting.'],
        ]} />
        <p>Force one with the <code>tier</code> prop while testing. <code>onTierChange</code> tells you which one is running.</p>
      </>
    ),
  },
  { id: 'lost-gpu', title: 'When the GPU is lost', body: <p>Drivers restart and laptops switch graphics cards. The engine rebuilds itself once on the same renderer, then moves down a step if it happens again. Your HTML keeps working throughout.</p> },
];

export const guideSections = { '': start, nextjs, troubleshooting, backdrops, materials, melting, motion, performance, accessibility, browsers } as const;

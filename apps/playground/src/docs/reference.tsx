import { Code } from '../ui/Code.js';
import { Table } from '../ui/Table.js';
import type { DocSection } from './types.js';

type Row = readonly [name: string, type: string, fallback: string, text: string];
const api = (label: string, rows: readonly Row[], head: readonly string[] = ['Name', 'Type', 'Default', 'What it does']) => (
  <Table label={label} head={head} rows={rows.map(([name, type, fallback, text]) => [<code>{name}</code>, <code>{type}</code>, fallback === '' ? '' : <code>{fallback}</code>, text])} />
);
const calls = (label: string, rows: readonly (readonly [name: string, returns: string, text: string])[]) => (
  <Table label={label} head={['Name', 'Returns', 'What it does']} rows={rows.map(([name, returns, text]) => [<code>{name}</code>, <code>{returns}</code>, text])} />
);

const surfaceOptions: readonly Row[] = [
  ['preset', "'clear' | 'frosted' | 'prism' | 'mercury'", "'clear'", 'The material to start from.'],
  ['optics', 'Partial<GlassOptics>', '{}', 'Changes to the preset. A new object replaces the old one whole.'],
  ['shape', 'Shape', "{ type: 'rect', radius: 'auto' }", 'The outline of the glass.'],
  ['group', 'string', 'none', 'Surfaces with the same group join.'],
  ['melt', 'number', '24 in a group', 'How far apart two surfaces start to join, in pixels.'],
  ['interactive', 'number | boolean', '0', 'Response to the pointer, from 0 to 1.'],
  ['droplet', 'number', '0', 'Radius of a drop that follows the pointer. Needs a group.'],
];

const react: DocSection[] = [
  {
    id: 'provider', title: 'LiquidGlassProvider', body: (
      <>
        <p>The stage. It renders a <code>div</code>, starts an engine on it and passes any other props through.</p>
        {api('LiquidGlassProvider props', [
          ['backdrop', 'ReactBackdrop', 'required', 'What the glass bends. A changed value is swapped in place.'],
          ['tier', "'auto' | 'webgpu' | 'webgl2' | 'css'", "'auto'", 'Forces a renderer. Changing it restarts the engine.'],
          ['quality', "'auto' | 'high' | 'medium' | 'low'", "'auto'", 'Fixes the quality. Changing it restarts the engine.'],
          ['maxPixelRatio', 'number', '2', 'Most device pixels drawn per CSS pixel.'],
          ['onTierChange', '(tier) => void', 'none', 'Runs with the first renderer and after each change.'],
          ['onError', '(error) => void', 'console.error', 'Runs when a backdrop or renderer fails.'],
        ])}
      </>
    ),
  },
  {
    id: 'panel', title: 'GlassPanel', body: (
      <>
        <p>Any element, made of glass. Give it the element with <code>as</code>, and that element’s own props and <code>ref</code>.</p>
        {api('GlassPanel props', [['as', 'element or component', "'div'", 'What to render.'], ...surfaceOptions])}
      </>
    ),
  },
  {
    id: 'hooks', title: 'Hooks', body: (
      <>
        <p>Call them inside a provider.</p>
        {calls('Hooks', [
          ['useLiquidGlass()', '{ engine, tier }', 'Both are null on the server and until the first renderer is running.'],
          ['useGlassFrame(callback)', 'void', 'Runs callback(dt, now) each frame. Return true to keep going.'],
          ['useGlassSurface(ref, options)', 'RefObject<GlassSurface | null>', 'Turns an element you already render into glass.'],
        ])}
        <Code label="useGlassSurface">{`const ref = useRef<HTMLDivElement>(null);
useGlassSurface(ref, { preset: 'clear', shape: { type: 'pill' } });

return <div ref={ref}>Already here</div>;`}</Code>
      </>
    ),
  },
];

const engine: DocSection[] = [
  {
    id: 'create', title: 'LiquidGlassEngine.create', body: (
      <>
        <p>Resolves when the first renderer is running. A missing or broken GPU gives CSS glass, not an error. Run it in the browser only.</p>
        <Code label="Create an engine">{`const engine = await LiquidGlassEngine.create({ container, backdrop: { type: 'image', src: '/photo.webp' } });
const panel = engine.add(element, { preset: 'clear', shape: { type: 'pill' } });`}</Code>
        {api('Engine options', [
          ['container', 'HTMLElement', 'required', 'The stage. It becomes position: relative if it was static.'],
          ['backdrop', 'Backdrop', 'required', 'What the glass bends.'],
          ['tier', "Tier | 'auto'", "'auto'", 'Forces a renderer.'],
          ['quality', "Quality | 'auto'", "'auto'", 'Fixes the quality.'],
          ['maxPixelRatio', 'number', '2', 'Most device pixels drawn per CSS pixel.'],
          ['signal', 'AbortSignal', 'none', 'Aborting disposes the engine, even while it is starting.'],
        ])}
      </>
    ),
  },
  {
    id: 'methods', title: 'Engine methods', body: calls('Engine methods', [
      ['add(element, options)', 'GlassSurface', 'Turns an element into glass. Adding it again updates it.'],
      ['setBackdrop(backdrop)', 'Promise<void>', 'Swaps the backdrop in place.'],
      ['on(event, listener)', '() => void', 'Listens for an event. Call the result to stop.'],
      ['onFrame(callback)', '() => void', 'Runs callback(dt, now) before each frame. Return true to keep going.'],
      ['invalidate()', 'void', 'Draws again after a change the engine cannot see.'],
      ['invalidateBackdrop()', 'void', 'Also redraws a scene that has animated: false.'],
      ['setPointer(point)', 'void', 'Places the pointer by hand, in container coordinates. Null clears it.'],
      ['dispose()', 'void', 'Stops everything and puts the container back as it was.'],
      ['tier', 'Tier', 'The renderer in use.'],
      ['disposed', 'boolean', 'True after dispose().'],
    ]),
  },
  { id: 'surface-options', title: 'Surface options', body: api('Surface options', surfaceOptions) },
  {
    id: 'surface', title: 'GlassSurface', body: (
      <>
        <p>What <code>engine.add()</code> gives back.</p>
        {calls('GlassSurface members', [
          ['element', 'HTMLElement', 'The element itself.'],
          ['update(options)', 'void', 'Changes some options and keeps the rest.'],
          ['invalidate()', 'void', 'Reads the border radius again after you change it.'],
          ['remove()', 'void', 'Makes it an ordinary element again.'],
        ])}
      </>
    ),
  },
  {
    id: 'events', title: 'Events', body: (
      <Table label="Events" head={['Name', 'Value', 'When']} rows={[
        [<code>tierchange</code>, <code>Tier</code>, 'The renderer changes. The first one is already set when create() resolves.'],
        [<code>stats</code>, <code>{'{ tier, quality, pixelRatio, fps }'}</code>, 'At most twice a second while drawing. Never in CSS.'],
        [<code>error</code>, <code>Error</code>, 'A backdrop, renderer or frame failed. Earlier errors are passed to the first listener.'],
      ]} />
    ),
  },
  {
    id: 'spring', title: 'Spring', body: (
      <>
        <p><code>{'new Spring(value = 0, { stiffness = 220, damping = 26 })'}</code></p>
        {calls('Spring members', [
          ['target', 'number', 'Where it is going. Set it to start moving.'],
          ['value', 'number', 'Where it is now.'],
          ['velocity', 'number', 'How fast it is moving, per second.'],
          ['step(dt, restDistance = 0.001)', 'boolean', 'Moves on by dt seconds. True while it is still moving.'],
          ['snap(value)', 'void', 'Jumps there and stops.'],
        ])}
      </>
    ),
  },
  {
    id: 'helpers', title: 'Helper functions', body: calls('Helper functions', [
      ['detectTier()', 'Promise<Tier>', "The best renderer here. 'css' on the server."],
      ['supportsHtmlBackdrop(tier)', 'boolean', 'Whether live HTML can be bent with this renderer.'],
      ['cssGlass(options)', 'Record<string, string>', 'The CSS version of a surface as properties, for server rendering.'],
      ['resolveOptics(preset, changes)', 'GlassOptics', 'A preset with your changes applied.'],
      ['presets', 'Record<PresetName, GlassOptics>', 'The values of the four presets.'],
      ['roundedBox, smoothUnion', 'FieldSample', 'Distance and direction of a rounded box, and of two fields joined.'],
      ['bezelHeight, refractOffset', 'object', 'Height of the rim at a distance, and how far a ray lands from where it entered.'],
    ]),
  },
];

const tsl: DocSection[] = [
  {
    id: 'register', title: 'registerShape', body: (
      <>
        <p><code>registerShape(id, field)</code> makes a shape available as <code>{"{ type: 'custom', id }"}</code> and returns a function that removes it. The field receives the position from the element’s centre and half its size, both in CSS pixels with y pointing down. It returns the signed distance in x and the outward direction in y and z.</p>
        <Code label="A shape from a built-in field">{`import { float } from 'three/tsl';
import { registerShape, roundedBoxField } from 'meltglass/tsl';

registerShape('slab', (p, halfSize) => roundedBoxField(p, halfSize, float(6)));`}</Code>
      </>
    ),
  },
  {
    id: 'fields', title: 'Fields', body: calls('Distance fields', [
      ['roundedBoxField(p, halfSize, radius)', 'FieldNode', 'One rounded box.'],
      ['smoothUnionField(a, b, k)', 'FieldNode', 'Two fields joined over a distance of k.'],
      ['gridField(p, options)', 'FieldNode', 'Endless rounded tiles. Options are pitch, halfSize, radius and melt.'],
      ['groupField(p, group)', 'FieldNode', 'Every surface in a merge group, plus its drop.'],
      ['MAX_GROUP_SHAPES', '16', 'How many surfaces one group can hold.'],
    ]),
  },
  {
    id: 'glass', title: 'The glass shader', body: (
      <>
        <p>Use these to draw the glass inside your own three.js material.</p>
        {calls('Glass shader', [
          ['glassColor(input)', "Node<'vec4'>", 'The finished colour, encoded for display with premultiplied alpha.'],
          ['bezelProfile(distance, bezel, profile)', "Node<'vec2'>", 'Height and slope of the rim.'],
          ['surfaceNormal(slope)', "Node<'vec3'>", 'Direction the surface faces.'],
          ['refractOffset(normal, height, ior)', "Node<'vec2'>", 'How far a ray moves as it passes through.'],
          ['encodeSRGB(colour), decodeSRGB(colour)', "Node<'vec3'>", 'Convert between linear and display colour.'],
        ])}
        <p>TSL changes between three.js releases, so pin <code>three</code> to the version meltglass supports when you use this entry.</p>
      </>
    ),
  },
];

export const referenceSections = { react, engine, tsl } as const;

# meltglass API

Every export of `meltglass` and `@meltglass/react`, with each option and its meaning.

## React API

- `LiquidGlassProvider`: `backdrop` (required; for live HTML use `{ type: 'html', content: ReactNode }`), `tier`, `quality`, `maxPixelRatio`, `onTierChange(tier)`, `onError(error)` (default `console.error`), and any `div` prop.
- `GlassPanel`: `as` (element or component, default `div`), every SurfaceOptions field, and the props and ref of that element.
- `useLiquidGlass()` returns `{ engine, tier }`, both `null` on the server and until the first renderer runs.
- `useGlassFrame((dt, now) => boolean | void)` runs before each frame. Return `true` to keep going.
- `useGlassSurface(ref, options)` turns an element you already render into glass.

## Engine API

- `LiquidGlassEngine.create(options): Promise<LiquidGlassEngine>` (browser only)
- `engine.add(element, options): GlassSurface`, with `update(options)`, `invalidate()` and `remove()`. `update({ optics })` replaces the whole optics object.
- `engine.setBackdrop(backdrop)`, `engine.on('tierchange' | 'stats' | 'error', listener)`, `engine.onFrame(callback)`, `engine.setPointer(point)`, `engine.dispose()`
- `engine.invalidate()` after moving an element from JavaScript. Scrolling, resizing and CSS transitions are followed automatically.
- `engine.invalidateBackdrop()` after changing a scene that has `animated: false`.
- The `stats` event sends `{ tier, quality, pixelRatio, fps }` at most twice a second while drawing, never on the CSS tier.

## Helpers

- `new Spring(value = 0, { stiffness = 220, damping = 26 }: SpringOptions)`: `target`, `value` and `velocity`. `step(dt, restDistance = 0.001)` moves on by `dt` seconds and returns true while still moving. `snap(value)` jumps there and stops. It moves the same at 60 and 120 frames a second.
- `detectTier(): Promise<Tier>`: the best renderer in this browser. `'css'` on the server.
- `supportsHtmlBackdrop(tier): boolean`: whether live HTML can be bent with this renderer.
- `cssGlass(options): Record<string, string>`: the CSS version of a surface as properties, for server rendering.
- `resolveOptics(preset, changes): GlassOptics`: a preset with your changes applied.
- `presets: Record<PresetName, GlassOptics>`: the values of the four presets.
- `roundedBox`, `smoothUnion`, `bezelHeight`, `refractOffset`: the distance-field and optics maths, as plain functions for tests and tools.

## Finished components

Dock, menu, search, player, control centre, speed dial, notifications, tab bar, slider and switch, video controls, merging drops and live HTML lens. The list is at `<site>/r/registry.json`. Add one with `npx shadcn@latest add <site>/r/<name>.json`, or read the source in that file.

## EngineOptions

- `container: HTMLElement`: element the canvas attaches to.
- `backdrop: Backdrop`: source to refract:
  - `{ type: 'image', src: string }` (cross-origin needs `Access-Control-Allow-Origin`)
  - `{ type: 'video', element: HTMLVideoElement }`
  - `{ type: 'canvas', element: HTMLCanvasElement }`
  - `{ type: 'scene', scene: Scene, camera: Camera, poster?: string, animated?: boolean }` (`animated: false` redraws only after `engine.invalidateBackdrop()`)
  - `{ type: 'html', root: HTMLElement }` (experimental; uses HTML-in-Canvas where supported, CSS frost elsewhere)
- `tier?: 'webgpu' | 'webgl2' | 'css' | 'auto'`
- `quality?: 'low' | 'medium' | 'high' | 'auto'`
- `maxPixelRatio?: number` (default `2`)
- `signal?: AbortSignal` (aborting before creation finishes returns an already-disposed engine)

## SurfaceOptions

- `preset?: 'clear' | 'frosted' | 'prism' | 'mercury'`
- `optics?: Partial<GlassOptics>`
- `shape?: { type: 'rect'; radius: number | 'auto' } | { type: 'circle' } | { type: 'pill' } | { type: 'custom'; id: string }`
- `group?: string`: surfaces with the same group melt together. The first one in the document sets the material, `melt`, `interactive` and `droplet`.
- `melt?: number`: how far apart surfaces start to join, in CSS pixels (24 in a group).
- `interactive?: number | boolean`: swell under pointer, ripple on press, brighten nearby edges (`0` to `1`, or `true` for `1`).
- `droplet?: number`: radius in CSS pixels of a drop that follows the pointer and melts into the group (needs `group`).

## GlassOptics

- `ior`: index of refraction (1 does not bend light, window glass is about 1.5).
- `thickness`: height of the glass above the backdrop (CSS px).
- `bezel`: width of the curved rim (CSS px), at most 85% of the smallest corner radius.
- `profile`: rim curve exponent (2 is a round dome; higher values flatten the centre).
- `dispersion`: IOR difference between green and the red or blue end.
- `roughness`: frosting blur radius (CSS px; 0 is clear on a GPU, the CSS version uses at least 6).
- `fresnel`: strength of angle-dependent reflection.
- `glint`: strength of the highlight along the edge.
- `vibrancy`: saturation change (0 unchanged, -1 greyscale).
- `tint`: colour mixed in by `scrim`: hex, rgb(), hsl() or a name. Not `var()`.
- `scrim`: tint opacity (0 to 1).
- `shadow`: soft shadow opacity (0 to 1).

## Presets

| Preset | ior | thickness | bezel | profile | dispersion | roughness | fresnel | glint | vibrancy | tint | scrim | shadow |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `clear` | 1.5 | 62 | 34 | 2.2 | 0.022 | 0 | 0.9 | 0.75 | 0.1 | `#ffffff` | 0.04 | 0.24 |
| `frosted` | 1.45 | 40 | 26 | 2.5 | 0.01 | 14 | 0.6 | 0.55 | 0.35 | `#ffffff` | 0.14 | 0.2 |
| `prism` | 1.55 | 92 | 40 | 2 | 0.14 | 0 | 0.9 | 0.9 | 0.15 | `#ffffff` | 0.02 | 0.26 |
| `mercury` | 1.9 | 120 | 64 | 2 | 0.02 | 3 | 5.2 | 0.8 | -0.8 | `#aab2bf` | 0.35 | 0.36 |

## Custom shapes and motion

- Register custom signed-distance fields via `registerShape(id, field)` from `meltglass/tsl`. The field receives `(p, halfSize)` and returns distance in `x` and outward gradient in `yz`.
- Drive spring animation with `Spring` and `engine.onFrame` (or `useGlassFrame` in React). Return `true` while moving to keep scheduling frames.

## Limits

- At most 16 shapes merge in one group before it splits.
- Glass over glass bends the backdrop, not the other glass.
- Rotated elements use their bounding box.
- Only the top-left corner radius is read.
- In a group, the first surface in the document sets the optics.
- Tested automatically in Chrome on macOS; Firefox 162 on macOS checked by hand (WebGL2). Safari, Windows and phones are not tested yet.
- Live HTML refraction requires HTML-in-Canvas (Chrome 157+); elsewhere it falls back to CSS frost.

## Video backdrop in React

Keep the `video` element on the page. The engine hides it while it draws the picture itself. Show a poster image until the first frame has loaded.

```tsx
const [video, setVideo] = useState<HTMLVideoElement | null>(null);
const [ready, setReady] = useState(false);

<LiquidGlassProvider
  backdrop={video && ready ? { type: 'video', element: video } : { type: 'image', src: '/poster.webp' }}
  style={{ height: 420 }}
>
  <video ref={setVideo} src="/clip.mp4" onLoadedData={() => setReady(true)} autoPlay loop muted playsInline />
</LiquidGlassProvider>
```

Backdrops are compared by value, so a new object with the same contents does nothing. Without React, call `engine.setBackdrop()`.

## A still three.js scene

```ts
const engine = await LiquidGlassEngine.create({
  container,
  backdrop: { type: 'scene', scene, camera, animated: false, poster: 'url(/poster.webp) center / cover' },
});

camera.position.x += 1;
engine.invalidateBackdrop();
```

## Moving glass with a spring

`useGlassFrame` runs in step with the engine and does not re-render React. Return `true` while something still moves. Call `engine.invalidate()` after setting a new target, because a resting engine does not look for one. For reduced motion, call `spring.snap(target)` instead.

```tsx
import { Spring } from 'meltglass';
import { useGlassFrame, useLiquidGlass } from '@meltglass/react';

const panel = useRef<HTMLElement>(null);
const x = useRef(new Spring(0, { stiffness: 220, damping: 26 }));

useGlassFrame((dt) => {
  const moving = x.current.step(dt);
  if (panel.current) panel.current.style.translate = `${x.current.value}px 0`;
  return moving;
});

const { engine } = useLiquidGlass();
const open = () => { x.current.target = 120; engine?.invalidate(); };
```

## A custom shape

```ts
import { float, vec2 } from 'three/tsl';
import { gridField, registerShape } from 'meltglass/tsl';

const remove = registerShape('tiles', (p) =>
  gridField(p, { pitch: vec2(120, 120), halfSize: vec2(44, 44), radius: float(16), melt: float(18) }),
);

engine.add(element, { shape: { type: 'custom', id: 'tiles' } });
```

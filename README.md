# meltglass

Liquid glass for the web. It bends what is behind it, and melts together when pieces touch.

![A music player, a control centre and a dock made of clear glass over a photo of a mountain lake](docs/media/hero.jpg)

- **Real refraction.** Each pixel follows a ray through a curved rim using Snell's law, with colour dispersion, Fresnel reflection, edge highlights and frosting.
- **Melting.** Surfaces in the same group share one outline, so they stretch and join like drops.
- **One shader, three tiers.** WebGPU and WebGL2 run the same three.js TSL graph. Without a GPU you get CSS glass, and three.js is never downloaded.
- **Your DOM stays yours.** Text, focus, selection and clicks are ordinary HTML sitting on the glass.
- **Quiet when idle.** Drawing stops when nothing moves, when the tab is hidden and when the stage is off screen.

## Install

```bash
npm i meltglass three@0.187                     # TypeScript or JavaScript
npm i meltglass @meltglass/react three@0.187    # React 18 or 19
```

## Quick start: TypeScript

```ts
import { LiquidGlassEngine } from 'meltglass';

const engine = await LiquidGlassEngine.create({
  container: document.querySelector<HTMLElement>('#stage')!, // needs a height
  backdrop: { type: 'image', src: '/photo.webp' },
});

const panel = engine.add(document.querySelector<HTMLElement>('#panel')!, {
  preset: 'clear',
  shape: { type: 'pill' },
  interactive: true,
});

panel.update({ optics: { ior: 1.7 } });
engine.dispose();
```

## Quick start: React

```tsx
import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';

// The glass is drawn behind the button, so the button itself must be see-through.
const glass = { border: 0, background: 'none', color: 'white', padding: '16px 28px', borderRadius: 999 };

export function Toolbar() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 420 }}>
      <GlassPanel as="button" group="tools" melt={40} interactive style={glass}>Cut</GlassPanel>
      <GlassPanel as="button" group="tools" melt={40} interactive style={glass}>Shape</GlassPanel>
    </LiquidGlassProvider>
  );
}
```

It renders on the server with CSS glass already on each panel. The backdrop picture appears once the page hydrates, so set it as a CSS background too if it is at the top of the page.

The site in `apps/playground` has twelve finished components (dock, menu, player, control centre and more) with their full source, the complete API reference and guides. Run it with `pnpm --filter playground dev`.

## Using it with an AI coding assistant

- **Agent skill.** `meltglass` ships one at `node_modules/meltglass/skills/meltglass/SKILL.md`, with the full API in `references/api.md` beside it. pnpm links skills of installed packages into your agent's skill folder. With other package managers, point the agent at that file or copy the folder into `.claude/skills/` or your tool's equivalent.
- **Plain-text docs.** The site publishes `/llms.txt` (the API and an index of the docs), `/llms-full.txt` (every docs page in one file) and a Markdown copy of each docs page at the same address with `.md` added.
- **This repository** has an [AGENTS.md](AGENTS.md) for agents working on meltglass itself.

## What can sit behind the glass

Browsers do not let a page read its own pixels, so glass bends only the backdrop you hand it.

| Backdrop | What you pass |
|---|---|
| `image` | A URL. Other origins must send `Access-Control-Allow-Origin`. |
| `video` | A `<video>` element |
| `canvas` | A `<canvas>` element |
| `scene` | A three.js scene and camera. Set `animated: false` and call `engine.invalidateBackdrop()` for scenes that mostly stand still. |
| `html` | Live HTML, still clickable and selectable. Experimental: needs HTML-in-Canvas, which Chrome has from version 157 (tested on 159). Elsewhere the glass is frosted with CSS. |

## Optical properties

Start from a preset and override what you need with `optics`.

| Property | What it does | clear | frosted | prism | mercury |
|---|---|---|---|---|---|
| `ior` | Index of refraction. 1 does not bend light, window glass is about 1.5. | 1.5 | 1.45 | 1.55 | 1.9 |
| `thickness` | Height of the glass above the backdrop, px | 62 | 40 | 92 | 120 |
| `bezel` | Width of the curved rim, px | 34 | 26 | 40 | 64 |
| `profile` | Rim curve. 2 is a round dome, higher is flatter. | 2.2 | 2.5 | 2 | 2 |
| `dispersion` | How far red and blue split | 0.022 | 0.01 | 0.14 | 0.02 |
| `roughness` | Frosting blur, px | 0 | 14 | 0 | 3 |
| `fresnel` | Reflection at steep angles | 0.9 | 0.6 | 0.9 | 5.2 |
| `glint` | Highlight along the edge | 0.75 | 0.55 | 0.9 | 0.8 |
| `vibrancy` | Saturation change, −1 to 1 | 0.1 | 0.35 | 0.15 | −0.8 |
| `tint` | Colour mixed in by `scrim` | `#ffffff` | `#ffffff` | `#ffffff` | `#aab2bf` |
| `scrim` | Amount of tint, 0 to 1. Raise it behind text. | 0.04 | 0.14 | 0.02 | 0.35 |
| `shadow` | Soft shadow, 0 to 1 | 0.24 | 0.2 | 0.26 | 0.36 |

Surfaces also take `shape`, `group`, `melt` (how far apart pieces start to join, px), `interactive` (swell, ripple and light under the pointer) and `droplet` (a drop that follows the pointer and melts into the group).

## How it works

```
backdrop ──> texture ──> blur levels (once per frame, shared by every surface)
                                   │
elements ──> groups ──> distance field + gradient ──> rim height ──> Snell ──> colour
```

1. **Shape.** Each group is a signed distance field. A polynomial smooth union blends both the distance and its gradient, so melted joins keep clean normals without sampling neighbouring pixels.
2. **Rim.** Distance from the edge becomes height through a superellipse curve, and its slope becomes the surface normal.
3. **Light.** The view ray refracts at that normal and travels down through the glass. Where it lands is the pixel you see. Red, green and blue each use their own index.
4. **Finish.** Roughness picks a blur level, then vibrancy, tint, Fresnel reflection, highlights and shadow are added.

The same field maths exists in plain TypeScript, and a browser test checks that the shader agrees with it on both GPU backends. The design is written up in [docs/rfc/0001-architecture.md](docs/rfc/0001-architecture.md).

three.js users can build their own shapes from the same nodes:

```ts
import { float, vec2 } from 'three/tsl';
import { gridField, registerShape } from 'meltglass/tsl';

registerShape('tiles', (p) =>
  gridField(p, { pitch: vec2(120, 120), halfSize: vec2(44, 44), radius: float(16), melt: float(18) }),
);
```

## Browser support

| Browser | Status |
|---|---|
| Chrome 159 on macOS | Tested automatically: WebGPU, WebGL2, live HTML and the CSS fallback |
| Firefox 162 on macOS | Checked by hand: WebGL2 refraction, melting and pointer effects. Live HTML gets frosted CSS glass. |
| Safari | Not tested yet |
| Other Chromium browsers, Windows, Android, iOS | Not tested yet |

The tier is picked by asking for a real GPU, not by browser name. If the GPU is lost, the engine rebuilds once and then steps down. Reports from other browsers are very welcome.

## Size and speed

Gzipped, from `pnpm size`:

| Part | Size |
|---|---|
| `meltglass`, loaded by everyone | 9.4 KB |
| `@meltglass/react` | 2.0 KB |
| GPU code, loaded only when there is a GPU | 8.5 KB |
| three.js, loaded only when there is a GPU | about 230 KB |

`pnpm bench` drags each demo hard for five seconds. On an Apple M2 with 8 GB of memory, Chrome 159, 1440 × 900, on a 60 Hz clock, all six demos held 60 fps on WebGPU and on WebGL2 (median 16.7 ms, 95th percentile 16.8 ms). Over two runs, 1 of about 7,200 frames was late. Other busy programs on the same computer will cause more. Frame rate is capped at 60 there, so this shows it keeps up, not how much headroom is left. Phones have not been measured.

Quality adapts by itself: when frames run late, resolution and sample counts go down before motion does.

## Accessibility

- `prefers-reduced-motion` turns off pointer effects.
- `prefers-reduced-transparency` and forced colours switch to plain surfaces.
- Glass does not guarantee contrast. Raise `scrim` or use `frosted` behind text, and check it against your real backdrop.

## Limits

- Sixteen shapes can merge in one group. Larger groups split.
- Glass on top of glass bends the backdrop, not the glass beneath it.
- Rotated elements use their bounding box, and only the top-left corner radius is read.
- TSL changes between three.js releases, so each version of meltglass supports a narrow range. A weekly job tests the newest one.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Good places to start: Vue and Svelte adapters, polygon shapes, and WebXR.

## Clean room and trademarks

This is an independent, educational implementation written from published optics and distance-field maths. It contains no code or assets from Apple or from other glass libraries. "Liquid glass" is used only to describe the look. The project is not affiliated with, endorsed by or sponsored by Apple Inc.

## Licence

[MIT](LICENSE)

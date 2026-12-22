---
name: meltglass
description: Write code with meltglass and @meltglass/react, which draw liquid glass in the browser that bends the photo, video, canvas, three.js scene or page behind HTML elements, and lets glass shapes melt together. Use when adding liquid glass, refractive glass, Apple-style clear glass or glass that merges to a React or TypeScript web app, or when fixing glass that looks blank, square, opaque or frosted.
---

# meltglass

meltglass draws glass behind your own HTML elements. Every pixel follows a ray through a curved rim, so the backdrop bends at the edges the way real glass does. Panels in the same group join like drops of water when they come close. The library chooses WebGPU, then WebGL2, then a CSS version for visitors without a GPU. Text, focus and clicks stay ordinary HTML on top of the glass.

Full API: [references/api.md](references/api.md).

## When it fits, and when it does not

Use it when glass should bend a real picture: a toolbar over a photo, a player over a video, a lens over a page, panels that merge.

Plain CSS `backdrop-filter: blur()` is enough, and much lighter, when frosted blur is all that is wanted. meltglass loads three.js (about 230 KB gzipped) for visitors with a GPU. It is not for native apps, and it needs `three` 0.187.

## Install

```bash
npm i meltglass three@0.187                     # TypeScript or JavaScript
npm i meltglass @meltglass/react three@0.187    # React 18 or 19
```

`three` is a peer dependency pinned to `>=0.187.0 <0.188.0`. Install that version even if the project already has another.

## React

```tsx
import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';

const pill = { border: 0, background: 'none', color: 'white', padding: '12px 24px', borderRadius: 999 };

export function Toolbar() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 420 }}>
      <GlassPanel as="button" preset="clear" group="tools" melt={40} style={pill}>Crop</GlassPanel>
      <GlassPanel as="button" preset="clear" group="tools" melt={40} style={pill}>Rotate</GlassPanel>
    </LiquidGlassProvider>
  );
}
```

`LiquidGlassProvider` is the stage. It draws its backdrop and every `GlassPanel` inside it. `GlassPanel` renders any element (`as`) and takes every surface option as a prop.

## TypeScript, no framework

```ts
import { LiquidGlassEngine } from 'meltglass';

const engine = await LiquidGlassEngine.create({
  container: document.querySelector<HTMLElement>('#stage')!,
  backdrop: { type: 'image', src: '/photo.webp' },
});
const panel = engine.add(document.querySelector<HTMLElement>('#panel')!, { preset: 'clear', shape: { type: 'pill' } });

panel.update({ optics: { ior: 1.7 } });
// Later:
panel.remove();
engine.dispose();
```

`create` only runs in a browser. The container must already be in the page.

## Rules that decide whether it looks right

1. **The stage needs a height.** A provider or container that is 0 pixels tall draws nothing. This happens when every child is absolutely positioned.
2. **The element must be see-through.** The glass is drawn behind it. Remove any background, and for buttons also set `border: 0`.
3. **Give it a radius or a shape.** The glass follows `border-radius` (`shape: { type: 'rect', radius: 'auto' }` is the default) or `shape: { type: 'pill' | 'circle' }`. Only the top-left radius is read.
4. **Make text readable.** Glass does not guarantee contrast. For white text over a busy picture, raise `scrim` with a dark `tint`, for example `optics={{ tint: '#07131c', scrim: 0.4 }}`, or use `preset="frosted"`. Measure against the real backdrop: WCAG asks for 4.5 to 1, or 3 to 1 for large text.
5. **Images from another domain** need an `Access-Control-Allow-Origin` header, or the engine reports an error and falls back to CSS glass. Serving the file from the same site always works.
6. **Melting** needs the same `group` and a gap smaller than `melt` (CSS pixels). The first surface in the document sets the material, `melt`, `interactive` and `droplet` for the whole group. At most 16 shapes join in one group.
7. **Moving glass from JavaScript.** Scrolling, resizing, CSS transitions and animations are followed. After changing a position from script, call `engine.invalidate()`, or move it inside `useGlassFrame` (React) or `engine.onFrame`. After changing a border radius, call `surface.invalidate()`.
8. **Video, canvas and scene backdrops** pass an element, so in React create it first, keep it in state, and pass it once it exists (see the API file). A video that has no frame yet should keep an image backdrop until `loadeddata`.
9. **`optics` is replaced as a whole** by `surface.update({ optics })`. Pass every value you changed, not only the newest one.
10. **One provider per shared backdrop.** Each provider has its own canvas. Put everything over the same picture in one.

## Next.js and server rendering

The packages carry `'use client'`, so a Server Component can render `LiquidGlassProvider` and `GlassPanel` when the props are plain data, as with an image backdrop. Add `'use client'` to your own file when it uses a hook, passes a function or component, or creates a video, canvas or scene backdrop. The server sends the CSS version of the glass. To show the picture from the first paint, give the provider the same image as a CSS background:

```tsx
<LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 420, background: 'url(/photo.webp) center / cover' }}>
```

## Choosing a material

| Preset | Looks like |
|---|---|
| `clear` | No blur, a thick rim that bends. The Apple-style look. |
| `frosted` | Hides detail, keeps colour. Easiest to read text on. |
| `prism` | Splits light into colours at the rim. |
| `mercury` | Nearly grey and metallic, with a bright edge. |

Start from a preset, then change single values with `optics`. The twelve values and each preset's numbers are in the API file.

## Things it already does, so do not add them

- Falls back to CSS glass without a GPU, and never downloads three.js then.
- Stops drawing when nothing moves, when the tab is hidden and when the stage is off screen.
- Lowers resolution by itself when frames run slow (`quality: 'auto'`).
- Turns off swelling, ripples and the pointer drop for `prefers-reduced-motion`, and becomes a solid surface for `prefers-reduced-transparency` and `forced-colors`.
- Keeps one canvas under React Strict Mode.

## When glass looks wrong

| What you see | Cause |
|---|---|
| Nothing | The stage has no height, or the backdrop has not loaded. |
| An opaque or square button | The element has a background or no radius. |
| Frosted instead of clear | The CSS tier is running. Read `tier` from `useLiquidGlass()` or the `tierchange` event: no GPU, a failed image, or the visitor asked for less transparency. |
| Glass left behind after a move | A style changed from script without `engine.invalidate()`. |
| A thinner rim than asked for | `bezel` is limited to 85% of the smallest corner radius. |
| Panels that do not join | Different `group` names, a gap wider than `melt`, or a custom shape. |

## Ready-made components

Twelve finished React components (dock, menu, search, player, control centre, speed dial, notifications, tab bar, slider and switch, video controls, merging drops, live HTML lens) are published as a shadcn registry. Add one with `npx shadcn@latest add <site>/r/<name>.json`. The list is at `<site>/r/registry.json`.

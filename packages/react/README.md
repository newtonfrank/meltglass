# @meltglass/react

React components for [meltglass](https://github.com/newtonfrank/meltglass#readme). Works with React 18 and 19 and renders on the server.

```bash
npm i meltglass @meltglass/react three@0.187
```

```tsx
import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';

<LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 420 }}>
  <GlassPanel as="button" group="tools" melt={40} interactive>Cut</GlassPanel>
  <GlassPanel as="button" group="tools" melt={40} interactive>Shape</GlassPanel>
</LiquidGlassProvider>
```

`useLiquidGlass()` returns the engine and active tier, `useGlassFrame(callback)` runs before each drawn frame, and `useGlassSurface(ref, options)` turns an element you already render into glass.

Independent project, not affiliated with Apple Inc. MIT licensed.

# meltglass

Glass for the web that bends what is behind it and melts together when pieces touch. WebGPU and WebGL2 from one three.js TSL shader, and CSS where there is no GPU.

```bash
npm i meltglass three@0.187
```

```ts
import { LiquidGlassEngine } from 'meltglass';

const engine = await LiquidGlassEngine.create({
  container: document.querySelector<HTMLElement>('#stage')!, // needs a height
  backdrop: { type: 'image', src: '/photo.webp' },
});
engine.add(document.querySelector<HTMLElement>('#panel')!, { preset: 'clear', shape: { type: 'pill' }, interactive: true });
```

Full documentation: https://github.com/newtonfrank/meltglass#readme

Independent project, not affiliated with Apple Inc. MIT licensed.

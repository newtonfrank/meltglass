# meltglass Core Implementation Plan

**Goal:** A `meltglass` package that renders refractive, merging glass on WebGPU and WebGL2 and degrades to CSS.

**Architecture:** One TSL graph on three's `WebGPURenderer`. Pure CPU maths in `src/sdf` is the reference the shader is tested against. three is only reached through dynamic `import()`.

**Tech Stack:** TypeScript, three 0.187, tsup, Vitest, Playwright (installed Chrome).

**Spec:** `docs/rfc/0001-architecture.md`

Pace and workers are fixed by the spec: two checkpoints, work split across Claude, Codex, agy and grok.

## Global Constraints

- Node 22.21.1, pnpm 10.34.10. `three` peer range `>=0.187.0 <0.188.0` until the weekly canary proves more.
- No static `three` import reachable from `src/index.ts`.
- Coordinates are CSS pixels, y down. Distance is negative inside. Gradients point outward.
- Clean room: no code copied from articles or other libraries.
- No AI attribution in commits, PRs, docs or comments.

## Review Focus

1. Element of zero size, or smaller than twice its radius: radius clamps, no NaN.
2. Element unmounted while the engine is still initialising: no throw, no leaked canvas.
3. GPU lost while dragging: content stays visible, tier drops.
4. Cross-origin image without CORS: one clear `error` event and CSS frost, not a blank box.
5. Browser zoom or a pixel-ratio change mid-session: glass stays aligned to its element.

## Tasks

### 1. Scaffold
Workspace, strict TS, tsup ESM+CJS+d.ts, Vitest. Pass: `pnpm build && pnpm typecheck && pnpm test`.

### 2. CPU maths (Codex gpt-6.2-sol) - owns `packages/core/src/sdf`, `packages/core/test/sdf`
```ts
interface FieldSample { d: number; gx: number; gy: number }
roundedBox(px, py, hx, hy, r): FieldSample      // r clamps to [0, min(hx, hy)]
circle(px, py, r): FieldSample
pill(px, py, hx, hy): FieldSample
smoothUnion(a: FieldSample, b: FieldSample, k): FieldSample
  // h = max(k - |a.d - b.d|, 0) / k;  d = min(a.d, b.d) - h*h*k/4
  // the farther sample gets gradient weight h/2, the nearer 1 - h/2; k <= 0 is a hard min
bezelHeight(d, bezel, profile): { h: number; dh: number }
  // t = clamp(-d/bezel, 0, 1); h = (1-(1-t)^p)^(1/p); dh = dh/dt with t floored at 0.05
refractOffset(slopeX, slopeY, height, ior): { x: number; y: number }
  // normal = normalize(slopeX, slopeY, 1), incident (0,0,-1), eta = 1/ior, offset = r.xy / -r.z * height
```
Tests: known distances; gradient vs central difference within 1e-4 away from creases; smin symmetric, `<= min`, equals min when |a-b| >= k; `refractOffset(1,0,1,1.5).x ~= -0.3033`; ior 1 gives 0; zero-size box is finite.

### 3. Spikes (Claude): TSL on both backends; HTML-in-Canvas on Chrome 159.
### 4. TSL field and optics (Claude) - `src/tsl`. GPU readback matches task 2 within 0.01 px on both backends.
### 5. Backdrop sources and blur pyramid (Claude) - `src/gpu`, `src/backdrop`.
### 6. DOM tracker and scheduler (Codex gpt-6.2-sol) - owns `packages/core/src/dom`, `packages/core/test/dom`
```ts
interface FrameClock { request(cb: (now: number) => void): number; cancel(id: number): void }
class Scheduler {
  constructor(options: { read(now: number): boolean; write(now: number): void; clock?: FrameClock });
  invalidate(): void;                  // next frame always writes
  setContinuous(on: boolean): void;    // write every frame (video, animated scene)
  pause(reason: string): void;         // reasons stack; frames resume when none remain
  resume(reason: string): void;        // resuming the last reason invalidates
  dispose(): void;
}
interface TrackedRect { x: number; y: number; width: number; height: number; radius: number; visible: boolean }
class SurfaceTracker {
  constructor(container: HTMLElement, onInvalidate: () => void);
  add(element: HTMLElement): void;
  remove(element: HTMLElement): void;
  get(element: HTMLElement): Readonly<TrackedRect> | undefined;  // relative to the container's border box
  read(): boolean;                     // one measuring pass, true if any rect changed
  markStyleDirty(element: HTMLElement): void;
  dispose(): void;
}
```
A frame runs `read` then, if it returned true or was invalidated or continuous, `write`. The loop stops after 10 consecutive unchanged frames. Rotated or skewed elements use their bounding box (documented limit).
### 7. Engine, tiers, presets, CSS fallback (Claude). Covers every Review Focus line with a test.
### 8. Checkpoint page (Claude): four presets, merging pills, tier switch.

React, site and launch tasks are planned after checkpoint 1, because the look may change the API.

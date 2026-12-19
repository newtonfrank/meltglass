# meltglass: plan and Phase 1 RFC

## Context

You want an MIT, clean-room TypeScript library for physically inspired liquid glass on the web, plus a React wrapper, landing page, examples and everything needed to launch. The Codrops "infinite liquid glass grid" is the quality bar, not something to copy. The work is shared between Claude, Codex, agy and grok, using lighter models where they are good enough.

`/Users/newton/Programming/js-lib/liquid-glass` is empty, so everything is new.

**Decisions you made**

| Topic | Choice |
|---|---|
| Name | `meltglass`, with `@meltglass/react` (needs the npm org `meltglass`; its availability is unchecked) |
| Engine | One TSL shader, tiered by browser |
| Showcase | Melting grid: infinite draggable tiles that fuse at speed and separate at rest |
| Pace | Two checkpoints: after the core renders, and before anything is published |

## What research changed

1. **No second shader.** three's `WebGPURenderer` includes a WebGL2 backend, so one TSL graph serves both.
2. **Live HTML refraction looks possible in Chrome 157+** through HTML-in-Canvas. Only HTML *inside* our stage can be refracted, never the arbitrary page behind it. Chrome's docs contradict each other on status, so a spike comes first.
3. **three r187 calls the old API names** (`copyElementImageToTexture`, `texElementImage2D`, `layoutsubtree`) that the docs say Chrome 157 removed. We write our own small adapter.
4. **three is about 229 KB gzipped** (webgpu + core). It must load lazily so CSS-fallback visitors never download it.
5. **There are competitors.** `liquid-glass-react` has about 43k weekly downloads and says displacement isn't visible in Safari or Firefox. `meniscus` already has Snell refraction and merging. Our difference: WebGPU/TSL, refraction over a shared scene in all GPU tiers, live HTML in Chrome, and composable nodes for three.js users.

## Architecture (RFC)

```
meltglass/
  packages/core/        -> "meltglass"
    src/index.ts          engine, presets, detection; no static three import
    src/sdf/              CPU maths: shapes, smin, gradients (no dependencies)
    src/tsl/              the same maths as TSL, plus optics; exported as "meltglass/tsl"
    src/gpu/              renderer, backdrop pyramid, group batching, quality governor
    src/backdrop/         scene, image, video, canvas and html sources
    src/dom/              tracker, scheduler
    src/fallback/         CSS tier
  packages/react/       -> "@meltglass/react"
  apps/playground/      Vite + React: landing, examples, lab, docs
  fixtures/             next-app, cjs, vanilla (install the packed tarballs)
  e2e/                  Playwright using the installed Chrome
  docs/rfc/  .github/
```

### Tiers

| Tier | When | Scene, image, video | HTML content |
|---|---|---|---|
| `webgpu` | adapter and device obtained | full optics | full optics if HTML-in-Canvas works, else CSS frost |
| `webgl2` | no WebGPU | same graph, lower default quality | same rule |
| `css` | no GPU, init failure, SSR, or user preference | CSS frost over the normal element | CSS frost |

Detection requests a real adapter; `navigator.gpu` existing is not enough. Losing the device or context triggers one rebuild, then a drop to the next tier. Text is always real DOM above the glass.

### Node graph

```
backdrop source -> scene target -> downsample/blur pyramid (once per frame, shared)
surfaces -> merge groups -> field(p) = (distance, gradient.xy)
   smoothUnion blends distance and gradient by the same factor
field -> bezel height h(d) -> normal -> refract (Snell) -> ray offset x thickness
   -> one tap per colour channel with its own IOR (more taps at high quality)
   -> roughness picks the pyramid level -> vibrancy + legibility scrim
   -> Fresnel rim + pointer glint -> anti-aliased coverage -> premultiplied output
```

- **Analytic gradients** instead of finite differences: fewer field evaluations and cleaner bevels.
- **Cost stays bounded.** Free surfaces draw one quad per merge group (max 16 shapes). The grid uses domain repetition and checks only neighbouring cells, so "infinite" costs the same as one screen.
- Polynomial `smin` depends on order for three or more shapes, so groups sort by stable id to prevent flicker.

### Public API

```ts
type Tier = 'webgpu' | 'webgl2' | 'css';
interface GlassOptics {
  ior: number; thickness: number; bezel: number; profile: number;
  dispersion: number; roughness: number; fresnel: number; glint: number;
  vibrancy: number; tint: string; scrim: number;
}
type PresetName = 'clear' | 'frosted' | 'prism' | 'mercury';
type Shape =
  | { type: 'rect'; radius: number | 'auto' } | { type: 'circle' } | { type: 'pill' }
  | { type: 'custom'; id: string };               // registered through meltglass/tsl
type Backdrop =
  | { type: 'scene'; scene: Scene; camera: Camera } | { type: 'image'; src: string }
  | { type: 'video' | 'canvas'; element: HTMLElement } | { type: 'html'; root: HTMLElement };

interface EngineOptions {
  container: HTMLElement; backdrop: Backdrop;
  tier?: Tier | 'auto'; quality?: 'auto' | 'low' | 'medium' | 'high'; maxPixelRatio?: number;
}
class LiquidGlassEngine {
  static create(options: EngineOptions): Promise<LiquidGlassEngine>; // falls back, never rejects for a missing GPU
  readonly tier: Tier;
  add(element: HTMLElement, options?: SurfaceOptions): GlassSurface;
  setBackdrop(backdrop: Backdrop): void;
  on(event: 'tierchange' | 'stats' | 'error', listener: Listener): () => void;
  dispose(): void;
}
interface SurfaceOptions {
  preset?: PresetName; optics?: Partial<GlassOptics>; shape?: Shape;
  group?: string; melt?: number;                  // melt = smooth-union radius in px
}
interface GlassSurface { update(options: Partial<SurfaceOptions>): void; invalidate(): void; remove(): void }
```

React: `<LiquidGlassProvider>`, `<GlassPanel as preset melt group>`, `useLiquidGlass()`.

### DOM sync

One scheduler per engine: read all rects, then write all uniforms. `ResizeObserver` and `IntersectionObserver` mark surfaces dirty; rects are polled only while something moves. Rendering stops when nothing changes, the tab is hidden, or the stage is offscreen.

## What your brief was missing (now in scope)

- **Accessibility:** `prefers-reduced-motion`, `prefers-reduced-transparency`, `forced-colors`, visible focus, a contrast-protecting scrim, keyboard panning for the grid.
- **Resilience:** device loss, React StrictMode double mounting, leak-free `dispose()`, cross-origin image errors explained clearly.
- **Performance control:** automatic quality, pixel-ratio cap, idle stop, lazy three.
- **Release engineering:** CI, Changesets, npm provenance, `publint`, `attw`, size budgets, a weekly test against the newest three (TSL changes often).
- **Repo health:** SECURITY, CODE_OF_CONDUCT, issue and PR templates, `llms.txt`.
- **Site:** social image, favicon, metadata, static first paint, mobile layout. Artwork is procedural, so there are no image licences to manage.
- **Trademark:** "Liquid Glass" is used only descriptively, with a no-affiliation note.

Not in v1: Vue/Svelte adapters, WebXR, a three-free build, SVG displacement. The first two become good first issues.

## Who does what

| Worker | Model | Work |
|---|---|---|
| Claude (me) | Opus 5.5 | Architecture, TSL optics, grid, HTML-in-Canvas adapter, all integration and final checks |
| Codex | `gpt-6.2-sol` | CPU SDF maths and DOM tracker (done; no further large tasks) |
| Codex | `gpt-6-luna` | Small tasks only: package config, CI, fixtures |
| agy | `gemini-helium-medium` | Examples, lab inspector |
| agy | `gemini-helium-low` | Docs pages, props tables |
| grok | `grok-4.7` | React adapter, adversarial review of code it did not write |
| Claude subagent | Haiku 5.5 | Link, copy and metadata checks |

- A one-line smoke prompt confirms each CLI and model first. If one fails or hits a limit, I reassign the work and tell you.
- Each worker gets its own git worktree, a written brief, the files it owns, and a check it must pass. I read every diff, re-run the checks and make the commits.
- Sandboxed modes only: `codex exec -s workspace-write`, `agy --sandbox --mode accept-edits -p`, `grok --sandbox enabled --permission-mode acceptEdits --prompt-file`. No approval-bypass flags. Workers never push, publish or install packages.
- At most two CLIs at once, because this Mac has 8 GB of RAM.
- Project code and briefs go to OpenAI, Google and xAI/Cursor through these CLIs.

## Steps

**0. Setup**
- Disk has 2.7 GB free. I run `npm cache clean --force` (frees up to 1.8 GB, re-downloadable). **Please free about 10 GB if you can**; I stop if free space drops below 1.5 GB.
- Use the installed Node 22.21.1: tsup 9 needs 22.18+ or 24.11+, and the active 24.6.0 is too old.
- Pin pnpm 10 in `packageManager`. pnpm 12 fails with the installed Corepack 0.34. No global tools change.
- `git init`, save this RFC to `docs/rfc/0001-architecture.md`, write the task-level plan and worker briefs.

**1. Scaffold and two spikes**
- Workspace, strict TypeScript, tsup, Vitest. Confirm tsup emits types with TypeScript 7; if not, pin an older TypeScript.
- Spike A: the same TSL field on WebGPU and forced WebGL2.
- Spike B: HTML-in-Canvas into a texture on Chrome 159, with working clicks and focus, and a clean fallback when unsupported. If it fails, `html` uses CSS frost in v1 and the docs say so.

**2. Core engine:** SDF maths test-first, then optics, pyramid, groups, tracker, tiers, presets.

> **Checkpoint 1:** you open a local page with all four presets, merging pills and a tier switch, and judge the look.

**3. React adapter:** SSR-safe, StrictMode-safe, refs forwarded, React 18 and 19.

**4. Site**
- `/` landing: melting grid hero, how it works, install, example gallery, support matrix.
- `/examples`: dock, merging pills, media controls, navigation bar, live HTML stage. Each has copyable source.
- `/lab`: every optical control, light/dark wallpaper, FPS and tier readout, copy-as-code.
- `/docs`: quick starts, props, browser support, limitations.
- The `frontend-design` and `modern-web-guidance` skills guide the visual work, so it doesn't look templated.

**5. Launch kit:** README, CONTRIBUTING, size report, benchmarks, release workflow, deploy config, launch checklist, draft posts for GitHub, X and Reddit.

> **Checkpoint 2:** you approve the GitHub repo, npm publish and site deploy separately. Nothing goes public before that.

Commits, PRs and docs carry no AI attribution, per your global rule.

## Verification

| What | How |
|---|---|
| Maths | Vitest: known distances, gradient against numeric derivative, `smin` bounds and symmetry, Snell against hand-computed angles |
| CPU and GPU agree | Render the field to a float target in Chrome, read it back, compare with the CPU version on both backends |
| Looks right | Playwright screenshots per preset, shape and tier, which I also inspect myself |
| Fallback | Force no adapter, no GPU and device loss; content stays visible and clickable, and no three request is made in the CSS tier |
| React and SSR | `renderToString`, StrictMode mount/unmount loop, and a real Next 16 build from the packed tarball |
| Packages | `publint`, `attw`, ESM and CJS fixtures, size budget |
| Accessibility | axe, keyboard-only pass, reduced motion and transparency, contrast on light and dark |
| Performance | GPU timings with nothing else running. Target: 60 fps for the hero on this M2; measured numbers are published, even if they miss |
| Safari and Firefox | Installed Safari 27.2 and Firefox 162, possibly needing a few minutes of your help. Anything untested is marked untested in the support matrix |

Independent checks run in parallel. Benchmarks always run alone.

## Main risks

- **HTML-in-Canvas may change again.** It is isolated in one adapter, marked experimental, with a CSS fallback.
- **TSL changes between three releases.** Narrow peer range plus the weekly test.
- **Melting grid too heavy on phones.** Lower pixel ratio and tap count first, then a static poster.
- **Disk and memory on this Mac.** No Playwright browser downloads, two workers at most, free space checked before installs.

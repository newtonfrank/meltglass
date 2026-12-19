# Contributing to meltglass

Thank you for helping with meltglass. Keep changes small, focused, and easy to review.

## Setup

You need Node 22.18 or later in the 22 line (Node 24.11+ or 26+ also match `engines` in `package.json`), Corepack, and pnpm 10.

```bash
corepack enable
pnpm install
```

`packageManager` in `package.json` pins `pnpm@10.34.10`.

## Commands

Run these from the repository root:

- `pnpm build` — build all packages under `packages/`.
- `pnpm typecheck` — run TypeScript type checking in every workspace package.
- `pnpm test` — run unit tests with Vitest.
- `pnpm build:site` — build `apps/playground`.
- `pnpm test:e2e` — build the playground site and run Playwright browser tests.
- `pnpm check:packages` — lint the packages as npm will see them and check their size budgets. Run `pnpm build` first.
- `pnpm test:fixtures` — install the packed packages into a Next.js app and a React 18 CommonJS project. Run `pnpm build` first.
- `pnpm bench` — measure frame pacing. Close other apps first.

## Repository layout

- `packages/core` (`meltglass`) — core engine, presets, tier detection, CPU SDF maths (`src/sdf/`), TSL shader nodes and optics (`src/tsl/`, exported as `meltglass/tsl`), GPU renderer (`src/gpu/`), backdrop adapters (`src/backdrop/`), DOM tracker (`src/dom/`), and CSS fallback (`src/fallback/`).
- `packages/react` (`@meltglass/react`) — React wrapper components and hooks.
- `apps/playground` — Vite + React site with examples, lab inspector, and docs.
- `e2e/` — Playwright tests and test pages.
- `docs/rfc/` — architecture notes.

## Running browser tests

Playwright is configured to use your installed Google Chrome (`channel: 'chrome'` in `playwright.config.ts`). It does not download Chromium.

Install Google Chrome first, then run:

```bash
pnpm test:e2e
```

That builds `apps/playground` and starts two local Vite servers before running the tests in `e2e/`.

## Clean-room rules

- Do not copy code from articles, other libraries, or Apple.
- Cite mathematical sources when adding or changing formulas.
- Do not include Apple assets or trademarks as branding. Use "Liquid Glass" only descriptively.
- All contributions are licensed under the MIT License.

## Pull requests

A good pull request:

- Solves one problem or adds one feature.
- Passes `pnpm build`, `pnpm typecheck`, and `pnpm test`.
- Includes `pnpm test:e2e` output when changing rendering, DOM tracking, fallback tiers, or the playground site.
- Updates tests and docs when behaviour or public API changes.
- Includes a Changeset if it changes published package behaviour or API.

## Changesets

If your pull request affects `meltglass` or `@meltglass/react`, run:

```bash
pnpm changeset
```

Follow the prompts to choose the package, bump type, and summary, and commit the generated file.

## Good first issues

### Vue adapter

- **Scope**: Add a small `@meltglass/vue` wrapper package exposing a provider component and glass panel component over `LiquidGlassEngine`.
- **Start from**: `packages/react/package.json`, `packages/core/src/index.ts`, and `packages/core/src/types.ts`.
- **Done when**: The package builds and typechecks in the workspace, mounts and disposes `LiquidGlassEngine` cleanly, forwards options and refs, and includes basic unit tests.

### Svelte adapter

- **Scope**: Add a small `@meltglass/svelte` wrapper package exposing a provider and panel action or component over `LiquidGlassEngine`.
- **Start from**: `packages/react/package.json`, `packages/core/src/index.ts`, and `packages/core/src/types.ts`.
- **Done when**: The package builds and typechecks in the workspace, handles mount and unmount cleanup without leaking surfaces, and includes basic unit tests.

### Custom SDF polygons

- **Scope**: Implement one or more polygon signed-distance fields (with outward gradients) registered through `registerShape` from `meltglass/tsl`.
- **Start from**: `packages/core/src/tsl/shapes.ts` and `packages/core/src/types.ts`.
- **Done when**: The shape returns distance in `x` and outward gradient in `yz`, works with `{ type: 'custom', id }`, cites its maths source, and has a test or playground example.

### WebXR exploration

- **Scope**: Investigate how `LiquidGlassEngine` behaves when rendering inside a WebXR session and document what works and what blocks it.
- **Start from**: `packages/core/src/types.ts`, `packages/core/src/index.ts`, and `docs/rfc/0001-architecture.md`.
- **Done when**: A short note in `docs/` describes the current constraints, any required changes to backdrop handling or renderer setup, and whether a prototype is feasible.

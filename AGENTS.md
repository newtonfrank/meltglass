# Working on meltglass

Notes for coding agents working on this repository. To use meltglass in another project, read `packages/core/skills/meltglass/SKILL.md` instead.

## Layout

- `packages/core`: the `meltglass` package. The engine, the TSL shader (`src/tsl`), backdrops, and the CSS fallback. Its agent skill is in `skills/meltglass`.
- `packages/react`: `@meltglass/react`. A provider, `GlassPanel` and three hooks over the engine.
- `apps/playground`: the website. Docs are in `src/docs`, the twelve components in `src/components/glass`, and `scripts/build.mjs` writes the pages, the component registry, `llms-full.txt` and a Markdown copy of each docs page.
- `e2e`: Playwright tests for the site and the library in a real browser. `benchmarks`: frame timing.

## Commands

```bash
pnpm install
pnpm build            # both packages
pnpm typecheck
pnpm test             # unit tests
pnpm test:e2e         # builds the site, then runs Playwright
pnpm check:packages   # publint, attw and the size budget
pnpm bench            # frame timing; run it with nothing else busy
```

## Rules

- `three` is pinned to 0.187.x. TSL changes between minor versions, so moving to another version needs the canary workflow and the parity test.
- Every change to a published package needs a changeset: `pnpm changeset`.
- The size budget in `scripts/size.mjs` is part of CI. Code that only the GPU path needs belongs behind the dynamic import.
- When an option or export changes, update `packages/core/src/types.ts` comments, `apps/playground/public/llms.txt`, the docs in `apps/playground/src/docs`, and `packages/core/skills/meltglass`. A unit test fails when the skill or llms.txt misses an option.
- Text on glass must meet WCAG AA against the real backdrop. The e2e contrast tests measure it.

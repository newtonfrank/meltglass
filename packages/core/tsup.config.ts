import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', tsl: 'src/tsl/index.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  splitting: true,
  treeshake: true,
  sourcemap: true,
  clean: true,
  external: ['three', /^three\//],
});

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const core = (path: string) => fileURLToPath(new URL(`../../packages/core/src/${path}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^meltglass\/tsl$/, replacement: core('tsl/index.ts') },
      { find: /^meltglass$/, replacement: core('index.ts') },
    ],
    dedupe: ['three'],
  },
  optimizeDeps: { include: ['three/webgpu', 'three/tsl'] },
});

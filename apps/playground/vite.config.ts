import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: [
      { find: /^meltglass\/tsl$/, replacement: at('../../packages/core/src/tsl/index.ts') },
      { find: /^meltglass$/, replacement: at('../../packages/core/src/index.ts') },
      { find: /^@meltglass\/react$/, replacement: at('../../packages/react/src/index.ts') },
    ],
    dedupe: ['three', 'react', 'react-dom'],
  },
  optimizeDeps: { include: ['three/webgpu', 'three/tsl', 'react', 'react-dom/client', 'react/jsx-runtime'] },
  build: {
    target: 'es2022',
    rollupOptions: { input: { index: at('index.html'), examples: at('examples.html'), lab: at('lab.html'), docs: at('docs.html') } },
  },
});

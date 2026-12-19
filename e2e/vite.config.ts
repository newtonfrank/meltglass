import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import playground from '../apps/playground/vite.config.js';

export default defineConfig({
  ...playground,
  root: fileURLToPath(new URL('./pages', import.meta.url)),
  cacheDir: fileURLToPath(new URL('../node_modules/.vite-e2e', import.meta.url)),
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
});

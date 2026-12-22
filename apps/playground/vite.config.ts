import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { findRoute, headHtml, routes } from './src/routes.ts';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const kinds = [...new Set(routes.map(({ kind }) => kind))];

/** Serves each page from its template while developing. `scripts/build.mjs` does the same job for the built site. */
const pages: Plugin = {
  name: 'pages',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      const route = findRoute(new URL(request.url ?? '/', 'http://localhost').pathname);
      if (route) request.url = `/templates/${route.kind}.html`;
      next();
    });
  },
  transformIndexHtml: {
    order: 'pre',
    handler(html, { originalUrl = '/' }) {
      const route = findRoute(new URL(originalUrl, 'http://localhost').pathname);
      return route ? html.replace('<!--head-->', () => headHtml(route)) : html;
    },
  },
};

export default defineConfig({
  appType: 'mpa',
  plugins: [pages],
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: [
      { find: /^meltglass\/tsl$/, replacement: at('../../packages/core/src/tsl/index.ts') },
      { find: /^meltglass$/, replacement: at('../../packages/core/src/index.ts') },
      { find: /^@meltglass\/react$/, replacement: at('../../packages/react/src/index.ts') },
      { find: /^@\//, replacement: at('src/') },
    ],
    dedupe: ['three', 'react', 'react-dom'],
  },
  optimizeDeps: { include: ['three/webgpu', 'three/tsl', 'react', 'react-dom/client', 'react/jsx-runtime'] },
  build: {
    target: 'es2022',
    rollupOptions: {
      // The directives are for people who copy the components, and mean nothing in this bundle.
      onwarn: (warning, warn) => { if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning); },
      input: Object.fromEntries(kinds.map((kind) => [kind, at(`templates/${kind}.html`)])),
    },
  },
});

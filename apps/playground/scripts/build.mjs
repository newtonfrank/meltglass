// Builds the site, then writes each page's HTML into its file so text shows before any script runs.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const site = process.env.SITE_URL?.replace(/\/$/, '');
const server = `${root}dist-server`;

await build({ root });
await build({
  root,
  logLevel: 'warn',
  ssr: { noExternal: [/^meltglass/, /^@meltglass/] },
  build: { ssr: 'src/prerender.tsx', outDir: server, emptyOutDir: true, copyPublicDir: false, rollupOptions: { input: `${root}src/prerender.tsx` } },
});

const { names, render } = await import(pathToFileURL(`${server}/prerender.js`).href);
for (const name of names) {
  const file = `${root}dist/${name}.html`;
  let html = (await readFile(file, 'utf8')).replace('<!--app-->', () => render(name));
  // Link previews need a full address, which is only known when deploying.
  if (site) html = html.replace('content="/og.png"', `content="${site}/og.png"`);
  await writeFile(file, html);
}
await rm(server, { recursive: true });
console.log(`Prerendered ${names.length} pages${site ? ` for ${site}` : ' (set SITE_URL for full social image links)'}`);

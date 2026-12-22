// Builds the site, then writes one HTML file for every page so text shows before any script runs.
// Also writes the component registry, robots.txt and, when SITE_URL is set, the sitemap and full addresses.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const site = process.env.SITE_URL?.replace(/\/$/, '') ?? '';
const server = `${root}dist-server`;
const write = async (file, text) => {
  await mkdir(dirname(`${root}dist/${file}`), { recursive: true });
  await writeFile(`${root}dist/${file}`, text);
};

process.env.VITE_SITE_URL = site;
await build({ root });
await build({
  root,
  logLevel: 'warn',
  ssr: { noExternal: [/^meltglass/, /^@meltglass/] },
  build: { ssr: 'src/prerender.tsx', outDir: server, emptyOutDir: true, copyPublicDir: false, rollupOptions: { input: `${root}src/prerender.tsx` } },
});

const { routes, render, headHtml, outputFile, registry } = await import(pathToFileURL(`${server}/prerender.js`).href);
const templates = new Map();
for (const route of routes) {
  if (!templates.has(route.kind)) templates.set(route.kind, await readFile(`${root}dist/templates/${route.kind}.html`, 'utf8'));
  await write(outputFile(route), templates.get(route.kind).replace('<!--head-->', () => headHtml(route, site)).replace('<!--app-->', () => render(route)));
}
await rm(`${root}dist/templates`, { recursive: true });

for (const item of registry) await write(`r/${item.name}.json`, JSON.stringify(item, null, 2));
await write('r/registry.json', JSON.stringify({
  $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'meltglass', homepage: site || 'https://github.com/newtonfrank/meltglass',
  items: registry.map(({ $schema, files, ...item }) => ({ ...item, files: files.map(({ content, ...file }) => file) })),
}, null, 2));

await write('robots.txt', `User-agent: *\nAllow: /\n${site && `Sitemap: ${site}/sitemap.xml\n`}`);
if (site) {
  const pages = routes.filter(({ kind }) => kind !== '404').map(({ path }) => `  <url><loc>${site}${path}</loc></url>`);
  await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.join('\n')}\n</urlset>\n`);
}
await rm(server, { recursive: true });
console.log(`Wrote ${routes.length} pages and ${registry.length} components${site ? ` for ${site}` : '. Set SITE_URL to add the sitemap and full addresses'}`);

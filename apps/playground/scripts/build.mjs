// Builds the site, then writes one HTML file for every page so text shows before any script runs.
// Also writes the component registry, robots.txt, a Markdown copy of each docs page with llms-full.txt for AI tools,
// and, when SITE_URL is set, the sitemap and full addresses.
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

// Plain-text docs for AI tools: one Markdown file next to each docs page, all of them in llms-full.txt,
// and a list of them at the end of llms.txt.
const decode = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (html) => html.replace(/<[^>]+>/g, '');
function markdown(html) {
  const start = html.indexOf('<article class="docs-body">');
  let text = html.slice(start, html.indexOf('</article>', start));
  const blocks = [];
  text = text
    .replace(/<span[^>]*aria-hidden="true"[^>]*>[^<]*<\/span>/g, '')
    .replace(/<(nav|fieldset)[\s\S]*?<\/\1>/g, '')
    .replace(/<pre([^>]*)>([\s\S]*?)<\/pre>/g, (_, attributes, code) => {
      const label = /aria-label="([^"]*)"/.exec(attributes)?.[1];
      return `\n\n${label ? `${decode(label)}:\n\n` : ''}@@${blocks.push('```tsx\n' + decode(strip(code)).trimEnd() + '\n```') - 1}@@\n\n`;
    })
    .replace(/<table[\s\S]*?<\/table>/g, (table) => {
      const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) =>
        `| ${[...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell]) => cell.trim().replace(/\|/g, '\\|')).join(' | ')} |`);
      if (rows.length) rows.splice(1, 0, rows[0].replace(/[^|]+/g, ' --- '));
      return `\n\n${rows.join('\n')}\n\n`;
    })
    .replace(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/g, (_, level, title) => `\n\n${'#'.repeat(Number(level))} ${strip(title)}\n\n`)
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/g, (_, code) => `\`${strip(code)}\``)
    .replace(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (_, href, label) => `[${strip(label)}](${href.startsWith('/') ? site + href : href})`)
    .replace(/<li[^>]*>/g, '\n- ')
    .replace(/<\/(p|ul|ol|div|section)>/g, '\n\n');
  text = decode(strip(text)).replace(/@@(\d+)@@/g, (_, i) => blocks[Number(i)]);
  return text.split('\n').map((line) => line.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
const docs = routes.filter(({ kind }) => kind === 'docs');
const pages = [];
for (const route of docs) {
  const file = `${route.path.replace(/\/$/, '')}.md`;
  const text = markdown(render(route));
  await write(file.slice(1), text);
  pages.push({ route, file, text });
}
const index = await readFile(`${root}dist/llms.txt`, 'utf8');
const list = pages.map(({ route, file }) => `- [${route.title.replace(/, meltglass docs$/, '')}](${site}${file}): ${route.description}`).join('\n');
await write('llms.txt', `${index.trimEnd()}\n\n## Docs\n\nEvery page of the docs as Markdown. All of them in one file: [llms-full.txt](${site}/llms-full.txt).\n\n${list}\n`);
await write('llms-full.txt', [index.trimEnd(), ...pages.map(({ text }) => text.trim())].join('\n\n---\n\n') + '\n');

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

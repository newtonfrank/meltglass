// Gzipped download size of what each entry loads, checked against a budget. Run `pnpm build` first.
import { readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const entries = [
  { name: 'meltglass, every visitor', file: 'packages/core/dist/index.js', budget: 12 },
  { name: 'meltglass/tsl, for custom shapes', file: 'packages/core/dist/tsl.js', budget: 6 },
  { name: '@meltglass/react', file: 'packages/react/dist/index.js', budget: 4 },
];

const IMPORT = /(?:from|import)\s*["'](\.[^"']+)["']/g;
const LAZY = /import\(\s*["'](\.[^"']+)["']\s*\)/g;

async function collect(file, pattern, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const source = await readFile(file, 'utf8');
  for (const [, path] of source.matchAll(pattern)) await collect(join(dirname(file), path), IMPORT, seen);
  return seen;
}
async function gzipped(files) {
  let total = 0;
  for (const file of files) total += gzipSync(await readFile(file)).length;
  return total / 1024;
}

const rows = [];
let over = false;
for (const { name, file, budget } of entries) {
  const size = await gzipped(await collect(file, IMPORT));
  over ||= size > budget;
  rows.push({ name, 'gzip KB': +size.toFixed(1), budget });
}
const core = entries[0].file;
const first = await collect(core, IMPORT);
const source = await readFile(core, 'utf8');
const lazy = new Set();
for (const [, path] of source.matchAll(LAZY)) for (const file of await collect(join(dirname(core), path), IMPORT)) if (!first.has(file)) lazy.add(file);
const lazySize = await gzipped(lazy);
over ||= lazy.size === 0 || lazySize > 16;
rows.push({ name: 'GPU code, loaded only with a GPU (three.js not included)', 'gzip KB': +lazySize.toFixed(1), budget: 16 });
console.table(rows);
console.log('Loaded on demand:', [...lazy].map((file) => relative('packages/core/dist', file)).join(', '));
if (over) {
  console.error('Over budget, or the GPU code is no longer loaded on demand.');
  process.exit(1);
}

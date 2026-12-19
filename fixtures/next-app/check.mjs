import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile('.next/server/app/index.html', 'utf8');
assert.match(html, /<nav[^>]*backdrop-filter[^>]*>Rendered on the server<\/nav>/);
console.log('Next: server HTML has the text and its CSS glass');

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const files = (readdirSync(root, { recursive: true }) as string[]).filter((name) => /\.(css|tsx)$/.test(name)).map((name) => ({ name, text: readFileSync(root + name, 'utf8') }));
const css = files.filter(({ name }) => name.endsWith('.css')).map(({ text }) => text).join('\n');
const all = files.map(({ text }) => text).join('\n');

// A redesign once replaced the shared styles and left three pages pointing at names that no longer existed.
describe('site styles', () => {
  it('define every custom property they read', () => {
    const defined = new Set([...all.matchAll(/(--[\w-]+)['"]?\s*[:,]/g)].map((match) => match[1]));
    const missing = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]!).filter((name) => !defined.has(name));
    expect([...new Set(missing)]).toEqual([]);
  });

  it('have a rule for every class the pages use', () => {
    const missing = files.flatMap(({ name, text }) => [...text.matchAll(/className="([^"]+)"/g)]
      .flatMap((match) => match[1]!.split(/\s+/)).filter((used) => !new RegExp(`\\.${used}(?![\\w-])`).test(css)).map((used) => `${name}: ${used}`));
    expect([...new Set(missing)]).toEqual([]);
  });
});

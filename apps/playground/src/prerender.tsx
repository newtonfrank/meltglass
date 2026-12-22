import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { components } from './components/meta.js';
import { shared, source } from './components/sources.js';
import NotFound from './pages/404.js';
import Changelog from './pages/changelog.js';
import Component from './pages/component.js';
import Components from './pages/components.js';
import Credits from './pages/credits.js';
import Docs from './pages/docs.js';
import Home from './pages/home.js';
import Lab from './pages/lab.js';
import { headHtml, outputFile, routes, type Kind, type Route } from './routes.js';

const pages: Record<Kind, ComponentType<{ path: string }>> = {
  index: Home, components: Components, component: Component, docs: Docs, lab: Lab, changelog: Changelog, credits: Credits, 404: NotFound,
};

export { headHtml, outputFile, routes };
export function render({ kind, path }: Route): string {
  const Page = pages[kind];
  return renderToString(<Page path={path} />);
}

/** Every component in the format that `npx shadcn add` reads. */
export const registry = components.map(({ slug, name, summary, files, icons }) => ({
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: slug,
  type: 'registry:component',
  title: name,
  description: summary,
  dependencies: ['meltglass', '@meltglass/react', 'three@0.187', ...(icons ? ['lucide-react'] : [])],
  files: [...files.map((file) => ['components/glass', file] as const), ...shared.map((file) => ['lib', file] as const)].map(([folder, file]) => ({
    path: `${folder}/${file}`,
    target: `${folder}/${file}`,
    type: file.endsWith('.css') ? 'registry:file' : folder === 'lib' ? 'registry:lib' : 'registry:component',
    content: source(file),
  })),
}));

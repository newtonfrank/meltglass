import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import Docs from './pages/docs.js';
import Examples from './pages/examples.js';
import Home from './pages/home.js';
import Lab from './pages/lab.js';

const pages: Record<string, ComponentType> = { index: Home, examples: Examples, lab: Lab, docs: Docs };

export const names = Object.keys(pages);
export function render(name: string): string {
  const Page = pages[name];
  if (!Page) throw new Error(`No page called ${name}`);
  return renderToString(<Page />);
}

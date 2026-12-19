import type { ComponentType } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './styles/site.css';

/** Hydrates prerendered pages, and renders from scratch on the dev server. */
export function start(Page: ComponentType) {
  const root = document.getElementById('root');
  if (!root) return;
  if (root.firstElementChild) hydrateRoot(root, <Page />);
  else createRoot(root).render(<Page />);
}

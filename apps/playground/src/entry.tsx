import type { ComponentType } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './styles/site.css';

/** Hydrates prerendered pages, and renders from scratch on the dev server. */
export function start(Page: ComponentType<{ path: string }>) {
  const root = document.getElementById('root');
  if (!root) return;
  // Some hosts serve a folder without its slash, or with its file name.
  const path = location.pathname.replace(/(index\.html|\/)?$/, '/');
  if (root.firstElementChild) hydrateRoot(root, <Page path={path} />);
  else createRoot(root).render(<Page path={path} />);
}

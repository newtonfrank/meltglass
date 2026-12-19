import type { ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { ThemeToggle } from './Theme.js';

export const REPOSITORY = 'https://github.com/meltglass/meltglass';
const links = [['/examples.html', 'Examples'], ['/lab.html', 'Lab'], ['/docs.html', 'Docs']] as const;

/** Two drops joining, which is what the library does. */
const Mark = () => (
  <svg viewBox="0 0 28 18" width="28" height="18" aria-hidden>
    <g fill="currentColor"><circle cx="8" cy="9" r="7.5" /><circle cx="20" cy="9" r="7.5" /><path d="M8 1.5Q14 7.5 20 1.5V16.5Q14 10.5 8 16.5Z" /></g>
  </svg>
);

export function Shell({ page, children }: { page: string; children: ReactNode }) {
  const items = (
    <>
      {links.map(([href, label]) => <a key={href} href={href} aria-current={page === label ? 'page' : undefined}>{label}</a>)}
      <a href={REPOSITORY}>GitHub</a>
    </>
  );
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-head">
        <div className="wide">
          <a className="wordmark" href="/" aria-label="meltglass home"><Mark />meltglass</a>
          <nav className="nav-inline" aria-label="Main">{items}</nav>
          <div className="head-end">
            <ThemeToggle />
            <button type="button" className="icon-button nav-open" aria-label="Menu" popoverTarget="menu"><Menu aria-hidden /></button>
          </div>
          <nav id="menu" popover="auto" className="nav-menu" aria-label="Menu">{items}</nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="site-foot">
        <div className="wide">
          <p>MIT licensed. Written from public graphics maths, with no code taken from other projects.</p>
          <p>Not affiliated with or endorsed by Apple. “Liquid glass” only describes the look.</p>
          <p>Photographs are CC0, from <a href={`${REPOSITORY}/blob/main/apps/playground/CREDITS.md`}>these photographers</a> on Wikimedia Commons.</p>
        </div>
      </footer>
    </>
  );
}

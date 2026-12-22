import type { ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { SearchButton } from './SiteSearch.js';
import { ThemeToggle } from './Theme.js';

export const REPOSITORY = 'https://github.com/newtonfrank/meltglass';
const links = [['/docs/', 'Docs'], ['/components/', 'Components'], ['/lab/', 'Lab']] as const;

const columns: readonly (readonly [title: string, links: readonly (readonly [href: string, text: string])[]])[] = [
  ['Library', [['/docs/', 'Get started'], ['/components/', 'Components'], ['/lab/', 'Lab'], ['/changelog/', 'Changelog']]],
  ['Guides', [['/docs/backdrops/', 'Backdrops'], ['/docs/materials/', 'Materials'], ['/docs/melting/', 'Melting and shapes'], ['/docs/nextjs/', 'Next.js'], ['/docs/troubleshooting/', 'Troubleshooting']]],
  ['Reference', [['/docs/react/', 'React'], ['/docs/engine/', 'Engine'], ['/docs/tsl/', 'Shader nodes'], ['/llms.txt', 'llms.txt for agents']]],
  ['Project', [[REPOSITORY, 'GitHub'], [`${REPOSITORY}/issues`, 'Report a problem'], [`${REPOSITORY}/blob/main/CONTRIBUTING.md`, 'Contribute'], ['/credits/', 'Credits and licences']]],
];

/** Two drops joining, which is what the library does. */
const Mark = () => (
  <svg viewBox="0 0 28 18" width="28" height="18" aria-hidden>
    <g fill="currentColor"><circle cx="8" cy="9" r="7.5" /><circle cx="20" cy="9" r="7.5" /><path d="M8 1.5Q14 7.5 20 1.5V16.5Q14 10.5 8 16.5Z" /></g>
  </svg>
);
const GitHub = () => (
  <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden>
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);

export function Shell({ page, children }: { page: string; children: ReactNode }) {
  const items = links.map(([href, label]) => <a key={href} href={href} aria-current={page === label ? 'page' : undefined}>{label}</a>);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-head">
        <div className="wide">
          <a className="wordmark" href="/" aria-label="meltglass home"><Mark />meltglass</a>
          <nav className="nav-inline" aria-label="Main">{items}</nav>
          <div className="head-end">
            <SearchButton />
            <a className="icon-button head-github" href={REPOSITORY} aria-label="GitHub"><GitHub /></a>
            <ThemeToggle />
            <button type="button" className="icon-button nav-open" aria-label="Menu" popoverTarget="menu"><Menu aria-hidden /></button>
          </div>
          <nav id="menu" popover="auto" className="nav-menu" aria-label="Menu">{items}<a href={REPOSITORY}>GitHub</a></nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="site-foot">
        <div className="wide">
          <div className="foot-about">
            <a className="wordmark" href="/" aria-label="meltglass home"><Mark />meltglass</a>
            <p>Liquid glass for React and TypeScript. MIT licensed.</p>
          </div>
          {columns.map(([title, entries]) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              <ul>{entries.map(([href, text]) => <li key={href}><a href={href}>{text}</a></li>)}</ul>
            </nav>
          ))}
          <p className="foot-legal">Not affiliated with or endorsed by Apple. “Liquid glass” describes the look. Photos and video are CC0, from Wikimedia Commons.</p>
        </div>
      </footer>
    </>
  );
}

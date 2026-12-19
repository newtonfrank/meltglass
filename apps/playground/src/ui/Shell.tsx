import type { ReactNode } from 'react';

const REPOSITORY = 'https://github.com/meltglass/meltglass';
const links = [['/examples.html', 'Examples'], ['/lab.html', 'Lab'], ['/docs.html', 'Docs']] as const;

export function Shell({ page, children }: { page: string; children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-head">
        <a className="wordmark" href="/" aria-label="meltglass home">meltglass</a>
        <nav aria-label="Main">
          {links.map(([href, label]) => (
            <a key={href} href={href} aria-current={page === label ? 'page' : undefined}>{label}</a>
          ))}
          <a href={REPOSITORY}>GitHub</a>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="site-foot">
        <p>MIT licensed. Built from public graphics maths as a clean-room project.</p>
        <p>Not affiliated with or endorsed by Apple. “Liquid glass” here describes the look, nothing more.</p>
      </footer>
    </>
  );
}

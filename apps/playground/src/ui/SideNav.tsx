import { ChevronDown } from 'lucide-react';

export interface NavGroup { title: string; links: readonly (readonly [href: string, text: string])[] }

/** The pages of this part of the site: a column on wide screens, and a menu above the page on narrow ones. */
export function SideNav({ label, groups, current }: { label: string; groups: readonly NavGroup[]; current: string }) {
  const lists = groups.map(({ title, links }) => (
    <div key={title}>
      <h2>{title}</h2>
      <ul>{links.map(([href, text]) => <li key={href}><a href={href} aria-current={href === current ? 'page' : undefined}>{text}</a></li>)}</ul>
    </div>
  ));
  return (
    <>
      <nav className="side-nav" aria-label={label}>{lists}</nav>
      <details className="side-menu">
        <summary>{groups.flatMap(({ links }) => links).find(([href]) => href === current)?.[1] ?? label}<ChevronDown aria-hidden /></summary>
        <nav aria-label={label}>{lists}</nav>
      </details>
    </>
  );
}

import { useEffect, useRef, useState } from 'react';

/** Links to the sections of this page, with the one being read marked. */
export function SectionNav({ label, sections }: { label: string; sections: readonly (readonly [id: string, title: string])[] }) {
  const nav = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    // Where the browser tracks the links itself, it also styles them; this only tells screen readers.
    if (CSS.supports('scroll-target-group', 'auto')) {
      const read = () => setCurrent(nav.current?.querySelector<HTMLAnchorElement>('a:target-current')?.hash.slice(1));
      read();
      document.addEventListener('scrollend', read);
      return () => document.removeEventListener('scrollend', read);
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
    }, { rootMargin: '-30% 0px -65% 0px' });
    for (const [id] of sections) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav ref={nav} className="section-nav" aria-label={label}>
      {sections.map(([id, title]) => <a key={id} href={`#${id}`} aria-current={current === id ? 'true' : undefined}>{title}</a>)}
    </nav>
  );
}

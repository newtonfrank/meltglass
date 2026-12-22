interface Target { href: string; title: string }

/** Links to the pages before and after this one. */
export const Pager = ({ previous, next }: { previous: Target | undefined; next: Target | undefined }) => (
  <nav className="pager" aria-label="Previous and next">
    {previous && <a href={previous.href} rel="prev"><span>Previous</span>{previous.title}</a>}
    {next && <a href={next.href} rel="next"><span>Next</span>{next.title}</a>}
  </nav>
);

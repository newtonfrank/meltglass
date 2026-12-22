import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { KeyboardEvent } from 'react';
import { Search } from 'lucide-react';

interface Entry { href: string; title: string; where: string; words: string }

/** Every page and docs section. Loaded the first time someone searches. */
async function loadIndex(): Promise<Entry[]> {
  const [{ guides, guidePath }, { components }, { sectionsOf }] = await Promise.all([import('../routes.js'), import('../components/meta.js'), import('../docs/index.js')]);
  const entry = (href: string, title: string, where: string, more = ''): Entry => ({ href, title, where, words: `${title} ${where} ${more}`.toLowerCase() });
  return [
    ...guides.map(({ slug, title, description }) => entry(guidePath(slug), title, 'Docs', description)),
    ...components.map(({ slug, name, summary, props }) => entry(`/components/${slug}/`, name, 'Components', `${summary} ${props.map(([prop]) => prop).join(' ')}`)),
    entry('/lab/', 'Lab', 'Page', 'tune glass playground controls'), entry('/components/', 'All components', 'Page', 'examples gallery'),
    entry('/changelog/', 'Changelog', 'Page', 'versions releases'), entry('/credits/', 'Credits', 'Page', 'photos licence license'),
    ...guides.flatMap(({ slug, title }) => sectionsOf[slug].map((section) => entry(`${guidePath(slug)}#${section.id}`, section.title, title))),
  ];
}

export function SearchButton() {
  const apple = useSyncExternalStore(() => () => {}, () => /Mac|iPhone|iPad/.test(navigator.platform), () => true);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const open = () => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    if (!index) loadIndex().then((entries) => { setIndex(entries); setFailed(false); }, () => setFailed(true));
  };
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      open();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  // Matches in the title come first; otherwise the index order puts pages above sections.
  const found = (index ?? []).filter((entry) => words.every((word) => entry.words.includes(word)))
    .sort((a, b) => Number(words.every((word) => b.title.toLowerCase().includes(word))) - Number(words.every((word) => a.title.toLowerCase().includes(word)))).slice(0, words.length ? 12 : 8);
  useEffect(() => { list.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && found.length) {
      event.preventDefault();
      setActive((active + step + found.length) % found.length);
    } else if (event.key === 'Enter' && found[active]) {
      event.preventDefault();
      list.current?.children[active]?.querySelector('a')?.click();
    }
  };
  return (
    <>
      <button type="button" className="search-open" aria-haspopup="dialog" onClick={open}><Search aria-hidden /><span>Search</span><kbd aria-hidden>{apple ? '⌘K' : 'Ctrl K'}</kbd></button>
      <dialog
        ref={dialog} className="site-search" aria-label="Search" onClose={() => { setQuery(''); setActive(0); }}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      >
        <div className="site-search-field">
          <Search aria-hidden />
          <input
            type="text" role="combobox" aria-label="Search docs and components" placeholder="Search docs and components" autoComplete="off" spellCheck={false} value={query}
            aria-expanded={found.length > 0} aria-controls={id} aria-autocomplete="list" aria-activedescendant={found[active] ? `${id}-${active}` : undefined}
            onChange={(event) => { setQuery(event.currentTarget.value); setActive(0); }} onKeyDown={onKeyDown}
          />
          <button type="button" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <ul ref={list} id={id} role="listbox" aria-label="Results">
          {found.map(({ href, title, where }, i) => (
            <li key={href} id={`${id}-${i}`} role="option" aria-selected={i === active} onPointerMove={() => setActive(i)}>
              <a href={href} tabIndex={-1} onClick={() => dialog.current?.close()}><span>{title}</span><span>{where}</span></a>
            </li>
          ))}
        </ul>
        {!found.length && <p>{failed ? 'Search could not load. Check your connection and open it again.' : index ? `Nothing matches “${query.trim()}”` : 'Loading'}</p>}
      </dialog>
    </>
  );
}

import { guidePath, guides } from '../routes.js';
import { sectionsOf } from '../docs/index.js';
import { Pager } from '../ui/Pager.js';
import { SectionNav } from '../ui/SectionNav.js';
import { SideNav } from '../ui/SideNav.js';
import { Shell } from '../ui/Shell.js';
import '../styles/docs.css';

const nav = ['Start', 'Guides', 'Reference'].map((title) => ({
  title, links: guides.filter(({ group }) => group === title).map((guide) => [guidePath(guide.slug), guide.title] as const),
}));
const indexes = new Map(guides.map(({ slug }) => [slug, sectionsOf[slug].map(({ id, title }) => [id, title] as const)]));

export default function Page({ path }: { path: string }) {
  const at = guides.findIndex(({ slug }) => guidePath(slug) === path);
  const guide = guides[at];
  if (!guide) throw new Error(`No docs page at ${path}`);
  const link = (index: number) => guides[index] && { href: guidePath(guides[index].slug), title: guides[index].title };
  return (
    <Shell page="Docs">
      <div className="wide with-nav with-index">
        <SideNav label="Docs" groups={nav} current={path} />
        <article className="docs-body">
          <header className="page-title">
            <h1>{guide.title}</h1>
            <p>{guide.description}</p>
          </header>
          {sectionsOf[guide.slug].map(({ id, title, body }) => (
            <section key={id} id={id} tabIndex={-1} className="docs-section">
              <h2>{title}</h2>
              {body}
            </section>
          ))}
          <Pager previous={link(at - 1)} next={link(at + 1)} />
        </article>
        <SectionNav label="On this page" sections={indexes.get(guide.slug)!} />
      </div>
    </Shell>
  );
}

import { useState } from 'react';
import { demos } from '../components/demos.js';
import { components } from '../components/meta.js';
import { shared, source, usage } from '../components/sources.js';
import { Code, Command } from '../ui/Code.js';
import { Pager } from '../ui/Pager.js';
import { SideNav } from '../ui/SideNav.js';
import { Shell } from '../ui/Shell.js';
import { Switch } from '../ui/Switch.js';
import { Table } from '../ui/Table.js';
import { useOrigin } from '../ui/origin.js';
import '../styles/docs.css';

const nav = [{ title: 'Components', links: components.map(({ slug, name }) => [`/components/${slug}/`, name] as const) }];
const folder = (file: string) => (shared.some((name) => name === file) ? `lib/${file}` : `components/glass/${file}`);

export default function Page({ path }: { path: string }) {
  const at = components.findIndex(({ slug }) => path === `/components/${slug}/`);
  const component = components[at];
  if (!component) throw new Error(`No component at ${path}`);
  const { slug, name, summary, files, props, keys, note } = component;
  const all = [...files, ...shared];
  const [way, setWay] = useState<'cli' | 'copy'>('cli');
  const [file, setFile] = useState(all[0]!);
  const origin = useOrigin();
  const Demo = demos[slug]!;
  const link = (index: number) => components[index] && { href: `/components/${components[index].slug}/`, title: components[index].name };
  const icons = [...files.map(source), usage(slug)].some((text) => text.includes('lucide-react'));
  const install = `npm i meltglass @meltglass/react three@0.187${icons ? ' lucide-react' : ''}`;

  return (
    <Shell page="Components">
      <div className="wide with-nav">
        <SideNav label="Components" groups={nav} current={path} />
        <article className="component">
          <header className="page-title">
            <h1>{name}</h1>
            <p>{summary}</p>
          </header>
          <Demo />
          <p className="component-note">{note}</p>

          <section aria-labelledby="install">
            <header className="component-bar">
              <h2 id="install">Add it to your project</h2>
              <Switch label="Way to install" options={[['cli', 'shadcn CLI'], ['copy', 'Copy the files']]} value={way} onChange={setWay} />
            </header>
            {way === 'cli' ? (
              <>
                <Command>{`npx shadcn@latest add ${origin}/r/${slug}.json`}</Command>
                <p>This adds the component, its styles and its packages to a project that has a <code>components.json</code>.</p>
              </>
            ) : (
              <>
                <p>Install the packages, then save each file at the path shown. The files import each other through the <code>@/</code> alias.</p>
                <Command>{install}</Command>
                <Switch label="File" options={all.map((entry) => [entry, entry] as const)} value={file} onChange={setFile} />
                <Code label={folder(file)} title>{source(file)}</Code>
              </>
            )}
          </section>

          <section aria-labelledby="use">
            <h2 id="use">Use it</h2>
            <Code label={`${name} in a page`}>{usage(slug)}</Code>
          </section>

          {props.length > 0 && (
            <section aria-labelledby="props">
              <h2 id="props">Props</h2>
              <Table label={`${name} props`} head={['Name', 'Type', 'Default', 'What it does']} rows={props.map(([prop, type, fallback, text]) => [<code>{prop}</code>, <code>{type}</code>, <code>{fallback}</code>, text])} />
            </section>
          )}

          <section aria-labelledby="keys">
            <h2 id="keys">Keyboard</h2>
            <Table label={`${name} keyboard controls`} head={['Key', 'What it does']} rows={keys} />
          </section>
          <Pager previous={link(at - 1)} next={link(at + 1)} />
        </article>
      </div>
    </Shell>
  );
}

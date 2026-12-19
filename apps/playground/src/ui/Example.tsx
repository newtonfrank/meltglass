import { useId, useState, type ComponentType } from 'react';
import { Code } from './Code.js';

export interface ExampleInfo { id: string; title: string; text: string; Demo: ComponentType; source: string }

/** An example with its source one click away. */
export function Example({ id, title, text, Demo, source, heading: Heading = 'h2' }: ExampleInfo & { heading?: 'h2' | 'h3' }) {
  const [view, setView] = useState<'preview' | 'code'>('preview');
  const name = useId();
  return (
    <section id={id} className="example">
      <header>
        <div>
          <Heading><a href={`/examples.html#${id}`}>{title}</a></Heading>
          <p>{text}</p>
        </div>
        <fieldset className="switch">
          <legend className="visually-hidden">{title} view</legend>
          {(['preview', 'code'] as const).map((value) => (
            <label key={value}>
              <input type="radio" name={name} checked={view === value} onChange={() => setView(value)} />
              <span>{value === 'preview' ? 'Preview' : 'Code'}</span>
            </label>
          ))}
        </fieldset>
      </header>
      {view === 'preview' ? <Demo /> : <div className="example-code"><Code label={`${title} source`}>{source}</Code></div>}
    </section>
  );
}

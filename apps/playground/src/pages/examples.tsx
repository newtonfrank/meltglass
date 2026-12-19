import type { ComponentType } from 'react';
import { Dock } from '../examples/Dock.js';
import dockSource from '../examples/Dock.tsx?raw';
import { Drops } from '../examples/Drops.js';
import dropsSource from '../examples/Drops.tsx?raw';
import { Loupe } from '../examples/Loupe.js';
import loupeSource from '../examples/Loupe.tsx?raw';
import { Player } from '../examples/Player.js';
import playerSource from '../examples/Player.tsx?raw';
import { Tabs } from '../examples/Tabs.js';
import tabsSource from '../examples/Tabs.tsx?raw';
import { Code } from '../ui/Code.js';
import { Shell } from '../ui/Shell.js';
import '../styles/home.css';

const examples: { id: string; title: string; text: string; Example: ComponentType; source: string }[] = [
  { id: 'dock', title: 'Dock', text: 'Icons swell as you pass and melt into their neighbours when they touch.', Example: Dock, source: dockSource },
  { id: 'drops', title: 'Merging drops', text: 'Four buttons in one group. Drag them, or focus one and use the arrow keys.', Example: Drops, source: dropsSource },
  { id: 'player', title: 'Media controls', text: 'Press play to move through the strain pattern. The thumb stretches when you jump ahead.', Example: Player, source: playerSource },
  { id: 'tabs', title: 'Tab bar', text: 'One piece of glass slides over another and reaches for the tab you point at.', Example: Tabs, source: tabsSource },
  { id: 'loupe', title: 'Live HTML lens', text: 'The text under the lens is the real page. Type in the field while the lens is over it.', Example: Loupe, source: loupeSource },
];

export default function Page() {
  return (
    <Shell page="Examples">
      <div className="page-title">
        <h1>Examples</h1>
        <p>Five small interfaces to take apart. Each one lists its full source.</p>
      </div>
      {examples.map(({ id, title, text, Example, source }) => (
        <section key={id} id={id} className="show">
          <div className="show-text"><h2>{title}</h2><p>{text}</p></div>
          <Example />
          <details><summary>Source for {title.toLowerCase()}</summary><Code label={`${title} source`}>{source}</Code></details>
        </section>
      ))}
    </Shell>
  );
}

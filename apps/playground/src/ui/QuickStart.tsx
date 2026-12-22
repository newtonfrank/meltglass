import { useState } from 'react';
import { Code } from './Code.js';
import { Switch } from './Switch.js';
import { useOrigin } from './origin.js';

const samples = {
  react: `import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';

const glass = {
  border: 0, borderRadius: 999, padding: '16px 28px',
  background: 'none', color: 'white',
};

export function Toolbar() {
  return (
    <LiquidGlassProvider
      backdrop={{ type: 'image', src: '/photo.webp' }}
      style={{
        display: 'flex', gap: 14, height: 420,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <GlassPanel as="button" group="tools" melt={40} style={glass}>
        Crop
      </GlassPanel>
      <GlassPanel as="button" group="tools" melt={40} style={glass}>
        Rotate
      </GlassPanel>
    </LiquidGlassProvider>
  );
}`,
  typescript: `import { LiquidGlassEngine } from 'meltglass';

// #stage needs a height. Its buttons need border: 0, background: none and a border-radius.
const engine = await LiquidGlassEngine.create({
  container: document.querySelector<HTMLElement>('#stage')!,
  backdrop: { type: 'image', src: '/photo.webp' },
});

for (const button of document.querySelectorAll<HTMLElement>('#stage button')) {
  engine.add(button, { group: 'tools', melt: 40 });
}

// When the page is done with it:
engine.dispose();`,
  agent: `Read {origin}/llms.txt, then use meltglass to put two glass
buttons, Crop and Rotate, over /photo.webp. They should melt
together when they are close.`,
};
const names = { react: 'React', typescript: 'TypeScript', agent: 'Coding agent' } as const;
type Way = keyof typeof names;

/** The same small toolbar in React, in plain TypeScript and as a request to a coding agent. */
export function QuickStart({ agent }: { agent?: boolean }) {
  const [way, setWay] = useState<Way>('react');
  const origin = useOrigin();
  const ways = (Object.keys(names) as Way[]).filter((name) => agent || name !== 'agent');
  return (
    <div className="quick-start">
      <Switch label="Language" options={ways.map((name) => [name, names[name]] as const)} value={way} onChange={setWay} />
      <Code label={way === 'agent' ? 'Prompt for a coding agent' : `Quick start in ${names[way]}`} plain={way === 'agent'}>{samples[way].replace('{origin}', origin)}</Code>
    </div>
  );
}

// The files people copy, exactly as this site runs them.
const raw = import.meta.glob<string>(['./glass/*', '../lib/glass.*', './usage/*'], { query: '?raw', import: 'default', eager: true });

export const source = (file: string) => {
  const text = raw[`./glass/${file}`] ?? raw[`../lib/${file}`];
  if (text === undefined) throw new Error(`No component file called ${file}`);
  return text;
};
export const usage = (slug: string) => raw[`./usage/${slug}.tsx`] ?? '';
export const shared = ['glass.ts', 'glass.css'] as const;

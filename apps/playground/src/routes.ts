import { components } from './components/meta.ts';

/** Which HTML file and script a page is built from. */
export type Kind = 'index' | 'components' | 'component' | 'docs' | 'lab' | 'changelog' | 'credits' | '404';
export interface Route { path: string; kind: Kind; title: string; description: string }

export const guides = [
  { slug: '', group: 'Start', title: 'Get started', description: 'Install meltglass, put a photo behind two buttons, and see the same thing in React and TypeScript.' },
  { slug: 'nextjs', group: 'Start', title: 'Next.js and server rendering', description: 'What the server renders, where “use client” belongs, and how to avoid an empty first paint.' },
  { slug: 'troubleshooting', group: 'Start', title: 'Troubleshooting', description: 'Why glass looks blank, square, opaque or frosted, and how to fix each one.' },
  { slug: 'backdrops', group: 'Guides', title: 'Backdrops', description: 'Photos, video, canvas, three.js scenes and live HTML: what each needs and when it redraws.' },
  { slug: 'materials', group: 'Guides', title: 'Materials', description: 'Four presets and the twelve optical properties you can change on each.' },
  { slug: 'melting', group: 'Guides', title: 'Melting and shapes', description: 'Group surfaces so they join, add a drop that follows the pointer, and register your own shapes.' },
  { slug: 'motion', group: 'Guides', title: 'Motion', description: 'Move glass with springs, in step with the engine and without re-rendering React.' },
  { slug: 'performance', group: 'Guides', title: 'Size and speed', description: 'Download sizes, measured frame rates, adaptive quality and what makes an idle page rest.' },
  { slug: 'accessibility', group: 'Guides', title: 'Accessibility', description: 'Contrast, reduced motion, reduced transparency, forced colours and keyboard use.' },
  { slug: 'browsers', group: 'Guides', title: 'Browser support', description: 'Which renderer each browser gets, and what has and has not been tested.' },
  { slug: 'react', group: 'Reference', title: 'React', description: 'LiquidGlassProvider, GlassPanel and the three hooks, with every prop and default.' },
  { slug: 'engine', group: 'Reference', title: 'Engine', description: 'LiquidGlassEngine, surface options, shapes, events, Spring and the helper functions.' },
  { slug: 'tsl', group: 'Reference', title: 'Shader nodes', description: 'The meltglass/tsl entry: custom shapes, distance fields and the glass shader itself.' },
] as const;
export type GuideSlug = (typeof guides)[number]['slug'];
export const guidePath = (slug: string) => (slug ? `/docs/${slug}/` : '/docs/');

export const routes: readonly Route[] = [
  { path: '/', kind: 'index', title: 'meltglass: liquid glass for React and TypeScript', description: 'Glass panels that bend the photo, video or page behind them and join when they touch. Drawn with WebGPU or WebGL2, with CSS where there is no GPU. MIT licensed.' },
  { path: '/components/', kind: 'components', title: 'Glass components for React', description: `${components.length} finished components in clear glass: a dock, menu, player, control centre and more. Copy the source or add them with the shadcn CLI.` },
  ...components.map(({ slug, name, summary }): Route => ({ path: `/components/${slug}/`, kind: 'component', title: `${name}, a glass component for React`, description: `${summary} Live demo, full source, props and keyboard use.` })),
  { path: '/lab/', kind: 'lab', title: 'Lab: tune the glass and copy the code', description: 'Change every optical property on your own photo or video, then copy the result as React or TypeScript.' },
  ...guides.map(({ slug, title, description }): Route => ({ path: guidePath(slug), kind: 'docs', title: slug ? `${title}, meltglass docs` : 'Get started with meltglass', description })),
  { path: '/changelog/', kind: 'changelog', title: 'Changelog', description: 'What is in each version of meltglass and @meltglass/react.' },
  { path: '/credits/', kind: 'credits', title: 'Credits', description: 'Who took the photos on this site, and the licences of everything meltglass builds on.' },
  { path: '/404', kind: '404', title: 'Page not found', description: 'There is no page at this address.' },
];

export const findRoute = (path: string) => routes.find((route) => route.path === path || route.path === `${path}/`);
/** Where the built page goes inside `dist`. */
export const outputFile = ({ path }: Route) => (path === '/404' ? '404.html' : `${path.slice(1)}index.html`);

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Everything in a page's head apart from its script. `site` is the address it will be served from, when known. */
export function headHtml({ path, kind, title, description }: Route, site = ''): string {
  const name = kind === 'index' || title.includes('meltglass') ? title : `${title} | meltglass`;
  const [t, d] = [escape(name), escape(description)];
  const facts = kind === 'index' && {
    '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: 'meltglass', description, programmingLanguage: 'TypeScript',
    codeRepository: 'https://github.com/newtonfrank/meltglass', license: 'https://opensource.org/license/mit', ...(site && { url: `${site}/` }),
  };
  return [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${t}</title>`,
    `<meta name="description" content="${d}">`,
    '<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">',
    '<meta name="theme-color" content="#0F1012" media="(prefers-color-scheme: dark)">',
    "<script>try { const t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t; } catch {}</script>",
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="meltglass">',
    `<meta property="og:image" content="${site}/og.jpg">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="The words Liquid glass that bends what’s behind it beside a glass music player and dock, over a photo of a mountain lake">',
    '<meta name="twitter:card" content="summary_large_image">',
    ...(kind === '404' ? ['<meta name="robots" content="noindex">'] : site ? [`<link rel="canonical" href="${site}${path}">`, `<meta property="og:url" content="${site}${path}">`] : []),
    ...(facts ? [`<script type="application/ld+json">${JSON.stringify(facts).replaceAll('<', '\\u003c')}</script>`] : []),
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
  ].join('\n');
}

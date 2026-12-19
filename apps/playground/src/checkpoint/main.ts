import { LiquidGlassEngine, type Backdrop, type PresetName, type SurfaceOptions, type Tier } from 'meltglass';
import { poster } from './art.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') ?? 'presets';
const tier = (params.get('tier') ?? 'auto') as Tier | 'auto';
const theme = params.get('theme') ?? 'dark';
const stage = document.querySelector<HTMLElement>('#stage')!;
stage.dataset['theme'] = theme;

const links = (id: string, key: string, current: string, options: string[]) => {
  document.querySelector(id)!.replaceChildren(...options.map((value) => {
    const link = document.createElement('a');
    const next = new URLSearchParams(params);
    next.set(key, value);
    link.href = `?${next}`;
    link.textContent = value;
    if (value === current) link.setAttribute('aria-current', 'page');
    return link;
  }));
};
links('#views', 'view', view, ['presets', 'grid', 'html']);
links('#tiers', 'tier', tier, ['auto', 'webgpu', 'webgl2', 'css']);
links('#themes', 'theme', theme, ['dark', 'light']);

const surfaces: [HTMLElement, SurfaceOptions][] = [];
function panel(html: string, box: [number, number, number, number], options: SurfaceOptions, className = 'panel') {
  const element = document.createElement('div');
  element.className = className;
  element.innerHTML = html;
  const [x, y, w, h] = box;
  Object.assign(element.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  stage.append(element);
  surfaces.push([element, options]);
  return element;
}
function draggable(element: HTMLElement) {
  element.classList.add('pill');
  let grab: { x: number; y: number } | undefined;
  element.addEventListener('pointerdown', (e) => {
    grab = { x: e.clientX - element.offsetLeft, y: e.clientY - element.offsetTop };
    element.setPointerCapture(e.pointerId);
  });
  element.addEventListener('pointermove', (e) => {
    if (!grab) return;
    element.style.left = `${e.clientX - grab.x}px`;
    element.style.top = `${e.clientY - grab.y}px`;
    window.dispatchEvent(new Event('meltglass-moved'));
  });
  element.addEventListener('pointerup', () => { grab = undefined; });
}

const W = stage.clientWidth, H = stage.clientHeight;
let backdrop: Backdrop;
let cover: HTMLElement | undefined;
let grid: typeof import('./grid.js') | undefined;

if (view === 'grid') {
  grid = await import('./grid.js');
  backdrop = grid.gridBackdrop();
  cover = document.createElement('div');
  cover.className = 'cover';
  stage.append(cover);
} else {
  if (view === 'html') {
    const root = document.createElement('article');
    root.className = 'page';
    root.innerHTML = '<h1>This page is live HTML</h1><p>Select this text, press the button, type in the field. The glass bends the real document, not a screenshot of it.</p><p><button id="press">Pressed 0 times</button> <input id="field" aria-label="Type here" placeholder="Type here"></p>';
    let presses = 0;
    root.querySelector('button')!.addEventListener('click', (e) => { (e.currentTarget as HTMLElement).textContent = `Pressed ${++presses} times`; });
    backdrop = { type: 'html', root };
  } else {
    backdrop = { type: 'image', src: poster(W, H, theme === 'dark') };
  }
  const gap = 24, w = Math.min(290, (W - gap * 5) / 4), top = view === 'html' ? H - 230 : 36;
  (['clear', 'frosted', 'prism', 'mercury'] as PresetName[]).forEach((preset, i) =>
    panel(`<b>${preset}</b>`, [gap + i * (w + gap), top, w, 180], { preset }));
  if (view === 'presets') {
    const y = 36 + 180 + 70;
    draggable(panel('<b>drag me</b>', [60, y, 190, 84], { preset: 'clear', shape: { type: 'pill' }, group: 'a', melt: 64 }));
    draggable(panel('<b>and me</b>', [262, y + 10, 150, 84], { preset: 'clear', shape: { type: 'pill' }, group: 'a', melt: 64 }));
    draggable(panel('', [430, y - 6, 110, 110], { preset: 'clear', shape: { type: 'circle' }, group: 'a', melt: 64 }));
    draggable(panel('', [640, y, 120, 120], { preset: 'mercury', shape: { type: 'circle' }, group: 'b', melt: 70 }));
    draggable(panel('', [765, y + 24, 84, 84], { preset: 'mercury', shape: { type: 'circle' }, group: 'b', melt: 70 }));
    draggable(panel('<b>prism</b>', [920, y, 240, 110], { preset: 'prism', shape: { type: 'pill' } }));
  }
}

const engine = await LiquidGlassEngine.create({ container: stage, backdrop, tier });
engine.on('error', (error) => console.error(error.message));
const stats = document.querySelector('#stats')!;
stats.textContent = engine.tier;
engine.on('stats', (s) => { stats.textContent = `${s.tier} · ${s.quality} · ${s.pixelRatio}x · ${Math.round(s.fps)} fps`; });
for (const [element, options] of surfaces) engine.add(element, options);
window.addEventListener('meltglass-moved', () => engine.invalidate());
if (grid && cover) grid.driveGrid(engine, cover);
Object.assign(window, { engine, ready: true });

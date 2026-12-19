import { LiquidGlassEngine, type EngineOptions, type SurfaceOptions } from 'meltglass';

const container = document.querySelector<HTMLElement>('#stage')!;
const glass = document.querySelector<HTMLElement>('#glass')!;

function solid(color: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const g = canvas.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, 8, 8);
  return canvas.toDataURL();
}

async function start(options: Partial<EngineOptions> = {}, surface: SurfaceOptions = {}) {
  const engine = await LiquidGlassEngine.create({ container, backdrop: { type: 'image', src: solid('#ffffff') }, ...options });
  const errors: string[] = [];
  engine.on('error', (error) => errors.push(error.message));
  engine.add(glass, surface);
  await frames(20);
  return { engine, errors };
}

const frames = (count: number) => new Promise<void>((resolve) => {
  const step = () => (count-- > 0 ? requestAnimationFrame(step) : resolve());
  step();
});

const three = () => import('three/webgpu');

const lab = { three, LiquidGlassEngine, container, glass, start, frames, solid };
declare global { interface Window { lab: typeof lab } }
window.lab = lab;

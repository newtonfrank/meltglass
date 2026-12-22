// @vitest-environment happy-dom

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LiquidGlassEngine } from '../../src';

type Entry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting'>;

class IntersectionObserverStub {
  static instances: IntersectionObserverStub[] = [];
  targets: Element[] = [];
  disconnect = vi.fn();
  constructor(private callback: (entries: Entry[]) => void) { IntersectionObserverStub.instances.push(this); }
  observe(target: Element): void { this.targets.push(target); }
  unobserve(): void {}
  emit(...visible: boolean[]): void {
    this.callback(visible.map((isIntersecting) => ({ target: this.targets[0]!, isIntersecting })));
  }
}

let frames: FrameRequestCallback[] = [];
const runFrames = () => { for (const frame of frames.splice(0)) frame(performance.now()); };

beforeEach(() => {
  frames = [];
  IntersectionObserverStub.instances = [];
  vi.stubGlobal('IntersectionObserver', IntersectionObserverStub);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

async function start() {
  const container = document.createElement('div');
  document.body.append(container);
  const engine = await LiquidGlassEngine.create({ container, tier: 'css', backdrop: { type: 'image', src: '' } });
  const observer = IntersectionObserverStub.instances.find(({ targets }) => targets[0] === container)!;
  const onFrame = vi.fn();
  engine.onFrame(onFrame);
  runFrames();
  onFrame.mockClear();
  return { engine, observer, onFrame };
}

it('keeps drawing when one callback reports the stage leaving and coming back', async () => {
  const { engine, observer, onFrame } = await start();
  // Jumping down a long page delivers both changes at once, oldest first.
  observer.emit(false, true);
  engine.invalidate();
  runFrames();
  expect(onFrame).toHaveBeenCalled();
  engine.dispose();
});

it('rests when the newest report says the stage has left', async () => {
  const { engine, observer, onFrame } = await start();
  observer.emit(true, false);
  engine.invalidate();
  runFrames();
  expect(onFrame).not.toHaveBeenCalled();
  engine.dispose();
});

// @vitest-environment happy-dom

import { expect, it, vi } from 'vitest';

it('imports the DOM entry point without browser globals during server rendering', async () => {
  try {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('document', undefined);
    vi.stubGlobal('ResizeObserver', undefined);
    vi.stubGlobal('IntersectionObserver', undefined);
    const { Scheduler, SurfaceTracker } = await import('../../src/dom');
    expect(Scheduler).toBeTypeOf('function');
    expect(SurfaceTracker).toBeTypeOf('function');
  } finally {
    vi.unstubAllGlobals();
  }
});

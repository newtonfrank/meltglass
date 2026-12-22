import { test as base, type BrowserContext } from '@playwright/test';

/**
 * Reports no wish for reduced transparency, whatever the machine is set to. Without it the engine draws plain
 * surfaces on 'auto', which is right for visitors, but would make results depend on the computer running them.
 * GitHub's macOS machines have Reduce Transparency switched on.
 */
export async function plainTransparency(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      const list = real(query);
      if (!/prefers-reduced-transparency:\s*reduce/.test(query)) return list;
      return new Proxy(list, {
        get: (target, key) => {
          if (key === 'matches') return false;
          const value = Reflect.get(target, key, target) as unknown;
          return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
        },
      });
    };
  });
}

export const test = base.extend({
  context: async ({ context }, use) => {
    await plainTransparency(context);
    await use(context);
  },
});
export { expect } from '@playwright/test';

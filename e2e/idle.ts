import { expect, type Page } from '@playwright/test';

/** Passes once the page has stopped asking for animation frames altogether. */
export async function expectAsleep(page: Page): Promise<void> {
  const count = () => page.evaluate(() => (window as unknown as { frameRequests: number }).frameRequests);
  let last = -1;
  await expect.poll(async () => {
    const now = await count();
    const asleep = now === last;
    last = now;
    return asleep;
  }, { timeout: 15_000, intervals: [400] }).toBe(true);
}
export const countFrames = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { frameRequests: number };
  w.frameRequests = 0;
  const request = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => { w.frameRequests++; return request.call(window, callback); };
});

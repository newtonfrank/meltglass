import { expect, test } from '@playwright/test';

for (const backend of ['webgpu', 'webgl2'] as const) {
  test(`shader matches the CPU reference on ${backend}`, async ({ page }) => {
    await page.goto('/parity.html');
    await page.waitForFunction(() => !!window.parity);
    const result = await page.evaluate((gl) => window.parity(gl), backend === 'webgl2');
    expect(result.backend).toBe(backend);
    for (const key of ['group', 'grid', 'bezel', 'refraction'] as const) {
      expect(result[key], `${key} error in pixels`).toBeLessThan(0.01);
    }
  });
}

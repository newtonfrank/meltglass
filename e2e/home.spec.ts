import { expect, test, type Page } from '@playwright/test';

test.use({ baseURL: 'http://localhost:5198', viewport: { width: 1280, height: 800 } });

const withoutWebGPU = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { value: undefined }));
const wall = (page: Page) => page.getByRole('group', { name: /Photo wall/ });

async function picture(page: Page): Promise<string> {
  return (await page.locator('.hero-stage').screenshot({ scale: 'css' })).toString('base64');
}
/** Waits until two captures in a row are the same, and returns the last. */
async function atRest(page: Page): Promise<string> {
  let last = '';
  await expect.poll(async () => {
    const now = await picture(page);
    const same = now === last;
    last = now;
    return same;
  }, { timeout: 15_000, intervals: [200] }).toBe(true);
  return last;
}
const gap = (page: Page) => page.evaluate(() => {
  const [main, close] = ['.hero-bar-main', '.hero-close'].map((name) => document.querySelector(name)!.getBoundingClientRect());
  return close!.left - main!.right;
});

for (const tier of ['webgpu', 'webgl2'] as const) {
  test.describe(tier, () => {
    test.beforeEach(async ({ page }) => {
      if (tier === 'webgl2') await withoutWebGPU(page);
      await page.goto('/');
      await expect(page.locator(`.hero-stage.stage-live canvas[data-meltglass=${tier}]`)).toBeVisible({ timeout: 20_000 });
    });

    test('the wall moves by drag, throw and arrow keys, then comes to rest', async ({ page }) => {
      const start = await atRest(page);
      const box = (await wall(page).boundingBox())!;
      const x = box.x + box.width / 2, y = box.y + box.height / 3;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 160, y + 60, { steps: 5 });
      await page.mouse.up();
      const thrown = await atRest(page);
      expect(thrown).not.toBe(start);
      await expect(page.getByRole('button', { name: 'Close photo' })).toBeHidden();
      await wall(page).focus();
      await page.keyboard.press('ArrowRight');
      expect(await atRest(page)).not.toBe(thrown);
    });

    test('a photo opens, the toolbar splits, and closing joins it again', async ({ page }) => {
      await atRest(page);
      expect(await gap(page)).toBeLessThan(0);
      await wall(page).focus();
      await page.keyboard.press('Enter');
      const close = page.getByRole('button', { name: 'Close photo' });
      await expect(close).toBeFocused();
      await expect.poll(() => gap(page)).toBeGreaterThan(12);
      await expect(page.locator('.hero-stage [role=status]')).toContainText('photo by');
      await page.keyboard.press('Escape');
      await expect.poll(() => gap(page)).toBeLessThan(0);
      await expect(wall(page)).toBeFocused();
      await expect(close).toBeHidden();
    });
  });
}

test('labels on the glass stay readable wherever the wall goes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.hero-stage.stage-live canvas')).toBeVisible({ timeout: 20_000 });
  await page.addStyleTag({ content: '.hero-tools span, .hero-tools svg { color: transparent !important; }' });
  const low: string[] = [];
  for (const material of ['Clear', 'Frosted', 'Prism', 'Mercury']) {
    await page.getByRole('radio', { name: material }).check();
    await wall(page).focus();
    for (let step = 0; step < 8; step++) {
      await page.keyboard.press(step % 2 ? 'ArrowRight' : 'ArrowDown');
      await atRest(page);
      const shot = await page.locator('.segments').screenshot({ scale: 'css' });
      const contrast = await page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height), context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        // The middle band is where the letters are.
        const { data: pixels } = context.getImageData(14, 14, image.width - 28, image.height - 28);
        const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
        const luminance: number[] = [];
        for (let i = 0; i < pixels.length; i += 4) luminance.push(0.2126 * linear(pixels[i]!) + 0.7152 * linear(pixels[i + 1]!) + 0.0722 * linear(pixels[i + 2]!));
        luminance.sort((a, b) => a - b);
        const ink = 0.2126 * linear(0x16) + 0.7152 * linear(0x18) + 0.0722 * linear(0x1b);
        return (luminance[Math.floor(luminance.length * 0.01)]! + 0.05) / (ink + 0.05);
      }, shot.toString('base64'));
      if (contrast < 4.5) low.push(`${material}, stop ${step}: ${contrast.toFixed(2)}`);
    }
  }
  expect(low).toEqual([]);
});

test('without a GPU the wall is plain HTML that still drags and opens, and three is never fetched', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => { if (request.resourceType() === 'script') scripts.push(request.url()); });
  await withoutWebGPU(page);
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/');
  await expect(page.getByText('Drawn with CSS')).toBeVisible();
  const first = page.locator('.wall-plain img').first();
  await expect(first).toBeVisible();
  const start = await atRest(page);
  await wall(page).focus();
  await page.keyboard.press('ArrowDown');
  expect(await atRest(page)).not.toBe(start);
  await page.keyboard.press('Enter');
  await expect(page.locator('.wall-open')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.wall-open')).toHaveCount(0);
  expect(scripts.filter((url) => /three|\/stage-|photo-scene/.test(url))).toEqual([]);
});

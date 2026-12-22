import type { Page } from '@playwright/test';
import { expect, plainTransparency, test } from './test.js';
import { lowContrast } from './contrast.js';

test.use({ baseURL: 'http://localhost:5198', viewport: { width: 1280, height: 800 } });

const withoutWebGPU = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { value: undefined }));
const wall = (page: Page) => page.getByRole('group', { name: /Photo wall/ });

async function picture(page: Page): Promise<string> {
  return (await page.locator('.wall-stage').screenshot({ scale: 'css' })).toString('base64');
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
  const [main, close] = ['.wall-bar-main', '.wall-close'].map((name) => document.querySelector(name)!.getBoundingClientRect());
  return close!.left - main!.right;
});

const headline = (page: Page) => page.getByRole('heading', { level: 1 });
const ending = (page: Page) => page.locator('.opening-ending');
const endsWith = (page: Page, words: string) => expect(page.getByRole('heading', { level: 1, name: `Liquid glass that bends ${words}`, exact: true })).toBeVisible();
const letters = async (page: Page) => (await headline(page).screenshot({ scale: 'css' })).toString('base64');
/** Leaves out the glass, whose glint stays turned towards the last place the cursor was. */
const plainLetters = async (page: Page) => (await page.locator('.opening-lead').screenshot({ scale: 'css' })).toString('base64');
const lakeAt = (page: Page) => page.locator('.opening-art img').first().evaluate((node) => getComputedStyle(node).translate);
const opened = async (page: Page) => {
  await page.goto('/');
  await expect(headline(page)).toHaveAttribute('data-drawn', '', { timeout: 20_000 });
};
/** Waits for the words and the drop to finish their first run. */
const playedOnce = async (page: Page) => {
  await expect(ending(page).locator('.ending-in')).toHaveText('colour', { timeout: 15_000 });
  await expect(ending(page).locator('.ending-in')).toHaveText('what’s behind it', { timeout: 15_000 });
};

for (const width of [1280, 390]) {
  test(`the headline shows every ending once at ${width} px, then rests as it began`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 844 });
    // With reduced motion nothing crosses the words, which gives the picture to compare with.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await opened(page);
    await page.waitForLoadState('networkidle');
    const plain = await letters(page);
    await page.emulateMedia({ reducedMotion: null });
    await opened(page);
    await playedOnce(page);
    await endsWith(page, 'what’s behind it');
    await expect.poll(() => letters(page), { timeout: 15_000, intervals: [300] }).toBe(plain);
  });
}

test('the cursor bends the headline and the grid, and the photos drift with it', async ({ page }) => {
  test.setTimeout(60_000);
  await opened(page);
  await playedOnce(page);
  let before = '';
  await expect.poll(async () => { const now = await plainLetters(page), same = now === before; before = now; return same; }, { timeout: 15_000, intervals: [200] }).toBe(true);
  const resting = await lakeAt(page);
  const { x, y, width, height } = (await page.locator('.opening-lead').boundingBox())!;
  await page.mouse.move(x + width * 0.3, y + height * 0.3, { steps: 4 });
  await expect.poll(() => plainLetters(page)).not.toBe(before);
  await expect.poll(() => lakeAt(page)).not.toBe(resting);
  await page.mouse.move(2, 2);
  await expect.poll(() => plainLetters(page), { timeout: 15_000 }).toBe(before);
});

test('hover, keys and a tap each change the end of the headline, and the glass fits the words', async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await opened(page);
  const wide = (await ending(page).boundingBox())!.width;
  await ending(page).hover();
  await endsWith(page, 'light');
  await expect.poll(async () => (await ending(page).boundingBox())!.width).toBeLessThan(wide * 0.6);
  await ending(page).press('Enter');
  await endsWith(page, 'straight lines');

  const phone = await browser.newContext({ baseURL: 'http://localhost:5198', viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await plainTransparency(phone);
  const small = await phone.newPage();
  await opened(small);
  // One tap is one step, even though it also counts as a pointer arriving.
  await ending(small).tap();
  await endsWith(small, 'light');
  await phone.close();
});

for (const { width, scheme } of [{ width: 1280, scheme: 'light' }, { width: 390, scheme: 'light' }, { width: 320, scheme: 'dark' }] as const) {
  test(`every ending is readable on its glass at ${width} px, ${scheme}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
    await opened(page);
    await page.waitForLoadState('networkidle');
    const low: string[] = [];
    for (const words of ['what’s behind it', 'light', 'straight lines', 'colour']) {
      await endsWith(page, words);
      low.push(...await lowContrast(page, '.opening-ending', `${width} ${words}`));
      await ending(page).press('Enter');
    }
    expect(low).toEqual([]);
  });
}

test('without a GPU the headline still has its picture, and its words still change', async ({ page }) => {
  await withoutWebGPU(page);
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/');
  await endsWith(page, 'what’s behind it');
  await expect(ending(page).locator('img')).toBeVisible();
  await ending(page).press('Enter');
  await endsWith(page, 'light');
  await expect(headline(page)).not.toHaveAttribute('data-drawn');
});

test('reduced motion keeps the opening still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await opened(page);
  await page.waitForLoadState('networkidle');
  const before = await letters(page), resting = await lakeAt(page);
  await page.mouse.move(400, 250, { steps: 4 });
  await page.evaluate(() => new Promise((done) => { let n = 30; const step = () => (n-- ? requestAnimationFrame(step) : done(null)); step(); }));
  expect(await letters(page)).toBe(before);
  expect(await lakeAt(page)).toBe(resting);
});

test('the picture behind the components can be swapped, and moving water stops when it is put away', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.hero');
  await hero.scrollIntoViewIfNeeded();
  await expect(page.locator('.hero.stage-live canvas')).toBeVisible({ timeout: 20_000 });
  const shot = async () => (await hero.screenshot({ scale: 'css' })).toString('base64');
  await hero.getByRole('radio', { name: 'Waterfall' }).check();
  const clip = hero.locator('video');
  await expect.poll(() => clip.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
  const first = await shot();
  await expect.poll(shot).not.toBe(first);
  await hero.getByRole('radio', { name: 'Facade' }).check();
  await expect.poll(() => clip.evaluate((node: HTMLVideoElement) => node.paused)).toBe(true);
  let last = '';
  await expect.poll(async () => { const now = await shot(), same = now === last; last = now; return same; }, { timeout: 15_000, intervals: [200] }).toBe(true);
});

for (const tier of ['webgpu', 'webgl2'] as const) {
  test.describe(tier, () => {
    test.beforeEach(async ({ page }) => {
      if (tier === 'webgl2') await withoutWebGPU(page);
      await page.goto('/');
      await page.locator('.wall-stage').scrollIntoViewIfNeeded();
      await expect(page.locator(`.wall-stage.stage-live canvas[data-meltglass=${tier}]`)).toBeVisible({ timeout: 20_000 });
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
      await expect(page.locator('.wall-stage [role=status]')).toContainText('photo by');
      await page.keyboard.press('Escape');
      await expect.poll(() => gap(page)).toBeLessThan(0);
      await expect(wall(page)).toBeFocused();
      await expect(close).toBeHidden();
    });

    test('a photo opened again straight away keeps its full size', async ({ page }) => {
      await atRest(page);
      await wall(page).focus();
      await page.keyboard.press('Enter');
      // A small picture stretched over the stage has far less detail, which makes a much smaller file.
      await page.waitForLoadState('networkidle');
      const sharp = (await atRest(page)).length;
      await page.keyboard.press('Escape');
      await page.keyboard.press('Enter');
      // The full-size picture used to be dropped 900 ms after closing, even when it was open again.
      await page.waitForTimeout(1200);
      expect((await atRest(page)).length / sharp).toBeGreaterThan(0.97);
    });
  });
}

test('labels on the glass stay readable wherever the wall goes', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.wall-stage').scrollIntoViewIfNeeded();
  await expect(page.locator('.wall-stage.stage-live canvas')).toBeVisible({ timeout: 20_000 });
  const low: string[] = [];
  for (const material of ['Clear', 'Frosted', 'Prism', 'Mercury']) {
    await page.getByRole('radio', { name: material }).check();
    await wall(page).focus();
    for (let step = 0; step < 8; step++) {
      await page.keyboard.press(step % 2 ? 'ArrowRight' : 'ArrowDown');
      await atRest(page);
      low.push(...await lowContrast(page, '.wall-tools', `${material}, stop ${step}`));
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
  await page.locator('.wall-stage').scrollIntoViewIfNeeded();
  await expect(page.getByText('Drawn with CSS')).toBeVisible();
  await expect(headline(page)).not.toHaveAttribute('data-drawn');
  const first = page.locator('.wall-plain img').first();
  await expect(first).toBeVisible();
  // Stopping between two pixels makes screenshots shimmer here, so this follows the wall's own position.
  const stopped = async () => {
    let last = NaN;
    await expect.poll(async () => {
      const now = await page.locator('.wall-plain > div').evaluate((node) => Number((node as HTMLElement).style.getPropertyValue('--y'))), same = now === last;
      last = now;
      return same;
    }, { intervals: [200] }).toBe(true);
    return last;
  };
  const start = await stopped();
  await wall(page).focus();
  await page.keyboard.press('ArrowDown');
  expect(Math.abs(await stopped() - start)).toBeGreaterThan(0.1);
  await page.keyboard.press('Enter');
  await expect(page.locator('.wall-open')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.wall-open')).toHaveCount(0);
  expect(scripts.filter((url) => /three|\/stage-|photo-scene/.test(url))).toEqual([]);
});

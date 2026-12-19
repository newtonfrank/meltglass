import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { countFrames, expectAsleep } from './idle.js';

test.use({ baseURL: 'http://localhost:5198', viewport: { width: 1280, height: 800 } });

const PAGES = ['/', '/examples.html', '/lab.html', '/docs.html'];

/** Opens an example and waits until its stage is drawing on the GPU. */
async function example(page: Page, id: string): Promise<Locator> {
  await page.goto(`/examples.html#${id}`);
  const section = page.locator(`#${id}`);
  await section.locator('.stage').scrollIntoViewIfNeeded();
  await expect(section.locator('.stage-live canvas').first()).toBeVisible({ timeout: 20_000 });
  return section;
}
const box = async (target: Locator) => {
  const found = await target.boundingBox();
  if (!found) throw new Error('not visible');
  return { ...found, cx: found.x + found.width / 2, cy: found.y + found.height / 2 };
};

for (const path of PAGES) {
  test(`${path} loads without errors, fits its width and passes axe`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) problems.push(message.text()); });
    await page.goto(path);
    if (path !== '/docs.html') await expect(page.locator('.stage-live canvas').first()).toBeVisible({ timeout: 20_000 });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
    for (const width of [1280, 768, 360]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px wide`).toBeLessThanOrEqual(0);
    }
    expect(problems).toEqual([]);
  });
}

for (const path of PAGES) {
  test(`${path} goes to sleep when nobody touches it`, async ({ page }) => {
    await countFrames(page);
    await page.goto(path);
    if (path !== '/docs.html') await expect(page.locator('.stage-live canvas').first()).toBeVisible({ timeout: 20_000 });
    await expectAsleep(page);
  });
}

test('pages have their text before any script runs', async ({ request }) => {
  for (const [path, text] of [['/', 'Glass that melts together'], ['/examples.html', 'Merging drops'], ['/lab.html', 'Index of refraction'], ['/docs.html', 'Quick start']] as const) {
    expect(await (await request.get(path)).text()).toContain(text);
  }
});

test('hero tiles move by drag and by arrow keys, then come to rest', async ({ page }) => {
  await page.goto('/');
  const grid = page.getByRole('group', { name: /Glass tiles/ });
  await expect(page.locator('h1[data-painted]')).toBeVisible({ timeout: 20_000 });
  const stage = page.locator('.hero-stage');
  const atRest = async () => {
    let last = '';
    await expect.poll(async () => {
      const now = (await stage.screenshot({ scale: 'css' })).toString('base64');
      const same = now === last;
      last = now;
      return same;
    }, { timeout: 15_000, intervals: [250] }).toBe(true);
    return last;
  };
  const start = await atRest();
  const { cx, cy } = await box(grid);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 90, cy - 40, { steps: 6 });
  await page.mouse.up();
  await page.mouse.move(2, 2);
  const dragged = await atRest();
  expect(dragged).not.toBe(start);
  await grid.focus();
  await page.keyboard.press('ArrowRight');
  expect(await atRest()).not.toBe(dragged);
});

test('dock icons swell under the pointer and shrink back', async ({ page }) => {
  const dock = await example(page, 'dock');
  const music = dock.getByRole('button', { name: 'Music' });
  const rest = (await box(music)).width;
  await music.hover();
  await expect.poll(async () => (await box(music)).width).toBeGreaterThan(rest * 1.4);
  await page.mouse.move(2, 2);
  await expect.poll(async () => (await box(music)).width).toBeLessThan(rest * 1.02);
});

test('drops follow a drag and the arrow keys, and stay inside the stage', async ({ page }) => {
  const drops = await example(page, 'drops');
  const small = drops.getByRole('button', { name: /Small drop/ });
  const from = await box(small);
  await page.mouse.move(from.cx, from.cy);
  await page.mouse.down();
  await page.mouse.move(from.cx - 120, from.cy - 60, { steps: 5 });
  await expect.poll(async () => Math.round((await box(small)).cx - from.cx)).toBe(-120);
  await page.mouse.move(-400, from.cy, { steps: 4 });
  await page.mouse.up();
  const stage = await box(drops.locator('.stage'));
  await expect.poll(async () => Math.abs((await box(small)).x - stage.x)).toBeLessThan(1);
  await small.press('ArrowRight');
  await expect.poll(async () => Math.round((await box(small)).x - stage.x)).toBe(28);
});

test('player plays, pauses and seeks from the keyboard', async ({ page }) => {
  const player = await example(page, 'player');
  const position = player.getByRole('slider', { name: 'Position' });
  await player.getByRole('button', { name: 'Play' }).click();
  await expect.poll(async () => Number(await position.inputValue()), { timeout: 8000 }).toBeGreaterThan(12);
  await player.getByRole('button', { name: 'Pause' }).click();
  const thumb = player.locator('.thumb');
  const before = (await box(thumb)).cx;
  await position.press('End');
  await expect.poll(async () => (await box(thumb)).cx - before).toBeGreaterThan(300);
});

test('tab highlight previews on hover and lands on the chosen tab', async ({ page }) => {
  const tabs = await example(page, 'tabs');
  const highlight = tabs.locator('.glider');
  const offset = async (name: string) => Math.abs((await box(highlight)).cx - (await box(tabs.getByRole('button', { name }))).cx);
  await expect.poll(() => offset('Furnace')).toBeLessThan(2);
  await tabs.getByRole('button', { name: 'Kiln' }).hover();
  await expect.poll(() => offset('Kiln')).toBeLessThan(2);
  await page.mouse.move(2, 2);
  await expect.poll(() => offset('Furnace')).toBeLessThan(2);
  await tabs.getByRole('button', { name: 'Cold shop' }).click();
  await page.mouse.move(2, 2);
  await expect(tabs.getByRole('button', { name: 'Cold shop' })).toHaveAttribute('aria-current', 'page');
  await tabs.getByRole('button', { name: 'Cold shop' }).blur();
  await expect.poll(() => offset('Cold shop')).toBeLessThan(2);
});

test('the lens follows the pointer and the HTML beneath it still works', async ({ page }) => {
  const loupe = await example(page, 'loupe');
  const button = loupe.getByRole('button', { name: /Pressed/ });
  const target = await box(button);
  await page.mouse.move(target.cx, target.cy);
  await expect.poll(async () => Math.abs((await box(loupe.locator('.lens'))).cx - target.cx)).toBeLessThan(2);
  await button.click();
  await expect(button).toHaveText('Pressed 1 time');
  await loupe.getByRole('textbox').fill('Ada');
  await expect(loupe.getByRole('textbox')).toHaveValue('Ada');
});

test('the lab turns controls into matching code', async ({ page }) => {
  await page.goto('/lab.html');
  await page.getByRole('radio', { name: 'Prism' }).check();
  await page.getByLabel('Index of refraction').fill('2.1');
  const code = page.getByLabel('Generated code');
  await expect(code).toContainText('preset="prism"');
  await expect(code).toContainText('ior: 2.1');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(code).not.toContainText('ior');
});

test('reduced motion keeps controls usable without swelling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dock = await example(page, 'dock');
  const music = dock.getByRole('button', { name: 'Music' });
  const rest = (await box(music)).width;
  await music.hover();
  await page.evaluate(() => new Promise((done) => { let n = 20; const step = () => (n-- ? requestAnimationFrame(step) : done(null)); step(); }));
  expect((await box(music)).width).toBeCloseTo(rest, 0);
});

test('without a GPU the pages keep working and never download three', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'gpu', { value: undefined });
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  const scripts: string[] = [];
  page.on('request', (request) => { if (request.url().endsWith('.js')) scripts.push(request.url()); });
  await page.goto('/');
  await expect(page.locator('.tier')).toHaveText(/CSS version/);
  await expect(page.locator('h1')).toHaveCSS('color', 'rgb(23, 18, 59)');
  await page.goto('/examples.html#tabs');
  await page.locator('#tabs').getByRole('button', { name: 'Kiln' }).click();
  await expect(page.locator('#tabs').getByRole('button', { name: 'Kiln' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((url) => /three|\/stage-|\/stress-/.test(url))).toEqual([]);
});

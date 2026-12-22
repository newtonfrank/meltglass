import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test.js';
import { lowContrast } from './contrast.js';
import { components } from '../apps/playground/src/components/meta.ts';
import { routes } from '../apps/playground/src/routes.ts';
import { countFrames, expectAsleep } from './idle.js';

test.use({ baseURL: 'http://localhost:5198', viewport: { width: 1280, height: 800 } });

const PAGES = routes.filter(({ kind }) => kind !== '404');
const hasStage = (kind: string) => ['index', 'component', 'lab'].includes(kind);

/** Opens a component's page and waits until its stage is drawing on the GPU. */
async function example(page: Page, slug: string): Promise<Locator> {
  await page.goto(`/components/${slug}/`);
  const stage = page.locator('.component > .stage');
  await expect(stage.and(page.locator('.stage-live')).locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  return stage;
}
const box = async (target: Locator) => {
  const found = await target.boundingBox();
  if (!found) throw new Error('not visible');
  return { ...found, cx: found.x + found.width / 2, cy: found.y + found.height / 2 };
};

for (const { path, kind } of PAGES) {
  test(`${path} loads without errors, fits its width and passes axe`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) problems.push(message.text()); });
    await page.goto(path);
    if (hasStage(kind)) await expect(page.locator('.stage-live canvas').first()).toBeVisible({ timeout: 20_000 });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
    for (const width of [1280, 768, 360]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px wide`).toBeLessThanOrEqual(0);
    }
    expect(problems).toEqual([]);
  });
}

for (const { path, kind } of PAGES) {
  test(`${path} goes to sleep when nobody touches it`, async ({ page }) => {
    await countFrames(page);
    await page.goto(path);
    if (hasStage(kind)) await expect(page.locator('.stage-live canvas').first()).toBeVisible({ timeout: 20_000 });
    await expectAsleep(page);
  });
}

test('every page is complete before any script runs, with its own title and description', async ({ request }) => {
  const titles = new Set<string>();
  for (const { path, description } of PAGES) {
    const html = await (await request.get(path)).text();
    titles.add(/<title>(.*?)<\/title>/.exec(html)![1]!);
    expect(html, path).toContain(`<meta name="description" content="${description.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}">`);
    expect(html.match(/<h1/g), path).toHaveLength(1);
    expect(html, path).not.toMatch(/<!--(head|app)-->/);
  }
  expect(titles.size).toBe(PAGES.length);
});

test('every link on the site leads somewhere', async ({ page }) => {
  test.setTimeout(90_000);
  const ids = new Map<string, Set<string>>(), wanted = new Set<string>();
  for (const { path } of PAGES) {
    const found = await page.request.get(path).then((response) => response.text());
    ids.set(path, new Set([...found.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]!)));
    for (const [, href] of found.matchAll(/<a [^>]*href="(\/[^"]*|#[^"]*)"/g)) wanted.add(new URL(href!, `http://localhost:5198${path}`).href);
  }
  const broken: string[] = [];
  for (const href of wanted) {
    const { pathname, hash } = new URL(href);
    const known = ids.get(pathname);
    if (known ? hash && !known.has(hash.slice(1)) : !(await page.request.get(pathname)).ok() || !pathname.includes('.')) broken.push(href);
  }
  expect(broken).toEqual([]);
});

test('the registry holds every file a component needs', async ({ request }) => {
  for (const { slug } of components) {
    const item = await (await request.get(`/r/${slug}.json`)).json() as { dependencies: string[]; files: { target: string; content: string }[] };
    const targets = item.files.map(({ target }) => target);
    for (const { target, content } of item.files) {
      for (const [, name] of content.matchAll(/(?:from|import) '([^']+)'/g)) {
        if (name!.startsWith('@/')) expect(targets.some((file) => file.startsWith(`${name!.slice(2)}.`)), `${target}: ${name}`).toBe(true);
        else if (name!.startsWith('./')) expect(targets.some((file) => file.startsWith(`${target.slice(0, target.lastIndexOf('/'))}/${name!.slice(2)}`)), `${target}: ${name}`).toBe(true);
        else if (name !== 'react') expect(item.dependencies.map((entry) => entry.replace(/(?<=.)@[\d.]+$/, '')), `${target}: ${name}`).toContain(name);
      }
    }
  }
});

test('search opens from the keyboard and goes to what was found', async ({ page }) => {
  await page.goto('/changelog/');
  const field = page.getByRole('combobox', { name: 'Search docs and components' });
  // The shortcut works once the page has hydrated, which can be just after it loads.
  await expect(async () => {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(field).toBeFocused({ timeout: 500 });
  }).toPass();
  await field.fill('zzzz');
  await expect(page.getByText('Nothing matches “zzzz”')).toBeVisible();
  await field.fill('strict mode');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/docs\/nextjs\/#strict-mode$/);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('a component page switches between ways to install and between files', async ({ page }) => {
  await page.goto('/components/menu/');
  await expect(page.getByText('npx shadcn@latest add http://localhost:5198/r/menu.json')).toBeVisible();
  await page.getByRole('radio', { name: 'Copy the files' }).check();
  await expect(page.getByRole('region', { name: 'components/glass/menu.tsx' })).toContainText('export function GlassMenu');
  await page.getByRole('radio', { name: 'glass.ts' }).check();
  await expect(page.getByRole('region', { name: 'lib/glass.ts' })).toContainText('useReducedMotion');
});

test('dock icons swell under the pointer and shrink back', async ({ page }) => {
  const dock = await example(page, 'dock');
  const camera = dock.getByRole('button', { name: 'Camera' });
  const rest = (await box(camera)).width;
  await camera.hover();
  await expect.poll(async () => (await box(camera)).width).toBeGreaterThan(rest * 1.4);
  await page.mouse.move(2, 2);
  await expect.poll(async () => (await box(camera)).width).toBeLessThan(rest * 1.02);
});

test('a swollen dock still fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const dock = await example(page, 'dock');
  const camera = dock.getByRole('button', { name: 'Camera' }), rest = (await box(camera)).width;
  await camera.hover();
  await expect.poll(async () => (await box(camera)).width).toBeGreaterThan(rest * 1.1);
  const stage = await box(dock), first = await box(dock.getByRole('button', { name: 'Library' })), last = await box(dock.locator('.glass-dock button').last());
  expect(first.x).toBeGreaterThanOrEqual(stage.x);
  expect(last.x + last.width).toBeLessThanOrEqual(stage.x + stage.width);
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
  const stage = await box(drops);
  await expect.poll(async () => Math.abs((await box(small)).x - stage.x)).toBeLessThan(1);
  await small.press('ArrowRight');
  await expect.poll(async () => Math.round((await box(small)).x - stage.x)).toBe(28);
});

test('the control centre switches tiles and changes the photo', async ({ page }) => {
  const centre = await example(page, 'control-centre');
  const wifi = centre.getByRole('button', { name: /Wi-Fi/ });
  await expect(wifi).toHaveText('Wi-FiHome');
  await wifi.click();
  await expect(wifi).toHaveAttribute('aria-pressed', 'false');
  await expect(wifi).toHaveText('Wi-FiOff');
  const corner = async () => (await page.screenshot({ scale: 'css', clip: { ...(await box(centre)), width: 80, height: 80 } })).toString('base64');
  const before = await corner();
  await centre.getByRole('slider', { name: 'Brightness' }).press('Home');
  await expect.poll(corner).not.toBe(before);
});

test('search results follow the typing and can be chosen by keyboard', async ({ page }) => {
  const search = await example(page, 'search');
  const field = search.getByRole('combobox', { name: 'Find a photo' });
  await field.fill('leaf');
  await expect(search.getByRole('option').first()).toBeVisible();
  const name = await search.getByRole('option').first().locator('span').first().textContent();
  await field.press('Enter');
  await expect(field).toHaveValue(name!);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
});

test('the speed dial opens its actions and closes on Escape', async ({ page }) => {
  const dial = await example(page, 'speed-dial');
  const trigger = dial.getByRole('button', { name: 'Add', exact: true });
  await trigger.click();
  const note = dial.getByRole('button', { name: 'Note' });
  await expect.poll(async () => (await box(trigger)).y - (await box(note)).y).toBeGreaterThan(40);
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await note.click();
  await expect(dial.getByRole('status')).toHaveText('Note added');
});

test('player plays, pauses, seeks and changes track from its queue', async ({ page }) => {
  const player = await example(page, 'player');
  const position = player.getByRole('slider', { name: 'Position' });
  const start = Number(await position.inputValue());
  await player.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => Number(await position.inputValue()), { timeout: 8000 }).toBeGreaterThan(start);
  await player.getByRole('button', { name: 'Pause' }).click();
  await position.fill('111');
  await expect(position).toHaveAttribute('style', /--fill: ?50%/);
  const queue = player.getByRole('button', { name: 'Queue' });
  const apart = async () => { const card = await box(player.locator('.player-card')); return (await box(player.locator('.player-queue'))).x - card.x - card.width; };
  expect(await apart()).toBeLessThan(0);
  await queue.click();
  await expect.poll(apart).toBeGreaterThan(5);
  const title = player.locator('.player-now strong'), first = await title.textContent();
  await player.getByRole('list', { name: 'Queue' }).getByRole('button').nth(1).click();
  await expect(title).not.toHaveText(first!);
  await queue.click();
  await expect(player.locator('.player-queue')).toHaveAttribute('inert', '');
});

test('tab highlight previews on hover and lands on the chosen tab', async ({ page }) => {
  const tabs = await example(page, 'tab-bar');
  const highlight = tabs.locator('.tabs-glider');
  const offset = async (name: string) => Math.abs((await box(highlight)).cx - (await box(tabs.getByRole('button', { name }))).cx);
  await expect.poll(() => offset('Library')).toBeLessThan(2);
  await tabs.getByRole('button', { name: 'Places' }).hover();
  await expect.poll(() => offset('Places')).toBeLessThan(2);
  await page.mouse.move(2, 2);
  await expect.poll(() => offset('Library')).toBeLessThan(2);
  await tabs.getByRole('button', { name: 'Shared' }).click();
  await page.mouse.move(2, 2);
  await expect(tabs.getByRole('button', { name: 'Shared' })).toHaveAttribute('aria-current', 'page');
  await tabs.getByRole('button', { name: 'Shared' }).blur();
  await expect.poll(() => offset('Shared')).toBeLessThan(2);
});

test('sliders and the switch work by keyboard and their thumbs follow', async ({ page }) => {
  const controls = await example(page, 'controls');
  const zoom = controls.getByRole('slider', { name: 'Zoom' }), thumb = controls.locator('.knob').nth(1);
  const start = (await box(thumb)).cx;
  await zoom.press('End');
  await expect.poll(async () => (await box(thumb)).cx - start).toBeGreaterThan(150);
  await expect(controls.locator('.knob-track').nth(1)).toHaveAttribute('style', /--fill: ?100%/);
  const pan = controls.getByRole('switch', { name: 'Slow pan' });
  await pan.press('Space');
  await expect(pan).toBeChecked();
});

test('notifications spread, dismiss one by one and come back', async ({ page }) => {
  const notes = await example(page, 'notifications');
  await notes.getByRole('button', { name: 'Show all 3' }).click();
  await expect(notes.getByRole('button', { name: /^Dismiss/ })).toHaveCount(3);
  for (let left = 3; left > 0; left--) {
    await notes.getByRole('button', { name: /^Dismiss/ }).first().press('Enter');
    await expect(notes.locator('.notice')).toHaveCount(left - 1);
  }
  await notes.getByRole('button', { name: /Bring them back/ }).click();
  await expect(notes.locator('.notice')).toHaveCount(3);
});

test('menu opens, moves and closes from the keyboard', async ({ page }) => {
  const menu = await example(page, 'menu');
  const trigger = menu.getByRole('button', { name: 'Adjust photo' });
  await trigger.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Zoom in' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: 'Reset' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Zoom in' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('video plays under the glass, seeks, and lets the page sleep once paused', async ({ page }) => {
  await countFrames(page);
  const video = await example(page, 'video-controls');
  const picture = async () => (await video.screenshot({ scale: 'css' })).toString('base64');
  const still = await picture();
  await video.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(video.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect.poll(async () => Number(await video.getByRole('slider', { name: 'Position' }).inputValue())).toBeGreaterThan(0.5);
  await video.getByRole('button', { name: 'Pause' }).click();
  await expectAsleep(page);
  const paused = await picture();
  expect(paused).not.toBe(still);
  await video.getByRole('slider', { name: 'Position' }).fill('7');
  await expect.poll(picture).not.toBe(paused);
  await expectAsleep(page);
});

test('text on glass meets WCAG AA contrast', async ({ page }) => {
  test.setTimeout(180_000);
  const low: string[] = [];
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.locator('.hero').scrollIntoViewIfNeeded();
    await expect(page.locator('.hero.stage-live canvas')).toBeVisible({ timeout: 20_000 });
    // With reduced motion the waterfall is a still picture, so every capture measures the same thing.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const scene of ['Lake', 'Waterfall', 'Facade']) {
      await page.getByRole('radio', { name: scene }).check();
      await page.waitForLoadState('networkidle');
      low.push(...await lowContrast(page, '.hero', `home, ${scene} ${width}`));
    }
    await page.emulateMedia({ reducedMotion: null });
    await page.locator('.start-stage').scrollIntoViewIfNeeded();
    await expect(page.locator('.start-stage.stage-live canvas')).toBeVisible({ timeout: 20_000 });
    low.push(...await lowContrast(page, '.start-stage', `quick start ${width}`));
    for (const { slug } of components) {
      const stage = await example(page, slug);
      if (slug === 'player') await stage.getByRole('button', { name: 'Queue' }).click();
      if (slug === 'notifications') await stage.getByRole('button', { name: 'Show all 3' }).click();
      if (slug === 'menu') await stage.getByRole('button', { name: 'Adjust photo' }).click();
      if (slug === 'speed-dial') await stage.getByRole('button', { name: 'Add', exact: true }).click();
      if (slug === 'search') await stage.getByRole('combobox').fill('a');
      low.push(...await lowContrast(page, '.component > .stage', `${slug} ${width}`));
      // Each track brings its own photo.
      if (slug === 'player') for (const track of [1, 2, 3]) {
        await stage.locator('.player-queue button').nth(track).click();
        low.push(...await lowContrast(page, '.component > .stage', `${slug} track ${track + 1} ${width}`));
      }
    }
  }
  expect(low).toEqual([]);
});

test('the docs index marks the section being read', async ({ page }) => {
  await page.goto('/docs/materials/');
  const index = page.getByRole('navigation', { name: 'On this page' });
  await index.getByRole('link', { name: 'What each property does' }).click();
  await expect(index.locator('[aria-current]')).toHaveText('What each property does');
  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, -20_000);
  await expect(index.locator('[aria-current]')).toHaveText('Start from a preset');
});

test('on a phone the docs pages are one tap away', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/docs/motion/');
  await page.locator('.side-menu summary').click();
  await page.locator('.side-menu').getByRole('link', { name: 'Accessibility' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accessibility');
});

test('the lens follows the pointer and the HTML beneath it still works', async ({ page }) => {
  const loupe = await example(page, 'lens');
  const button = loupe.getByRole('button', { name: /Pressed/ });
  const target = await box(button);
  await page.mouse.move(target.cx, target.cy);
  await expect.poll(async () => Math.abs((await box(loupe.locator('.glass-lens'))).cx - target.cx)).toBeLessThan(2);
  await button.click();
  await expect(button).toHaveText('Pressed 1 time');
  await loupe.getByRole('textbox').fill('Ada');
  await expect(loupe.getByRole('textbox')).toHaveValue('Ada');
});

test('the lab turns controls into matching code', async ({ page }) => {
  await page.goto('/lab/');
  await page.getByRole('radio', { name: 'Prism' }).check();
  const ior = page.getByRole('slider', { name: 'Index of refraction' });
  await ior.fill('2.1');
  const { min, max, fill } = await ior.evaluate((node: HTMLInputElement) => ({ min: Number(node.min), max: Number(node.max), fill: parseFloat(node.style.getPropertyValue('--fill')) }));
  expect(fill).toBeCloseTo(((2.1 - min) / (max - min)) * 100, 1);
  const code = page.getByLabel('Generated code', { exact: true });
  await expect(code).toContainText('preset="prism"');
  await expect(code).toContainText('ior: 2.1');
  await page.getByRole('radio', { name: 'TypeScript' }).check();
  await expect(code).toContainText("preset: 'prism'");
  await expect(code).toContainText('ior: 2.1');
  await page.getByRole('button', { name: 'Reset the glass' }).click();
  await expect(code).not.toContainText('ior');
});

test('the lab takes a photo from the computer', async ({ page }) => {
  await page.goto('/lab/');
  await page.getByLabel('Use your own photo').setInputFiles('apps/playground/public/photos/dunes.webp');
  await expect(page.getByRole('radio', { name: 'dunes.webp' })).toBeChecked();
  await expect(page.locator('.lab-stage .stage-still')).toHaveAttribute('src', /^blob:/);
});

test('the lab plays a video behind the glass, pauses it, and takes one from the computer', async ({ page }) => {
  await countFrames(page);
  await page.goto('/lab/');
  await page.getByRole('radio', { name: 'Waterfall, video' }).check();
  const panel = page.locator('.lab-panel'), stage = page.locator('.lab-stage'), clip = page.locator('.lab-stage video');
  await expect(stage.and(page.locator('.stage-live'))).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => clip.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
  const [inside, outside] = [await box(panel), await box(stage)];
  expect(inside.y + inside.height).toBeLessThan(outside.y + outside.height);
  await expect(page.getByLabel('Generated code', { exact: true })).toContainText("type: 'video'");
  await page.getByRole('button', { name: 'Pause the video' }).click();
  await expect(page.getByRole('button', { name: 'Play the video' })).toBeVisible();
  await expectAsleep(page);
  await page.getByLabel('Use your own photo or video').setInputFiles('apps/playground/public/video/falls.mp4');
  await expect(page.getByRole('radio', { name: 'falls.mp4' })).toBeChecked();
  await expect(clip).toHaveAttribute('src', /^blob:/);
  await expect(page.getByRole('button', { name: 'Pause the video' })).toBeVisible();
  await page.getByLabel('Use your own photo or video').setInputFiles({ name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
  await expect(page.locator('.lab-problem')).toContainText('cannot play broken.mp4');
});

test('reduced motion keeps controls usable without swelling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dock = await example(page, 'dock');
  const camera = dock.getByRole('button', { name: 'Camera' });
  const rest = (await box(camera)).width;
  await camera.hover();
  await page.evaluate(() => new Promise((done) => { let n = 20; const step = () => (n-- ? requestAnimationFrame(step) : done(null)); step(); }));
  expect((await box(camera)).width).toBeCloseTo(rest, 0);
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
  await page.locator('.wall-stage').scrollIntoViewIfNeeded();
  await expect(page.getByText('Drawn with CSS')).toBeVisible();
  await page.goto('/components/tab-bar/');
  await page.getByRole('button', { name: 'Places' }).click();
  await expect(page.getByRole('button', { name: 'Places' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((url) => /three|\/stage-/.test(url))).toEqual([]);
});

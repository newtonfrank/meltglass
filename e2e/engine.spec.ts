import type { Page } from '@playwright/test';
import { expect, test } from './test.js';
import { countFrames, expectAsleep } from './idle.js';

const open = async (page: Page) => {
  await page.goto('/engine.html');
  await page.waitForFunction(() => !!window.lab);
};

/** Reads screenshot pixels at CSS positions. */
async function pixels(page: Page, points: [number, number][]): Promise<number[][]> {
  const shot = (await page.screenshot({ scale: 'css' })).toString('base64');
  return page.evaluate(async ([data, at]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const g = canvas.getContext('2d')!;
    g.drawImage(image, 0, 0);
    return at.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3));
  }, [shot, points] as const);
}

const RED_GLASS = { optics: { tint: '#ff0000', scrim: 1, shadow: 0, glint: 0, fresnel: 0 }, shape: { type: 'rect', radius: 0 } } as const;
const isRed = ([r = 0, g = 0, b = 0]: number[]) => r > 200 && g < 60 && b < 60;

for (const tier of ['webgpu', 'webgl2'] as const) {
  test.describe(tier, () => {
    test('glass stays on its element through moves, resizes and pixel-ratio changes', async ({ page }) => {
      await open(page);
      await page.evaluate(async ([t, s]) => void (await window.lab.start({ tier: t }, s)), [tier, RED_GLASS] as const);
      const check = async (x: number, y: number) => {
        await page.evaluate(() => window.lab.frames(20));
        const [inside, farCorner, left, below] = await pixels(page, [[x + 6, y + 60], [x + 194, y + 114], [x - 6, y + 60], [x + 100, y + 126]]);
        expect([inside, farCorner, left, below].map((p) => isRed(p!))).toEqual([true, true, false, false]);
      };
      await check(100, 100);
      await page.evaluate(() => { window.lab.glass.style.left = '340px'; window.lab.glass.style.top = '260px'; window.dispatchEvent(new Event('resize')); });
      await check(340, 260);
      await page.setViewportSize({ width: 700, height: 520 });
      await check(340, 260);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 700, height: 520, deviceScaleFactor: 2, mobile: false });
      await check(340, 260);
    });

    test('a lost GPU rebuilds once, then steps down, and content keeps working', async ({ page }) => {
      await open(page);
      const tiers = await page.evaluate(async (t) => {
        const { engine } = await window.lab.start({ tier: t });
        const seen = [engine.tier];
        for (let i = 0; i < 2; i++) {
          const before = (engine as unknown as { stage: { renderer: { onDeviceLost(info: object): void } } }).stage;
          before.renderer.onDeviceLost({ api: t, message: 'test', reason: 'unknown' });
          while ((engine as unknown as { stage: unknown }).stage === before) await window.lab.frames(1);
          await (engine as unknown as { work: Promise<void> }).work;
          seen.push(engine.tier);
        }
        return seen;
      }, tier);
      expect(tiers).toEqual([tier, tier, tier === 'webgpu' ? 'webgl2' : 'css']);
      await page.click('#inner');
      expect(await page.locator('canvas').count()).toBe(tier === 'webgpu' ? 1 : 0);
    });

    test('live HTML can be clicked, focused and typed into', async ({ page }) => {
      await open(page);
      const active = await page.evaluate(async (t) => {
        const root = document.createElement('div');
        root.style.cssText = 'width:100%;height:100%;background:#ffffff';
        root.innerHTML = '<div style="height:400px"></div><button id="live">go</button><input id="field">';
        root.querySelector('button')!.addEventListener('click', (e) => { (e.currentTarget as HTMLElement).dataset['hit'] = '1'; });
        const { engine } = await window.lab.start({ tier: t, backdrop: { type: 'html', root } });
        return engine.tier;
      }, tier);
      expect(active).toBe(tier);
      await page.click('#live');
      await expect(page.locator('#live')).toHaveAttribute('data-hit', '1');
      await page.keyboard.press('Tab');
      await expect(page.locator('#field')).toBeFocused();
      await page.keyboard.type('hello');
      await expect(page.locator('#field')).toHaveValue('hello');
    });

    test('an interactive surface swells toward the pointer and settles back', async ({ page }) => {
      await open(page);
      await page.evaluate(async ([t, s]) => void (await window.lab.start({ tier: t }, { ...s, interactive: 1, group: 'a', droplet: 30 })), [tier, RED_GLASS] as const);
      const outside = async () => isRed((await pixels(page, [[322, 160]]))[0]!);
      expect(await outside()).toBe(false);
      await page.mouse.move(318, 160);
      await expect.poll(outside).toBe(true);
      await page.mouse.move(700, 560);
      await expect.poll(outside).toBe(false);
    });

    test('disposing while a backdrop is loading stays quiet and leaves nothing behind', async ({ page }) => {
      await open(page);
      const left = await page.evaluate(async (t) => {
        const { engine, errors } = await window.lab.start({ tier: t });
        const warnings: unknown[] = [];
        console.warn = console.error = (...args: unknown[]) => void warnings.push(args);
        const swap = engine.setBackdrop({ type: 'image', src: window.lab.solid('#00ff00') });
        await Promise.resolve();
        engine.dispose();
        await swap;
        return { errors, warnings: warnings.length, tier: window.lab.container.dataset['meltglassTier'] ?? null, canvases: document.querySelectorAll('canvas').length };
      }, tier);
      expect(left).toEqual({ errors: [], warnings: 0, tier: null, canvases: 0 });
    });

    test('losing the GPU while a tier is still starting retries that tier', async ({ page }) => {
      let release = () => {};
      const held = new Promise<void>((done) => { release = done; });
      await page.route('**/slow.svg', async (route) => {
        await held;
        await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>' });
      });
      await open(page);
      await page.evaluate(async (t) => {
        Reflect.deleteProperty(HTMLCanvasElement.prototype, 'updateElementGeometry');
        const { engine } = await window.lab.start({ tier: t, backdrop: { type: 'html', root: document.createElement('div') } });
        if (engine.tier !== 'css') throw new Error('expected to start in css');
        Object.assign(window, { engine, swap: engine.setBackdrop({ type: 'image', src: '/slow.svg' }) });
        const inner = engine as unknown as { stage?: { renderer: { onDeviceLost(info: object): void } } };
        while (!inner.stage) await window.lab.frames(1);
        inner.stage.renderer.onDeviceLost({ api: t, message: 'test', reason: 'unknown' });
      }, tier);
      release();
      const ended = await page.evaluate(async () => {
        const w = window as unknown as { swap: Promise<void>; engine: { tier: string; work: Promise<void> } };
        await w.swap;
        await w.engine.work;
        return w.engine.tier;
      });
      expect(ended).toBe(tier);
    });

    test('leaving an HTML backdrop gives the canvas back its passive state', async ({ page }) => {
      await open(page);
      const states = await page.evaluate(async (t) => {
        const root = document.createElement('div');
        const { engine } = await window.lab.start({ tier: t, backdrop: { type: 'html', root } });
        const read = () => {
          const canvas = document.querySelector('canvas')!;
          return [canvas.getAttribute('aria-hidden'), canvas.style.pointerEvents, canvas.hasAttribute('layoutsubtree'), canvas.hasAttribute('content')];
        };
        const during = read();
        await engine.setBackdrop({ type: 'image', src: window.lab.solid('#ffffff') });
        return { during, after: read() };
      }, tier);
      expect(states).toEqual({ during: [null, 'auto', true, true], after: ['true', 'none', false, false] });
    });

    test('setting an HTML backdrop again keeps it live', async ({ page }) => {
      await open(page);
      await page.evaluate(async (t) => {
        const root = document.createElement('div');
        root.innerHTML = '<button id="again" style="margin-top:420px">go</button>';
        root.querySelector('button')!.addEventListener('click', (e) => { (e.currentTarget as HTMLElement).dataset['hit'] = '1'; });
        const { engine } = await window.lab.start({ tier: t, backdrop: { type: 'html', root } });
        await engine.setBackdrop({ type: 'html', root });
        await window.lab.frames(10);
      }, tier);
      await page.click('#again');
      await expect(page.locator('canvas #again')).toHaveAttribute('data-hit', '1');
    });

    test('lets the page sleep once still, and wakes for the pointer', async ({ page }) => {
      await countFrames(page);
      await open(page);
      await page.evaluate(async (t) => void (await window.lab.start({ tier: t }, { interactive: true, group: 'a', droplet: 20 })), tier);
      await expectAsleep(page);
      const before = await page.evaluate(() => (window as unknown as { frameRequests: number }).frameRequests);
      await page.mouse.move(200, 160);
      await expect.poll(() => page.evaluate(() => (window as unknown as { frameRequests: number }).frameRequests)).toBeGreaterThan(before);
      await expectAsleep(page);
    });

    test('a still scene redraws only after invalidateBackdrop', async ({ page }) => {
      await open(page);
      await page.evaluate(async (t) => {
        const { Color, OrthographicCamera, Scene } = await window.lab.three();
        const scene = new Scene();
        scene.background = new Color('#0000ff');
        const { engine } = await window.lab.start({ tier: t, backdrop: { type: 'scene', scene, camera: new OrthographicCamera(), animated: false } });
        Object.assign(window, { scene, engine, Color });
      }, tier);
      const bare = async () => (await pixels(page, [[700, 500]]))[0]!;
      const isBlue = ([r = 0, , b = 0]: number[]) => b > 200 && r < 60;
      expect(isBlue(await bare())).toBe(true);
      await page.evaluate(async () => {
        const w = window as unknown as { scene: { background: object }; Color: new (c: string) => object; engine: { invalidate(): void } };
        w.scene.background = new w.Color('#ff0000');
        w.engine.invalidate();
        await window.lab.frames(10);
      });
      expect(isBlue(await bare())).toBe(true);
      await page.evaluate(async () => {
        (window as unknown as { engine: { invalidateBackdrop(): void } }).engine.invalidateBackdrop();
        await window.lab.frames(10);
      });
      expect(isRed(await bare())).toBe(true);
    });

    test('a video backdrop draws while it plays, sleeps when paused, and shows where it was moved to', async ({ page }) => {
      await page.route('**/clip.mp4', (route) => route.fulfill({ contentType: 'video/mp4', path: 'apps/playground/public/video/falls.mp4' }));
      await countFrames(page);
      await open(page);
      await page.evaluate(async (t) => {
        const element = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true });
        const { engine } = await window.lab.start({ tier: t, backdrop: { type: 'video', element } });
        const { stage } = engine as unknown as { stage: { continuous: boolean } };
        // The size of the clip is only known after the engine has started.
        // A blob, because a mocked response cannot answer the range requests that seeking needs.
        element.src = URL.createObjectURL(await (await fetch('/clip.mp4')).blob());
        await new Promise((done) => element.addEventListener('loadeddata', done, { once: true }));
        Object.assign(window, { element, engine, stage });
      }, tier);
      type Held = { element: HTMLVideoElement; stage: { continuous: boolean }; engine: { setBackdrop(b: object): Promise<void> } };
      const shot = async () => (await page.screenshot({ scale: 'css' })).toString('base64');
      await expectAsleep(page);
      const late = await shot();
      await page.evaluate(() => { const w = window as unknown as Held; return w.engine.setBackdrop({ type: 'video', element: w.element }); });
      await expectAsleep(page);
      expect(late === await shot(), 'the picture is cropped the same however late its size arrives').toBe(true);

      await page.evaluate(() => (window as unknown as Held).element.play());
      await expect.poll(() => page.evaluate(() => (window as unknown as Held).stage.continuous)).toBe(true);
      await page.evaluate(() => (window as unknown as Held).element.pause());
      await expectAsleep(page);

      const paused = await shot();
      await page.evaluate(() => { const { element } = window as unknown as Held; element.currentTime = (element.currentTime + 4) % 9; });
      await expect.poll(async () => await shot() === paused).toBe(false);
      await expectAsleep(page);
    });

    test('stops drawing when nothing changes', async ({ page }) => {
      await open(page);
      const draws = await page.evaluate(async (t) => {
        const { engine } = await window.lab.start({ tier: t });
        await window.lab.frames(40);
        const { stage } = engine as unknown as { stage: { render(groups: unknown): void } };
        const render = stage.render.bind(stage);
        let count = 0;
        stage.render = (groups) => { count++; render(groups); };
        await window.lab.frames(40);
        const idle = count;
        engine.invalidate();
        await window.lab.frames(3);
        return { idle, afterInvalidate: count };
      }, tier);
      expect(draws.idle).toBe(0);
      expect(draws.afterInvalidate).toBeGreaterThan(0);
    });
  });
}

test('the CSS tier never downloads three and leaves content clickable', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await open(page);
  const tier = await page.evaluate(async () => (await window.lab.start({ tier: 'css' })).engine.tier);
  expect(tier).toBe('css');
  expect(requests.filter((url) => /three|gpu\/stage/.test(url))).toEqual([]);
  await expect(page.locator('#glass')).toHaveCSS('backdrop-filter', /blur/);
  await page.click('#inner');
});

test('falls back when no adapter is granted, and again when WebGL2 is missing', async ({ page }) => {
  await page.addInitScript(() => { GPU.prototype.requestAdapter = async () => null; });
  await open(page);
  expect(await page.evaluate(async () => (await window.lab.start()).engine.tier)).toBe('webgl2');
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await open(page);
  expect(await page.evaluate(async () => (await window.lab.start()).engine.tier)).toBe('css');
});

test('an unreadable cross-origin image reports one clear error and falls back to CSS', async ({ page }) => {
  await page.route('https://images.test/**', (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgo=', 'base64') }));
  await open(page);
  const result = await page.evaluate(async () => {
    const { engine, errors } = await window.lab.start({ tier: 'webgl2', backdrop: { type: 'image', src: 'https://images.test/a.png' } });
    return { tier: engine.tier, errors };
  });
  expect(result.tier).toBe('css');
  expect(result.errors).toHaveLength(1);
  expect(result.errors[0]).toContain('Access-Control-Allow-Origin');
});

test('HTML backdrops stay usable without HTML-in-Canvas', async ({ page }) => {
  await page.addInitScript(() => { delete (HTMLCanvasElement.prototype as { updateElementGeometry?: unknown }).updateElementGeometry; });
  await open(page);
  const tier = await page.evaluate(async () => {
    const root = document.createElement('div');
    root.innerHTML = '<div style="height:400px"></div><button id="live">go</button>';
    return (await window.lab.start({ backdrop: { type: 'html', root } })).engine.tier;
  });
  expect(tier).toBe('css');
  await page.click('#live');
});

test('aborting during creation leaks nothing, and dispose restores the page', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const { container, glass, LiquidGlassEngine, solid, start } = window.lab;
    const before = [container.outerHTML, glass.outerHTML];
    const controller = new AbortController();
    const pending = LiquidGlassEngine.create({ container, backdrop: { type: 'image', src: solid('#fff') }, signal: controller.signal });
    controller.abort();
    const aborted = (await pending).disposed;
    const afterAbort = document.querySelectorAll('canvas').length;
    for (const tier of ['webgpu', 'css'] as const) (await start({ tier })).engine.dispose();
    const clean = (html: string) => html.replaceAll(' style=""', '');
    return { aborted, afterAbort, same: clean(container.outerHTML) === before[0] && clean(glass.outerHTML) === before[1] };
  });
  expect(result).toEqual({ aborted: true, afterAbort: 0, same: true });
});

test('zero-size and oversized-radius elements draw without errors', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
  await open(page);
  const errors = await page.evaluate(async () => {
    const { glass, start, frames } = window.lab;
    glass.style.width = '0px';
    const { engine, errors } = await start({ tier: 'webgpu' }, { shape: { type: 'rect', radius: 900 } });
    glass.style.width = '30px';
    engine.invalidate();
    await frames(10);
    return errors;
  });
  expect([...errors, ...problems]).toEqual([]);
});

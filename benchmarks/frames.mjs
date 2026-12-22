// Frame pacing of the built site while it is being dragged hard. Run `pnpm build:site` first,
// close other apps, then `node benchmarks/frames.mjs`. Pass an address to use a server that is already running. Cases run one at a time so they cannot slow each other.
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 5197;
const SECONDS = 5;
const cases = [
  { name: 'Home opening', path: '/', stage: '.opening', target: '.opening-fill' },
  { name: 'Home components', path: '/', stage: '.hero', target: '.glass-dock' },
  { name: 'Photo wall', path: '/', stage: '.wall-stage', target: '.wall' },
  { name: 'Merging drops', path: '/components/drops/', stage: '.component > .stage', target: '.glass-drop' },
  { name: 'Dock', path: '/components/dock/', stage: '.component > .stage', target: '.glass-dock' },
  { name: 'Live HTML lens', path: '/components/lens/', stage: '.component > .stage', target: '.stage-fill' },
];

const server = process.argv[2] ? null : spawn('node_modules/.bin/vite', ['preview', 'apps/playground', '--port', String(PORT), '--strictPort']);
const site = process.argv[2] ?? `http://localhost:${PORT}`;
if (server) for await (const chunk of server.stdout) if (String(chunk).includes(String(PORT))) break;
const browser = await chromium.launch({ channel: 'chrome' });
const rows = [];

try {
  for (const tier of ['webgpu', 'webgl2']) {
    for (const { name, path, stage: selector, target } of cases) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      const page = await context.newPage();
      page.setDefaultTimeout(10_000);
      if (tier === 'webgl2') await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { value: undefined }));
      await page.goto(site + path);
      const stage = page.locator(selector);
      await stage.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await stage.and(page.locator('.stage-live')).waitFor();
      await stage.locator('canvas').first().waitFor();
      const element = stage.locator(target).first();
      const box = await element.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      const result = await element.evaluate((node, { x, y, seconds }) => new Promise((done) => {
        const gaps = [];
        let start = 0, last = 0;
        const step = (now) => {
          start ||= now;
          const t = (now - start) / 1000;
          // The first second warms up shaders and the quality governor.
          if (last && t > 1) gaps.push(now - last);
          last = now;
          if (t > seconds + 1) {
            gaps.sort((a, b) => a - b);
            const at = (q) => gaps[Math.floor((gaps.length - 1) * q)];
            const canvas = node.closest('.stage').querySelector('canvas');
            done({ frames: gaps.length, median: at(0.5), p95: at(0.95), worst: at(1), late: gaps.filter((gap) => gap > 25).length, scale: canvas.width / canvas.clientWidth });
            return;
          }
          node.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true, pointerId: 1, pointerType: 'mouse', buttons: 1, isPrimary: true,
            clientX: x + Math.sin(t * 5) * 320, clientY: y + Math.sin(t * 3.3) * 120,
          }));
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }), { x, y, seconds: SECONDS });
      rows.push({ tier, name, ...Object.fromEntries(Object.entries(result).map(([key, value]) => [key, Math.round(value * 10) / 10])) });
      await context.close();
    }
  }
  console.table(rows);
} finally {
  await browser.close();
  if (server) {
    server.kill();
    await once(server, 'exit');
  }
}

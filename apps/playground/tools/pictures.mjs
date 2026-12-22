// Retakes the pictures that show the site itself: component previews, the social image, the touch icon and the README pictures.
// Build the site and serve `dist` first, then: node apps/playground/tools/pictures.mjs http://localhost:4173
// Needs Google Chrome, cwebp and ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const site = process.argv[2] ?? 'http://localhost:4173';
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const scratch = mkdtempSync(`${tmpdir()}/pictures-`);
const browser = await chromium.launch({ channel: 'chrome' });

/** Captures until three pictures in a row match, so nothing is caught mid-movement. */
async function settled(take) {
  for (let i = 0, same = 0, last; i < 60 && same < 2; i++) {
    const now = await take();
    same = last?.equals(now) ? same + 1 : 0;
    last = now;
  }
}
/** The canvas keeps its default width of 300 until the first frame is drawn. */
async function drawn(stage) {
  const node = await stage.elementHandle();
  await stage.page().waitForFunction((element) => element.matches('.stage-live') && element.querySelector('canvas')?.width !== 300, node);
}
async function open(path, viewport, deviceScaleFactor) {
  const page = await browser.newPage({ viewport, deviceScaleFactor, colorScheme: 'light' });
  await page.goto(site + path);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  return page;
}

// What each component is doing in its picture. The rest are shown as they load.
const poses = {
  'control-centre': null, player: null, 'tab-bar': null, controls: null,
  dock: (stage) => stage.getByRole('button', { name: 'Camera' }).hover(),
  search: (stage) => stage.getByRole('combobox').fill('st'),
  menu: (stage) => stage.getByRole('button', { name: 'Adjust photo' }).click(),
  'speed-dial': (stage) => stage.getByRole('button', { name: 'Add', exact: true }).click(),
  notifications: (stage) => stage.getByRole('button', { name: 'Show all 3' }).click(),
  'video-controls': (stage) => stage.getByRole('slider', { name: 'Position' }).fill('6'),
  drops: (stage) => stage.getByRole('button', { name: 'Small drop' }).press('ArrowLeft'),
  lens: (stage) => stage.getByRole('heading').hover(),
};
mkdirSync(at('../public/previews'), { recursive: true });
async function preview(id) {
  const page = await open(`/components/${id}/`, { width: 1280, height: 900 }, 2);
  await page.addStyleTag({ content: '.component > .stage { width: 640px; height: 400px; border-radius: 0; border: 0; } .site-head { display: none; } *:focus-visible { outline: none !important; } * { caret-color: transparent !important; }' });
  const stage = page.locator('.component > .stage');
  await drawn(stage);
  await page.mouse.move(1, 1);
  await poses[id]?.(stage);
  await settled(() => stage.screenshot({ path: `${scratch}/${id}.png` }));
  execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '1200', '0', `${scratch}/${id}.png`, '-o', at(`../public/previews/${id}.webp`)]);
  await page.close();
}
for (const id of Object.keys(poses)) await preview(id);

const picture = { type: 'jpeg', quality: 84 };
{
  const page = await open('/', { width: 1440, height: 900 }, 1.25);
  const hero = page.locator('.hero');
  await drawn(hero);
  await settled(() => hero.screenshot({ path: at('../../../docs/media/hero.jpg'), ...picture }));
  await page.close();
}
{
  // Link previews are small, so this one has the name, the headline and a few components.
  const page = await open('/', { width: 1200, height: 630 }, 1);
  await page.addStyleTag({ content: `
    .site-head, .opening, .picker { display: none !important; }
    main > .wide { max-width: none; padding: 0; }
    .hero { width: 1200px; height: 630px; border-radius: 0; }
    .hero-desk { height: 630px; padding: 48px 64px 24px !important; }
    .hero-desk .glass-centre { display: none; }
    .og-text { color: #fff; font: 600 72px/1 var(--text); letter-spacing: -.04em; text-shadow: 0 2px 24px rgb(0 0 0 / .5); }
    .og-text span { display: block; margin-bottom: 24px; font-size: 34px; letter-spacing: -.02em; }` });
  const hero = page.locator('.hero');
  await hero.locator('.hero-desk').evaluate((desk) => {
    const text = document.createElement('p');
    text.className = 'og-text';
    text.innerHTML = '<span>meltglass</span>Liquid glass that bends what’s behind it';
    desk.prepend(text);
  });
  await drawn(hero);
  await settled(() => hero.screenshot({ path: at('../public/og.jpg'), ...picture }));
  await page.setViewportSize({ width: 180, height: 180 });
  const icon = readFileSync(at('../public/favicon.svg'), 'utf8');
  await page.setContent(`<style>body{margin:0;display:grid;place-items:center;height:180px;background:#fff}svg{width:130px}</style>${icon}`);
  await page.screenshot({ path: at('../public/apple-touch-icon.png') });
  await page.close();
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${scratch}/drops.png`, '-vf', 'scale=1200:-1', '-q:v', '3', at('../../../docs/media/melting.jpg')]);
await browser.close();

import type { Page } from '@playwright/test';

/** Measures every visible piece of text in `root` against the pixels really drawn behind it, and lists those under WCAG AA: 4.5 to 1, or 3 to 1 for large text. */
export async function lowContrast(page: Page, root: string, where: string): Promise<string[]> {
  await page.mouse.move(1, 1);
  await page.locator(root).evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const style = await page.addStyleTag({ content: `${root} *, ${root} *::placeholder { color: transparent !important; transition: none !important; }` });
  let shot = '';
  for (let i = 0, same = 0; i < 60 && same < 3; i++) {
    const now = (await page.screenshot({ scale: 'css' })).toString('base64');
    same = now === shot ? same + 1 : 0;
    shot = now;
  }
  await style.evaluate((node) => (node as Element).remove());
  return page.evaluate(async ({ root, where, shot }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${shot}`;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    context.drawImage(image, 0, 0);
    const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const light = (r: number, g: number, b: number) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    const low: string[] = [];
    const texts = document.createTreeWalker(document.querySelector(root)!, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode, element = text.parentElement!;
      if (!text.textContent!.trim() || getComputedStyle(element).clipPath === 'inset(50%)' || element.closest('[inert], .lens-handle') || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const line of range.getClientRects()) {
        const x = Math.max(0, Math.round(line.x)), y = Math.max(0, Math.round(line.y + line.height * 0.2));
        const width = Math.min(image.width - x, Math.round(line.width)), height = Math.min(image.height - y, Math.round(line.height * 0.6));
        if (width < 2 || height < 2) continue;
        const top = document.elementFromPoint(x + width / 2, y + height / 2);
        if (top && !top.contains(element) && !element.contains(top)) continue;
        const [r, g, b] = getComputedStyle(element).color.match(/[\d.]+/g)!.map(Number) as [number, number, number];
        const ink = light(r, g, b), { data } = context.getImageData(x, y, width, height), found: number[] = [];
        for (let i = 0; i < data.length; i += 4) {
          const behind = light(data[i]!, data[i + 1]!, data[i + 2]!);
          found.push((Math.max(ink, behind) + 0.05) / (Math.min(ink, behind) + 0.05));
        }
        const worst = found.sort((a, b) => a - b)[Math.floor(found.length * 0.01)]!;
        const { fontSize, fontWeight } = getComputedStyle(element), size = parseFloat(fontSize);
        const enough = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700) ? 3 : 4.5;
        if (worst < enough) low.push(`${where}: "${text.textContent!.trim().slice(0, 30)}" ${worst.toFixed(2)}`);
      }
    }
    return low;
  }, { root, where, shot });
}

/** Splits an element's text where the browser wrapped it. */
function lines(element: HTMLElement) {
  const found: { text: string; box: DOMRect }[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    for (let i = 0; i < node.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getClientRects()[0];
      const last = found.at(-1);
      if (!box) continue;
      if (last && Math.abs(last.box.y - box.y) < box.height / 2) last.text += node.data[i];
      else found.push({ text: node.data[i]!, box });
    }
  }
  return found;
}

/** Draws an element's text exactly where the page shows it. `rect` is measured from `origin`. */
export function drawText(element: HTMLElement, origin: HTMLElement) {
  const scale = Math.min(2, devicePixelRatio);
  const style = getComputedStyle(element);
  const size = parseFloat(style.fontSize);
  const at = origin.getBoundingClientRect(), box = element.getBoundingClientRect();
  // Room for tails and accents outside the line box, starting on a whole pixel so the letters stay sharp.
  const spare = size * 0.25;
  const x = Math.floor((box.x - at.x - spare) * scale) / scale, y = Math.floor((box.y - at.y - spare) * scale) / scale;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((box.width + spare * 2) * scale);
  canvas.height = Math.ceil((box.height + spare * 2) * scale);
  const context = canvas.getContext('2d')!;
  context.scale(scale, scale);
  context.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
  context.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  context.fontKerning = 'normal';
  for (const { text, box: line } of lines(element)) {
    context.fillText(text.trimEnd(), line.x - at.x - x, line.y - at.y - y + context.measureText(text).fontBoundingBoxAscent);
  }
  return { canvas, ink: style.color, rect: { x, y, width: canvas.width / scale, height: canvas.height / scale } };
}

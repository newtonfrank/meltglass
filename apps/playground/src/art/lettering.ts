/** Draws an element's text exactly where the browser laid it out, at device resolution. */
export function paintLettering(stage: HTMLElement, text: HTMLElement): HTMLCanvasElement {
  const scale = Math.min(2, devicePixelRatio || 1);
  const bounds = stage.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bounds.width * scale));
  canvas.height = Math.max(1, Math.round(bounds.height * scale));
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const style = getComputedStyle(text);
  g.scale(scale, scale);
  g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  g.fontStretch = 'expanded';
  g.letterSpacing = style.letterSpacing;
  g.fillStyle = '#fff';
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (const match of (node.nodeValue ?? '').matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const box = range.getBoundingClientRect();
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText(match[0]);
      g.fillText(match[0], box.x - bounds.x, box.y - bounds.y + (box.height - up - down) / 2 + up);
    }
  }
  return canvas;
}

import { resolveOptics } from '../presets.js';
import type { Backdrop, Shape, SurfaceOptions } from '../types.js';

type Restore = () => void;

function overrideStyles(element: HTMLElement, styles: Record<string, string>): Restore {
  const previous = Object.keys(styles).map(
    (name) => [name, element.style.getPropertyValue(name), element.style.getPropertyPriority(name)] as const,
  );
  for (const [name, value] of Object.entries(styles)) element.style.setProperty(name, value);
  return () => {
    for (const [name, value, priority] of previous) {
      if (value) element.style.setProperty(name, value, priority);
      else element.style.removeProperty(name);
    }
  };
}

const shapeRadius = (shape: Shape): Record<string, string> => {
  if (shape.type === 'circle') return { 'border-radius': '50%' };
  if (shape.type === 'pill') return { 'border-radius': '9999px' };
  return shape.type === 'rect' && shape.radius !== 'auto' ? { 'border-radius': `${shape.radius}px` } : {};
};

/** The CSS tier's look as property/value pairs, so a server can render it before any script runs. */
export function cssGlass({ preset, optics: overrides, shape = { type: 'rect', radius: 'auto' } }: SurfaceOptions = {}): Record<string, string> {
  if (shape.type === 'custom') return {};
  const optics = resolveOptics(preset, overrides);
  const filter = `blur(${Math.max(6, optics.roughness)}px) saturate(${Math.round((1 + optics.vibrancy) * 100)}%)`;
  const tint = Math.round(Math.max(0.12, optics.scrim) * 100);
  const glint = Math.min(0.7, 0.25 + optics.glint * 0.35).toFixed(2);
  return {
    'backdrop-filter': filter,
    '-webkit-backdrop-filter': filter,
    'background-color': `color-mix(in srgb, ${optics.tint} ${tint}%, transparent)`,
    'box-shadow': `inset 1px 1px 1px rgb(255 255 255 / ${glint}), inset -1px -1px 1px rgb(255 255 255 / 0.2), 0 6px 24px rgb(0 0 0 / ${optics.shadow.toFixed(2)})`,
    ...shapeRadius(shape),
  };
}

/** Applies the CSS look. `plain` is for people who asked for less transparency. */
export function applyCssGlass(element: HTMLElement, options: SurfaceOptions, plain: boolean): Restore {
  if (!plain) return overrideStyles(element, cssGlass(options));
  if (options.shape?.type === 'custom') return () => {};
  return overrideStyles(element, {
    background: 'Canvas', color: 'CanvasText', outline: '1px solid CanvasText', 'outline-offset': '-1px',
    ...(options.shape && shapeRadius(options.shape)),
  });
}

/** Shows the backdrop without a GPU, so the stage is never an empty box. */
export function showCssBackdrop(container: HTMLElement, backdrop: Backdrop): Restore {
  switch (backdrop.type) {
    case 'image':
      return overrideStyles(container, { background: `url(${JSON.stringify(backdrop.src)}) center / cover no-repeat` });
    case 'scene':
      return backdrop.poster ? overrideStyles(container, { background: backdrop.poster }) : () => {};
    case 'html': {
      const { root } = backdrop;
      if (container.contains(root)) return () => {};
      container.prepend(root);
      return () => root.remove();
    }
    default:
      return () => {};
  }
}

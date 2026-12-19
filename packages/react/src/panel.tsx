import { createElement, forwardRef, useCallback, useEffect, useRef } from 'react';
import type { ComponentPropsWithoutRef, CSSProperties, ElementType, ReactElement, Ref, RefObject } from 'react';
import { cssGlass } from 'meltglass';
import type { GlassSurface, SurfaceOptions } from 'meltglass';
import { useLiquidGlass } from './context.js';

const OPTION_KEYS = ['preset', 'optics', 'shape', 'group', 'melt', 'interactive', 'droplet'] as const satisfies readonly (keyof SurfaceOptions)[];

const toReactStyle = (styles: Record<string, string>): CSSProperties =>
  Object.fromEntries(Object.entries(styles).map(([name, value]) => [
    name.replace(/^-/, '').replace(/(^|-)([a-z])/g, (_, start: string, letter: string, offset: number) =>
      (start || (offset === 0 && name.startsWith('-')) ? letter.toUpperCase() : letter)),
    value,
  ]));

/** Turns any element you already render into glass. */
export function useGlassSurface(ref: RefObject<HTMLElement | null>, options: SurfaceOptions): RefObject<GlassSurface | null> {
  const { engine } = useLiquidGlass();
  const surface = useRef<GlassSurface | null>(null);
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    if (!engine || !ref.current) return;
    const added = engine.add(ref.current, latest.current);
    surface.current = added;
    return () => {
      surface.current = null;
      added.remove();
    };
  }, [engine, ref]);

  // Options are plain data, so their text is a cheap way to ignore new but equal objects.
  const signature = JSON.stringify(options);
  useEffect(() => { surface.current?.update(latest.current); }, [signature]);
  return surface;
}

type PanelOwnProps<T extends ElementType> = SurfaceOptions & { as?: T };
export type GlassPanelProps<T extends ElementType = 'div'> = PanelOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof PanelOwnProps<T>> & { ref?: Ref<HTMLElement> };

const Panel = forwardRef<HTMLElement, PanelOwnProps<ElementType> & { style?: CSSProperties }>(function GlassPanel(
  { as = 'div', style, ...props }, forwarded,
) {
  const { tier } = useLiquidGlass();
  const element = useRef<HTMLElement | null>(null);
  const options: SurfaceOptions = {};
  const rest: Record<string, unknown> = { ...props };
  for (const key of OPTION_KEYS) {
    if (rest[key] !== undefined) Object.assign(options, { [key]: rest[key] });
    delete rest[key];
  }
  useGlassSurface(element, options);

  const attach = useCallback((node: HTMLElement | null) => {
    element.current = node;
    if (typeof forwarded === 'function') forwarded(node);
    else if (forwarded) forwarded.current = node;
  }, [forwarded]);

  // CSS glass covers server HTML and the moments before a GPU tier takes over.
  const base = tier === null || tier === 'css' ? toReactStyle(cssGlass(options)) : undefined;
  return createElement(as, { ...rest, ref: attach, style: { ...base, ...style } });
});

export const GlassPanel = Panel as unknown as <T extends ElementType = 'div'>(props: GlassPanelProps<T>) => ReactElement | null;

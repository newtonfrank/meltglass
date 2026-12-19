// @vitest-environment happy-dom
import { StrictMode, act, createRef } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { LiquidGlassEngine } from 'meltglass';
import { GlassPanel, LiquidGlassProvider, useGlassFrame, useLiquidGlass } from '../src/index.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const backdrop = { type: 'image', src: '/a.png' } as const;
let root: Root;
let host: HTMLElement;

const render = async (node: ReactNode) => {
  await act(async () => { root.render(<StrictMode>{node}</StrictMode>); });
  // Creating an engine spans several promise turns.
  await act(async () => { await vi.dynamicImportSettled(); });
};

beforeEach(() => { host = document.body.appendChild(document.createElement('div')); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

it('survives StrictMode, reports its tier, forwards refs and cleans up', async () => {
  const ref = createRef<HTMLElement>();
  const seen: (LiquidGlassEngine | null)[] = [];
  const tiers: string[] = [];
  function Probe() { seen.push(useLiquidGlass().engine); return null; }
  await render(
    <LiquidGlassProvider backdrop={backdrop} onTierChange={(tier) => tiers.push(tier)}>
      <Probe /><GlassPanel as="button" ref={ref} type="button">Go</GlassPanel>
    </LiquidGlassProvider>,
  );
  const engine = seen.at(-1);
  expect(tiers).toEqual(['css']);
  expect(ref.current?.tagName).toBe('BUTTON');
  expect(engine?.disposed).toBe(false);
  await act(async () => root.render(null));
  expect(engine?.disposed).toBe(true);
  expect(ref.current).toBeNull();
});

it('keeps one engine across re-renders and applies changed options', async () => {
  const engines = new Set<LiquidGlassEngine>();
  function Probe() { const { engine } = useLiquidGlass(); if (engine) engines.add(engine); return null; }
  const view = (radius: number) => (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/a.png' }}>
      <Probe /><GlassPanel id="panel" shape={{ type: 'rect', radius }} />
    </LiquidGlassProvider>
  );
  await render(view(10));
  await render(view(24));
  expect(engines.size).toBe(1);
  expect(document.querySelector<HTMLElement>('#panel')?.style.borderRadius).toBe('24px');
});

it('runs frame callbacks in the CSS tier and stops when they return false', async () => {
  let calls = 0;
  function Ticker() { useGlassFrame(() => ++calls < 3); return null; }
  await render(<LiquidGlassProvider backdrop={backdrop}><Ticker /></LiquidGlassProvider>);
  await vi.waitFor(() => expect(calls).toBeGreaterThanOrEqual(3));
});

it('explains a missing provider', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => act(() => root.render(<GlassPanel />))).toThrow('LiquidGlassProvider');
  quiet.mockRestore();
});

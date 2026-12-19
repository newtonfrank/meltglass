import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { GlassPanel, LiquidGlassProvider } from '../src/index.js';

it('renders on a server with no window, including content and CSS glass', () => {
  expect(typeof window).toBe('undefined');
  const html = renderToString(
    <LiquidGlassProvider backdrop={{ type: 'html', content: <h1>Behind</h1> }}>
      <GlassPanel as="nav" aria-label="Main" preset="frosted" shape={{ type: 'pill' }}>Front</GlassPanel>
    </LiquidGlassProvider>,
  );
  expect(html).toContain('<h1>Behind</h1>');
  expect(html).toContain('<nav aria-label="Main"');
  expect(html).toContain('backdrop-filter:blur(14px)');
  expect(html).toContain('-webkit-backdrop-filter:blur(14px)');
  expect(html).toContain('border-radius:9999px');
  expect(html).not.toContain('preset=');
});

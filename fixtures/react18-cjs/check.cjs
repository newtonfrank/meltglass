const assert = require('node:assert/strict');
const { createElement } = require('react');
const { renderToString } = require('react-dom/server');
const { GlassPanel, LiquidGlassProvider } = require('@meltglass/react');
const { LiquidGlassEngine, presets } = require('meltglass');

assert.equal(typeof LiquidGlassEngine.create, 'function');
assert.ok(presets.clear.ior > 1);
const html = renderToString(createElement(LiquidGlassProvider, { backdrop: { type: 'image', src: '/a.jpg' } }, createElement(GlassPanel, null, 'Hello')));
assert.match(html, /Hello/);
assert.ok(!Object.keys(require.cache).some((file) => /node_modules\/three\//.test(file)), 'three must not load up front');
console.log('React 18: CommonJS works and three stays unloaded');

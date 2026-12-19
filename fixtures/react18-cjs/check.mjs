import assert from 'node:assert/strict';
import { detectTier } from 'meltglass';
import { gridField, registerShape } from 'meltglass/tsl';

assert.equal(await detectTier(), 'css');
assert.equal(typeof gridField, 'function');
assert.equal(typeof registerShape('x', () => null), 'function');
console.log('ES modules: meltglass and meltglass/tsl load in Node');

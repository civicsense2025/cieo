// Regression: a controlled Range readout follows external value changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./range-shim-loader.mjs', import.meta.url);

globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};

const { Range } = await import('../dist/controls/Range.js');
const R = await import('./range-react-stub.mjs');

function find(node, pred) {
  if (!node || typeof node !== 'object') return null;
  if (pred(node)) return node;
  const kids = node.props?.children;
  const list = Array.isArray(kids) ? kids : kids !== undefined ? [kids] : [];
  for (const k of list) {
    const hit = find(k, pred);
    if (hit) return hit;
  }
  return null;
}

test('Range readout follows a controlled value change', () => {
  const tree = R.render(Range, { label: 'Year', min: 2000, max: 2026, value: 2020, showValue: true });
  const readoutEl = find(tree, (n) => n.props && typeof n.props.bind === 'function');
  assert.ok(readoutEl, 'readout rendered');
  const inst = R.mount(readoutEl.type, readoutEl.props);
  let digits = find(inst.tree, (n) => n.props && 'value' in n.props);
  assert.equal(digits.props.value, '2020');

  const nextTree = R.render(Range, { label: 'Year', min: 2000, max: 2026, value: 2010, showValue: true });
  const nextEl = find(nextTree, (n) => n.props && typeof n.props.bind === 'function');
  R.update(inst, nextEl.type, nextEl.props);
  digits = find(inst.tree, (n) => n.props && 'value' in n.props);
  assert.equal(digits.props.value, '2010');
});

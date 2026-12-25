// Mounted controlled ClipRange: model values, slider min/max/step and readout stay consistent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./clip-range-shim-loader.mjs', import.meta.url);

const { ClipRange } = await import('../dist/primitives/ClipRange/ClipRange.js');
const R = await import('./clip-range-react-stub.mjs');

function findAll(node, pred, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (pred(node)) out.push(node);
  const kids = node.props?.children;
  const list = Array.isArray(kids) ? kids : kids !== undefined ? [kids] : [];
  for (const k of list) findAll(k, pred, out);
  return out;
}

function mountClip(props = {}) {
  const calls = { start: [], length: [] };
  const base = { label: 'Clip range', startLabel: 'Start', lengthLabel: 'Length', max: 12, start: 2, length: 4, onStartChange: (v) => calls.start.push(v), onLengthChange: (v) => calls.length.push(v), ...props };
  let current = { ...base };
  const inst = R.mount(ClipRange, current);
  const inputs = () => findAll(inst.tree, (n) => n.type === 'input');
  const startInput = () => inputs().find((n) => String(n.props.id).endsWith('-start'));
  const lengthInput = () => inputs().find((n) => String(n.props.id).endsWith('-length'));
  const output = () => findAll(inst.tree, (n) => n.type === 'output')[0];
  const text = () => { const kids = output().props.children; return (Array.isArray(kids) ? kids : [kids]).join(''); };
  const rerender = (next = {}) => { current = { ...current, ...next }; R.update(inst, ClipRange, current); };
  const check = (label) => {
    for (const input of [startInput(), lengthInput()]) {
      const { min, max, step, value } = input.props;
      assert.ok(min <= max, `${label}: min ${min} <= max ${max}`);
      assert.ok(value >= min && value <= max, `${label}: value ${value} within [${min}, ${max}]`);
      const steps = (value - min) / step;
      assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, `${label}: value ${value} on step grid from ${min} by ${step}`);
    }
  };
  return { inst, calls, inputs, startInput, lengthInput, output, text, rerender, check };
}

test('a start near max keeps the length slider and readout in agreement', () => {
  const atEnd = mountClip({ start: 11.95, length: 0 });
  assert.equal(atEnd.startInput().props.value, 12);
  assert.equal(atEnd.lengthInput().props.min, 0);
  assert.equal(atEnd.lengthInput().props.max, 0);
  assert.equal(atEnd.lengthInput().props.value, 0);
  assert.equal(atEnd.text(), '0:12.0 – 0:12.0');
  atEnd.check('endpoint');

  const nearEnd = mountClip({ start: 11.9, length: 0 });
  assert.equal(nearEnd.lengthInput().props.min, 0.1);
  assert.equal(nearEnd.lengthInput().props.max, 0.1);
  assert.equal(nearEnd.lengthInput().props.value, 0.1);
  assert.equal(nearEnd.text(), '0:11.9 – 0:12.0');
  nearEnd.check('near end');

  const snapped = mountClip({ start: 10.95, length: 5 });
  assert.equal(snapped.startInput().props.value, 11);
  assert.equal(snapped.lengthInput().props.value, 1);
  assert.equal(snapped.text(), '0:11.0 – 0:12.0');
  snapped.check('snapped');
});

test('zero and negative lengths clamp to the minimum step away from the endpoint', () => {
  for (const length of [0, -5]) {
    const clip = mountClip({ start: 2, length });
    assert.equal(clip.lengthInput().props.min, 0.1);
    assert.equal(clip.lengthInput().props.value, 0.1);
    assert.equal(clip.text(), '0:02.0 – 0:02.1');
    clip.check(`length ${length}`);
  }
});

test('changing max and moving either thumb keeps callbacks and endpoints consistent', () => {
  const clip = mountClip({ start: 8, length: 4 });
  assert.equal(clip.text(), '0:08.0 – 0:12.0');
  clip.rerender({ max: 10 });
  assert.equal(clip.lengthInput().props.max, 2);
  assert.equal(clip.lengthInput().props.value, 2);
  assert.equal(clip.text(), '0:08.0 – 0:10.0');
  clip.check('max change');

  clip.rerender({ max: 12, start: 8, length: 4 });
  clip.startInput().props.onChange({ target: { value: '11.5' } });
  assert.deepEqual(clip.calls.start, [11.5]);
  clip.rerender({ start: 11.5 });
  assert.equal(clip.lengthInput().props.max, 0.5);
  assert.equal(clip.lengthInput().props.value, 0.5);
  assert.equal(clip.text(), '0:11.5 – 0:12.0');
  clip.check('start thumb');

  clip.lengthInput().props.onChange({ target: { value: '0.3' } });
  assert.deepEqual(clip.calls.length, [0.3]);
  clip.rerender({ length: 0.3 });
  assert.equal(clip.text(), '0:11.5 – 0:11.8');
  clip.check('length thumb');
});

test('non-finite slider input is ignored and step alignment snaps the model', () => {
  const clip = mountClip({ start: 2, length: 4 });
  clip.startInput().props.onChange({ target: { value: 'abc' } });
  clip.lengthInput().props.onChange({ target: { value: 'NaN' } });
  assert.deepEqual(clip.calls, { start: [], length: [] });
  const aligned = mountClip({ start: 2, length: 0.16 });
  assert.equal(aligned.lengthInput().props.value, 0.2);
  aligned.check('aligned');
  const down = mountClip({ start: 2, length: 0.14 });
  assert.equal(down.lengthInput().props.value, 0.1);
  down.check('aligned down');
});

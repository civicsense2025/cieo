import test from 'node:test';
import assert from 'node:assert/strict';
import { styleLease } from '../dist/primitives/style-lease.js';
import { cssomStyle } from './fixtures/cssom.mjs';

const element = (initial) => ({ style: cssomStyle(initial) });

test('style lease writes CSS property names and restores serialized host values', () => {
  const el = element({ 'transform-origin': 'center', 'border-radius': '8px' });
  const lease = styleLease(el);
  assert.equal(lease.write('transform-origin', '0 0'), true);
  assert.equal(lease.write('border-radius', '16.00px / 16.00px'), true);
  assert.equal(el.style.getPropertyValue('transform-origin'), '0px 0px');
  assert.equal(el.style.getPropertyValue('border-radius'), '16px');
  lease.restoreAll();
  assert.equal(el.style.getPropertyValue('transform-origin'), 'center center');
  assert.equal(el.style.getPropertyValue('border-radius'), '8px');
});

test('style lease rejects camelCase property names instead of silently ignoring them', () => {
  const el = element({ 'transform-origin': 'center' });
  const lease = styleLease(el);
  assert.throws(() => lease.write('transformOrigin', '0 0'), /CSS property name/);
  assert.throws(() => lease.write('borderRadius', '8px'), /CSS property name/);
  assert.equal(el.style.getPropertyValue('transform-origin'), 'center center');
  assert.equal(lease.write('--customProp', '3'), true);
  assert.equal(el.style.getPropertyValue('--customProp'), '3');
});

test('style lease keeps host updates made while the lease owns a property', () => {
  const el = element({ transform: 'rotate(5deg)' });
  const lease = styleLease(el);
  lease.write('transform', 'translate(10px, 0px)');
  el.style.setProperty('transform', 'scale(2)');
  lease.restoreAll();
  assert.equal(el.style.getPropertyValue('transform'), 'scale(2)');
});

test('style lease restores priorities and releases without restoring', () => {
  const el = element();
  el.style.setProperty('height', '40px', 'important');
  const lease = styleLease(el);
  assert.equal(lease.write('height', '120.00px'), true);
  assert.equal(el.style.getPropertyValue('height'), '120px');
  assert.equal(el.style.getPropertyPriority('height'), '');
  lease.restore('height');
  assert.equal(el.style.getPropertyValue('height'), '40px');
  assert.equal(el.style.getPropertyPriority('height'), 'important');
  lease.write('opacity', '0.5');
  lease.release('opacity');
  lease.restoreAll();
  assert.equal(el.style.getPropertyValue('opacity'), '0.5');
});

test('style lease compares against the serialized value it wrote', () => {
  const el = element({ 'transform-origin': 'center' });
  const lease = styleLease(el);
  lease.write('transform-origin', '0 0');
  el.style.setProperty('transform-origin', '0px 0px');
  lease.restoreAll();
  assert.equal(el.style.getPropertyValue('transform-origin'), 'center center');
});

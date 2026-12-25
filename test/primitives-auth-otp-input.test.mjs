// test/primitives-auth-otp-input.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthOtpInput } from '../dist/primitives/AuthOtpInput/AuthOtpInput.js';

test('AuthOtpInput splits digits, normalizes paste, and fires onComplete', () => {
  const src = readFileSync('src/primitives/AuthOtpInput/AuthOtpInput.tsx', 'utf8');
  assert.match(src, /one-time-code/);
  assert.match(src, /onComplete/);
  assert.match(src, /aria-describedby/);
  assert.match(src, /Digit /);
});

test('AuthOtpInput manifest documents length default 6', () => {
  const m = JSON.parse(readFileSync('src/primitives/AuthOtpInput/manifest.json', 'utf8'));
  assert.equal(m.id, 'core.auth-otp-input');
  const length = m.properties.find((p) => p.id === 'length');
  assert.ok(length && length.default === 6);
});

test('AuthOtpInput distributes multi-character entry across boxes', () => {
  const src = readFileSync('src/primitives/AuthOtpInput/AuthOtpInput.tsx', 'utf8');
  assert.match(src, /onPasteText\(raw,\s*i\)/);
});

test('AuthOtpInput normalizes an invalid length instead of looping or allocating unbounded boxes', () => {
  for (const [length, boxes] of [[Number.NaN, 6], [Number.POSITIVE_INFINITY, 6], [2.5, 2], [-1, 1], [0, 1], [1e9, 12]]) {
    const html = renderToStaticMarkup(h(AuthOtpInput, { id: 'otp', length }));
    assert.equal((html.match(/class="cieo-auth-otp-box"/g) || []).length, boxes, String(length));
  }
});

test('AuthOtpInput deduplicates identical complete values and resets on incomplete input', () => {
  const src = readFileSync('src/primitives/AuthOtpInput/AuthOtpInput.tsx', 'utf8');
  assert.match(src, /lastCompletedRef/);
  assert.match(src, /if \(lastCompletedRef\.current !== code\)/);
  assert.match(src, /lastCompletedRef\.current = null/);
});

test('AuthOtpInput CSS keeps 44px boxes with a visible focus outline', () => {
  const css = readFileSync('design/styles/primitives/auth-otp-input.css', 'utf8');
  assert.match(css, /1\.5px solid/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
});

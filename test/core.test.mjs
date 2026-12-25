import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S, Track, resp, vel, prog, settleTime, allowed, run, setMotionState, subtreeReduced } from '../dist/core/spring.js';

test('critically damped: monotonic, never overshoots, settles', () => {
  for (const cfg of Object.values(S)) {
    let last = 1;
    for (let t = 0; t <= 2; t += 0.004) {
      const x = resp(t, 1, 0, cfg);
      assert.ok(x <= last + 1e-12 && x >= -1e-12, `w${cfg.w} at ${t}: ${x}`);
      last = x;
    }
    assert.ok(resp(settleTime(cfg), 1, 0, cfg) <= 1e-3 + 1e-9);
  }
});

test('velocity is the derivative of position', () => {
  const cfg = S.base, h = 1e-6;
  for (const t of [0.01, 0.05, 0.2]) {
    const num = (resp(t + h, 1, 2, cfg) - resp(t - h, 1, 2, cfg)) / (2 * h);
    assert.ok(Math.abs(num - vel(t, 1, 2, cfg)) < 1e-4);
  }
});

test('Track retargets as a sum and keeps position continuous', () => {
  const tr = new Track(0, S.base);
  tr.set(100, S.base, 0);
  const mid = tr.at(0.05);
  tr.set(0, S.base, 0.05);
  assert.ok(Math.abs(tr.at(0.05) - mid) < 1e-9, 'no jump on retarget');
  assert.ok(Math.abs(tr.at(5)) < 1e-6, 'settles at new target');
  assert.equal(tr.prune(5), 0);
});

test('release carries velocity', () => {
  const tr = new Track(0).release(0, 50, 10, S.snap, 0);
  assert.ok(tr.at(0.01) > 0.4, 'moves with initial velocity');
  assert.ok(Math.abs(tr.velocity(0) - 50) < 1e-9);
});

test('prog goes 0 to 1', () => {
  assert.equal(prog(0, 0), 0);
  assert.ok(prog(2, 0) > 0.999);
});

test('setMotionState gates kinds; run finishes at once when not allowed', () => {
  setMotionState(() => ({ reduced: true }));
  assert.equal(allowed('feedback'), false);
  let finished = false;
  run(() => true, { kind: 'feedback', finish: () => { finished = true; } });
  assert.equal(finished, true);
  setMotionState(() => ({ paused: true }));
  assert.equal(allowed('feedback'), true);
  assert.equal(allowed('ambient'), false);
  setMotionState(null);
});

test('run() without a kind obeys the gates (defaults to feedback)', () => {
  setMotionState(() => ({ reduced: true }));
  let finished = false;
  run({ step: () => true, finish: () => { finished = true; } });
  assert.equal(finished, true);
  setMotionState(null);
});

test('state() honours data-motion="full" over reduced-motion media', async () => {
  const prev = { document: globalThis.document, matchMedia: globalThis.matchMedia };
  const dataset = { motion: 'full' };
  let calls = 0;
  globalThis.document = { documentElement: { dataset }, hidden: false, addEventListener() {} };
  globalThis.matchMedia = () => { calls += 1; return { matches: true, addEventListener() {} }; };
  const mod = await import('../dist/core/spring.js?media');
  assert.equal(mod.state().reduced, false);
  dataset.motion = '';
  assert.equal(mod.state().reduced, true);
  mod.state(); mod.state();
  assert.equal(calls, 1, 'matchMedia list is cached');
  globalThis.document = prev.document;
  globalThis.matchMedia = prev.matchMedia;
  if (!prev.document) delete globalThis.document;
  if (!prev.matchMedia) delete globalThis.matchMedia;
});

test('motion is disallowed inside any subtree that turns motion off or down, and allowed beside it', () => {
  // A fake element whose ancestor carries `attrs`; closest() matches a selector list against them.
  const within = (attrs) => ({
    closest: (list) => (list.split(',').some((sel) => {
      const m = sel.trim().match(/^\[([\w-]+)="([^"]+)"\]$/);
      return m && attrs[m[1]] === m[2];
    }) ? {} : null),
  });
  for (const attrs of [{ 'data-reduced-motion': 'true' }, { 'data-motion': 'reduced' }, { 'data-motion': 'off' }]) {
    assert.equal(allowed('feedback', within(attrs)), false, JSON.stringify(attrs));
    assert.equal(subtreeReduced(within(attrs)), true, JSON.stringify(attrs));
  }
  assert.equal(allowed('feedback', within({ 'data-motion': 'on' })), true);
  assert.equal(allowed('feedback', within({})), true);
  assert.equal(subtreeReduced(null), false);
});

test('a reduced flag on <html> is page state, not a subtree: setMotionState can still override it', () => {
  const html = { tag: 'html' };
  const prev = globalThis.document;
  globalThis.document = { documentElement: html, hidden: false };
  try {
    const el = { closest: () => html }; // the only match for REDUCED_SUBTREE is <html> itself
    assert.equal(subtreeReduced(el), false);
    setMotionState(() => ({ reduced: false }));
    assert.equal(allowed('feedback', { closest: () => html, getBoundingClientRect: () => ({ width: 1, height: 1, top: 0, left: 0, bottom: 1, right: 1 }) }), true);
  } finally {
    setMotionState(null);
    if (prev === undefined) delete globalThis.document; else globalThis.document = prev;
  }
});

test('invalid spring configs and non-finite track inputs are rejected', () => {
  for (const w of [0, -22, NaN, Infinity, 1e9]) {
    assert.throws(() => resp(0.1, 1, 0, { w }), RangeError, `resp w=${w}`);
    assert.throws(() => vel(0.1, 1, 0, { w }), RangeError, `vel w=${w}`);
    assert.throws(() => settleTime({ w }), RangeError, `settleTime w=${w}`);
    assert.throws(() => new Track(0, { w }), RangeError, `Track w=${w}`);
  }
  assert.throws(() => new Track(NaN), RangeError);
  assert.throws(() => new Track(0).set(NaN), RangeError);
  assert.throws(() => new Track(0).set(1, { w: 22 }, NaN), RangeError);
  assert.throws(() => new Track(0).release(0, NaN, 1), RangeError);
  assert.throws(() => new Track(0).jump(Infinity), RangeError);
});

test('infinite time resolves to the settled state instead of NaN', () => {
  for (const cfg of Object.values(S)) {
    assert.equal(resp(Infinity, 1, 0, cfg), 0);
    assert.equal(vel(Infinity, 1, 0, cfg), 0);
    assert.equal(prog(Infinity, 0, cfg), 1);
  }
  const tr = new Track(0).set(100, S.base, 0);
  assert.equal(tr.at(Infinity), 100);
  assert.equal(tr.velocity(Infinity), 0);
});

test('a rejected Track.jump leaves the in-flight animation untouched', () => {
  const tr = new Track(0).set(100, S.base, 0);
  const before = { target: tr.target, at: [tr.at(0.05), tr.at(0.1), tr.at(0.2)], velocity: [tr.velocity(0.05), tr.velocity(0.1)] };
  for (const bad of [NaN, Infinity, -Infinity]) {
    assert.throws(() => tr.jump(bad), RangeError, String(bad));
    assert.equal(tr.target, before.target);
    assert.deepEqual([tr.at(0.05), tr.at(0.1), tr.at(0.2)], before.at);
    assert.deepEqual([tr.velocity(0.05), tr.velocity(0.1)], before.velocity);
  }
});

test('resp, vel and settleTime validate every numeric input and keep results finite', () => {
  for (const bad of [NaN, -Infinity]) {
    assert.throws(() => resp(bad, 1, 0, S.base), RangeError, `resp dt=${bad}`);
    assert.throws(() => vel(bad, 1, 0, S.base), RangeError, `vel dt=${bad}`);
  }
  for (const bad of [NaN, Infinity, -Infinity]) {
    assert.throws(() => resp(0.1, bad, 0, S.base), RangeError, `resp x0=${bad}`);
    assert.throws(() => resp(0.1, 1, bad, S.base), RangeError, `resp v0=${bad}`);
    assert.throws(() => vel(0.1, bad, 0, S.base), RangeError, `vel x0=${bad}`);
    assert.throws(() => vel(0.1, 1, bad, S.base), RangeError, `vel v0=${bad}`);
  }
  for (const bad of [NaN, 0, -1, 2, Infinity]) assert.throws(() => settleTime(S.base, bad), RangeError, `epsilon=${bad}`);
  assert.equal(settleTime(S.base, 1), 0);
  assert.throws(() => resp(1, 1e308, 1e308, { w: 0.001 }), RangeError, 'overflowing resp result');
  assert.throws(() => vel(1, -1e308, 1e308, { w: 10 }), RangeError, 'overflowing vel result');
  assert.throws(() => new Track(0).at(NaN), RangeError);
  assert.throws(() => new Track(0).velocity(-Infinity), RangeError);
  assert.throws(() => new Track(0).prune(NaN), RangeError);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { animate, owners, track } from '../dist/dom/index.js';
import { active, run, setMotionState } from '../dist/core/spring.js';

function element() {
  const values = new Map([['opacity', '0.7']]);
  return {
    style: {
      getPropertyValue: key => values.get(key) ?? '',
      getPropertyPriority: () => '',
      setProperty: (key, value) => values.set(key, value),
      removeProperty: key => values.delete(key),
    },
    hasAttribute: () => true,
    getAttribute: () => 'opacity:0.7',
    removeAttribute() {},
  };
}

test('synchronous reduced-motion completion releases ownership and styles', () => {
  const el = element();
  setMotionState(() => ({ reduced: true }));
  try {
    let finishes = 0;
    const cancel = animate([el, el], { step: () => true, finish: () => finishes++ });
    cancel(); cancel();
    assert.equal(finishes, 1);
    assert.equal(owners.has(el), false);
    assert.equal(el.style.getPropertyValue('opacity'), '0.7');
  } finally { setMotionState(null); }
});

test('first-frame failure restores touched styles and removes owner', () => {
  const el = element();
  assert.throws(() => animate([el], { step: () => {
    el.style.setProperty('opacity', '0');
    throw new Error('paint failed');
  } }), /paint failed/);
  assert.equal(owners.has(el), false);
  assert.equal(el.style.getPropertyValue('opacity'), '0.7');
});

test('last legacy job cancellation releases RAF handle zero once', () => {
  const previous = { request: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame };
  const canceled = [];
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = handle => canceled.push(handle);
  try {
    const cancel = run({ step: () => true });
    assert.equal(active(), 1);
    cancel(); cancel();
    assert.equal(active(), 0);
    assert.deepEqual(canceled, [0]);
  } finally {
    if (previous.request) globalThis.requestAnimationFrame = previous.request;
    else delete globalThis.requestAnimationFrame;
    if (previous.cancel) globalThis.cancelAnimationFrame = previous.cancel;
    else delete globalThis.cancelAnimationFrame;
  }
});

function trackElement(initial = {}) {
  const values = new Map(Object.entries(initial).map(([k, v]) => [k, [v, '']]));
  const style = {
    getPropertyValue: (key) => values.get(key)?.[0] ?? '',
    getPropertyPriority: (key) => values.get(key)?.[1] ?? '',
    setProperty: (key, value, priority = '') => { if (value === '') values.delete(key); else values.set(key, [String(value), priority]); },
    removeProperty: (key) => values.delete(key),
    get transform() { return style.getPropertyValue('transform'); },
    set transform(value) { style.setProperty('transform', value); },
    get opacity() { return style.getPropertyValue('opacity'); },
    set opacity(value) { style.setProperty('opacity', value); },
    get willChange() { return style.getPropertyValue('will-change'); },
    set willChange(value) { style.setProperty('will-change', value); },
  };
  return {
    style,
    hasAttribute: (name) => (name === 'style' ? values.size > 0 : false),
    getAttribute: (name) => (name === 'style' ? [...values].map(([k, [v]]) => `${k}: ${v}`).join('; ') : null),
    removeAttribute: (name) => { if (name === 'style') values.clear(); },
    closest: () => null,
  };
}

function withTrackFrames(fn) {
  const savedRaf = globalThis.requestAnimationFrame;
  const savedCaf = globalThis.cancelAnimationFrame;
  const savedPerf = globalThis.performance;
  let nowMs = 0;
  const queue = new Map();
  let nextId = 1;
  globalThis.performance = { now: () => nowMs };
  globalThis.requestAnimationFrame = (cb) => { const id = nextId++; queue.set(id, cb); return id; };
  globalThis.cancelAnimationFrame = (id) => queue.delete(id);
  const flush = (ms) => {
    nowMs = ms;
    for (const cb of [...queue.values()]) { queue.clear(); cb(); }
  };
  try {
    return fn({ flush });
  } finally {
    if (savedRaf) globalThis.requestAnimationFrame = savedRaf; else delete globalThis.requestAnimationFrame;
    if (savedCaf) globalThis.cancelAnimationFrame = savedCaf; else delete globalThis.cancelAnimationFrame;
    globalThis.performance = savedPerf;
  }
}

test('track restores pre-existing inline transform and will-change when it settles', () => {
  withTrackFrames(({ flush }) => {
    const el = trackElement({ transform: 'rotate(5deg)', opacity: '0.5', 'will-change': 'left' });
    track(el, 'x', 0);
    flush(16);
    flush(2000);
    assert.equal(el.style.getPropertyValue('transform'), 'rotate(5deg)');
    assert.equal(el.style.getPropertyValue('opacity'), '0.5');
    assert.equal(el.style.getPropertyValue('will-change'), 'left');
  });
});

test('track restores the original transform after returning to identity', () => {
  withTrackFrames(({ flush }) => {
    const el = trackElement({ transform: 'rotate(5deg)' });
    track(el, 'x', 100);
    flush(16);
    assert.match(el.style.getPropertyValue('transform'), /^translate\(/);
    flush(2000);
    assert.equal(el.style.getPropertyValue('transform'), 'translate(100.00px, 0.00px) scale(1.0000)');
    track(el, 'x', 0);
    flush(2016);
    flush(4000);
    assert.equal(el.style.getPropertyValue('transform'), 'rotate(5deg)');
  });
});

test('track sets will-change only while moving and removes it when there was none', () => {
  withTrackFrames(({ flush }) => {
    const el = trackElement();
    track(el, 'x', 100);
    assert.equal(el.style.getPropertyValue('will-change'), 'transform, opacity');
    flush(16);
    assert.equal(el.style.getPropertyValue('will-change'), 'transform, opacity');
    flush(2000);
    assert.equal(el.style.getPropertyValue('will-change'), '');
  });
});

test('track rejects non-finite values and unknown properties without touching styles', () => {
  const el = trackElement({ opacity: '0.5' });
  assert.throws(() => track(el, 'opacity', NaN), RangeError);
  assert.throws(() => track(el, '--x', NaN), RangeError);
  assert.throws(() => track(el, 'toString', 1), TypeError);
  assert.equal(el.style.getPropertyValue('opacity'), '0.5');
  assert.equal(el.style.getPropertyValue('will-change'), '');
});

test('track preserves host style updates made during an animation', () => {
  withTrackFrames(({ flush }) => {
    const el = trackElement({ transform: 'rotate(5deg)', 'will-change': 'left', opacity: '0.5' });
    track(el, 'x', 100);
    flush(16);
    el.style.transform = 'scale(2)';
    el.style.willChange = 'opacity';
    flush(2000);
    assert.equal(el.style.getPropertyValue('transform'), 'scale(2)');
    assert.equal(el.style.getPropertyValue('will-change'), 'opacity');
    track(el, 'opacity', 0.2);
    flush(2016);
    el.style.opacity = '0.9';
    flush(4000);
    assert.equal(el.style.getPropertyValue('opacity'), '0.9');
  });
});

test('track captures a new host transform for the next lease', () => {
  withTrackFrames(({ flush }) => {
    const el = trackElement({ transform: 'rotate(5deg)' });
    track(el, 'x', 0);
    flush(16); flush(2000);
    assert.equal(el.style.getPropertyValue('transform'), 'rotate(5deg)');
    el.style.transform = 'scale(2)';
    track(el, 'x', 100);
    flush(2016); flush(4000);
    assert.equal(el.style.getPropertyValue('transform'), 'translate(100.00px, 0.00px) scale(1.0000)');
    track(el, 'x', 0);
    flush(4016); flush(6000);
    assert.equal(el.style.getPropertyValue('transform'), 'scale(2)');
  });
});

test('track restores host CSS priorities and preserves host updates to custom properties', () => {
  withTrackFrames(({ flush }) => {
    const el = trackElement();
    el.style.setProperty('transform', 'rotate(5deg)', 'important');
    el.style.setProperty('will-change', 'left', 'important');
    track(el, 'x', 100);
    flush(16);
    assert.equal(el.style.getPropertyValue('will-change'), 'transform, opacity');
    flush(2000);
    track(el, 'x', 0);
    flush(2016); flush(4000);
    assert.equal(el.style.getPropertyValue('transform'), 'rotate(5deg)');
    assert.equal(el.style.getPropertyPriority('transform'), 'important');
    assert.equal(el.style.getPropertyValue('will-change'), 'left');
    assert.equal(el.style.getPropertyPriority('will-change'), 'important');
    const custom = trackElement({ '--x': '5' });
    track(custom, '--x', 100);
    flush(16);
    custom.style.setProperty('--x', '42');
    flush(2000);
    assert.equal(custom.style.getPropertyValue('--x'), '42');
  });
});

test('track uses the shared style lease utility', () => {
  const src = readFileSync('src/dom/presence.ts', 'utf8');
  assert.match(src, /from '\.\.\/primitives\/style-lease\.js'/);
  assert.doesNotMatch(src, /function styleLease/);
});

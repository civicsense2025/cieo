// Mounted keyboard/paste flows for AuthOtpInput using the jsdom-free React stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./auth-otp-shim-loader.mjs', import.meta.url);

const { AuthOtpInput } = await import('../dist/primitives/AuthOtpInput/AuthOtpInput.js');
const R = await import('./auth-otp-react-stub.mjs');

function findInputs(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (node.type === 'input') out.push(node);
  const kids = node.props?.children;
  const list = Array.isArray(kids) ? kids : kids !== undefined ? [kids] : [];
  for (const k of list) findInputs(k, out);
  return out;
}

function mountOtp(props = {}) {
  const calls = { complete: [], change: [] };
  const base = { id: 'otp', onComplete: (c) => calls.complete.push(c), onChange: (c) => calls.change.push(c), ...props };
  const inst = R.mount(AuthOtpInput, base);
  const inputs = () => findInputs(inst.tree);
  const rerender = (next = {}) => R.update(inst, AuthOtpInput, { ...base, ...next });
  const type = (i, value) => {
    inputs()[i].props.onChange({ target: { value } });
    rerender();
  };
  const paste = (i, text) => {
    inputs()[i].props.onPaste({ preventDefault() {}, clipboardData: { getData: () => text } });
    rerender();
  };
  return { inst, calls, inputs, rerender, type, paste };
}

test('typing a full code fires onComplete once; correcting it fires again', () => {
  const otp = mountOtp();
  for (const [i, d] of [...'123456'].entries()) otp.type(i, d);
  assert.deepEqual(otp.calls.complete, ['123456']);
  otp.type(0, '9');
  assert.deepEqual(otp.calls.complete, ['123456', '923456']);
});

test('repeated identical paste is deduplicated, a different complete paste fires, and deletion resets', () => {
  const otp = mountOtp();
  otp.paste(0, '123456');
  assert.deepEqual(otp.calls.complete, ['123456']);
  otp.paste(0, '123456');
  assert.deepEqual(otp.calls.complete, ['123456']);
  otp.paste(0, '654321');
  assert.deepEqual(otp.calls.complete, ['123456', '654321']);
  otp.type(5, '');
  assert.deepEqual(otp.calls.change.at(-1), '65432');
  otp.type(5, '1');
  assert.deepEqual(otp.calls.complete, ['123456', '654321', '654321']);
});

test('changing length resets completion memory without firing for the truncated code', () => {
  const otp = mountOtp();
  otp.paste(0, '123456');
  assert.deepEqual(otp.calls.complete, ['123456']);
  otp.rerender({ length: 4 });
  assert.equal(otp.inputs().length, 4);
  assert.deepEqual(otp.calls.complete, ['123456']);
  otp.type(3, '9');
  assert.deepEqual(otp.calls.complete, ['123456', '1239']);
});

test('disabled inputs render disabled and never complete on mount', () => {
  const otp = mountOtp({ disabled: true });
  assert.equal(otp.inputs().length, 6);
  assert.ok(otp.inputs().every((el) => el.props.disabled === true));
  assert.deepEqual(otp.calls.complete, []);
});

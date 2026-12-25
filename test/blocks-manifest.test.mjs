// Regression: blocks.json entries are validated before build scripts read or evaluate them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertBlockPaths } from '../scripts/lib/blocks.mjs';

test('blocks manifest rejects paths outside blocks/', () => {
  assert.deepEqual(assertBlockPaths(['blocks/001-step.js', 'blocks/562-comments.js']), ['blocks/001-step.js', 'blocks/562-comments.js']);
  for (const bad of ['../package.json', 'blocks/../package.json', '/etc/passwd', 'blocks/../../x.js', 'blocks\\x.js', 'runtime.core.js', '', 42, null]) {
    assert.throws(() => assertBlockPaths([bad]), /Invalid recipe path/, String(bad));
  }
  assert.throws(() => assertBlockPaths('blocks/001-step.js'), /array/);
});

test('build scripts validate blocks.json before reading block files', () => {
  for (const f of ['scripts/build-library.mjs', 'scripts/build-collection.mjs', 'scripts/build-recipes.mjs', 'test/catalog/registry.mjs']) {
    assert.match(readFileSync(f, 'utf8'), /assertBlockPaths\(/, f);
  }
});

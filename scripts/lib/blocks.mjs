// Validates atoms/web/blocks.json entries before any script reads or evaluates them.
const BLOCK_PATH = /^blocks\/[\w.-]+\.js$/;

export function assertBlockPaths(blocks) {
  if (!Array.isArray(blocks)) throw new Error('blocks.json must be an array of block paths');
  for (const file of blocks) {
    if (typeof file !== 'string' || !BLOCK_PATH.test(file)) throw new Error(`Invalid recipe path: ${file}`);
  }
  return blocks;
}

import assert from 'node:assert/strict';
import { test } from 'node:test';

test('Upsies keeps the best score earned under its old name', async () => {
  const store = { 'scout-games': JSON.stringify({ best: { 'meow-amba': 21, meow: 5 } }) };
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const save = await import('../shared/save.js');
  assert.equal(save.best('upsies'), 21);
  assert.equal(save.best('meow'), 5);
  assert.equal(save.finishRun('upsies', 10, 0), false);
  assert.equal(save.best('upsies'), 21);
  assert.equal(save.finishRun('upsies', 30, 0), true);
  assert.equal(save.best('upsies'), 30);
});

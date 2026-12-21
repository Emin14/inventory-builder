import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfigFromFile } from 'vite';

const root = new URL('../', import.meta.url).pathname;

test('production assets use the GitHub Pages repository path', async () => {
  const loaded = await loadConfigFromFile({ command: 'build', mode: 'production' }, undefined, root);
  assert.equal(loaded?.config.base, '/inventory-builder/');
});

test('production preview serves assets under the same repository path', async () => {
  const loaded = await loadConfigFromFile({ command: 'serve', mode: 'production', isPreview: true }, undefined, root);
  assert.equal(loaded?.config.base, '/inventory-builder/');
});

test('local development keeps the root path used by browser tests', async () => {
  const loaded = await loadConfigFromFile({ command: 'serve', mode: 'development' }, undefined, root);
  assert.equal(loaded?.config.base, '/');
});

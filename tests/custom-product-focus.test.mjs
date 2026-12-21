import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('creator fields use one blue border on focus without a second outline or shadow', async () => {
  const css = await readFile(new URL('../src/custom-product.css', import.meta.url), 'utf8');
  const rule = css.match(/\.custom-dialog-form input:focus,\.custom-dialog-form select:focus\{([^}]+)\}/)?.[1];
  assert.ok(rule, 'shared input and select focus style exists');
  assert.ok(/outline:(?:none|0)(?:;|$)/.test(rule), 'no external focus outline');
  assert.ok(/box-shadow:none(?:;|$)/.test(rule), 'no extra shadow');
  assert.ok(/border-color:#2464b1(?:;|$)/.test(rule), 'visible blue border remains');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('custom product units are inline selection buttons, not a native popup', async () => {
  const source = await readFile(new URL('../src/CustomProductDialog.jsx', import.meta.url), 'utf8');
  assert.ok(!source.includes('<select'), 'native popup removed');
  assert.ok(source.includes('role="group" aria-labelledby="custom-product-unit-label"'));
  assert.ok(source.includes('aria-pressed={unit === item}'));
  assert.ok(source.includes('onClick={() => onUnitChange(item)}'));
  assert.ok(source.includes('className="custom-unit-option" type="button"'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('keeps only the chosen custom-product action below filters without comparison controls', async () => {
  const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /CUSTOM_PRODUCT_PLACEMENTS|customPlacement|renderCustomAction|custom-placement-picker/);
  assert.equal((source.match(/className="custom-add-action"/g) || []).length, 1);
  const filters = source.indexOf('<div className="filters">');
  const action = source.indexOf('className="custom-add-action"');
  const results = source.indexOf('<div className="catalog-results">');
  assert.ok(filters < action && action < results);
  assert.match(source, /aria-controls="custom-product-editor"/);
});

import test from 'node:test';
import assert from 'node:assert/strict';

test('only the selected soft pink reset and pale blue download remain, without a selector', async () => {
  const helpers = await import('../src/inventory-actions.mjs');
  assert.deepEqual(Object.keys(helpers), ['INVENTORY_ACTIONS']);
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/inventory-actions.css', import.meta.url), 'utf8');
  assert.ok(main.includes('className="inventory-actions"'));
  assert.ok(!main.includes('action-style-picker'));
  assert.ok(!main.includes('actionStyle'));
  assert.ok(!css.includes('inventory-actions--'));
  assert.ok(!css.includes('action-style-picker'));
  assert.ok(css.includes('background:#fff5f5;border-color:#eddade;color:#99585e'));
  assert.ok(css.includes('background:#edf4ff;border-color:#cfdef4;color:#2464b1'));
});

test('reset and download stay above progress while grouping moves to the list', async () => {
  const { INVENTORY_ACTIONS } = await import('../src/inventory-actions.mjs');
  assert.deepEqual(INVENTORY_ACTIONS.map(({ id }) => id), ['reset', 'download']);
  assert.deepEqual(INVENTORY_ACTIONS.map(({ label }) => label), ['Сбросить ввод', 'Скачать инвентаризацию']);
  assert.deepEqual(INVENTORY_ACTIONS.map(({ compactLabel }) => compactLabel), ['Сброс', 'Скачать']);
});
